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

const product = (id: string, price: number, purchasePrice: number, extra: any = {}) => ({ id, name: { fr: id, ar: id, en: id }, price, category: 'sacs', description: { fr: 'x', ar: 'x', en: 'x' },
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

console.log('ERP local test: all assertions passed');
