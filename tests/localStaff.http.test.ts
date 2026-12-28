import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

// Staff, permissions and order-workflow security test against Wrangler dev + LOCAL D1. Never point at production.
const base = process.env.GB_TEST_BASE_URL;
if (!base || !/^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(base)) throw new Error('GB_TEST_BASE_URL must be localhost');
let ip = 20;
const f = (path: string, init: RequestInit = {}) => fetch(base + path, { ...init, headers: { 'cf-connecting-ip': `198.51.100.${ip++}`, ...(init.headers || {}) } });
const login = async (username: string, password: string) => {
  const r = await f('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify({ username, password }) });
  return { status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0] || '', body: await r.json() as any };
};
const as = (cookie: string) => ({
  get: (p: string) => f(p, { headers: { Cookie: cookie } }),
  send: (p: string, method: string, body?: unknown, origin = true) => f(p, { method, headers: { Cookie: cookie, 'Content-Type': 'application/json', ...(origin ? { Origin: base } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
});

// ---- Owner (Cloudflare secrets) ----
const owner = await login('ci_test_admin', 'CI_Only_Not_A_Real_Password_2026');
assert.equal(owner.status, 200); assert.match(owner.cookie, /^gb_admin=s\.[a-f0-9]{64}$/, 'random revocable session token');
assert.equal(owner.body.user.isOwner, true);
const O = as(owner.cookie);
assert.ok((await (await O.get('/api/admin/session')).json() as any).user.permissions.includes('staff.create'));

// Legacy owner cookie (issued before this release) keeps working until it expires
const stamp = String(Date.now());
const legacy = `gb_admin=${stamp}.${createHmac('sha256', 'ci_test_secret_not_for_production_2026_abcdefghijklmnopqrstuvwxyz').update(stamp).digest('hex')}`;
assert.equal((await as(legacy).get('/api/admin/products')).status, 200, 'legacy owner session still valid');

// ---- Create staff ----
const create = async (body: any, who = O) => { const r = await who.send('/api/admin/staff', 'POST', body); return { status: r.status, body: await r.json() as any }; };
const agent = await create({ username: 'sara.conf', name: 'Sara', role: 'confirmation_agent' });
assert.equal(agent.status, 201); assert.match(agent.body.temporaryPassword, /^[A-Za-z0-9-]{14,}$/);
const agent2 = await create({ username: 'omar.conf', name: 'Omar', role: 'confirmation_agent' });
const pm = await create({ username: 'nadia.pm', name: 'Nadia', role: 'product_manager' });
const acc = await create({ username: 'karim.compta', name: 'Karim', role: 'accountant' });
const adm = await create({ username: 'yassine.admin', name: 'Admin 2', role: 'admin' });
assert.equal((await create({ username: 'sara.conf', role: 'confirmation_agent' })).status, 409, 'unique username');
assert.equal((await create({ username: 'ci_test_admin', role: 'admin' })).status, 400, 'owner username reserved');
assert.equal((await create({ username: 'fake.owner', role: 'owner' })).status, 403, 'nobody can create an owner');

// ---- First login: temporary password must be changed ----
const setPw = async (u: string, temp: string, pw: string) => {
  const l = await login(u, temp); assert.equal(l.status, 200); assert.equal(l.body.user.mustChangePassword, true);
  assert.equal((await as(l.cookie).get('/api/admin/products')).status, 403, 'blocked until the password is changed');
  assert.equal((await as(l.cookie).send('/api/admin/me/password', 'POST', { currentPassword: temp, newPassword: 'short1' })).status, 400, 'weak password refused');
  assert.equal((await as(l.cookie).send('/api/admin/me/password', 'POST', { currentPassword: temp, newPassword: pw })).status, 200);
  return as(l.cookie);
};
const A = await setPw('sara.conf', agent.body.temporaryPassword, 'Sara-Strong-2026');
const A2 = await setPw('omar.conf', agent2.body.temporaryPassword, 'Omar-Strong-2026');
const PM = await setPw('nadia.pm', pm.body.temporaryPassword, 'Nadia-Strong-2026');
const AC = await setPw('karim.compta', acc.body.temporaryPassword, 'Karim-Strong-2026');
const AD = await setPw('yassine.admin', adm.body.temporaryPassword, 'Admin-Strong-2026');

// ---- Backend permission enforcement & no escalation ----
assert.equal((await A.get('/api/admin/staff')).status, 403, 'agent cannot list staff');
assert.equal((await A.get('/api/admin/audit')).status, 403);
assert.equal((await A.send('/api/admin/staff', 'POST', { username: 'evil', role: 'admin' })).status, 403, 'agent cannot create accounts');
assert.equal((await A.send('/api/admin/staff/' + agent.body.id, 'PATCH', { role: 'admin' })).status, 403, 'agent cannot edit itself');
assert.equal((await A.send('/api/admin/storefront-settings', 'PUT', {})).status, 403);
assert.equal((await A.send('/api/admin/categories', 'POST', { id: 'x' })).status, 403);
assert.equal((await PM.get('/api/orders')).status, 403, 'product manager cannot read orders (customer data)');
assert.equal((await AD.send('/api/admin/staff', 'POST', { username: 'admin3', role: 'admin' })).status, 403, 'only the owner creates administrators');
assert.equal((await AD.send('/api/admin/staff/' + adm.body.id, 'PATCH', { status: 'active', role: 'admin' })).status, 403, 'nobody edits their own account');
assert.equal((await AD.send('/api/admin/staff/' + agent.body.id, 'PATCH', { role: 'accountant' })).status, 200, 'admin manages non-admin staff');
assert.equal((await AD.send('/api/admin/staff/' + agent.body.id, 'PATCH', { role: 'confirmation_agent' })).status, 200);
// A custom account with staff.create but few permissions cannot hand out more than it has
const lead = await create({ username: 'lead.team', role: 'support_agent', extraPermissions: ['staff.view', 'staff.create'] });
const LD = await setPw('lead.team', lead.body.temporaryPassword, 'Lead-Strong-2026');
assert.equal((await LD.send('/api/admin/staff', 'POST', { username: 'new.acc', role: 'accountant' })).status, 403, 'cannot grant permissions it does not have');
assert.equal((await LD.send('/api/admin/staff', 'POST', { username: 'new.sup', role: 'support_agent' })).status, 201, 'can create a role within its own permissions');
// CSRF: a cookie alone is not enough for a write
assert.equal((await O.send('/api/admin/staff', 'POST', { username: 'csrf.test', role: 'support_agent' }, false)).status, 401, 'write without Origin refused');

// ---- Purchase prices ----
const product = { id: 'staff-test-bag', name: { fr: 'Sac équipe', ar: 'صاك', en: 'Team bag' }, price: 300, category: 'sacs', gender: 'women', description: { fr: 'x', ar: 'x', en: 'x' },
  features: { fr: [], ar: [], en: [] }, image: 'https://images.example/b.jpg', images: [], additionalImages: [], rating: 0, reviewsCount: 0, inStock: true, stockStatus: 'in_stock', supplier: 'Fournisseur secret', purchasePrice: 120 };
assert.equal((await O.send('/api/products', 'POST', product)).status, 200);
assert.equal((await O.send('/api/products/staff-test-bag', 'PUT', { ...product, isActive: true, visibilityChanged: true })).status, 200);
const pmList: any[] = await (await PM.get('/api/admin/products')).json();
assert.equal(pmList.find(p => p.id === 'staff-test-bag').purchasePrice, undefined, 'product manager does not see purchase prices');
assert.equal((await PM.send('/api/products/staff-test-bag', 'PUT', { ...product, price: 320, purchasePrice: 1 })).status, 200, 'product manager edits the product');
const acList: any[] = await (await AC.get('/api/admin/products')).json();
const accView = acList.find(p => p.id === 'staff-test-bag');
assert.equal(accView.purchasePrice, 120, 'stored cost kept (PM could not change it) and visible to the accountant'); assert.equal(accView.price, 320);
assert.equal((await AC.send('/api/products/staff-test-bag', 'PUT', { ...product })).status, 403, 'accountant cannot edit products');
const pub: any[] = await (await f('/api/products')).json();
const pubP = pub.find(p => p.id === 'staff-test-bag');
assert.ok(pubP && pubP.purchasePrice === undefined && pubP.supplier === undefined && pubP.sourceUrl === undefined, 'public catalogue has no cost or supplier');

// ---- Order workflow ----
const order = async (name: string, phone: string) => (await (await f('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ fullName: name, phoneNumber: phone, city: 'Agadir', deliveryAddress: 'Rue Test 1, Agadir', items: [{ productId: 'staff-test-bag', quantity: 1 }], subtotal: 320, shippingCost: 35, total: 355 }) })).json() as any).order;
const o1 = await order('Client Un', '0611111111'), o2 = await order('Client Un bis', '06 11 11 11 11'), o3 = await order('Client Trois', '0633333333');
let q: any = await (await A.get('/api/admin/confirmation/queue?scope=new')).json();
assert.equal(q.orders.length, 3);
assert.deepEqual(q.orders.find((o: any) => o.reference === o1.reference).duplicates, [o2.reference], 'duplicate detected by phone');
assert.equal((await A.send(`/api/admin/orders/${o1.id}/assign`, 'POST', { userId: agent2.body.id })).status, 403, 'agent cannot assign to someone else');
assert.equal((await A.send(`/api/admin/orders/${o1.id}/assign`, 'POST', { userId: agent.body.id })).status, 200, 'agent takes an unassigned order');
assert.equal((await A2.send(`/api/admin/orders/${o1.id}/assign`, 'POST', { userId: agent2.body.id })).status, 403, 'cannot steal an assigned order');
assert.equal((await A2.send(`/api/admin/orders/${o1.id}/call`, 'POST', { outcome: 'answered' })).status, 403, "other agent cannot touch Sara's order");
assert.equal((await A2.send('/api/orders/' + o1.id, 'PUT', { status: 'cancelled', cancelReason: 'other' })).status, 403);
const a2Orders: any[] = await (await A2.get('/api/orders')).json();
assert.ok(!a2Orders.some(o => o.reference === o1.reference), "Sara's order is hidden from Omar");
let r: any = await (await A.send(`/api/admin/orders/${o1.id}/call`, 'POST', { outcome: 'no_answer', note: 'Messagerie' })).json();
assert.equal(r.order.status, 'no_answer'); assert.equal(r.order.callAttempts, 1);
assert.equal((await A.send(`/api/admin/orders/${o1.id}/call`, 'POST', { outcome: 'callback', callbackAt: 'demain' })).status, 400);
r = await (await A.send(`/api/admin/orders/${o1.id}/call`, 'POST', { outcome: 'callback', callbackAt: new Date(Date.now() + 3600_000).toISOString() })).json();
assert.equal(r.order.status, 'callback_scheduled');
const trk: any = await (await f('/api/track-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference: o1.reference, phone: '0611111111' }) })).json();
assert.equal(trk.tracking.status, 'pending', 'customer never sees internal call-centre steps');
r = await (await A.send(`/api/admin/orders/${o1.id}/call`, 'POST', { outcome: 'answered' })).json();
assert.equal(r.order.status, 'awaiting_confirmation');
assert.equal(((await (await A.send('/api/orders/' + o1.id, 'PUT', { status: 'confirmed' })).json()) as any).order.confirmedBy, 'sara.conf');
await A.send(`/api/admin/orders/${o2.id}/assign`, 'POST', { userId: agent.body.id });
assert.equal((await A.send('/api/orders/' + o2.id, 'PUT', { status: 'cancelled' })).status, 400, 'cancellation needs a reason');
assert.equal((await A.send('/api/orders/' + o2.id, 'PUT', { status: 'cancelled', cancelReason: 'duplicate' })).status, 200);
assert.equal((await A.send('/api/orders/' + o2.id, 'PUT', { status: 'teleported' })).status, 400, 'unknown status refused');
assert.equal((await A.send(`/api/admin/orders/${o1.id}/note`, 'POST', { note: 'Client préfère livraison après 18h' })).status, 200);
const ev: any = await (await A.get(`/api/admin/orders/${o1.id}/events`)).json();
assert.deepEqual(ev.events.map((e: any) => e.type).reverse(), ['assignment', 'call', 'call', 'call', 'status', 'note']);
// Owner assigns o3 to Omar; delivery outcome counted for Sara's confirmed order
assert.equal((await O.send(`/api/admin/orders/${o3.id}/assign`, 'POST', { userId: agent2.body.id })).status, 200);
await O.send('/api/orders/' + o1.id, 'PUT', { status: 'delivered' });
// Performance: agent sees only themself, owner sees everyone
const myPerf: any = await (await A.get('/api/admin/performance')).json();
assert.deepEqual(myPerf.rows.map((x: any) => x.staffId), [agent.body.id]);
const sara = myPerf.rows[0];
assert.deepEqual([sara.assigned, sara.contacted, sara.calls, sara.confirmed, sara.cancelled, sara.confirmationRate, sara.delivered, sara.deliveryRate], [2, 1, 3, 1, 1, 50, 1, 100]);
const allPerf: any = await (await O.get('/api/admin/performance')).json();
assert.equal(allPerf.rows.find((x: any) => x.staffId === agent2.body.id).pending, 1, "Omar's pending order");

// ---- Sessions, suspension, reset, lockout, logout ----
let st: any = await (await O.get('/api/admin/staff')).json();
assert.ok(st.staff.find((s: any) => s.id === agent.body.id).activeSessions >= 1, 'active sessions listed');
assert.equal((await O.send('/api/admin/staff/' + agent2.body.id, 'PATCH', { status: 'suspended' })).status, 200);
assert.equal((await A2.get('/api/orders')).status, 401, 'suspended account loses access immediately');
assert.equal((await login('omar.conf', 'Omar-Strong-2026')).status, 401, 'suspended account cannot log in');
const reset: any = await (await O.send('/api/admin/staff/' + agent.body.id + '/reset', 'POST', {})).json();
assert.equal((await A.get('/api/orders')).status, 401, 'reset revokes existing sessions');
assert.equal((await login('sara.conf', 'Sara-Strong-2026')).status, 401, 'old password no longer valid');
assert.equal((await login('sara.conf', reset.temporaryPassword)).body.user.mustChangePassword, true);
for (let i = 0; i < 5; i++) assert.equal((await login('karim.compta', 'wrong-password-' + i)).status, 401);
assert.equal((await login('karim.compta', 'Karim-Strong-2026')).status, 401, 'account locked after 5 failures');
const pmSession = await login('nadia.pm', 'Nadia-Strong-2026'); const PM2 = as(pmSession.cookie);
assert.equal((await PM2.send('/api/admin/logout', 'POST')).status, 200);
assert.equal((await PM2.get('/api/admin/products')).status, 401, 'logout revokes the session on the server');
assert.equal((await O.send('/api/admin/staff/' + agent.body.id, 'DELETE')).status, 200);
st = await (await O.get('/api/admin/staff')).json();
assert.equal(st.staff.find((s: any) => s.id === agent.body.id).status, 'deactivated', 'deactivated, history kept');

// ---- Audit log ----
const log: any = await (await O.get('/api/admin/audit')).json();
const actions = new Set(log.entries.map((e: any) => e.action));
for (const a of ['login', 'login.failed', 'login.locked', 'staff.created', 'staff.updated', 'staff.access_reset', 'staff.deactivated', 'password.changed', 'order.assigned', 'order.status', 'product.updated'])
  assert.ok(actions.has(a), 'audit has ' + a);
const statusEntry = log.entries.find((e: any) => e.action === 'order.status' && e.after?.cancelReason === 'duplicate');
assert.ok(statusEntry && statusEntry.actorName === 'sara.conf' && statusEntry.before.status, 'who, what, before/after');
assert.ok(!JSON.stringify(log).includes('Strong-2026'), 'no password in logs');
console.log('Local staff & permissions integration passed: owner + legacy session, staff lifecycle, forced password change, backend permissions, no escalation, CSRF, cost hiding, agent isolation, call workflow, duplicates, performance, revocation, lockout, audit log');
