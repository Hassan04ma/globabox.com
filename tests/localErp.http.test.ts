import assert from 'node:assert/strict';

// ERP modules test against Wrangler dev + LOCAL D1. Never point at production.
const base = process.env.GB_TEST_BASE_URL;
if (!base || !/^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(base)) throw new Error('GB_TEST_BASE_URL must be localhost');
let ip = 20;
const f = (path: string, init: RequestInit = {}) => fetch(base + path, { ...init, headers: { 'cf-connecting-ip': `198.51.${100 + Math.floor(ip / 250)}.${ip++ % 250}`, ...(init.headers || {}) } });
const login = async (username: string, password: string) => {
  const r = await f('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify({ username, password }) });
  return { status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0] || '', body: await r.json() as any };
};
const as = (cookie: string) => ({
  get: (p: string) => f(p, { headers: { Cookie: cookie } }),
  json: async (p: string) => { const r = await f(p, { headers: { Cookie: cookie } }); assert.equal(r.status, 200, `GET ${p} -> ${r.status}`); return r.json() as Promise<any>; },
  send: (p: string, method: string, body?: unknown) => f(p, { method, headers: { Cookie: cookie, 'Content-Type': 'application/json', Origin: base }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
});
const O = as((await login('ci_test_admin', 'CI_Only_Not_A_Real_Password_2026')).cookie);
const staff = async (username: string, role: string, extraPermissions: string[] = []) => {
  const c: any = await (await O.send('/api/admin/staff', 'POST', { username, name: username, role, extraPermissions })).json();
  const l = await login(username, c.temporaryPassword);
  await as(l.cookie).send('/api/admin/me/password', 'POST', { currentPassword: c.temporaryPassword, newPassword: `${username}-Strong-2026` });
  return as(l.cookie);
};
const TRK = await staff('tracking.one', 'tracking_agent');
const CONF = await staff('conf.one', 'confirmation_agent');
const ACC = await staff('compta.one', 'accountant');
const WH = await staff('stock.one', 'warehouse_manager');
const SUP = await staff('support.one', 'support_agent');
const MKT = await staff('mkt.one', 'marketing_manager');

const product = (id: string, price: number, purchasePrice: number, extra: any = {}) => ({ id, name: { fr: id, ar: id, en: id }, price, category: 'sacs', gender: 'women', description: { fr: 'x', ar: 'x', en: 'x' },
  features: { fr: [], ar: [], en: [] }, image: 'https://images.example/b.jpg', images: [], additionalImages: [], rating: 0, reviewsCount: 0, inStock: true, stockStatus: 'in_stock', purchasePrice, ...extra });
for (const p of [product('erp-bag', 300, 120), product('erp-shoe', 400, 150)]) {
  assert.equal((await O.send('/api/products', 'POST', p)).status, 200);
  assert.equal((await O.send('/api/products/' + p.id, 'PUT', { ...p, isActive: true, visibilityChanged: true })).status, 200);
}
const PRICES: Record<string, number> = { 'erp-bag': 300, 'erp-shoe': 400 };
const order = async (name: string, phone: string, productId = 'erp-bag', quantity = 1) => {
  const subtotal = PRICES[productId] * quantity, total = subtotal + (subtotal >= 500 ? 0 : 35);
  const r = await f('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: name, phoneNumber: phone, city: 'Agadir', deliveryAddress: 'Rue Test 1, Agadir', items: [{ productId, quantity }], total }) });
  const d: any = await r.json(); assert.equal(r.status, 201, JSON.stringify(d)); return d.order;
};
const setStatus = async (id: string, status: string, extra: any = {}) => { const r = await O.send('/api/orders/' + id, 'PUT', { status, ...extra }); assert.equal(r.status, 200, `status ${status}: ${await r.clone().text()}`); return ((await r.json()) as any).order; };
const track = async (reference: string, phone: string) => ((await (await f('/api/track-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference, phone }) })).json()) as any).tracking;

// ================= PHASE 2: shipping & carrier integrations =================
{
  const carriers: any = await O.json('/api/admin/carriers');
  assert.deepEqual(carriers.carriers.map((c: any) => c.id).sort(), ['amana', 'ameex', 'cathedis', 'ozon-express'], 'default carriers seeded');
  assert.ok(carriers.carriers.every((c: any) => !c.enabled && c.mode === 'test'), 'seeded disabled in test mode');
  assert.equal((await CONF.get('/api/admin/carriers')).status, 403, 'confirmation agent cannot see integrations');
  assert.equal((await TRK.get('/api/admin/shipments')).status, 200, 'tracking agent sees shipments');
  assert.equal((await TRK.send('/api/admin/carriers/ozon-express', 'PUT', { enabled: true })).status, 403, 'tracking agent cannot change integrations');

  // Credentials are write-only and encrypted
  let r = await O.send('/api/admin/carriers/ozon-express', 'PUT', { enabled: true, defaultFee: 30, returnFee: 15, codCommissionPct: 1, trackingUrl: 'https://track.example.ma/?n={tracking}', credentials: { customerId: 'CID-123', apiKey: 'super-secret-key-value' } });
  assert.equal(r.status, 200, await r.clone().text());
  const raw = await (await O.get('/api/admin/carriers')).text();
  assert.ok(!raw.includes('super-secret-key-value') && !raw.includes('CID-123'), 'credentials never returned');
  const oz = JSON.parse(raw).carriers.find((c: any) => c.id === 'ozon-express');
  assert.deepEqual(oz.credentialsSet.sort(), ['apiKey', 'customerId']);
  assert.equal((await O.send('/api/admin/carriers/ozon-express', 'PUT', { credentials: { password: 'x' } })).status, 400, 'unknown credential field refused');
  assert.equal((await O.send('/api/admin/carriers/ozon-express', 'PUT', { trackingUrl: 'javascript:alert(1)' })).status, 400, 'tracking link must be https');
  // No invented integrations: testing a carrier without verified docs says so honestly
  const t: any = await (await O.send('/api/admin/carriers/ozon-express/test', 'POST', {})).json();
  assert.equal(t.ok, false); assert.equal(t.supported, false); assert.match(t.message, /not implemented/i);
  const am: any = await (await O.send('/api/admin/carriers/ameex/test', 'POST', {})).json();
  assert.equal(am.ok, false, 'AMEEX sandbox without local secrets is not reported as working');
  r = await O.send('/api/admin/carriers', 'POST', { name: 'Coursier Agadir' });
  assert.equal(r.status, 201); const custom: any = await r.json();
  assert.equal(custom.carrier.kind, 'custom');

  // Shipments only for confirmed orders
  const o = await order('Client Expédition', '0655555555');
  assert.equal((await TRK.send('/api/admin/shipments', 'POST', { orderId: o.id, carrierId: 'ozon-express' })).status, 409, 'unconfirmed order cannot ship');
  await setStatus(o.id, 'confirmed');
  assert.equal((await TRK.send('/api/admin/shipments', 'POST', { orderId: o.id, carrierId: 'amana' })).status, 400, 'disabled carrier refused');
  let list: any = await TRK.json('/api/admin/shipments');
  assert.ok(list.readyToShip.some((x: any) => x.id === o.id), 'appears in ready-to-ship');
  r = await TRK.send('/api/admin/shipments', 'POST', { orderId: o.id, carrierId: 'ozon-express', trackingNumber: 'OZ123456' });
  assert.equal(r.status, 201, await r.clone().text());
  const shp: any = (await r.json() as any).shipment;
  assert.equal(shp.codAmount, o.total); assert.equal(shp.shippingFee, 30, 'carrier default fee');
  assert.equal((await TRK.send('/api/admin/shipments', 'POST', { orderId: o.id, carrierId: 'ozon-express' })).status, 409, 'no duplicate active shipment');
  let ord: any = (await O.json('/api/orders')).find((x: any) => x.id === o.id);
  assert.equal(ord.status, 'ready_for_pickup'); assert.equal(ord.shipping.trackingNumber, 'OZ123456');
  const label = await TRK.get(`/api/admin/shipments/${shp.id}/label`);
  assert.equal(label.status, 200); const html = await label.text();
  assert.ok(html.includes(o.reference) && html.includes('OZ123456') && html.includes('Client Expédition'), 'printable label');
  assert.equal((await f(`/api/admin/shipments/${shp.id}/label`)).status, 401, 'label needs a session');

  // Status updates flow to the order and the customer tracking page
  assert.equal((await TRK.send(`/api/admin/shipments/${shp.id}/events`, 'POST', { status: 'teleported' })).status, 400);
  for (const s of ['picked_up', 'in_transit']) assert.equal((await TRK.send(`/api/admin/shipments/${shp.id}/events`, 'POST', { status: s, location: 'Casablanca hub' })).status, 200);
  ord = (await O.json('/api/orders')).find((x: any) => x.id === o.id);
  assert.equal(ord.status, 'in_transit');
  let tr = await track(o.reference, '0655555555');
  assert.equal(tr.status, 'shipped', 'public status mapping');
  assert.equal(tr.shipment.carrier, 'Ozon Express'); assert.equal(tr.shipment.trackingNumber, 'OZ123456');
  assert.equal(tr.shipment.trackingUrl, 'https://track.example.ma/?n=OZ123456');
  assert.equal(tr.shipment.estimatedDelivery, null, 'no invented delivery estimate');
  assert.deepEqual(tr.shipment.events.map((e: any) => e.status), ['created', 'picked_up', 'in_transit']);
  assert.ok(!JSON.stringify(tr).includes('api_key') && !JSON.stringify(tr).includes('created_by'), 'no internal data on public tracking');
  assert.equal((await O.send(`/api/admin/shipments/${shp.id}/cancel`, 'POST', {})).status, 409, 'cannot cancel a shipment already picked up');
  assert.equal((await TRK.send(`/api/admin/shipments/${shp.id}/events`, 'POST', { status: 'delivered' })).status, 200);
  ord = (await O.json('/api/orders')).find((x: any) => x.id === o.id);
  assert.equal(ord.status, 'delivered'); assert.ok(ord.deliveredAt);
  tr = await track(o.reference, '0655555555'); assert.equal(tr.status, 'delivered');

  // Cancelling a fresh shipment frees the order for a new one
  const o2 = await order('Client Annulation', '0656565656');
  await setStatus(o2.id, 'confirmed');
  const s2: any = (await (await TRK.send('/api/admin/shipments', 'POST', { orderId: o2.id, carrierId: custom.carrier.id })).json() as any).shipment;
  assert.equal(s2.shippingFee, 35);
  assert.equal((await TRK.send(`/api/admin/shipments/${s2.id}/cancel`, 'POST', {})).status, 403, 'tracking agent has no shipping.delete');
  assert.equal((await O.send(`/api/admin/shipments/${s2.id}/cancel`, 'POST', {})).status, 200);
  assert.equal((await O.send('/api/admin/shipments', 'POST', { orderId: o2.id, carrierId: 'ozon-express' })).status, 201, 're-ship after cancel');
  const audit: any = await O.json('/api/admin/audit?limit=200');
  assert.ok(JSON.stringify(audit).includes('shipment.create') && JSON.stringify(audit).includes('carrier.update'), 'shipping actions audited');
  assert.ok(!JSON.stringify(audit).includes('super-secret-key-value'), 'secrets not in audit log');
  console.log('phase 2 shipping: ok');
}

// ================= PHASE 3: COD & finances =================
{
  assert.equal((await TRK.get('/api/admin/finance/summary')).status, 403, 'tracking agent has no finance access');
  assert.equal((await CONF.get('/api/admin/cod/outstanding')).status, 403);
  assert.equal((await ACC.send('/api/admin/expenses', 'POST', { date: '2026-01-01', category: 'bribes', amount: 5 })).status, 400, 'unknown category');
  assert.equal((await ACC.send('/api/admin/expenses', 'POST', { date: '2026-01-01', category: 'other', amount: -5 })).status, 400, 'negative amount');
  assert.equal((await TRK.send('/api/admin/expenses', 'POST', { date: '2026-01-01', category: 'other', amount: 5 })).status, 403);
  const day = new Date().toISOString().slice(0, 10);
  const addExp = async (b: any) => { const r = await ACC.send('/api/admin/expenses', 'POST', { date: day, ...b }); assert.equal(r.status, 201, await r.clone().text()); return ((await r.json()) as any).expense; };
  await addExp({ category: 'advertising', channel: 'facebook', amount: 100, description: 'Campagne sabots' });
  const pack = await addExp({ category: 'packaging', amount: 20, description: '=HYPERLINK("http://evil")' });
  await addExp({ category: 'stock_purchase', amount: 500, description: 'Achat 5 sacs' });

  // Cost snapshot: changing the purchase price after confirmation does not rewrite past profit
  assert.equal((await O.send('/api/products/erp-bag', 'PUT', { ...product('erp-bag', 300, 200), isActive: true })).status, 200);
  let sum: any = await ACC.json('/api/admin/finance/summary');
  assert.equal(sum.revenue.delivered, 335, 'one delivered order: 300 + 35 delivery');
  assert.equal(sum.costs.goods, 120, 'unit cost snapshotted at confirmation (120, not the new 200)');
  assert.equal(sum.costs.itemsWithoutCost, 0);
  assert.equal(sum.costs.deliveryEstimated, 33.35, 'estimate = carrier fee 30 + 1% COD commission');
  assert.equal(sum.costs.deliveryActual, 0);
  assert.equal(sum.profit.gross, 181.65);
  assert.equal(sum.costs.operatingExpenses, 120, 'ads + packaging; stock purchase excluded from profit');
  assert.equal(sum.costs.stockPurchases, 500);
  assert.equal(sum.profit.net, 61.65);
  assert.equal(sum.advertising.roas, 3.35); assert.equal(sum.advertising.byChannel.facebook, 100);
  assert.equal(sum.cod.outstanding, 335); assert.equal(sum.cod.outstandingParcels, 1);
  assert.ok(sum.topProducts.some((p: any) => p.id === 'erp-bag' && p.quantity === 1));
  assert.ok(!JSON.stringify(sum).includes('0655555555'), 'no customer phone numbers in finance summary');

  // COD statement import: preview only, nothing written
  const csvText = 'N° suivi;Montant encaissé;Frais\nOZ123456;330,00;33\nNOPE999;10;0\n';
  let pv: any = await (await ACC.send('/api/admin/cod/import', 'POST', { carrierId: 'ozon-express', csv: csvText })).json();
  assert.equal(pv.preview, true); assert.equal(pv.totals.parcels, 1); assert.equal(pv.matched[0].difference, -5, 'discrepancy detected (330 vs 335)');
  assert.equal(pv.problems[0].problem, 'not_found');
  assert.equal((await ACC.json('/api/admin/cod/outstanding')).outstanding, 335, 'preview writes nothing');
  // All-or-nothing settlement
  let r = await ACC.send('/api/admin/cod/settlements', 'POST', { carrierId: 'ozon-express', receivedAt: day, lines: [{ trackingNumber: 'OZ123456', collected: 330, fee: 33 }, { trackingNumber: 'NOPE999', collected: 10, fee: 0 }] });
  assert.equal(r.status, 409); assert.equal((await ACC.json('/api/admin/cod/outstanding')).outstanding, 335, 'nothing settled when a line fails');
  assert.equal((await ACC.send('/api/admin/cod/settlements', 'POST', { carrierId: 'amana', receivedAt: day, lines: [{ trackingNumber: 'OZ123456', collected: 330, fee: 33 }] })).status, 409, 'parcel of another carrier');
  r = await ACC.send('/api/admin/cod/settlements', 'POST', { carrierId: 'ozon-express', receivedAt: day, reference: 'VIR-0001', lines: [{ trackingNumber: 'OZ123456', collected: 330, fee: 33 }] });
  assert.equal(r.status, 201, await r.clone().text());
  const st: any = await r.json(); assert.equal(st.net, 297); assert.equal(st.discrepancies, 1);
  assert.equal((await ACC.send('/api/admin/cod/settlements', 'POST', { carrierId: 'ozon-express', receivedAt: day, lines: [{ trackingNumber: 'OZ123456', collected: 330, fee: 33 }] })).status, 409, 'cannot settle twice');
  const out: any = await ACC.json('/api/admin/cod/outstanding'); assert.equal(out.outstanding, 0);
  sum = await ACC.json('/api/admin/finance/summary');
  assert.equal(sum.costs.deliveryActual, 33); assert.equal(sum.costs.deliveryEstimated, 0); assert.equal(sum.profit.gross, 182, 'actual carrier fee replaces the estimate');
  assert.equal(sum.cod.settledInPeriod.net, 297);
  const detail: any = await ACC.json(`/api/admin/cod/settlements/${st.id}`); assert.equal(detail.lines[0].collected_amount, 330);

  // Exports: CSV, injection-safe, permission-checked
  const ex = await ACC.get('/api/admin/finance/export?type=expenses');
  assert.equal(ex.status, 200); assert.match(ex.headers.get('content-type') || '', /text\/csv/);
  const exText = await ex.text(); assert.ok(exText.includes(`"'=HYPERLINK`), 'formula neutralised'); assert.ok(exText.includes('Campagne sabots'));
  assert.ok((await (await ACC.get('/api/admin/finance/export?type=orders')).text()).includes('Coût marchandises'));
  assert.equal((await TRK.get('/api/admin/finance/export?type=expenses')).status, 403);
  // Deleting an expense updates the report
  assert.equal((await ACC.send(`/api/admin/expenses/${pack.id}`, 'DELETE')).status, 200);
  sum = await ACC.json('/api/admin/finance/summary'); assert.equal(sum.costs.operatingExpenses, 100);
  const audit: any = await O.json('/api/admin/audit?limit=200');
  for (const a of ['expense.created', 'expense.deleted', 'cod.settlement_created', 'finance.exported']) assert.ok(JSON.stringify(audit).includes(a), a + ' audited');
  console.log('phase 3 finance: ok');
}

// ================= PHASE 4: inventory & suppliers =================
{
  assert.equal((await CONF.get('/api/admin/inventory')).status, 403, 'confirmation agent has no inventory access');
  let inv: any = await WH.json('/api/admin/inventory');
  const bag0 = inv.items.find((i: any) => i.productId === 'erp-bag');
  assert.ok(bag0 && !bag0.tracked && bag0.onHand === null, 'existing products are untouched until tracking is enabled');
  // Supplier (owner) — warehouse manager can only read suppliers
  assert.equal((await WH.send('/api/admin/suppliers', 'POST', { name: 'X' })).status, 403);
  let r = await O.send('/api/admin/suppliers', 'POST', { name: 'Atelier Casa', phone: '0600000000', city: 'Casablanca', leadDays: 4, website: 'javascript:alert(1)' });
  assert.equal(r.status, 201); const sup: any = await r.json();
  const sups: any = await WH.json('/api/admin/suppliers'); assert.equal(sups.suppliers[0].website, '', 'unsafe URL dropped');
  // Enable tracking with storefront sync and stock it via a purchase order
  assert.equal((await WH.send('/api/admin/inventory/erp-bag', 'PUT', { reorderLevel: 1, location: 'A1', supplierId: sup.id, syncStorefront: true, sku: 'BAG-01' })).status, 200);
  r = await O.send('/api/admin/purchase-orders', 'POST', { supplierId: sup.id, status: 'ordered', items: [{ productId: 'erp-bag', quantity: 3, unitCost: 120 }] });
  assert.equal(r.status, 201); const po: any = await r.json(); assert.match(po.reference, /^BC-\d{4}-\d{4}$/);
  assert.equal((await O.send(`/api/admin/purchase-orders/${po.id}/receive`, 'POST', { lines: [{ productId: 'erp-bag', quantity: 4 }] })).status, 400, 'cannot receive more than ordered');
  r = await O.send(`/api/admin/purchase-orders/${po.id}/receive`, 'POST', { lines: [{ productId: 'erp-bag', quantity: 2 }], recordExpense: true });
  let rec: any = await r.json(); assert.equal(rec.status, 'partially_received'); assert.ok(rec.expenseId, 'stock purchase expense recorded');
  rec = await (await O.send(`/api/admin/purchase-orders/${po.id}/receive`, 'POST', {})).json(); assert.equal(rec.status, 'received');
  assert.equal((await O.send(`/api/admin/purchase-orders/${po.id}/receive`, 'POST', {})).status, 409, 'closed PO');
  const bag = () => WH.json('/api/admin/inventory').then((d: any) => d.items.find((i: any) => i.productId === 'erp-bag'));
  let b: any = await bag(); assert.equal(b.onHand, 3); assert.equal(b.available, 3); assert.equal(b.sku, 'BAG-01');
  // Order lifecycle: reserve → ship out → return, each once
  const o1 = await order('Stock Un', '0611000001', 'erp-bag', 2);
  await setStatus(o1.id, 'confirmed'); b = await bag(); assert.equal(b.reserved, 2); assert.equal(b.available, 1); assert.equal(b.alert, 'low');
  await setStatus(o1.id, 'processing'); b = await bag(); assert.equal(b.reserved, 2, 'no double reservation');
  await setStatus(o1.id, 'shipped'); b = await bag(); assert.equal(b.onHand, 1); assert.equal(b.reserved, 0);
  await setStatus(o1.id, 'in_transit'); b = await bag(); assert.equal(b.onHand, 1, 'no double ship-out');
  await setStatus(o1.id, 'returned'); b = await bag(); assert.equal(b.onHand, 3, 'returned parcel restocked');
  // Cancellation releases the reservation
  const o2 = await order('Stock Deux', '0611000002', 'erp-bag', 3);
  await setStatus(o2.id, 'confirmed'); b = await bag(); assert.equal(b.available, 0); assert.equal(b.alert, 'out');
  const pub: any = await (await f('/api/products')).json();
  const pubBag = (pub.products || pub).find((p: any) => p.id === 'erp-bag'); assert.equal(pubBag?.stockStatus, 'out_of_stock', 'storefront synced');
  await setStatus(o2.id, 'cancelled', { cancelReason: 'customer_cancelled' }); b = await bag(); assert.equal(b.reserved, 0); assert.equal(b.available, 3);
  // Untracked product orders don't touch inventory
  const o3 = await order('Stock Trois', '0611000003', 'erp-shoe', 1); await setStatus(o3.id, 'confirmed');
  assert.equal((await bag()).onHand, 3);
  // Manual adjustments
  assert.equal((await WH.send('/api/admin/inventory/erp-bag/adjust', 'POST', { mode: 'remove', quantity: 9, reason: 'damaged' })).status, 409, 'no negative stock');
  assert.equal((await WH.send('/api/admin/inventory/erp-bag/adjust', 'POST', { mode: 'remove', quantity: 1, reason: 'other' })).status, 400, 'note required for other');
  assert.equal((await WH.send('/api/admin/inventory/erp-bag/adjust', 'POST', { mode: 'set', quantity: 5, reason: 'count' })).status, 200);
  assert.equal((await bag()).onHand, 5);
  assert.equal((await WH.send('/api/admin/inventory/erp-bag', 'PUT', { tracked: false })).status, 409, 'cannot untrack with stock');
  const mv: any = await WH.json('/api/admin/inventory/movements?productId=erp-bag');
  assert.deepEqual([...new Set(mv.movements.map((m: any) => m.type))].sort(), ['adjustment', 'purchase_receipt', 'release', 'reserve', 'return_in', 'ship_out']);
  const csvText = await (await WH.get('/api/admin/inventory/export')).text(); assert.ok(csvText.includes('BAG-01'));
  const audit: any = await O.json('/api/admin/audit?limit=300');
  for (const a of ['supplier.created', 'inventory.tracked', 'inventory.adjusted', 'purchase_order.received']) assert.ok(JSON.stringify(audit).includes(a), a + ' audited');
  console.log('phase 4 inventory: ok');
}

// ================= PHASE 5: customers & CRM =================
{
  // Same customer with different phone formats is merged
  const a1 = await order('Salma CRM', '06 22 33 44 55', 'erp-shoe', 1); await setStatus(a1.id, 'confirmed'); await setStatus(a1.id, 'shipped'); await setStatus(a1.id, 'delivered');
  const a2 = await order('Salma CRM', '+212622334455', 'erp-shoe', 1); await setStatus(a2.id, 'confirmed'); await setStatus(a2.id, 'shipped'); await setStatus(a2.id, 'delivered');
  const r1 = await order('Retour CRM', '0633445566', 'erp-shoe', 1); await setStatus(r1.id, 'confirmed'); await setStatus(r1.id, 'shipped'); await setStatus(r1.id, 'refused');
  const r2 = await order('Retour CRM', '0633445566', 'erp-shoe', 1); await setStatus(r2.id, 'confirmed'); await setStatus(r2.id, 'shipped'); await setStatus(r2.id, 'returned');
  assert.equal((await TRK.get('/api/admin/crm/customers')).status, 403, 'tracking agent has no CRM');
  const list: any = await SUP.json('/api/admin/crm/customers?q=salma');
  assert.equal(list.customers.length, 1); const salma = list.customers[0];
  assert.equal(salma.phone, '0622334455'); assert.equal(salma.delivered, 2); assert.ok(salma.segments.includes('repeat'));
  const risky: any = await SUP.json('/api/admin/crm/customers?segment=risky');
  assert.ok(risky.customers.some((c: any) => c.phone === '0633445566'), 'high-return customer flagged');
  assert.equal((await SUP.send('/api/admin/crm/customers/0633445566', 'PUT', { blocked: true })).status, 400, 'block reason required');
  assert.equal((await SUP.send('/api/admin/crm/customers/0633445566', 'PUT', { blocked: true, blockReason: 'Refus répétés', tags: ['à surveiller', '<script>'] })).status, 200);
  assert.equal((await SUP.send('/api/admin/crm/customers/0633445566/notes', 'POST', { body: 'Client injoignable deux fois' })).status, 201);
  const det: any = await SUP.json('/api/admin/crm/customers/0633445566');
  assert.equal(det.orders.length, 2); assert.equal(det.notes.length, 1); assert.deepEqual(det.customer.tags, ['à surveiller'], 'unsafe tag dropped'); assert.ok(det.customer.segments.includes('blocked'));
  const look: any = await CONF.json('/api/admin/crm/lookup?phone=%2B212633445566'); assert.equal(look.customer.blocked, true, 'confirmation agent sees risk');
  assert.equal((await SUP.get('/api/admin/crm/export')).status, 403, 'support agent cannot export'); assert.ok((await (await O.get('/api/admin/crm/export')).text()).includes('0622334455'));
  const audit: any = await O.json('/api/admin/audit?limit=300');
  for (const a of ['crm.customer_blocked', 'crm.note_added', 'crm.exported']) assert.ok(JSON.stringify(audit).includes(a), a + ' audited');
  console.log('phase 5 CRM: ok');
}

// ================= PHASE 6: statistics & reporting =================
{
  assert.equal((await CONF.get('/api/admin/reports/overview')).status, 403, 'confirmation agent has no reports');
  const rep: any = await ACC.json('/api/admin/reports/overview');
  assert.ok(rep.kpis.orders >= 8 && rep.kpis.delivered >= 3, JSON.stringify(rep.kpis));
  assert.equal(rep.kpis.deliveryRate, Math.round(rep.kpis.delivered / (rep.kpis.delivered + rep.kpis.returned) * 1000) / 10);
  assert.ok(rep.byProduct.some((p: any) => p.key === 'erp-shoe' && p.delivered >= 2), 'product breakdown');
  assert.ok(rep.byCity.some((c: any) => c.key === 'Agadir'), 'city breakdown');
  assert.ok(rep.byCategory.some((c: any) => c.key === 'sacs'), 'category breakdown');
  assert.equal(rep.daily.length, 30); assert.equal(rep.heat.length, 7);
  assert.equal(rep.heat.flat().reduce((a: number, b: number) => a + b, 0), rep.daily.reduce((a: number, d: any) => a + d.orders, 0), 'heatmap = daily total');
  assert.ok(rep.agents.some((a: any) => a.confirmed > 0), 'team performance from events');
  assert.ok('previous' in rep && typeof rep.previous.orders === 'number');
  const csvP = await (await ACC.get('/api/admin/reports/export?type=products')).text(); assert.ok(csvP.includes('erp-shoe'));
  assert.equal((await SUP.get('/api/admin/reports/export?type=cities')).status, 403);
  console.log('phase 6 reports: ok');
}

console.log('ERP local test: all assertions passed');
