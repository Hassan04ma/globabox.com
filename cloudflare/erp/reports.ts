/**
 * Phase 6 — Professional statistics & reporting (docs/ERP_REPORTS.md).
 * All figures are computed from real orders, order events and shipments over a date range (Africa/Casablanca),
 * with the same-length previous period for comparison. No sampling, no invented data.
 */
import { audit, requirePermission, type StaffEnv } from '../staff';
import { csvResponse, isoDate, json } from './common';
import { ensureShippingSchema } from './shipping';

const CONFIRMED_PLUS = new Set(['confirmed', 'processing', 'ready_for_pickup', 'picked_up', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'delivery_failed', 'returned', 'refused', 'exchanged']);
const SHIPPED_PLUS = new Set(['picked_up', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'delivery_failed', 'returned', 'refused', 'exchanged']);
const RETURNED = new Set(['returned', 'refused']);
const r2 = (n: number) => Math.round(n * 100) / 100;
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const TZ = 'Africa/Casablanca';
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const partsFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', hour: '2-digit', hourCycle: 'h23' });
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const parse = (s: string) => new Date(/T|Z/.test(s) ? s : String(s).replace(' ', 'T') + 'Z');

function range(url: URL) {
  const today = dayFmt.format(new Date());
  const to = isoDate(url.searchParams.get('to')) || today;
  const from = isoDate(url.searchParams.get('from')) || dayFmt.format(new Date(Date.now() - 29 * 86400_000));
  const [a, b] = from <= to ? [from, to] : [to, from];
  const len = Math.round((Date.parse(b) - Date.parse(a)) / 86400_000) + 1;
  const prevTo = dayFmt.format(new Date(Date.parse(a) - 86400_000)), prevFrom = dayFmt.format(new Date(Date.parse(a) - len * 86400_000));
  return { from: a, to: b, prevFrom, prevTo, days: len };
}

async function loadOrders(db: D1Database, from: string, to: string) {
  // Small margin on the SQL filter, exact Casablanca-day filter in code.
  const lo = dayFmt.format(new Date(Date.parse(from) - 86400_000)), hi = dayFmt.format(new Date(Date.parse(to) + 86400_000));
  const rows = await db.prepare(`SELECT id, status, total_mad, data_json, created_at FROM orders
      WHERE substr(COALESCE(json_extract(data_json,'$.createdAt'), json_extract(data_json,'$.date'), created_at),1,10) BETWEEN ? AND ?`).bind(lo, hi).all<any>();
  return rows.results.map(r => { const d = JSON.parse(r.data_json); const at = parse(d.createdAt || d.date || r.created_at); return { ...d, id: r.id, status: r.status, at, day: dayFmt.format(at) }; })
    .filter(o => !o.adminDeletedAt && !o.diagnostic && o.day >= from && o.day <= to);
}

function kpis(orders: any[]) {
  const valid = orders.filter(o => o.status !== 'cancelled' || o.cancelReason !== 'duplicate');
  const confirmed = valid.filter(o => CONFIRMED_PLUS.has(o.status)), shipped = valid.filter(o => SHIPPED_PLUS.has(o.status));
  const delivered = valid.filter(o => o.status === 'delivered'), returned = valid.filter(o => RETURNED.has(o.status));
  const revenue = delivered.reduce((s, o) => s + (Number(o.total) || 0), 0);
  return { orders: valid.length, confirmed: confirmed.length, shipped: shipped.length, delivered: delivered.length, returned: returned.length,
    cancelled: valid.filter(o => o.status === 'cancelled').length, revenue: r2(revenue), aov: delivered.length ? r2(revenue / delivered.length) : null,
    confirmationRate: pct(confirmed.length, valid.length), deliveryRate: pct(delivered.length, delivered.length + returned.length), returnRate: pct(returned.length, delivered.length + returned.length),
    pipelineValue: r2(valid.filter(o => CONFIRMED_PLUS.has(o.status) && o.status !== 'delivered' && !RETURNED.has(o.status)).reduce((s, o) => s + (Number(o.total) || 0), 0)) };
}

function group(orders: any[], keyOf: (o: any) => Array<[string, number, number]>) {
  const m = new Map<string, { key: string; orders: number; units: number; delivered: number; returned: number; revenue: number }>();
  for (const o of orders) for (const [key, units, value] of keyOf(o)) {
    const g = m.get(key) || { key, orders: 0, units: 0, delivered: 0, returned: 0, revenue: 0 };
    g.orders++; g.units += units;
    if (o.status === 'delivered') { g.delivered++; g.revenue += value; } else if (RETURNED.has(o.status)) g.returned++;
    m.set(key, g);
  }
  return [...m.values()].map(g => ({ ...g, revenue: r2(g.revenue), deliveryRate: pct(g.delivered, g.delivered + g.returned) })).sort((a, b) => b.revenue - a.revenue || b.orders - a.orders);
}

export async function reportOverview(db: D1Database, from: string, to: string, prevFrom: string, prevTo: string) {
  const [orders, prev] = [await loadOrders(db, from, to), await loadOrders(db, prevFrom, prevTo)];
  const cats = new Map<string, string>();
  const pids = [...new Set(orders.flatMap(o => (o.items || []).map((i: any) => i.productId)).filter(Boolean))];
  for (let i = 0; i < pids.length; i += 50) {
    const chunk = pids.slice(i, i + 50);
    const r = await db.prepare(`SELECT id, category FROM products WHERE id IN (${chunk.map(() => '?').join(',')})`).bind(...chunk).all<any>();
    for (const p of r.results) cats.set(p.id, p.category || '—');
  }
  const lineVal = (i: any) => (Number(i.price) || 0) * (Number(i.quantity) || 0);
  const city = (o: any) => String(o.city || '—').trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|\s)\S/g, (c: string) => c.toUpperCase());
  const byProduct = group(orders, o => (o.items || []).map((i: any) => [`${i.productId}\u0001${i.productName || i.productId}`, Number(i.quantity) || 0, lineVal(i)] as [string, number, number]))
    .map(g => { const [id, name] = g.key.split('\u0001'); return { ...g, key: id, name }; });
  const byCategory = group(orders, o => [...new Map((o.items || []).map((i: any) => [cats.get(i.productId) || '—', 0])).keys()].map(c => [c as string, (o.items || []).filter((i: any) => (cats.get(i.productId) || '—') === c).reduce((s: number, i: any) => s + (Number(i.quantity) || 0), 0),
    (o.items || []).filter((i: any) => (cats.get(i.productId) || '—') === c).reduce((s: number, i: any) => s + lineVal(i), 0)] as [string, number, number]));
  // Variant statistics come from the snapshot stored on each order line, so later product edits never change them.
  const lines = (pick: (i: any) => string | undefined) => group(orders, o => (o.items || []).flatMap((i: any) => { const k = pick(i); return k ? [[k, Number(i.quantity) || 0, lineVal(i)] as [string, number, number]] : []; }));
  const byVariant = lines(i => i.sku ? `${i.sku}\u0001${i.productName || i.productId} — ${[i.selectedColor, i.selectedSize, ...(i.options || []).filter((x: any) => !['couleur', 'taille', 'pointure'].includes(x.attr)).map((x: any) => x.value?.fr)].filter(Boolean).join(' / ')}` : undefined)
    .map(g => { const [sku, name] = g.key.split('\u0001'); return { ...g, key: sku, name }; });
  const byColor = lines(i => i.selectedColor), bySize = lines(i => i.selectedSize);
  const byCity = group(orders, o => [[city(o), 1, Number(o.total) || 0]]);
  // Daily series and timing heatmap
  const daily = new Map<string, { day: string; orders: number; delivered: number; revenue: number }>();
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86400_000) { const d = new Date(t).toISOString().slice(0, 10); daily.set(d, { day: d, orders: 0, delivered: 0, revenue: 0 }); }
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const o of orders) {
    const d = daily.get(o.day); if (d) { d.orders++; if (o.status === 'delivered') { d.delivered++; d.revenue = r2(d.revenue + (Number(o.total) || 0)); } }
    const p = Object.fromEntries(partsFmt.formatToParts(o.at).map(x => [x.type, x.value]));
    const w = WD.indexOf(p.weekday), h = Number(p.hour); if (w >= 0 && h >= 0 && h < 24) heat[w][h]++;
  }
  // Confirmation team performance (status changes recorded in order_events)
  let agents: any[] = [];
  try {
    const ev = await db.prepare(`SELECT actor_name, type, status_to, outcome FROM order_events WHERE substr(at,1,10) BETWEEN ? AND ?`).bind(from, to).all<any>();
    const m = new Map<string, any>();
    for (const e of ev.results) {
      const a = m.get(e.actor_name) || { agent: e.actor_name, calls: 0, confirmed: 0, cancelled: 0, noAnswer: 0 };
      if (e.type === 'call') { a.calls++; if (e.outcome === 'no_answer') a.noAnswer++; }
      if (e.status_to === 'confirmed') a.confirmed++; else if (e.status_to === 'cancelled') a.cancelled++;
      m.set(e.actor_name, a);
    }
    agents = [...m.values()].filter(a => a.calls || a.confirmed || a.cancelled).map(a => ({ ...a, confirmationRate: pct(a.confirmed, a.confirmed + a.cancelled) })).sort((a, b) => b.confirmed - a.confirmed);
  } catch { /* events table not created yet */ }
  // Carrier performance
  await ensureShippingSchema(db);
  const ids = orders.map(o => o.id), carriers = new Map<string, any>();
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const r = await db.prepare(`SELECT s.order_id, s.created_at, s.updated_at, COALESCE(c.name, s.carrier_id) AS carrier FROM shipments s LEFT JOIN carriers c ON c.id = s.carrier_id WHERE s.active = 1 AND s.order_id IN (${chunk.map(() => '?').join(',')})`).bind(...chunk).all<any>();
    for (const s of r.results) {
      const o = orders.find(x => x.id === s.order_id)!;
      const g = carriers.get(s.carrier) || { carrier: s.carrier, shipments: 0, delivered: 0, returned: 0, inProgress: 0, daysSum: 0, daysN: 0 };
      g.shipments++;
      if (o.status === 'delivered') { g.delivered++; const dd = (parse(s.updated_at).getTime() - parse(s.created_at).getTime()) / 86400_000; if (dd >= 0 && dd < 60) { g.daysSum += dd; g.daysN++; } }
      else if (RETURNED.has(o.status)) g.returned++; else g.inProgress++;
      carriers.set(s.carrier, g);
    }
  }
  const carrierRows = [...carriers.values()].map(({ daysSum, daysN, ...g }) => ({ ...g, deliveryRate: pct(g.delivered, g.delivered + g.returned), avgDays: daysN ? Math.round((daysSum / daysN) * 10) / 10 : null }));
  const cancelReasons: Record<string, number> = {};
  for (const o of orders) if (o.status === 'cancelled') cancelReasons[o.cancelReason || 'other'] = (cancelReasons[o.cancelReason || 'other'] || 0) + 1;
  return { range: { from, to, prevFrom, prevTo }, kpis: kpis(orders), previous: kpis(prev), daily: [...daily.values()], heat, byProduct: byProduct.slice(0, 50), byCategory, byVariant: byVariant.slice(0, 100), byColor: byColor.slice(0, 50), bySize: bySize.slice(0, 50), byCity: byCity.slice(0, 50), agents, carriers: carrierRows, cancelReasons };
}

export async function handleReports(request: Request, env: StaffEnv, url: URL): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/admin/reports/')) return null;
  const db = env.DB;
  if (url.pathname === '/api/admin/reports/overview' && request.method === 'GET') {
    const g = await requirePermission(request, env, 'reports.view'); if (!g.ok) return g.response;
    const r = range(url);
    return json(await reportOverview(db, r.from, r.to, r.prevFrom, r.prevTo));
  }
  if (url.pathname === '/api/admin/reports/export' && request.method === 'GET') {
    const g = await requirePermission(request, env, 'reports.export'); if (!g.ok) return g.response;
    const r = range(url), type = url.searchParams.get('type') || 'products';
    const d = await reportOverview(db, r.from, r.to, r.prevFrom, r.prevTo);
    await audit(db, request, g.principal, 'reports.exported', 'reports', type, undefined, { from: r.from, to: r.to });
    const head = ['Commandes', 'Unités', 'Livrées', 'Retours/refus', 'CA livré MAD', 'Taux de livraison %'];
    const row = (x: any) => [x.orders, x.units, x.delivered, x.returned, x.revenue, x.deliveryRate ?? ''];
    if (type === 'cities') return csvResponse(`globabox-villes-${r.from}-${r.to}.csv`, [['Ville', ...head], ...d.byCity.map(x => [x.key, ...row(x)])]);
    if (type === 'categories') return csvResponse(`globabox-categories-${r.from}-${r.to}.csv`, [['Catégorie', ...head], ...d.byCategory.map(x => [x.key, ...row(x)])]);
    if (type === 'variants') return csvResponse(`globabox-variantes-${r.from}-${r.to}.csv`, [['Variante', 'SKU', ...head], ...d.byVariant.map((x: any) => [x.name, x.key, ...row(x)])]);
    if (type === 'colors') return csvResponse(`globabox-couleurs-${r.from}-${r.to}.csv`, [['Couleur', ...head], ...d.byColor.map(x => [x.key, ...row(x)])]);
    if (type === 'sizes') return csvResponse(`globabox-tailles-${r.from}-${r.to}.csv`, [['Taille', ...head], ...d.bySize.map(x => [x.key, ...row(x)])]);
    if (type === 'daily') return csvResponse(`globabox-journalier-${r.from}-${r.to}.csv`, [['Jour', 'Commandes', 'Livrées', 'CA livré MAD'], ...d.daily.map(x => [x.day, x.orders, x.delivered, x.revenue])]);
    return csvResponse(`globabox-produits-${r.from}-${r.to}.csv`, [['Produit', 'Réf.', ...head], ...d.byProduct.map((x: any) => [x.name, x.key, ...row(x)])]);
  }
  return null;
}
