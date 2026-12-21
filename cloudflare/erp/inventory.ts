/**
 * Phase 4 — Inventory & suppliers (docs/ERP_INVENTORY.md).
 *
 * - Stock is tracked per product only once "tracking" is enabled for it (existing products are untouched until then).
 * - available = on_hand − reserved. Confirmed orders reserve; handing the parcel to the carrier consumes stock;
 *   cancellations release; returned/refused parcels come back to stock. Each step runs once per order (order_stock table),
 *   whatever path changes the status, and every change writes an immutable stock_movements row.
 * - Optional storefront sync: when enabled for a product, its public stock status follows the available quantity.
 * - Purchase orders to suppliers; receiving them increases stock and can record the stock-purchase expense.
 */
import { audit, requirePermission, type Principal, type StaffEnv } from '../staff';
import { clean, csvResponse, json, money, newId, nowIso, once, readJson } from './common';
import { onOrderStatus } from './hooks';
import { ensureFinanceSchema } from './finance';

const RESERVE = new Set(['confirmed', 'processing', 'ready_for_pickup']);
const OUT = new Set(['picked_up', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'delivery_failed']);
const BACK = new Set(['returned', 'refused']);
const RELEASE = new Set(['cancelled', 'pending', 'assigned', 'awaiting_confirmation', 'no_answer', 'callback_scheduled']);
const ADJUST_REASONS = ['count', 'damaged', 'lost', 'gift', 'found', 'initial', 'other'] as const;
const PO_STATUSES = ['draft', 'ordered', 'partially_received', 'received', 'cancelled'] as const;

export const ensureInventorySchema = once([
  `CREATE TABLE IF NOT EXISTS suppliers (id TEXT PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '', website TEXT NOT NULL DEFAULT '', lead_days INTEGER NOT NULL DEFAULT 0, notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS inventory_items (product_id TEXT PRIMARY KEY, on_hand INTEGER NOT NULL DEFAULT 0, reserved INTEGER NOT NULL DEFAULT 0,
    reorder_level INTEGER NOT NULL DEFAULT 2, location TEXT NOT NULL DEFAULT '', supplier_id TEXT, sync_storefront INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS stock_movements (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, type TEXT NOT NULL, quantity INTEGER NOT NULL,
    on_hand_after INTEGER NOT NULL, reserved_after INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT '', reference TEXT NOT NULL DEFAULT '', order_id TEXT, po_id TEXT,
    note TEXT NOT NULL DEFAULT '', actor TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  'CREATE INDEX IF NOT EXISTS idx_movements_product ON stock_movements(product_id, created_at)',
  `CREATE TABLE IF NOT EXISTS order_stock (order_id TEXT PRIMARY KEY, state TEXT NOT NULL, lines_json TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS purchase_orders (id TEXT PRIMARY KEY, reference TEXT NOT NULL, supplier_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft',
    items_json TEXT NOT NULL, total REAL NOT NULL DEFAULT 0, expected_date TEXT, notes TEXT NOT NULL DEFAULT '', expense_id TEXT, created_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, received_at TEXT)`,
]);

type Line = { productId: string; quantity: number };
const int = (v: unknown, min = 0, max = 1_000_000) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };

/** Applies one stock change atomically and records the movement. dOnHand/dReserved are signed deltas. */
async function move(db: D1Database, productId: string, type: string, dOnHand: number, dReserved: number, meta: { reason?: string; reference?: string; orderId?: string; poId?: string; note?: string; actor: string }) {
  const row = await db.prepare(`UPDATE inventory_items SET on_hand = MAX(0, on_hand + ?), reserved = MAX(0, reserved + ?), updated_at = CURRENT_TIMESTAMP
      WHERE product_id = ? RETURNING on_hand, reserved, reorder_level, sync_storefront`).bind(dOnHand, dReserved, productId).first<any>();
  if (!row) return null; // not tracked
  await db.prepare(`INSERT INTO stock_movements (id, product_id, type, quantity, on_hand_after, reserved_after, reason, reference, order_id, po_id, note, actor) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(newId('mv'), productId, type, dOnHand || dReserved, row.on_hand, row.reserved, meta.reason || '', meta.reference || '', meta.orderId || null, meta.poId || null, meta.note || '', meta.actor).run();
  if (row.sync_storefront) await syncStorefront(db, productId, row.on_hand - row.reserved, row.reorder_level);
  return row;
}

/** Keeps the public stock status in line with the available quantity (only for products with sync enabled). */
async function syncStorefront(db: D1Database, productId: string, available: number, reorder: number) {
  const status = available <= 0 ? 'out_of_stock' : available <= reorder ? 'limited' : 'in_stock';
  await db.prepare(`UPDATE products SET data_json = json_set(data_json, '$.stockStatus', ?, '$.inStock', json(?)), updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND COALESCE(json_extract(data_json, '$.stockStatus'), '') <> ?`).bind(status, available > 0 ? 'true' : 'false', productId, status).run();
}

/** Order lifecycle → stock. Idempotent per order thanks to order_stock.state (none → reserved → out → returned / released). */
onOrderStatus('inventory.stock', async (db, orderId, _from, to, actor) => {
  if (!RESERVE.has(to) && !OUT.has(to) && !BACK.has(to) && !RELEASE.has(to)) return;
  await ensureInventorySchema(db);
  const current = await db.prepare('SELECT state, lines_json FROM order_stock WHERE order_id = ?').bind(orderId).first<{ state: string; lines_json: string }>();
  const state = current?.state || 'none';
  let lines: Line[] = current ? JSON.parse(current.lines_json) : [];
  if (!current) {
    const o = await db.prepare('SELECT data_json FROM orders WHERE id = ?').bind(orderId).first<{ data_json: string }>();
    const items = o ? (JSON.parse(o.data_json).items || []) : [];
    const agg = new Map<string, number>();
    for (const it of items) { const q = int(it.quantity, 1, 1000); if (it.productId && q) agg.set(it.productId, (agg.get(it.productId) || 0) + q); }
    if (!agg.size) return;
    const ids = [...agg.keys()];
    const tracked = await db.prepare(`SELECT product_id FROM inventory_items WHERE product_id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<{ product_id: string }>();
    lines = tracked.results.map(r => ({ productId: r.product_id, quantity: agg.get(r.product_id)! }));
    if (!lines.length) return; // no tracked product in this order
  }
  let next = state; const meta = { orderId, actor: actor.username, reference: orderId };
  const each = async (type: string, dOn: number, dRes: number) => { for (const l of lines) await move(db, l.productId, type, dOn * l.quantity, dRes * l.quantity, meta); };
  if (RESERVE.has(to) && (state === 'none' || state === 'released')) { await each('reserve', 0, 1); next = 'reserved'; }
  else if (OUT.has(to) && (state === 'none' || state === 'released' || state === 'reserved')) { await each('ship_out', -1, state === 'reserved' ? -1 : 0); next = 'out'; }
  else if (BACK.has(to) && state === 'out') { await each('return_in', 1, 0); next = 'returned'; }
  else if ((BACK.has(to) || RELEASE.has(to)) && state === 'reserved') { await each('release', 0, -1); next = 'released'; }
  if (next === state) return;
  await db.prepare(`INSERT INTO order_stock (order_id, state, lines_json) VALUES (?,?,?) ON CONFLICT(order_id) DO UPDATE SET state = excluded.state, updated_at = CURRENT_TIMESTAMP`)
    .bind(orderId, next, JSON.stringify(lines)).run();
});

async function inventoryList(db: D1Database) {
  const rows = await db.prepare(`SELECT p.id, p.name_fr, p.image_url, p.active, p.supplier AS supplier_text, json_extract(p.data_json,'$.sku') AS sku,
      json_extract(p.data_json,'$.purchasePrice') AS cost, p.price_mad AS price, json_extract(p.data_json,'$.stockStatus') AS stock_status,
      i.product_id AS tracked, i.on_hand, i.reserved, i.reorder_level, i.location, i.supplier_id, i.sync_storefront, i.updated_at, s.name AS supplier_name
    FROM products p LEFT JOIN inventory_items i ON i.product_id = p.id LEFT JOIN suppliers s ON s.id = i.supplier_id
    WHERE COALESCE(json_extract(p.data_json,'$.adminDeletedAt'),'') = '' ORDER BY p.name_fr`).all<any>();
  const items = rows.results.map(r => {
    const tracked = !!r.tracked, available = tracked ? r.on_hand - r.reserved : null;
    return { productId: r.id, name: r.name_fr, image: r.image_url, active: !!r.active, sku: r.sku || '', price: r.price, cost: typeof r.cost === 'number' ? r.cost : null,
      stockStatus: r.stock_status || 'in_stock', tracked, onHand: r.on_hand ?? null, reserved: r.reserved ?? null, available, reorderLevel: r.reorder_level ?? null,
      location: r.location || '', supplierId: r.supplier_id || null, supplierName: r.supplier_name || r.supplier_text || '', syncStorefront: !!r.sync_storefront, updatedAt: r.updated_at || null,
      alert: !tracked ? null : available! <= 0 ? 'out' : available! <= r.reorder_level ? 'low' : null };
  });
  const t = items.filter(i => i.tracked);
  return { items, summary: { products: items.length, tracked: t.length, units: t.reduce((a, i) => a + (i.onHand || 0), 0), reserved: t.reduce((a, i) => a + (i.reserved || 0), 0),
    stockValue: Math.round(t.reduce((a, i) => a + (i.onHand || 0) * (i.cost || 0), 0) * 100) / 100, missingCost: t.filter(i => i.cost === null).length,
    low: t.filter(i => i.alert === 'low').length, out: t.filter(i => i.alert === 'out').length } };
}

const supplierIn = (b: any) => ({ name: clean(b?.name, 120), contact: clean(b?.contact, 120), phone: clean(b?.phone, 40), email: clean(b?.email, 160), city: clean(b?.city, 80),
  website: /^https?:\/\//i.test(clean(b?.website, 300)) ? clean(b?.website, 300) : '', leadDays: int(b?.leadDays, 0, 365) ?? 0, notes: clean(b?.notes, 2000) });
const poOut = (r: any) => ({ id: r.id, reference: r.reference, supplierId: r.supplier_id, supplierName: r.supplier_name || '', status: r.status, items: JSON.parse(r.items_json), total: r.total,
  expectedDate: r.expected_date, notes: r.notes, expenseId: r.expense_id, createdBy: r.created_by, createdAt: r.created_at, receivedAt: r.received_at });

async function poItems(db: D1Database, raw: unknown) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 100) return null;
  const out: Array<{ productId: string; name: string; quantity: number; unitCost: number; received: number }> = [];
  for (const it of raw as any[]) {
    const q = int(it?.quantity, 1, 100000), c = money(it?.unitCost, 1_000_000), id = clean(it?.productId, 120);
    if (!q || c === null || Number.isNaN(c) || !id) return null;
    const p = await db.prepare('SELECT name_fr FROM products WHERE id = ?').bind(id).first<{ name_fr: string }>();
    if (!p) return null;
    out.push({ productId: id, name: p.name_fr, quantity: q, unitCost: c, received: 0 });
  }
  return out;
}

export async function handleInventory(request: Request, env: StaffEnv, url: URL): Promise<Response | null> {
  const path = url.pathname, method = request.method, db = env.DB;
  if (!/^\/api\/admin\/(inventory|suppliers|purchase-orders)(\/|$)/.test(path)) return null;
  await ensureInventorySchema(db);
  const seg = path.split('/').slice(3); // ['inventory', id?, action?]

  // ---------- Inventory ----------
  if (seg[0] === 'inventory') {
    if (seg.length === 1 && method === 'GET') { const g = await requirePermission(request, env, 'inventory.view'); if (!g.ok) return g.response; return json(await inventoryList(db)); }
    if (seg[1] === 'movements' && method === 'GET') {
      const g = await requirePermission(request, env, 'inventory.view'); if (!g.ok) return g.response;
      const pid = clean(url.searchParams.get('productId'), 120), limit = int(url.searchParams.get('limit'), 1, 500) || 100;
      const rows = await db.prepare(`SELECT m.*, p.name_fr AS name FROM stock_movements m LEFT JOIN products p ON p.id = m.product_id ${pid ? 'WHERE m.product_id = ?' : ''} ORDER BY m.created_at DESC, m.rowid DESC LIMIT ?`)
        .bind(...(pid ? [pid, limit] : [limit])).all<any>();
      return json({ movements: rows.results });
    }
    if (seg[1] === 'export' && method === 'GET') {
      const g = await requirePermission(request, env, 'inventory.view'); if (!g.ok) return g.response;
      const { items } = await inventoryList(db);
      await audit(db, request, g.principal, 'inventory.exported', 'inventory', 'all');
      return csvResponse(`globabox-stock-${new Date().toISOString().slice(0, 10)}.csv`, [['Produit', 'Réf. produit', 'SKU', 'Suivi', 'En stock', 'Réservé', 'Disponible', 'Seuil', 'Emplacement', 'Fournisseur', 'Coût unitaire MAD', 'Valeur MAD'],
        ...items.map(i => [i.name, i.productId, i.sku, i.tracked ? 'oui' : 'non', i.onHand ?? '', i.reserved ?? '', i.available ?? '', i.reorderLevel ?? '', i.location, i.supplierName, i.cost ?? '', i.tracked && i.cost !== null ? Math.round((i.onHand || 0) * i.cost * 100) / 100 : ''])]);
    }
    const pid = decodeURIComponent(seg[1] || '');
    if (pid && seg.length === 2 && method === 'PUT') {
      const g = await requirePermission(request, env, 'inventory.edit'); if (!g.ok) return g.response;
      const b = await readJson(request);
      if (!await db.prepare('SELECT id FROM products WHERE id = ?').bind(pid).first()) return json({ error: 'product_not_found' }, 404);
      const before = await db.prepare('SELECT * FROM inventory_items WHERE product_id = ?').bind(pid).first<any>();
      if (b?.tracked === false) {
        if (before && (before.on_hand > 0 || before.reserved > 0)) return json({ error: 'stock_not_empty' }, 409);
        await db.prepare('DELETE FROM inventory_items WHERE product_id = ?').bind(pid).run();
        await audit(db, request, g.principal, 'inventory.untracked', 'product', pid, before);
        return json({ ok: true });
      }
      const reorder = b?.reorderLevel === undefined ? (before?.reorder_level ?? 2) : int(b.reorderLevel, 0, 100000);
      if (reorder === null) return json({ error: 'invalid_reorder_level' }, 400);
      const supplierId = b?.supplierId === undefined ? (before?.supplier_id ?? null) : (clean(b.supplierId, 120) || null);
      if (supplierId && !await db.prepare('SELECT id FROM suppliers WHERE id = ? AND deleted_at IS NULL').bind(supplierId).first()) return json({ error: 'supplier_not_found' }, 400);
      const location = b?.location === undefined ? (before?.location ?? '') : clean(b.location, 80);
      const sync = b?.syncStorefront === undefined ? (before?.sync_storefront ?? 0) : (b.syncStorefront ? 1 : 0);
      await db.prepare(`INSERT INTO inventory_items (product_id, reorder_level, location, supplier_id, sync_storefront) VALUES (?,?,?,?,?)
          ON CONFLICT(product_id) DO UPDATE SET reorder_level = excluded.reorder_level, location = excluded.location, supplier_id = excluded.supplier_id, sync_storefront = excluded.sync_storefront, updated_at = CURRENT_TIMESTAMP`)
        .bind(pid, reorder, location, supplierId, sync).run();
      if (typeof b?.sku === 'string') await db.prepare(`UPDATE products SET data_json = json_set(data_json, '$.sku', ?) WHERE id = ?`).bind(clean(b.sku, 60), pid).run();
      const after = await db.prepare('SELECT * FROM inventory_items WHERE product_id = ?').bind(pid).first<any>();
      if (after.sync_storefront) await syncStorefront(db, pid, after.on_hand - after.reserved, after.reorder_level);
      await audit(db, request, g.principal, before ? 'inventory.updated' : 'inventory.tracked', 'product', pid, before, after);
      return json({ ok: true, item: after });
    }
    if (pid && seg[2] === 'adjust' && method === 'POST') {
      const g = await requirePermission(request, env, 'inventory.adjust'); if (!g.ok) return g.response;
      const b = await readJson(request);
      const item = await db.prepare('SELECT * FROM inventory_items WHERE product_id = ?').bind(pid).first<any>();
      if (!item) return json({ error: 'not_tracked' }, 409);
      const mode = b?.mode, q = int(b?.quantity, 0, 1_000_000), reason = ADJUST_REASONS.includes(b?.reason) ? b.reason : 'other';
      if (!['add', 'remove', 'set'].includes(mode) || q === null || (mode !== 'set' && q === 0)) return json({ error: 'invalid_adjustment' }, 400);
      const delta = mode === 'add' ? q : mode === 'remove' ? -q : q - item.on_hand;
      if (item.on_hand + delta < 0) return json({ error: 'insufficient_stock' }, 409);
      if (delta === 0) return json({ ok: true, item });
      const note = clean(b?.note, 500);
      if (reason === 'other' && !note) return json({ error: 'note_required' }, 400);
      const row = await move(db, pid, 'adjustment', delta, 0, { reason, note, actor: g.principal.username });
      await audit(db, request, g.principal, 'inventory.adjusted', 'product', pid, { onHand: item.on_hand }, { onHand: row.on_hand, delta, reason, note });
      return json({ ok: true, item: row, warning: row.on_hand < row.reserved ? 'below_reserved' : null });
    }
    return null;
  }

  // ---------- Suppliers ----------
  if (seg[0] === 'suppliers') {
    if (seg.length === 1 && method === 'GET') {
      const g = await requirePermission(request, env, 'suppliers.view'); if (!g.ok) return g.response;
      const rows = await db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM inventory_items i WHERE i.supplier_id = s.id) AS products,
          (SELECT COUNT(*) FROM purchase_orders o WHERE o.supplier_id = s.id AND o.status IN ('ordered','partially_received')) AS open_orders,
          (SELECT COALESCE(SUM(total),0) FROM purchase_orders o WHERE o.supplier_id = s.id AND o.status <> 'cancelled') AS purchased
        FROM suppliers s WHERE s.deleted_at IS NULL ORDER BY s.name`).all<any>();
      return json({ suppliers: rows.results });
    }
    if (seg.length === 1 && method === 'POST') {
      const g = await requirePermission(request, env, 'suppliers.create'); if (!g.ok) return g.response;
      const s = supplierIn(await readJson(request)); if (!s.name) return json({ error: 'name_required' }, 400);
      const id = newId('sup');
      await db.prepare('INSERT INTO suppliers (id, name, contact, phone, email, city, website, lead_days, notes) VALUES (?,?,?,?,?,?,?,?,?)').bind(id, s.name, s.contact, s.phone, s.email, s.city, s.website, s.leadDays, s.notes).run();
      await audit(db, request, g.principal, 'supplier.created', 'supplier', id, undefined, s);
      return json({ ok: true, id }, 201);
    }
    const id = decodeURIComponent(seg[1] || '');
    const before = id ? await db.prepare('SELECT * FROM suppliers WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>() : null;
    if (id && seg.length === 2 && (method === 'PUT' || method === 'DELETE')) {
      const g = await requirePermission(request, env, method === 'PUT' ? 'suppliers.edit' : 'suppliers.delete'); if (!g.ok) return g.response;
      if (!before) return json({ error: 'not_found' }, 404);
      if (method === 'DELETE') {
        await db.prepare('UPDATE suppliers SET deleted_at = ? WHERE id = ?').bind(nowIso(), id).run();
        await db.prepare('UPDATE inventory_items SET supplier_id = NULL WHERE supplier_id = ?').bind(id).run();
        await audit(db, request, g.principal, 'supplier.deleted', 'supplier', id, before);
        return json({ ok: true });
      }
      const s = supplierIn(await readJson(request)); if (!s.name) return json({ error: 'name_required' }, 400);
      await db.prepare('UPDATE suppliers SET name=?, contact=?, phone=?, email=?, city=?, website=?, lead_days=?, notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(s.name, s.contact, s.phone, s.email, s.city, s.website, s.leadDays, s.notes, id).run();
      await audit(db, request, g.principal, 'supplier.updated', 'supplier', id, before, s);
      return json({ ok: true });
    }
    return null;
  }

  // ---------- Purchase orders ----------
  if (seg.length === 1 && method === 'GET') {
    const g = await requirePermission(request, env, 'suppliers.view', 'inventory.adjust'); if (!g.ok) return g.response;
    const rows = await db.prepare(`SELECT o.*, s.name AS supplier_name FROM purchase_orders o LEFT JOIN suppliers s ON s.id = o.supplier_id ORDER BY o.created_at DESC LIMIT 300`).all<any>();
    return json({ purchaseOrders: rows.results.map(poOut) });
  }
  if (seg.length === 1 && method === 'POST') {
    const g = await requirePermission(request, env, 'suppliers.create'); if (!g.ok) return g.response;
    const b = await readJson(request);
    const supplierId = clean(b?.supplierId, 120);
    if (!await db.prepare('SELECT id FROM suppliers WHERE id = ? AND deleted_at IS NULL').bind(supplierId).first()) return json({ error: 'supplier_not_found' }, 400);
    const items = await poItems(db, b?.items); if (!items) return json({ error: 'invalid_items' }, 400);
    const status = b?.status === 'ordered' ? 'ordered' : 'draft';
    const n = ((await db.prepare('SELECT COUNT(*) AS n FROM purchase_orders').first<{ n: number }>())?.n || 0) + 1;
    const id = newId('po'), reference = `BC-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`;
    const total = Math.round(items.reduce((a, i) => a + i.quantity * i.unitCost, 0) * 100) / 100;
    const expected = /^\d{4}-\d{2}-\d{2}$/.test(b?.expectedDate || '') ? b.expectedDate : null;
    await db.prepare('INSERT INTO purchase_orders (id, reference, supplier_id, status, items_json, total, expected_date, notes, created_by) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id, reference, supplierId, status, JSON.stringify(items), total, expected, clean(b?.notes, 2000), g.principal.username).run();
    await audit(db, request, g.principal, 'purchase_order.created', 'purchase_order', id, undefined, { reference, total, status });
    return json({ ok: true, id, reference }, 201);
  }
  const poId = decodeURIComponent(seg[1] || '');
  const po = poId ? await db.prepare('SELECT * FROM purchase_orders WHERE id = ?').bind(poId).first<any>() : null;
  if (poId && seg.length === 2 && method === 'PUT') {
    const g = await requirePermission(request, env, 'suppliers.edit'); if (!g.ok) return g.response;
    if (!po) return json({ error: 'not_found' }, 404);
    const b = await readJson(request);
    const status = PO_STATUSES.includes(b?.status) ? b.status : po.status;
    if (['received', 'cancelled'].includes(po.status) && status !== po.status) return json({ error: 'purchase_order_closed' }, 409);
    if (['received', 'partially_received'].includes(status) && status !== po.status) return json({ error: 'use_receive' }, 400);
    let items = JSON.parse(po.items_json), total = po.total;
    if (b?.items !== undefined) {
      if (po.status !== 'draft') return json({ error: 'only_draft_editable' }, 409);
      items = await poItems(db, b.items); if (!items) return json({ error: 'invalid_items' }, 400);
      total = Math.round(items.reduce((a: number, i: any) => a + i.quantity * i.unitCost, 0) * 100) / 100;
    }
    const expected = b?.expectedDate === undefined ? po.expected_date : (/^\d{4}-\d{2}-\d{2}$/.test(b.expectedDate || '') ? b.expectedDate : null);
    await db.prepare('UPDATE purchase_orders SET status=?, items_json=?, total=?, expected_date=?, notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
      .bind(status, JSON.stringify(items), total, expected, b?.notes === undefined ? po.notes : clean(b.notes, 2000), poId).run();
    await audit(db, request, g.principal, 'purchase_order.updated', 'purchase_order', poId, { status: po.status, total: po.total }, { status, total });
    return json({ ok: true });
  }
  if (poId && seg[2] === 'receive' && method === 'POST') {
    const g = await requirePermission(request, env, 'inventory.adjust'); if (!g.ok) return g.response;
    if (!po) return json({ error: 'not_found' }, 404);
    if (!['ordered', 'partially_received', 'draft'].includes(po.status)) return json({ error: 'purchase_order_closed' }, 409);
    const b = await readJson(request);
    const items = JSON.parse(po.items_json) as Array<{ productId: string; quantity: number; unitCost: number; received: number; name: string }>;
    const wanted = Array.isArray(b?.lines) ? b.lines : items.map(i => ({ productId: i.productId, quantity: i.quantity - i.received }));
    let received = 0, value = 0;
    for (const l of wanted) {
      const it = items.find(i => i.productId === l?.productId), q = int(l?.quantity, 0, 100000);
      if (!it || q === null || q > it.quantity - it.received) return json({ error: 'invalid_receipt', productId: l?.productId }, 400);
      if (!q) continue;
      // Receiving a product starts tracking it if needed (stock begins at 0, then the receipt is added).
      await db.prepare('INSERT OR IGNORE INTO inventory_items (product_id, supplier_id) VALUES (?, ?)').bind(it.productId, po.supplier_id).run();
      await move(db, it.productId, 'purchase_receipt', q, 0, { reference: po.reference, poId, actor: g.principal.username });
      it.received += q; received += q; value += q * it.unitCost;
    }
    if (!received) return json({ error: 'nothing_to_receive' }, 400);
    const status = items.every(i => i.received >= i.quantity) ? 'received' : 'partially_received';
    let expenseId = po.expense_id as string | null;
    if (b?.recordExpense && g.principal.permissions.has('finance.edit')) {
      await ensureFinanceSchema(db);
      expenseId = newId('exp');
      await db.prepare('INSERT INTO expenses (id, date, category, amount, description, reference, created_by) VALUES (?,?,?,?,?,?,?)')
        .bind(expenseId, new Date().toISOString().slice(0, 10), 'stock_purchase', Math.round(value * 100) / 100, `Réception ${po.reference}`, po.reference, g.principal.username).run();
    }
    await db.prepare('UPDATE purchase_orders SET status=?, items_json=?, expense_id=?, received_at=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
      .bind(status, JSON.stringify(items), expenseId, status === 'received' ? nowIso() : po.received_at, poId).run();
    await audit(db, request, g.principal, 'purchase_order.received', 'purchase_order', poId, { status: po.status }, { status, received, value: Math.round(value * 100) / 100, expenseId });
    return json({ ok: true, status, received, expenseId });
  }
  return null;
}

export type { Principal };
