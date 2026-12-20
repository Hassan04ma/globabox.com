/**
 * Phase 2 — Delivery providers, shipments and tracking.
 *
 * Honest integration policy:
 * - Every provider works in MANUAL mode: shipments, tracking numbers, status timeline, own printable labels.
 * - Credentials are stored encrypted (AES-GCM, key derived from the ADMIN_SESSION_SECRET Worker secret) and are
 *   write-only: the API only ever says which fields are set, never their values.
 * - Real API calls exist only where an implementation was built against the provider's documented API:
 *   AMEEX sandbox (existing read-only probe, Cloudflare secrets AMEEX_API_ID / AMEEX_API_KEY_TEST).
 *   Ozon Express, Cathedis, Amana and custom providers report "api_not_implemented" until official documentation
 *   and valid credentials are provided — no endpoint is invented and no success is simulated.
 */
import { audit, requirePermission, type Principal, type StaffEnv } from '../staff';
import { logOrderEvent } from '../orderWorkflow';
import { clean, json, money, newId, nowIso, once, readJson } from './common';

export interface ShipEnv extends StaffEnv { AMEEX_API_ID?: string; AMEEX_API_KEY_TEST?: string }

export const SHIPMENT_STATUSES = ['created', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'delivery_failed', 'returned', 'cancelled'] as const;
type ShipStatus = typeof SHIPMENT_STATUSES[number];
/** Shipment status → order status. */
const ORDER_STATUS_FOR: Record<ShipStatus, string | null> = {
  created: 'ready_for_pickup', picked_up: 'picked_up', in_transit: 'in_transit', out_for_delivery: 'out_for_delivery',
  delivered: 'delivered', delivery_failed: 'delivery_failed', returned: 'returned', cancelled: null,
};
export const PROVIDER_KINDS = ['ameex', 'ozon_express', 'cathedis', 'amana', 'custom'] as const;
/** Credential fields each provider may need (names only; values are never returned). */
const CREDENTIAL_FIELDS: Record<string, string[]> = {
  ameex: ['apiId', 'apiKey'], ozon_express: ['customerId', 'apiKey'], cathedis: ['username', 'apiKey'], amana: ['accountId', 'apiKey'], custom: ['apiKey', 'apiSecret'],
};

export const ensureShippingSchema = once([
  `CREATE TABLE IF NOT EXISTS carriers (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'test', enabled INTEGER NOT NULL DEFAULT 0,
    default_fee REAL NOT NULL DEFAULT 35, return_fee REAL NOT NULL DEFAULT 0, cod_commission_pct REAL NOT NULL DEFAULT 0, pickup_address TEXT NOT NULL DEFAULT '',
    tracking_url TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', credentials_enc TEXT, credential_keys TEXT NOT NULL DEFAULT '[]',
    last_test_at TEXT, last_test_result TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS shipments (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, order_ref TEXT NOT NULL, carrier_id TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'manual',
    tracking_number TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'created', cod_amount REAL NOT NULL DEFAULT 0, shipping_fee REAL NOT NULL DEFAULT 0,
    label_url TEXT NOT NULL DEFAULT '', estimated_delivery TEXT, active INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL DEFAULT '',
    collected_amount REAL, carrier_fee REAL, settlement_id TEXT, settled_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  // One active shipment per order: duplicates are impossible at the database level.
  'CREATE UNIQUE INDEX IF NOT EXISTS idx_shipments_active_order ON shipments(order_id) WHERE active = 1',
  'CREATE INDEX IF NOT EXISTS idx_shipments_tracking ON shipments(tracking_number)',
  'CREATE INDEX IF NOT EXISTS idx_shipments_status ON shipments(status, carrier_id)',
  `CREATE TABLE IF NOT EXISTS shipment_events (id INTEGER PRIMARY KEY AUTOINCREMENT, shipment_id TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status TEXT NOT NULL, location TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'manual', actor TEXT NOT NULL DEFAULT '')`,
  'CREATE INDEX IF NOT EXISTS idx_shipment_events ON shipment_events(shipment_id, id)',
  `CREATE TABLE IF NOT EXISTS integration_errors (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, carrier_id TEXT NOT NULL, action TEXT NOT NULL, message TEXT NOT NULL)`,
]);

const DEFAULT_CARRIERS: Array<[string, string, string]> = [['ameex', 'AMEEX', 'ameex'], ['ozon-express', 'Ozon Express', 'ozon_express'], ['cathedis', 'Cathedis', 'cathedis'], ['amana', 'Amana', 'amana']];
async function ensureCarriers(db: D1Database) {
  await ensureShippingSchema(db);
  for (const [id, name, kind] of DEFAULT_CARRIERS) await db.prepare("INSERT OR IGNORE INTO carriers (id,name,kind,mode,enabled) VALUES (?,?,?,'test',0)").bind(id, name, kind).run();
}

/* ------------------------------------------------------------------ credentials (AES-GCM) */
const enc = new TextEncoder(), dec = new TextDecoder();
async function credentialKey(secret: string) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('globabox-carrier-credentials:' + secret));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function encryptCredentials(secret: string, values: Record<string, string>) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await credentialKey(secret), enc.encode(JSON.stringify(values))));
  return b64(iv) + '.' + b64(ct);
}
export async function decryptCredentials(secret: string, blob: string | null): Promise<Record<string, string>> {
  if (!blob) return {};
  const [iv, ct] = blob.split('.');
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await credentialKey(secret), unb64(ct))));
}

/* ------------------------------------------------------------------ provider adapters */
type TestResult = { ok: boolean; supported: boolean; message: string };
/** Connection test. Only providers with a verified implementation contact the network. */
async function testProvider(env: ShipEnv, carrier: any): Promise<TestResult> {
  if (carrier.kind === 'ameex') {
    if (carrier.mode !== 'test') return { ok: false, supported: false, message: 'AMEEX production API calls are not enabled: only the sandbox (test) implementation has been verified.' };
    if (!env.AMEEX_API_ID || !env.AMEEX_API_KEY_TEST?.startsWith('test_')) return { ok: false, supported: true, message: 'Sandbox secrets AMEEX_API_ID / AMEEX_API_KEY_TEST are not configured in Cloudflare.' };
    try {
      const r = await fetch('https://api.ameex.app/customer/Delivery/Cities', { headers: { 'C-Api-Id': env.AMEEX_API_ID, 'C-Api-Key': env.AMEEX_API_KEY_TEST, Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
      const d: any = await r.json().catch(() => null);
      const ok = r.ok && !!d && typeof d === 'object' && 'cities' in d;
      return { ok, supported: true, message: ok ? 'AMEEX sandbox reachable and credentials accepted (read-only city list).' : `AMEEX sandbox answered HTTP ${r.status} without an authorised city list.` };
    } catch { return { ok: false, supported: true, message: 'AMEEX sandbox unreachable (timeout or network error).' }; }
  }
  return { ok: false, supported: false, message: 'API integration not implemented: waiting for the provider’s official API documentation and valid credentials. Manual shipments are fully available.' };
}

/* ------------------------------------------------------------------ helpers */
const carrierOut = (c: any) => {
  let keys: string[] = []; try { keys = JSON.parse(c.credential_keys || '[]'); } catch { /* */ }
  return {
    id: c.id, name: c.name, kind: c.kind, mode: c.mode, enabled: Number(c.enabled) === 1, defaultFee: c.default_fee, returnFee: c.return_fee, codCommissionPct: c.cod_commission_pct,
    pickupAddress: c.pickup_address, trackingUrl: c.tracking_url, notes: c.notes, credentialFields: CREDENTIAL_FIELDS[c.kind] || CREDENTIAL_FIELDS.custom, credentialsSet: keys,
    apiStatus: c.kind === 'ameex' ? (c.mode === 'test' ? 'sandbox_implementation' : 'production_not_enabled') : 'manual_only',
    lastTestAt: c.last_test_at, lastTestResult: c.last_test_result,
  };
};
const shipmentOut = (s: any) => ({
  id: s.id, orderId: s.order_id, orderRef: s.order_ref, carrierId: s.carrier_id, carrierName: s.carrier_name, mode: s.mode, trackingNumber: s.tracking_number, status: s.status,
  codAmount: s.cod_amount, shippingFee: s.shipping_fee, labelUrl: s.label_url || `/api/admin/shipments/${s.id}/label`, estimatedDelivery: s.estimated_delivery, active: Number(s.active) === 1,
  collectedAmount: s.collected_amount, carrierFee: s.carrier_fee, settlementId: s.settlement_id, settledAt: s.settled_at, createdAt: s.created_at, updatedAt: s.updated_at, createdBy: s.created_by,
  customerName: s.customer_name, city: s.city,
});
async function loadOrder(db: D1Database, idOrRef: string) {
  const row = await db.prepare("SELECT id, data_json FROM orders WHERE id=? OR json_extract(data_json,'$.reference')=? LIMIT 1").bind(idOrRef, idOrRef).first<{ id: string; data_json: string }>();
  return row ? { id: row.id, order: JSON.parse(row.data_json) } : null;
}
async function saveOrder(db: D1Database, id: string, order: any) {
  order.updatedAt = nowIso();
  await db.prepare('UPDATE orders SET status=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(order.status, JSON.stringify(order), id).run();
}
const TRACKING_RE = /^[A-Za-z0-9][A-Za-z0-9 ._\/-]{0,99}$/;

/** Hook used by other modules (inventory, notifications) when a shipment status changes. */
export type ShipmentHook = (db: D1Database, order: any, from: string, to: string, actor: Principal) => Promise<void>;
let hooks: ShipmentHook[] = [];
export const onOrderStatusFromShipment = (h: ShipmentHook) => { hooks.push(h); };

/* ------------------------------------------------------------------ routes */
export async function handleShipping(request: Request, env: ShipEnv, url: URL): Promise<Response | null> {
  const path = url.pathname, method = request.method, db = env.DB;
  if (!path.startsWith('/api/admin/carriers') && !path.startsWith('/api/admin/shipments') && path !== '/api/admin/integration-errors') return null;

  if (path === '/api/admin/carriers' && method === 'GET') {
    const g = await requirePermission(request, env, 'integrations.view', 'shipping.view'); if (!g.ok) return g.response;
    await ensureCarriers(db);
    const rows = await db.prepare('SELECT * FROM carriers ORDER BY enabled DESC, name').all<any>();
    return json({ carriers: rows.results.map(carrierOut), canStoreCredentials: !!(env.ADMIN_SESSION_SECRET && env.ADMIN_SESSION_SECRET.length >= 32) });
  }
  if (path === '/api/admin/carriers' && method === 'POST') {
    const g = await requirePermission(request, env, 'integrations.edit'); if (!g.ok) return g.response;
    await ensureCarriers(db);
    const b = await readJson(request);
    const name = clean(b?.name, 60);
    if (!name) return json({ error: 'name_required' }, 400);
    const id = 'custom-' + (name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || crypto.randomUUID().slice(0, 8));
    if (await db.prepare('SELECT 1 FROM carriers WHERE id=?').bind(id).first()) return json({ error: 'exists' }, 409);
    await db.prepare("INSERT INTO carriers (id,name,kind,mode,enabled) VALUES (?,?,'custom','production',1)").bind(id, name).run();
    await audit(db, request, g.principal, 'carrier.created', 'carrier', id, undefined, { name });
    return json({ success: true, id, carrier: carrierOut(await db.prepare('SELECT * FROM carriers WHERE id=?').bind(id).first<any>()) }, 201);
  }
  const cm = path.match(/^\/api\/admin\/carriers\/([a-z0-9-]{2,60})(\/test)?$/);
  if (cm) {
    const g = await requirePermission(request, env, 'integrations.edit'); if (!g.ok) return g.response;
    await ensureCarriers(db);
    const c = await db.prepare('SELECT * FROM carriers WHERE id=?').bind(cm[1]).first<any>();
    if (!c) return json({ error: 'not_found' }, 404);
    if (cm[2] && method === 'POST') {
      const r = await testProvider(env, c);
      await db.prepare('UPDATE carriers SET last_test_at=CURRENT_TIMESTAMP, last_test_result=? WHERE id=?').bind(r.message.slice(0, 300), c.id).run();
      if (r.supported && !r.ok) await db.prepare('INSERT INTO integration_errors (carrier_id,action,message) VALUES (?,?,?)').bind(c.id, 'connection_test', r.message.slice(0, 300)).run();
      await audit(db, request, g.principal, 'carrier.tested', 'carrier', c.id, undefined, { ok: r.ok, supported: r.supported });
      return json(r);
    }
    if (!cm[2] && method === 'PUT') {
      const b = await readJson(request) || {};
      const fee = money(b.defaultFee ?? c.default_fee), rfee = money(b.returnFee ?? c.return_fee), pct = money(b.codCommissionPct ?? c.cod_commission_pct, 100);
      if ([fee, rfee, pct].some(x => Number.isNaN(x))) return json({ error: 'invalid_amount' }, 400);
      const mode = b.mode === undefined ? c.mode : b.mode === 'production' ? 'production' : 'test';
      const trackingUrl = b.trackingUrl === undefined ? c.tracking_url : clean(b.trackingUrl, 300);
      if (trackingUrl && !/^https:\/\/[^\s]+\{tracking\}[^\s]*$/.test(trackingUrl)) return json({ error: 'tracking_url_must_be_https_with_{tracking}' }, 400);
      let blob = c.credentials_enc as string | null, keys: string[] = JSON.parse(c.credential_keys || '[]');
      if (b.credentials && typeof b.credentials === 'object') {
        if (!env.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 32) return json({ error: 'encryption_secret_missing' }, 503);
        const allowed = CREDENTIAL_FIELDS[c.kind] || CREDENTIAL_FIELDS.custom;
        const unknown = Object.keys(b.credentials).filter(k => !allowed.includes(k));
        if (unknown.length) return json({ error: 'unknown_credential_field', fields: unknown, allowed }, 400);
        const current = await decryptCredentials(env.ADMIN_SESSION_SECRET, blob).catch(() => ({} as Record<string, string>));
        for (const [k, v] of Object.entries(b.credentials)) {
          if (!allowed.includes(k)) continue;
          const val = clean(v, 500);
          if (val) current[k] = val; else delete current[k];
        }
        keys = Object.keys(current);
        blob = keys.length ? await encryptCredentials(env.ADMIN_SESSION_SECRET, current) : null;
      }
      await db.prepare(`UPDATE carriers SET name=?, mode=?, enabled=?, default_fee=?, return_fee=?, cod_commission_pct=?, pickup_address=?, tracking_url=?, notes=?, credentials_enc=?, credential_keys=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
        .bind(b.name !== undefined && c.kind === 'custom' ? clean(b.name, 60) || c.name : c.name, mode, b.enabled === undefined ? c.enabled : b.enabled ? 1 : 0, fee, rfee, pct,
          b.pickupAddress === undefined ? c.pickup_address : clean(b.pickupAddress, 300), trackingUrl, b.notes === undefined ? c.notes : clean(b.notes, 500), blob, JSON.stringify(keys), c.id).run();
      // Never log credential values: only which fields changed.
      await audit(db, request, g.principal, 'carrier.updated', 'carrier', c.id, { mode: c.mode, enabled: Number(c.enabled) === 1 },
        { mode, enabled: b.enabled === undefined ? Number(c.enabled) === 1 : !!b.enabled, ...(b.credentials ? { credentialFieldsSet: keys } : {}) });
      return json({ success: true, carrier: carrierOut(await db.prepare('SELECT * FROM carriers WHERE id=?').bind(c.id).first<any>()) });
    }
    return json({ error: 'Not found' }, 404);
  }
  if (path === '/api/admin/integration-errors' && method === 'GET') {
    const g = await requirePermission(request, env, 'integrations.view'); if (!g.ok) return g.response;
    await ensureShippingSchema(db);
    const rows = await db.prepare('SELECT * FROM integration_errors ORDER BY id DESC LIMIT 100').all<any>();
    return json({ errors: rows.results });
  }

  if (path === '/api/admin/shipments' && method === 'GET') {
    const g = await requirePermission(request, env, 'shipping.view'); if (!g.ok) return g.response;
    await ensureCarriers(db);
    const where: string[] = [], binds: unknown[] = [];
    const st = url.searchParams.get('status'), car = url.searchParams.get('carrier'), q = clean(url.searchParams.get('q'), 60);
    if (st && (SHIPMENT_STATUSES as readonly string[]).includes(st)) { where.push('s.status=?'); binds.push(st); }
    if (car) { where.push('s.carrier_id=?'); binds.push(car); }
    if (q) { where.push('(s.order_ref LIKE ? OR s.tracking_number LIKE ?)'); binds.push(`%${q}%`, `%${q}%`); }
    if (url.searchParams.get('active') !== '0') where.push('s.active=1');
    const rows = await db.prepare(`SELECT s.*, c.name AS carrier_name, json_extract(o.data_json,'$.fullName') AS customer_name, json_extract(o.data_json,'$.city') AS city
      FROM shipments s LEFT JOIN carriers c ON c.id=s.carrier_id LEFT JOIN orders o ON o.id=s.order_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY s.created_at DESC LIMIT 500`).bind(...binds).all<any>();
    // Orders ready to ship (confirmed / preparing / ready) without an active shipment.
    const ready = await db.prepare(`SELECT o.id, o.data_json FROM orders o WHERE o.status IN ('confirmed','processing','ready_for_pickup')
      AND NOT EXISTS (SELECT 1 FROM shipments s WHERE s.order_id=o.id AND s.active=1) ORDER BY o.created_at LIMIT 200`).all<any>();
    return json({
      shipments: rows.results.map(shipmentOut),
      readyToShip: ready.results.map(r => { const o = JSON.parse(r.data_json); if (o.adminDeletedAt) return null; return { id: r.id, reference: o.reference, fullName: o.fullName, city: o.city, total: o.total, status: o.status }; }).filter(Boolean),
    });
  }
  if (path === '/api/admin/shipments' && method === 'POST') {
    const g = await requirePermission(request, env, 'shipping.create'); if (!g.ok) return g.response;
    await ensureCarriers(db);
    const b = await readJson(request) || {};
    const found = await loadOrder(db, clean(b.orderId, 60));
    if (!found || found.order.adminDeletedAt) return json({ error: 'order_not_found' }, 404);
    if (!['confirmed', 'processing', 'ready_for_pickup'].includes(found.order.status)) return json({ error: 'order_not_confirmed' }, 409);
    const carrier = await db.prepare('SELECT * FROM carriers WHERE id=?').bind(clean(b.carrierId, 60)).first<any>();
    if (!carrier || Number(carrier.enabled) !== 1) return json({ error: 'carrier_not_enabled' }, 400);
    const tracking = clean(b.trackingNumber, 100);
    if (tracking && !TRACKING_RE.test(tracking)) return json({ error: 'invalid_tracking' }, 400);
    const fee = money(b.shippingFee ?? carrier.default_fee), cod = money(b.codAmount ?? found.order.total);
    if (Number.isNaN(fee) || Number.isNaN(cod)) return json({ error: 'invalid_amount' }, 400);
    const est = typeof b.estimatedDelivery === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.estimatedDelivery) ? b.estimatedDelivery : null;
    const id = newId('shp');
    try {
      await db.prepare('INSERT INTO shipments (id,order_id,order_ref,carrier_id,mode,tracking_number,status,cod_amount,shipping_fee,estimated_delivery,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .bind(id, found.id, found.order.reference, carrier.id, 'manual', tracking, 'created', cod ?? 0, fee ?? 0, est, g.principal.username).run();
    } catch (e) {
      if (/UNIQUE/i.test(String(e))) return json({ error: 'shipment_exists' }, 409);
      throw e;
    }
    await db.prepare("INSERT INTO shipment_events (shipment_id,status,note,source,actor) VALUES (?,'created',?,'manual',?)").bind(id, clean(b.note, 300), g.principal.username).run();
    const from = found.order.status;
    found.order.shipping = { ...(found.order.shipping || {}), carrier: carrier.name, trackingNumber: tracking, shipmentId: id, updatedAt: nowIso() };
    found.order.status = 'ready_for_pickup';
    await saveOrder(db, found.id, found.order);
    await logOrderEvent(db, found.id, g.principal, 'shipping', { from, to: found.order.status, data: { carrier: carrier.name, trackingNumber: tracking, shipmentId: id } });
    for (const h of hooks) await h(db, found.order, from, found.order.status, g.principal).catch(e => console.error('[GLOBABOX] shipment hook', e));
    await audit(db, request, g.principal, 'shipment.created', 'shipment', id, undefined, { order: found.order.reference, carrier: carrier.name, tracking });
    const created = await db.prepare('SELECT s.*, c.name AS carrier_name FROM shipments s LEFT JOIN carriers c ON c.id=s.carrier_id WHERE s.id=?').bind(id).first<any>();
    return json({ success: true, id, shipment: shipmentOut(created) }, 201);
  }
  const sm = path.match(/^\/api\/admin\/shipments\/(shp_[a-f0-9-]{36})(\/events|\/label|\/cancel)?$/);
  if (sm) {
    const [, id, sub] = sm;
    const need = method === 'GET' ? 'shipping.view' : sub === '/cancel' ? 'shipping.delete' : 'shipping.edit';
    const g = await requirePermission(request, env, need); if (!g.ok) return g.response;
    await ensureCarriers(db);
    const s = await db.prepare('SELECT s.*, c.name AS carrier_name, c.pickup_address FROM shipments s LEFT JOIN carriers c ON c.id=s.carrier_id WHERE s.id=?').bind(id).first<any>();
    if (!s) return json({ error: 'not_found' }, 404);
    if (sub === '/events' && method === 'GET') {
      const ev = await db.prepare('SELECT * FROM shipment_events WHERE shipment_id=? ORDER BY id').bind(id).all<any>();
      return json({ shipment: shipmentOut(s), events: ev.results });
    }
    if (sub === '/label' && method === 'GET') return labelPage(db, s);
    if (sub === '/cancel' && method === 'POST') {
      if (!['created'].includes(s.status)) return json({ error: 'only_unpicked_shipments_can_be_cancelled' }, 409);
      await db.prepare("UPDATE shipments SET status='cancelled', active=0, updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
      await db.prepare("INSERT INTO shipment_events (shipment_id,status,source,actor) VALUES (?,'cancelled','manual',?)").bind(id, g.principal.username).run();
      const found = await loadOrder(db, s.order_id);
      if (found && found.order.status === 'ready_for_pickup') { const from = found.order.status; found.order.status = 'processing'; delete found.order.shipping?.shipmentId; await saveOrder(db, found.id, found.order); await logOrderEvent(db, found.id, g.principal, 'shipping', { from, to: 'processing', note: 'shipment cancelled' }); }
      await audit(db, request, g.principal, 'shipment.cancelled', 'shipment', id);
      return json({ success: true });
    }
    if (sub === '/events' && method === 'POST') {
      const b = await readJson(request) || {};
      const status = String(b.status || '') as ShipStatus;
      if (!(SHIPMENT_STATUSES as readonly string[]).includes(status) || status === 'created' || status === 'cancelled') return json({ error: 'invalid_status' }, 400);
      if (s.status === 'cancelled' || Number(s.active) !== 1) return json({ error: 'shipment_closed' }, 409);
      if (['delivered', 'returned'].includes(s.status) && status !== 'returned') return json({ error: 'shipment_closed' }, 409);
      const at = typeof b.at === 'string' && Number.isFinite(Date.parse(b.at)) && Date.parse(b.at) <= Date.now() + 60_000 ? new Date(b.at).toISOString().replace('T', ' ').slice(0, 19) : null;
      await db.prepare(`INSERT INTO shipment_events (shipment_id,${at ? 'at,' : ''}status,location,note,source,actor) VALUES (?,${at ? '?,' : ''}?,?,?,'manual',?)`)
        .bind(...[id, ...(at ? [at] : []), status, clean(b.location, 120), clean(b.note, 300), g.principal.username]).run();
      await db.prepare('UPDATE shipments SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(status, id).run();
      const found = await loadOrder(db, s.order_id);
      const next = ORDER_STATUS_FOR[status];
      if (found && next && found.order.status !== next) {
        const from = found.order.status;
        found.order.status = next;
        if (status === 'delivered') found.order.deliveredAt = nowIso();
        await saveOrder(db, found.id, found.order);
        await logOrderEvent(db, found.id, g.principal, 'status', { from, to: next, note: 'shipment: ' + status });
        for (const h of hooks) await h(db, found.order, from, next, g.principal).catch(e => console.error('[GLOBABOX] shipment hook', e));
      }
      await audit(db, request, g.principal, 'shipment.status', 'shipment', id, { status: s.status }, { status });
      return json({ success: true });
    }
    if (!sub && method === 'PATCH') {
      const b = await readJson(request) || {};
      const tracking = b.trackingNumber === undefined ? s.tracking_number : clean(b.trackingNumber, 100);
      if (tracking && !TRACKING_RE.test(tracking)) return json({ error: 'invalid_tracking' }, 400);
      const fee = b.shippingFee === undefined ? s.shipping_fee : money(b.shippingFee);
      if (Number.isNaN(fee)) return json({ error: 'invalid_amount' }, 400);
      const est = b.estimatedDelivery === undefined ? s.estimated_delivery : (typeof b.estimatedDelivery === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.estimatedDelivery) ? b.estimatedDelivery : null);
      const labelUrl = b.labelUrl === undefined ? s.label_url : (typeof b.labelUrl === 'string' && /^https:\/\//.test(b.labelUrl) ? clean(b.labelUrl, 500) : '');
      await db.prepare('UPDATE shipments SET tracking_number=?, shipping_fee=?, estimated_delivery=?, label_url=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(tracking, fee ?? 0, est, labelUrl, id).run();
      const found = await loadOrder(db, s.order_id);
      if (found) { found.order.shipping = { ...(found.order.shipping || {}), trackingNumber: tracking, updatedAt: nowIso() }; await saveOrder(db, found.id, found.order); }
      await audit(db, request, g.principal, 'shipment.updated', 'shipment', id, { tracking: s.tracking_number }, { tracking });
      return json({ success: true });
    }
  }
  return null;
}

/** Printable packing / shipping label generated by GLOBABOX (not a carrier label). */
async function labelPage(db: D1Database, s: any) {
  const o = await db.prepare('SELECT data_json FROM orders WHERE id=?').bind(s.order_id).first<{ data_json: string }>();
  const order = o ? JSON.parse(o.data_json) : {};
  const e = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  const items = (order.items || []).map((i: any) => `<li>${e(i.quantity)} × ${e(i.productName || i.productId)}${i.selectedSize ? ' · ' + e(i.selectedSize) : ''}${i.selectedColor ? ' · ' + e(i.selectedColor) : ''}</li>`).join('');
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Étiquette ${e(s.order_ref)}</title><style>
  body{font-family:Arial,sans-serif;margin:0;padding:16px;color:#000}.l{width:100mm;border:2px solid #000;padding:10px}h1{font-size:18px;margin:0 0 6px}
  .ref{font:bold 22px monospace;letter-spacing:1px}.row{border-top:1px solid #000;margin-top:8px;padding-top:6px;font-size:13px}.cod{font-size:20px;font-weight:bold}
  ul{margin:4px 0;padding-left:18px;font-size:12px}@media print{button{display:none}body{padding:0}}</style></head><body>
  <div class="l"><h1>GLOBABOX</h1><div class="ref">${e(s.order_ref)}</div>
  <div class="row"><b>Transporteur :</b> ${e(s.carrier_name)}<br><b>N° de suivi :</b> <span style="font-family:monospace">${e(s.tracking_number || '—')}</span></div>
  <div class="row"><b>Destinataire :</b> ${e(order.fullName)}<br><b>Tél :</b> ${e(order.phoneNumber)}<br><b>Ville :</b> ${e(order.city)}<br><b>Adresse :</b> ${e(order.deliveryAddress)}</div>
  <div class="row"><b>Contenu :</b><ul>${items}</ul></div>
  <div class="row cod">À encaisser : ${Number(s.cod_amount || 0).toFixed(2)} MAD</div>
  ${s.pickup_address ? `<div class="row"><b>Expéditeur :</b> GLOBABOX — ${e(s.pickup_address)}</div>` : ''}</div>
  <p><button onclick="print()">Imprimer</button></p></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'" } });
}

/** Customer-facing shipment info for the tracking page (only real recorded data). */
export async function publicShipment(db: D1Database, orderId: string) {
  try {
    await ensureShippingSchema(db);
    const s = await db.prepare('SELECT s.*, c.name AS carrier_name, c.tracking_url FROM shipments s LEFT JOIN carriers c ON c.id=s.carrier_id WHERE s.order_id=? AND s.active=1 LIMIT 1').bind(orderId).first<any>();
    if (!s) return null;
    const ev = await db.prepare('SELECT at, status, location FROM shipment_events WHERE shipment_id=? ORDER BY id').bind(s.id).all<any>();
    return {
      carrier: s.carrier_name, trackingNumber: s.tracking_number || null, status: s.status,
      trackingUrl: s.tracking_number && s.tracking_url ? String(s.tracking_url).replace('{tracking}', encodeURIComponent(s.tracking_number)) : null,
      estimatedDelivery: s.estimated_delivery || null,
      events: ev.results.map(e => ({ at: e.at, status: e.status, location: e.location || undefined })),
    };
  } catch { return null; }
}
