/**
 * Phase 3 — Cash on delivery & finances.
 *
 * Definitions (all amounts MAD, documented in docs/ERP_FINANCE.md):
 * - Delivered revenue = total paid by customers for orders in status "delivered".
 * - Cost of goods = quantity × unit purchase cost, snapshotted on the order item when the order is confirmed
 *   (falls back to the product's current purchase price; items without any cost are counted and reported).
 * - Delivery costs = actual carrier deductions from COD settlements when recorded, otherwise an ESTIMATE
 *   (carrier fee + COD commission %, + return fee for returned parcels). Estimates are labelled as such.
 * - Gross profit = delivered revenue − cost of goods − delivery costs.
 * - Net profit = gross profit − operating expenses (advertising, packaging, salaries...). Stock purchases are
 *   cash-out, not profit (already counted as cost of goods when sold), so they are shown separately.
 * - Outstanding COD = cash collected by carriers for delivered parcels that has not yet been settled to GLOBABOX.
 */
import { audit, requirePermission, type StaffEnv } from '../staff';
import { clean, csvResponse, isoDate, json, money, newId, once, parseCsv, readJson } from './common';
import { ensureShippingSchema } from './shipping';
import { ensureVariantSchema } from '../variants';
import { loadOrderJson, onOrderStatus, saveOrderJson } from './hooks';

export const EXPENSE_CATEGORIES = ['advertising', 'packaging', 'salaries', 'rent', 'software', 'shipping_other', 'fees', 'stock_purchase', 'other'] as const;
const NOT_PROFIT = new Set(['stock_purchase']);
const AD_CHANNELS = ['facebook', 'instagram', 'tiktok', 'google', 'snapchat', 'influencer', 'other'];
const CONFIRMED_PLUS = new Set(['confirmed', 'processing', 'ready_for_pickup', 'picked_up', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'delivery_failed', 'returned', 'refused', 'exchanged']);
const RETURNED = new Set(['returned', 'refused']);

export const ensureFinanceSchema = once([
  `CREATE TABLE IF NOT EXISTS expenses (id TEXT PRIMARY KEY, date TEXT NOT NULL, category TEXT NOT NULL, channel TEXT NOT NULL DEFAULT '', amount REAL NOT NULL,
    description TEXT NOT NULL DEFAULT '', reference TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at TEXT)`,
  'CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date)',
  `CREATE TABLE IF NOT EXISTS cod_settlements (id TEXT PRIMARY KEY, carrier_id TEXT NOT NULL, reference TEXT NOT NULL DEFAULT '', received_at TEXT NOT NULL,
    parcels INTEGER NOT NULL, gross_collected REAL NOT NULL, carrier_fees REAL NOT NULL, net_amount REAL NOT NULL, discrepancies INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  'CREATE INDEX IF NOT EXISTS idx_settlements_date ON cod_settlements(received_at)',
]);

/** Snapshot unit purchase cost on each item when an order is confirmed, so later price edits don't rewrite history. */
onOrderStatus('finance.cost_snapshot', async (db, orderId, _from, to) => {
  if (!CONFIRMED_PLUS.has(to)) return;
  const order = await loadOrderJson(db, orderId);
  if (!order?.items?.length || order.items.every((i: any) => typeof i.unitCost === 'number')) return;
  const costs = await productCosts(db, order.items);
  let changed = false;
  for (const it of order.items) { const c = costOf(costs, it); if (typeof it.unitCost !== 'number' && typeof c === 'number') { it.unitCost = c; changed = true; } }
  if (changed) await saveOrderJson(db, orderId, order);
});

/** Purchase cost of an order line: the variant's own cost, otherwise the product's. */
const costOf = (costs: Map<string, number>, it: any) => costs.get(it.variantId) ?? costs.get(it.productId);
async function productCosts(db: D1Database, items: any[]) {
  const out = new Map<string, number>();
  const variants = [...new Set(items.map(i => i.variantId).filter(Boolean))] as string[];
  if (variants.length) {
    await ensureVariantSchema(db);
    const rows = await db.prepare('SELECT id, cost FROM product_variants WHERE cost IS NOT NULL AND id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(variants)).all<{ id: string; cost: number }>();
    for (const r of rows.results) out.set(r.id, r.cost);
  }
  const unique = [...new Set(items.map(i => i.productId).filter(Boolean))] as string[];
  for (let i = 0; i < unique.length; i += 50) {
    const chunk = unique.slice(i, i + 50);
    const rows = await db.prepare(`SELECT id, json_extract(data_json,'$.purchasePrice') AS cost FROM products WHERE id IN (${chunk.map(() => '?').join(',')})`).bind(...chunk).all<{ id: string; cost: number | null }>();
    for (const r of rows.results) if (typeof r.cost === 'number' && r.cost >= 0) out.set(r.id, r.cost);
  }
  return out;
}

const range = (url: URL) => {
  const today = new Date().toISOString().slice(0, 10);
  const to = isoDate(url.searchParams.get('to')) || today;
  const from = isoDate(url.searchParams.get('from')) || new Date(Date.now() - 29 * 86400_000).toISOString().slice(0, 10);
  return from <= to ? { from, to } : { from: to, to: from };
};
const r2 = (n: number) => Math.round(n * 100) / 100;
const pct = (a: number, b: number) => b > 0 ? Math.round((a / b) * 1000) / 10 : null;

async function ordersInRange(db: D1Database, from: string, to: string) {
  const rows = await db.prepare(`SELECT id, data_json FROM orders
      WHERE substr(COALESCE(json_extract(data_json,'$.createdAt'), json_extract(data_json,'$.date'), created_at),1,10) BETWEEN ? AND ?`).bind(from, to).all<{ id: string; data_json: string }>();
  return rows.results.map(r => ({ id: r.id, ...JSON.parse(r.data_json) })).filter(o => !o.adminDeletedAt && !o.diagnostic);
}

export async function financeSummary(db: D1Database, from: string, to: string) {
  await ensureFinanceSchema(db); await ensureShippingSchema(db);
  const orders = await ordersInRange(db, from, to);
  const costs = await productCosts(db, orders.flatMap(o => o.items || []));
  const ids = orders.map(o => o.id);
  const shipments = new Map<string, any>();
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    if (!chunk.length) break;
    const rows = await db.prepare(`SELECT s.*, c.name AS carrier_name, c.return_fee, c.cod_commission_pct FROM shipments s LEFT JOIN carriers c ON c.id=s.carrier_id
      WHERE s.status!='cancelled' AND s.order_id IN (${chunk.map(() => '?').join(',')})`).bind(...chunk).all<any>();
    for (const s of rows.results) shipments.set(s.order_id, s);
  }
  const t = { orders: 0, cancelled: 0, confirmed: 0, delivered: 0, returned: 0, failed: 0, open: 0,
    grossValue: 0, confirmedValue: 0, deliveredRevenue: 0, cogs: 0, itemsWithoutCost: 0, deliveryActual: 0, deliveryEstimated: 0 };
  const days = new Map<string, { orders: number; value: number; delivered: number }>();
  const products = new Map<string, { name: string; quantity: number; revenue: number; cost: number }>();
  const carriers = new Map<string, { name: string; shipments: number; delivered: number; returned: number; fees: number }>();
  for (const o of orders) {
    const day = String(o.createdAt || o.date || '').slice(0, 10);
    const d = days.get(day) || { orders: 0, value: 0, delivered: 0 }; days.set(day, d);
    const total = Number(o.total) || 0;
    t.orders++; d.orders++;
    if (o.status === 'cancelled') { t.cancelled++; continue; }
    t.grossValue += total; d.value += total;
    if (CONFIRMED_PLUS.has(o.status)) { t.confirmed++; t.confirmedValue += total; }
    else t.open++;
    if (RETURNED.has(o.status)) t.returned++;
    if (o.status === 'delivery_failed') t.failed++;
    const s = shipments.get(o.id);
    if (s) {
      const c = carriers.get(s.carrier_id) || { name: s.carrier_name || s.carrier_id, shipments: 0, delivered: 0, returned: 0, fees: 0 }; carriers.set(s.carrier_id, c);
      c.shipments++;
      const counted = o.status === 'delivered' || RETURNED.has(o.status) || s.status === 'returned';
      if (counted) {
        let fee: number;
        if (s.settled_at && typeof s.carrier_fee === 'number') { fee = s.carrier_fee; t.deliveryActual += fee; }
        else {
          fee = Number(s.shipping_fee) || 0;
          if (o.status === 'delivered') fee += (Number(s.cod_amount) || 0) * (Number(s.cod_commission_pct) || 0) / 100;
          else fee += Number(s.return_fee) || 0;
          t.deliveryEstimated += fee;
        }
        c.fees += fee;
        if (o.status === 'delivered') c.delivered++; else c.returned++;
      }
    }
    if (o.status !== 'delivered') continue;
    t.delivered++; t.deliveredRevenue += total; d.delivered += total;
    for (const it of o.items || []) {
      const q = Number(it.quantity) || 0, unit = typeof it.unitCost === 'number' ? it.unitCost : costOf(costs, it);
      const p = products.get(it.productId) || { name: typeof it.name === 'string' ? it.name : (it.name?.fr || it.productId), quantity: 0, revenue: 0, cost: 0 }; products.set(it.productId, p);
      p.quantity += q; p.revenue += (Number(it.price) || 0) * q;
      if (typeof unit === 'number') { t.cogs += unit * q; p.cost += unit * q; } else t.itemsWithoutCost += q;
    }
  }
  const exp = await db.prepare('SELECT category, channel, SUM(amount) AS total, COUNT(*) AS n FROM expenses WHERE deleted_at IS NULL AND date BETWEEN ? AND ? GROUP BY category, channel').bind(from, to).all<any>();
  const byCategory: Record<string, number> = {}, adByChannel: Record<string, number> = {};
  for (const e of exp.results) { byCategory[e.category] = r2((byCategory[e.category] || 0) + e.total); if (e.category === 'advertising') adByChannel[e.channel || 'other'] = r2((adByChannel[e.channel || 'other'] || 0) + e.total); }
  const operating = Object.entries(byCategory).filter(([k]) => !NOT_PROFIT.has(k)).reduce((a, [, v]) => a + v, 0);
  const ads = byCategory.advertising || 0;
  const delivery = t.deliveryActual + t.deliveryEstimated;
  const grossProfit = t.deliveredRevenue - t.cogs - delivery, netProfit = grossProfit - operating;
  const cod = await codPosition(db);
  const settled = await db.prepare('SELECT COALESCE(SUM(gross_collected),0) AS gross, COALESCE(SUM(carrier_fees),0) AS fees, COALESCE(SUM(net_amount),0) AS net, COUNT(*) AS n FROM cod_settlements WHERE substr(received_at,1,10) BETWEEN ? AND ?').bind(from, to).first<any>();
  return {
    period: { from, to },
    orders: { total: t.orders, open: t.open, confirmed: t.confirmed, cancelled: t.cancelled, delivered: t.delivered, returned: t.returned, deliveryFailed: t.failed,
      confirmationRate: pct(t.confirmed, t.orders - t.open), deliveryRate: pct(t.delivered, t.delivered + t.returned + t.failed), returnRate: pct(t.returned, t.delivered + t.returned) },
    revenue: { gross: r2(t.grossValue), confirmed: r2(t.confirmedValue), delivered: r2(t.deliveredRevenue), averageDeliveredOrder: t.delivered ? r2(t.deliveredRevenue / t.delivered) : null },
    costs: { goods: r2(t.cogs), itemsWithoutCost: t.itemsWithoutCost, delivery: r2(delivery), deliveryActual: r2(t.deliveryActual), deliveryEstimated: r2(t.deliveryEstimated),
      expenses: byCategory, operatingExpenses: r2(operating), stockPurchases: r2(byCategory.stock_purchase || 0) },
    profit: { gross: r2(grossProfit), net: r2(netProfit), grossMarginPct: pct(grossProfit, t.deliveredRevenue), netMarginPct: pct(netProfit, t.deliveredRevenue) },
    advertising: { spend: r2(ads), byChannel: adByChannel, roas: ads > 0 ? r2(t.deliveredRevenue / ads) : null, costPerDeliveredOrder: ads > 0 && t.delivered ? r2(ads / t.delivered) : null },
    cod: { ...cod, settledInPeriod: { settlements: settled?.n || 0, gross: r2(settled?.gross || 0), fees: r2(settled?.fees || 0), net: r2(settled?.net || 0) } },
    daily: [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, v]) => ({ date, orders: v.orders, value: r2(v.value), delivered: r2(v.delivered) })),
    topProducts: [...products.entries()].map(([id, p]) => ({ id, ...p, revenue: r2(p.revenue), cost: r2(p.cost), margin: r2(p.revenue - p.cost) })).sort((a, b) => b.revenue - a.revenue).slice(0, 10),
    carriers: [...carriers.entries()].map(([id, c]) => ({ id, ...c, fees: r2(c.fees) })),
  };
}

/** Delivered parcels whose cash has not been settled yet (all time). */
async function codPosition(db: D1Database) {
  const rows = await db.prepare(`SELECT s.carrier_id, c.name AS carrier_name, COUNT(*) AS parcels, COALESCE(SUM(s.cod_amount),0) AS amount, MIN(s.updated_at) AS oldest
      FROM shipments s LEFT JOIN carriers c ON c.id=s.carrier_id WHERE s.active=1 AND s.status='delivered' AND s.settled_at IS NULL GROUP BY s.carrier_id`).all<any>();
  return { outstanding: r2(rows.results.reduce((a, r) => a + r.amount, 0)), outstandingParcels: rows.results.reduce((a, r) => a + r.parcels, 0),
    byCarrier: rows.results.map(r => ({ carrierId: r.carrier_id, carrier: r.carrier_name || r.carrier_id, parcels: r.parcels, amount: r2(r.amount), oldestDelivery: r.oldest })) };
}

type Line = { shipmentId?: string; trackingNumber?: string; orderRef?: string; collected: number; fee: number };
/** Match settlement lines to delivered, unsettled shipments of one carrier. Nothing is written here. */
async function matchLines(db: D1Database, carrierId: string, lines: Line[]) {
  const matched: any[] = [], problems: any[] = [], seen = new Set<string>();
  for (const [i, l] of lines.entries()) {
    const key = l.shipmentId || l.trackingNumber || l.orderRef;
    const s = key ? await db.prepare(`SELECT * FROM shipments WHERE active=1 AND carrier_id=? AND (id=? OR (tracking_number!='' AND UPPER(tracking_number)=UPPER(?)) OR UPPER(order_ref)=UPPER(?)) LIMIT 1`)
      .bind(carrierId, key, key, key).first<any>() : null;
    const row = { line: i + 1, key: key || '', collected: l.collected, fee: l.fee };
    if (!s) { problems.push({ ...row, problem: 'not_found' }); continue; }
    if (seen.has(s.id)) { problems.push({ ...row, problem: 'duplicate_line' }); continue; }
    if (s.settled_at) { problems.push({ ...row, problem: 'already_settled', orderRef: s.order_ref }); continue; }
    if (s.status !== 'delivered') { problems.push({ ...row, problem: 'not_delivered', status: s.status, orderRef: s.order_ref }); continue; }
    seen.add(s.id);
    matched.push({ ...row, shipmentId: s.id, orderRef: s.order_ref, trackingNumber: s.tracking_number, expected: s.cod_amount, difference: r2(l.collected - s.cod_amount) });
  }
  return { matched, problems, totals: { parcels: matched.length, collected: r2(matched.reduce((a, m) => a + m.collected, 0)), fees: r2(matched.reduce((a, m) => a + m.fee, 0)),
    expected: r2(matched.reduce((a, m) => a + m.expected, 0)), discrepancies: matched.filter(m => Math.abs(m.difference) >= 0.01).length } };
}
/** Column lookup tolerant to carrier headers: exact name first, then any header containing the keyword ("montant_encaisse"). */
const pick = (r: Record<string, string>, keys: string[]) => {
  for (const k of keys) if (r[k] !== undefined && r[k] !== '') return r[k];
  for (const k of keys) { const h = Object.keys(r).find(x => x.split('_').includes(k) && r[x] !== ''); if (h) return r[h]; }
  return '';
};
const num = (s: string) => { const n = Number(String(s).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };

export async function handleFinance(request: Request, env: StaffEnv, url: URL): Promise<Response | null> {
  const path = url.pathname, method = request.method, db = env.DB;
  if (!path.startsWith('/api/admin/finance') && !path.startsWith('/api/admin/expenses') && !path.startsWith('/api/admin/cod')) return null;

  if (path === '/api/admin/finance/summary' && method === 'GET') {
    const g = await requirePermission(request, env, 'finance.view'); if (!g.ok) return g.response;
    const { from, to } = range(url);
    return json(await financeSummary(db, from, to));
  }

  if (path === '/api/admin/finance/export' && method === 'GET') {
    const g = await requirePermission(request, env, 'finance.export'); if (!g.ok) return g.response;
    await ensureFinanceSchema(db); await ensureShippingSchema(db);
    const { from, to } = range(url), type = url.searchParams.get('type');
    await audit(db, request, g.principal, 'finance.exported', 'finance', String(type), undefined, { from, to });
    if (type === 'orders') {
      const orders = await ordersInRange(db, from, to);
      const costs = await productCosts(db, orders.flatMap(o => o.items || []));
      return csvResponse(`globabox-commandes-${from}-${to}.csv`, [['Référence', 'Date', 'Statut', 'Ville', 'Articles', 'Total MAD', 'Coût marchandises MAD', 'Coût manquant'],
        ...orders.map(o => { let c = 0, miss = 0; for (const it of o.items || []) { const u = typeof it.unitCost === 'number' ? it.unitCost : costOf(costs, it); if (typeof u === 'number') c += u * it.quantity; else miss += it.quantity; }
          return [o.reference, String(o.createdAt || o.date || '').slice(0, 10), o.status, o.city, (o.items || []).reduce((a: number, i: any) => a + (Number(i.quantity) || 0), 0), o.total, r2(c), miss]; })]);
    }
    if (type === 'expenses') {
      const rows = await db.prepare('SELECT * FROM expenses WHERE deleted_at IS NULL AND date BETWEEN ? AND ? ORDER BY date').bind(from, to).all<any>();
      return csvResponse(`globabox-depenses-${from}-${to}.csv`, [['Date', 'Catégorie', 'Canal', 'Montant MAD', 'Description', 'Pièce', 'Saisi par'], ...rows.results.map(e => [e.date, e.category, e.channel, e.amount, e.description, e.reference, e.created_by])]);
    }
    if (type === 'settlements') {
      const rows = await db.prepare(`SELECT s.*, c.name AS carrier FROM cod_settlements s LEFT JOIN carriers c ON c.id=s.carrier_id WHERE substr(received_at,1,10) BETWEEN ? AND ? ORDER BY received_at`).bind(from, to).all<any>();
      return csvResponse(`globabox-reglements-cod-${from}-${to}.csv`, [['Date', 'Transporteur', 'Référence', 'Colis', 'Encaissé MAD', 'Frais MAD', 'Net MAD', 'Écarts'], ...rows.results.map(s => [String(s.received_at).slice(0, 10), s.carrier, s.reference, s.parcels, s.gross_collected, s.carrier_fees, s.net_amount, s.discrepancies])]);
    }
    if (type === 'cod_outstanding') {
      const rows = await db.prepare(`SELECT s.order_ref, s.tracking_number, s.cod_amount, s.updated_at, c.name AS carrier FROM shipments s LEFT JOIN carriers c ON c.id=s.carrier_id WHERE s.active=1 AND s.status='delivered' AND s.settled_at IS NULL ORDER BY s.updated_at`).all<any>();
      return csvResponse('globabox-cod-en-attente.csv', [['Commande', 'N° suivi', 'Transporteur', 'Montant MAD', 'Livrée le'], ...rows.results.map(r => [r.order_ref, r.tracking_number, r.carrier, r.cod_amount, String(r.updated_at).slice(0, 10)])]);
    }
    return json({ error: 'unknown_export' }, 400);
  }

  if (path === '/api/admin/expenses' && method === 'GET') {
    const g = await requirePermission(request, env, 'finance.view'); if (!g.ok) return g.response;
    await ensureFinanceSchema(db);
    const { from, to } = range(url);
    const rows = await db.prepare('SELECT * FROM expenses WHERE deleted_at IS NULL AND date BETWEEN ? AND ? ORDER BY date DESC, created_at DESC LIMIT 1000').bind(from, to).all<any>();
    return json({ expenses: rows.results, categories: EXPENSE_CATEGORIES, channels: AD_CHANNELS });
  }
  if (path === '/api/admin/expenses' && method === 'POST') {
    const g = await requirePermission(request, env, 'finance.edit'); if (!g.ok) return g.response;
    await ensureFinanceSchema(db);
    const b = await readJson(request) || {};
    const date = isoDate(b.date), amount = money(b.amount), category = String(b.category || '');
    if (!date || date > new Date(Date.now() + 86400_000).toISOString().slice(0, 10)) return json({ error: 'invalid_date' }, 400);
    if (amount === null || Number.isNaN(amount) || amount <= 0) return json({ error: 'invalid_amount' }, 400);
    if (!(EXPENSE_CATEGORIES as readonly string[]).includes(category)) return json({ error: 'invalid_category' }, 400);
    const channel = category === 'advertising' ? (AD_CHANNELS.includes(b.channel) ? b.channel : 'other') : '';
    const id = newId('exp');
    await db.prepare('INSERT INTO expenses (id,date,category,channel,amount,description,reference,created_by) VALUES (?,?,?,?,?,?,?,?)')
      .bind(id, date, category, channel, amount, clean(b.description, 300), clean(b.reference, 100), g.principal.username).run();
    await audit(db, request, g.principal, 'expense.created', 'expense', id, undefined, { date, category, channel, amount });
    return json({ success: true, expense: await db.prepare('SELECT * FROM expenses WHERE id=?').bind(id).first() }, 201);
  }
  const em = path.match(/^\/api\/admin\/expenses\/(exp_[a-f0-9-]{36})$/);
  if (em && method === 'DELETE') {
    const g = await requirePermission(request, env, 'finance.edit'); if (!g.ok) return g.response;
    await ensureFinanceSchema(db);
    const e = await db.prepare('SELECT * FROM expenses WHERE id=? AND deleted_at IS NULL').bind(em[1]).first<any>();
    if (!e) return json({ error: 'not_found' }, 404);
    await db.prepare('UPDATE expenses SET deleted_at=CURRENT_TIMESTAMP WHERE id=?').bind(e.id).run();
    await audit(db, request, g.principal, 'expense.deleted', 'expense', e.id, { date: e.date, category: e.category, amount: e.amount });
    return json({ success: true });
  }

  if (path === '/api/admin/cod/outstanding' && method === 'GET') {
    const g = await requirePermission(request, env, 'cod.view'); if (!g.ok) return g.response;
    await ensureFinanceSchema(db); await ensureShippingSchema(db);
    const carrier = clean(url.searchParams.get('carrierId'), 60);
    const rows = await db.prepare(`SELECT s.id, s.order_ref, s.tracking_number, s.cod_amount, s.shipping_fee, s.updated_at, s.carrier_id, c.name AS carrier, c.cod_commission_pct
        FROM shipments s LEFT JOIN carriers c ON c.id=s.carrier_id WHERE s.active=1 AND s.status='delivered' AND s.settled_at IS NULL ${carrier ? 'AND s.carrier_id=?' : ''} ORDER BY s.updated_at LIMIT 2000`)
      .bind(...(carrier ? [carrier] : [])).all<any>();
    return json({ ...(await codPosition(db)), parcels: rows.results.map(r => ({ shipmentId: r.id, orderRef: r.order_ref, trackingNumber: r.tracking_number, carrierId: r.carrier_id, carrier: r.carrier,
      codAmount: r.cod_amount, estimatedFee: r2((r.shipping_fee || 0) + (r.cod_amount || 0) * (r.cod_commission_pct || 0) / 100), deliveredAt: r.updated_at })) });
  }
  if (path === '/api/admin/cod/settlements' && method === 'GET') {
    const g = await requirePermission(request, env, 'cod.view'); if (!g.ok) return g.response;
    await ensureFinanceSchema(db); await ensureShippingSchema(db);
    const rows = await db.prepare('SELECT s.*, c.name AS carrier FROM cod_settlements s LEFT JOIN carriers c ON c.id=s.carrier_id ORDER BY received_at DESC, created_at DESC LIMIT 200').all<any>();
    return json({ settlements: rows.results });
  }
  const sm = path.match(/^\/api\/admin\/cod\/settlements\/(cod_[a-f0-9-]{36})$/);
  if (sm && method === 'GET') {
    const g = await requirePermission(request, env, 'cod.view'); if (!g.ok) return g.response;
    await ensureFinanceSchema(db);
    const s = await db.prepare('SELECT * FROM cod_settlements WHERE id=?').bind(sm[1]).first<any>();
    if (!s) return json({ error: 'not_found' }, 404);
    const lines = await db.prepare('SELECT id, order_ref, tracking_number, cod_amount, collected_amount, carrier_fee FROM shipments WHERE settlement_id=? ORDER BY order_ref').bind(s.id).all<any>();
    return json({ settlement: s, lines: lines.results });
  }
  if (path === '/api/admin/cod/import' && method === 'POST') {
    const g = await requirePermission(request, env, 'cod.import'); if (!g.ok) return g.response;
    await ensureFinanceSchema(db); await ensureShippingSchema(db);
    const b = await readJson(request) || {};
    if (typeof b.csv !== 'string' || b.csv.length > 2_000_000) return json({ error: 'csv_required' }, 400);
    const rows = parseCsv(b.csv);
    if (!rows.length) return json({ error: 'csv_empty_or_no_header' }, 400);
    const lines: Line[] = rows.map(r => ({
      trackingNumber: pick(r, ['tracking', 'tracking_number', 'n_suivi', 'numero_suivi', 'code', 'colis', 'code_colis', 'barcode']) || undefined,
      orderRef: pick(r, ['reference', 'ref', 'commande', 'order', 'order_ref']) || undefined,
      collected: num(pick(r, ['collected', 'montant', 'amount', 'encaisse', 'crbt', 'cod', 'prix'])),
      fee: num(pick(r, ['fee', 'fees', 'frais', 'frais_livraison', 'commission']) || '0'),
    }));
    const bad = lines.map((l, i) => ({ l, i })).filter(({ l }) => Number.isNaN(l.collected) || Number.isNaN(l.fee) || l.collected < 0 || l.fee < 0);
    const res = await matchLines(db, clean(b.carrierId, 60), lines.filter((_, i) => !bad.some(x => x.i === i)));
    return json({ preview: true, ...res, invalidRows: bad.map(({ i }) => i + 2) });
  }
  if (path === '/api/admin/cod/settlements' && method === 'POST') {
    const g = await requirePermission(request, env, 'cod.edit'); if (!g.ok) return g.response;
    await ensureFinanceSchema(db); await ensureShippingSchema(db);
    const b = await readJson(request) || {};
    const carrierId = clean(b.carrierId, 60), receivedAt = isoDate(b.receivedAt);
    if (!carrierId || !(await db.prepare('SELECT 1 FROM carriers WHERE id=?').bind(carrierId).first())) return json({ error: 'carrier_not_found' }, 400);
    if (!receivedAt) return json({ error: 'invalid_date' }, 400);
    if (!Array.isArray(b.lines) || !b.lines.length || b.lines.length > 2000) return json({ error: 'lines_required' }, 400);
    const lines: Line[] = [];
    for (const l of b.lines) {
      const collected = money(l?.collected), fee = money(l?.fee ?? 0);
      if (collected === null || Number.isNaN(collected) || fee === null || Number.isNaN(fee)) return json({ error: 'invalid_amount' }, 400);
      lines.push({ shipmentId: clean(l.shipmentId, 60) || undefined, trackingNumber: clean(l.trackingNumber, 100) || undefined, orderRef: clean(l.orderRef, 40) || undefined, collected, fee });
    }
    const res = await matchLines(db, carrierId, lines);
    // All-or-nothing: a settlement is only recorded when every line matches a delivered, unsettled parcel.
    if (res.problems.length) return json({ error: 'unmatched_lines', ...res }, 409);
    const id = newId('cod');
    const stmts = [db.prepare('INSERT INTO cod_settlements (id,carrier_id,reference,received_at,parcels,gross_collected,carrier_fees,net_amount,discrepancies,notes,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, carrierId, clean(b.reference, 100), receivedAt, res.totals.parcels, res.totals.collected, res.totals.fees, r2(res.totals.collected - res.totals.fees), res.totals.discrepancies, clean(b.notes, 500), g.principal.username),
      ...res.matched.map(m => db.prepare('UPDATE shipments SET collected_amount=?, carrier_fee=?, settlement_id=?, settled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=? AND settled_at IS NULL')
        .bind(m.collected, m.fee, id, m.shipmentId))];
    const results = await db.batch(stmts);
    if (results.slice(1).some(r => r.meta?.changes !== 1)) {
      // Concurrent settlement of the same parcel: undo this one.
      await db.batch([db.prepare('UPDATE shipments SET collected_amount=NULL, carrier_fee=NULL, settlement_id=NULL, settled_at=NULL WHERE settlement_id=?').bind(id), db.prepare('DELETE FROM cod_settlements WHERE id=?').bind(id)]);
      return json({ error: 'concurrent_settlement' }, 409);
    }
    await audit(db, request, g.principal, 'cod.settlement_created', 'cod_settlement', id, undefined, { carrierId, receivedAt, ...res.totals });
    return json({ success: true, id, ...res.totals, net: r2(res.totals.collected - res.totals.fees) }, 201);
  }
  return null;
}
