/**
 * Phase 5 — Customers & CRM (docs/ERP_CRM.md).
 * Customers are derived from real orders (grouped by normalised Moroccan phone number); no fictional profiles.
 * The CRM layer adds tags, notes, a "blocked" flag and automatic segments computed from order history.
 */
import { audit, requirePermission, type StaffEnv } from '../staff';
import { clean, csvResponse, json, newId, once, readJson } from './common';

export const ensureCrmSchema = once([
  `CREATE TABLE IF NOT EXISTS crm_customers (phone TEXT PRIMARY KEY, tags_json TEXT NOT NULL DEFAULT '[]', blocked INTEGER NOT NULL DEFAULT 0, block_reason TEXT NOT NULL DEFAULT '',
    language TEXT NOT NULL DEFAULT '', updated_by TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS crm_notes (id TEXT PRIMARY KEY, phone TEXT NOT NULL, body TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  'CREATE INDEX IF NOT EXISTS idx_crm_notes_phone ON crm_notes(phone, created_at)',
]);

/** 06 12 34 56 78 / +212612345678 / 00212... → 0612345678 */
export const normPhone = (v: unknown) => {
  let d = String(v ?? '').replace(/\D/g, '');
  if (d.startsWith('00212')) d = d.slice(5); else if (d.startsWith('212')) d = d.slice(3);
  if (d.length === 9) d = '0' + d;
  return d;
};
const DELIVERED = new Set(['delivered']);
const RETURNED = new Set(['returned', 'refused']);
const TAG_RE = /^[\p{L}\p{N} _-]{1,30}$/u;
export const SEGMENTS = ['new', 'repeat', 'vip', 'at_risk', 'risky', 'blocked'] as const;

type Agg = { phone: string; name: string; city: string; orders: number; delivered: number; returned: number; cancelled: number; inProgress: number; spent: number;
  first: string; last: string; tags: string[]; blocked: boolean; blockReason: string; notes: number; segments: string[]; returnRate: number | null; avgBasket: number | null; orderIds: string[] };

async function aggregate(db: D1Database) {
  await ensureCrmSchema(db);
  const rows = await db.prepare(`SELECT id, status, total_mad, created_at, json_extract(data_json,'$.phoneNumber') AS phone, json_extract(data_json,'$.fullName') AS name,
      json_extract(data_json,'$.city') AS city, COALESCE(json_extract(data_json,'$.createdAt'), json_extract(data_json,'$.date'), created_at) AS at,
      json_extract(data_json,'$.total') AS total, json_extract(data_json,'$.adminDeletedAt') AS deleted, json_extract(data_json,'$.diagnostic') AS diag FROM orders ORDER BY at`).all<any>();
  const map = new Map<string, Agg>();
  for (const r of rows.results) {
    if (r.deleted || r.diag) continue;
    const phone = normPhone(r.phone); if (phone.length < 9) continue;
    const a = map.get(phone) || { phone, name: '', city: '', orders: 0, delivered: 0, returned: 0, cancelled: 0, inProgress: 0, spent: 0, first: r.at, last: r.at, tags: [], blocked: false, blockReason: '', notes: 0, segments: [], returnRate: null, avgBasket: null, orderIds: [] };
    a.orders++; a.orderIds.push(r.id); a.last = r.at; a.name = r.name || a.name; a.city = r.city || a.city;
    const total = Number(r.total ?? r.total_mad) || 0;
    if (DELIVERED.has(r.status)) { a.delivered++; a.spent += total; } else if (RETURNED.has(r.status)) a.returned++; else if (r.status === 'cancelled') a.cancelled++; else a.inProgress++;
    map.set(phone, a);
  }
  const extra = await db.prepare('SELECT phone, tags_json, blocked, block_reason FROM crm_customers').all<any>();
  const notesOnly = await db.prepare(`SELECT phone, COUNT(*) AS n FROM crm_notes GROUP BY phone`).all<any>();
  const nMap = new Map(notesOnly.results.map((x: any) => [x.phone, x.n]));
  for (const e of extra.results) { const a = map.get(e.phone); if (!a) continue; a.tags = JSON.parse(e.tags_json || '[]'); a.blocked = !!e.blocked; a.blockReason = e.block_reason; }
  const now = Date.now();
  for (const a of map.values()) {
    a.notes = nMap.get(a.phone) || 0; a.spent = Math.round(a.spent * 100) / 100;
    const closed = a.delivered + a.returned;
    a.returnRate = closed ? Math.round((a.returned / closed) * 1000) / 10 : null;
    a.avgBasket = a.delivered ? Math.round((a.spent / a.delivered) * 100) / 100 : null;
    const s: string[] = [];
    if (a.blocked) s.push('blocked');
    if (a.returned >= 2 && (a.returnRate ?? 0) >= 50) s.push('risky');
    if (a.spent >= 2000 || a.delivered >= 4) s.push('vip'); else if (a.delivered >= 2) s.push('repeat');
    if (a.orders === 1) s.push('new');
    const lastMs = Date.parse(/T/.test(a.last) ? a.last : String(a.last).replace(' ', 'T') + 'Z');
    if (a.delivered >= 1 && Number.isFinite(lastMs) && now - lastMs > 90 * 86400_000) s.push('at_risk');
    a.segments = s;
  }
  return [...map.values()];
}

const pub = ({ orderIds, ...a }: Agg) => ({ ...a, orderCount: orderIds.length });

export async function handleCrm(request: Request, env: StaffEnv, url: URL): Promise<Response | null> {
  const path = url.pathname, method = request.method, db = env.DB;
  if (!path.startsWith('/api/admin/crm/')) return null;

  if (path === '/api/admin/crm/customers' && method === 'GET') {
    const g = await requirePermission(request, env, 'crm.view', 'customers.view'); if (!g.ok) return g.response;
    const all = await aggregate(db);
    const q = clean(url.searchParams.get('q'), 80).toLowerCase(), seg = url.searchParams.get('segment') || '', tag = clean(url.searchParams.get('tag'), 30);
    const list = all.filter(a => (!q || `${a.name} ${a.phone} ${a.city}`.toLowerCase().includes(q) || (q.replace(/\D/g, '').length >= 4 && a.phone.includes(normPhone(q).replace(/^0/, ''))))
      && (!seg || a.segments.includes(seg)) && (!tag || a.tags.includes(tag)))
      .sort((x, y) => String(y.last).localeCompare(String(x.last)));
    const count = (s: string) => all.filter(a => a.segments.includes(s)).length;
    const delivered = all.filter(a => a.delivered > 0);
    return json({
      customers: list.slice(0, 1000).map(pub), total: list.length,
      summary: { customers: all.length, buyers: delivered.length, repeatRate: delivered.length ? Math.round(delivered.filter(a => a.delivered >= 2).length / delivered.length * 1000) / 10 : null,
        avgLifetimeValue: delivered.length ? Math.round(delivered.reduce((s, a) => s + a.spent, 0) / delivered.length * 100) / 100 : null,
        segments: Object.fromEntries(SEGMENTS.map(s => [s, count(s)])) },
      tags: [...new Set(all.flatMap(a => a.tags))].sort(),
    });
  }

  if (path === '/api/admin/crm/export' && method === 'GET') {
    const g = await requirePermission(request, env, 'crm.export', 'customers.export'); if (!g.ok) return g.response;
    const all = await aggregate(db);
    await audit(db, request, g.principal, 'crm.exported', 'crm', 'customers', undefined, { count: all.length });
    return csvResponse(`globabox-clients-${new Date().toISOString().slice(0, 10)}.csv`, [['Nom', 'Téléphone', 'Ville', 'Commandes', 'Livrées', 'Retours/refus', 'Annulées', 'Total livré MAD', 'Panier moyen MAD', 'Taux de retour %', 'Première commande', 'Dernière commande', 'Segments', 'Tags', 'Bloqué'],
      ...all.map(a => [a.name, a.phone, a.city, a.orders, a.delivered, a.returned, a.cancelled, a.spent, a.avgBasket ?? '', a.returnRate ?? '', String(a.first).slice(0, 10), String(a.last).slice(0, 10), a.segments.join(' '), a.tags.join(' '), a.blocked ? 'oui' : ''])]);
  }

  // Quick history lookup used during order confirmation (no full customer list needed).
  if (path === '/api/admin/crm/lookup' && method === 'GET') {
    const g = await requirePermission(request, env, 'crm.view', 'customers.view', 'confirmation.view'); if (!g.ok) return g.response;
    const phone = normPhone(url.searchParams.get('phone')); if (phone.length < 9) return json({ error: 'invalid_phone' }, 400);
    const a = (await aggregate(db)).find(x => x.phone === phone);
    return json({ customer: a ? { name: a.name, orders: a.orders, delivered: a.delivered, returned: a.returned, cancelled: a.cancelled, returnRate: a.returnRate, segments: a.segments, blocked: a.blocked, blockReason: a.blockReason, tags: a.tags } : null });
  }

  const m = path.match(/^\/api\/admin\/crm\/customers\/([^/]+)(\/notes)?$/);
  if (!m) return null;
  const phone = normPhone(decodeURIComponent(m[1]));
  if (phone.length < 9) return json({ error: 'invalid_phone' }, 400);

  if (!m[2] && method === 'GET') {
    const g = await requirePermission(request, env, 'crm.view', 'customers.view'); if (!g.ok) return g.response;
    const a = (await aggregate(db)).find(x => x.phone === phone);
    if (!a) return json({ error: 'not_found' }, 404);
    const orders: any[] = [];
    for (let i = 0; i < a.orderIds.length; i += 50) {
      const chunk = a.orderIds.slice(i, i + 50);
      const r = await db.prepare(`SELECT id, status, data_json FROM orders WHERE id IN (${chunk.map(() => '?').join(',')})`).bind(...chunk).all<any>();
      for (const o of r.results) { const d = JSON.parse(o.data_json); orders.push({ id: o.id, reference: d.reference || o.id, status: o.status, total: d.total, createdAt: d.createdAt || d.date, city: d.city, address: d.deliveryAddress, items: (d.items || []).map((it: any) => ({ name: it.productName || it.productId, quantity: it.quantity, size: it.selectedSize, color: it.selectedColor, options: it.options, sku: it.sku })), cancelReason: d.cancelReason }); }
    }
    orders.sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)));
    const notes = await db.prepare('SELECT id, body, author, created_at FROM crm_notes WHERE phone = ? ORDER BY created_at DESC LIMIT 200').bind(phone).all<any>();
    return json({ customer: pub(a), orders, notes: notes.results });
  }

  if (!m[2] && method === 'PUT') {
    const g = await requirePermission(request, env, 'crm.edit'); if (!g.ok) return g.response;
    const b = await readJson(request);
    const before = await db.prepare('SELECT * FROM crm_customers WHERE phone = ?').bind(phone).first<any>();
    const tags = Array.isArray(b?.tags) ? [...new Set((b.tags as unknown[]).map(t => clean(t, 30)).filter(t => TAG_RE.test(t)))].slice(0, 15) : JSON.parse(before?.tags_json || '[]');
    const blocked = b?.blocked === undefined ? (before?.blocked ?? 0) : (b.blocked ? 1 : 0);
    const reason = blocked ? (b?.blockReason === undefined ? (before?.block_reason ?? '') : clean(b.blockReason, 300)) : '';
    if (blocked && !reason) return json({ error: 'block_reason_required' }, 400);
    await ensureCrmSchema(db);
    await db.prepare(`INSERT INTO crm_customers (phone, tags_json, blocked, block_reason, updated_by) VALUES (?,?,?,?,?)
        ON CONFLICT(phone) DO UPDATE SET tags_json = excluded.tags_json, blocked = excluded.blocked, block_reason = excluded.block_reason, updated_by = excluded.updated_by, updated_at = CURRENT_TIMESTAMP`)
      .bind(phone, JSON.stringify(tags), blocked, reason, g.principal.username).run();
    await audit(db, request, g.principal, blocked && !before?.blocked ? 'crm.customer_blocked' : 'crm.customer_updated', 'customer', phone, before, { tags, blocked, reason });
    return json({ ok: true });
  }

  if (m[2] && method === 'POST') {
    const g = await requirePermission(request, env, 'crm.edit'); if (!g.ok) return g.response;
    const body = clean((await readJson(request))?.body, 2000); if (!body) return json({ error: 'note_required' }, 400);
    await ensureCrmSchema(db);
    const id = newId('note');
    await db.prepare('INSERT INTO crm_notes (id, phone, body, author) VALUES (?,?,?,?)').bind(id, phone, body, g.principal.username).run();
    await audit(db, request, g.principal, 'crm.note_added', 'customer', phone);
    return json({ ok: true, id }, 201);
  }
  return null;
}
