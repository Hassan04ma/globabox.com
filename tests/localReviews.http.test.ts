import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// End-to-end customer reviews test against Wrangler dev + LOCAL D1 (SQLite). Never point at production.
const base = process.env.GB_TEST_BASE_URL;
if (!base || !/^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(base)) throw new Error('GB_TEST_BASE_URL must be localhost 127.0.0.1');
let ipN = 10;
// Each simulated customer gets its own IP so the (real) per-IP rate limiter does not block the test.
const f = (path: string, init: RequestInit = {}, ip = `198.51.100.${ipN++}`) =>
  fetch(base + path, { ...init, headers: { 'cf-connecting-ip': ip, ...(init.headers || {}) } });
const jpost = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  f(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

const login = await jpost('/api/admin/login', { username: 'ci_test_admin', password: 'CI_Only_Not_A_Real_Password_2026' }, { Origin: base });
assert.equal(login.status, 200);
const admin = { Cookie: login.headers.get('set-cookie')!.split(';')[0], Origin: base };
const adminJson = (path: string, method: string, body?: unknown) =>
  f(path, { method, headers: { ...admin, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });


// Product + real order
const product = { id: 'review-test-bag', name: { fr: 'Sac test avis', ar: 'صاك', en: 'Review bag' }, price: 250, category: 'sacs', gender: 'women',
  description: { fr: 'Sac', ar: 'صاك', en: 'Bag' }, features: { fr: [], ar: [], en: [] }, image: 'https://images.example/bag.jpg',
  images: ['https://images.example/bag.jpg'], additionalImages: [], rating: 0, reviewsCount: 0, inStock: true, stockStatus: 'in_stock' };
assert.equal((await adminJson('/api/products', 'POST', product)).status, 200, 'product created (draft)');
assert.equal((await adminJson('/api/products/review-test-bag', 'PUT', { ...product, isActive: true, visibilityChanged: true })).status, 200, 'published');
// Legacy review created before moderation existed (inserted by the runner script) stays published.
const legacy: any = await (await f('/api/products/review-test-bag/reviews')).json();
assert.equal(legacy.reviews.length, 1, 'existing public review kept after the schema upgrade');
assert.equal(legacy.reviews[0].name, 'Amina', 'first name only in public');

const orderRes = await jpost('/api/orders', { fullName: 'Salma Benali', phoneNumber: '0612345678', city: 'Agadir', deliveryAddress: 'Rue Test 10, Agadir',
  items: [{ productId: 'review-test-bag', quantity: 1 }], subtotal: 250, shippingCost: 35, total: 285 });
assert.equal(orderRes.status, 201, 'order placed');
const order: any = (await orderRes.json() as any).order;
const ref = order.reference;

// Not delivered yet → no review from the order, nothing offered on the tracking page
assert.equal((await jpost('/api/reviews', { productId: 'review-test-bag', reference: ref, phone: '0612345678', rating: 5, comment: 'Très beau sac' })).status, 403);
let track: any = await (await jpost('/api/track-order', { reference: ref, phone: '0612345678' })).json();
assert.equal(track.tracking.reviewableItems, undefined);

// Delivered → tracking offers the review
assert.equal((await adminJson('/api/orders/' + order.id, 'PUT', { status: 'delivered' })).status, 200);
track = await (await jpost('/api/track-order', { reference: ref, phone: '0612345678' })).json();
assert.deepEqual(track.tracking.reviewableItems.map((i: any) => i.productId), ['review-test-bag']);

// Wrong phone → refused; right phone → pending + verified, city from the order
assert.equal((await jpost('/api/reviews', { productId: 'review-test-bag', reference: ref, phone: '0699999999', rating: 5, comment: 'Faux client' })).status, 403);
const sub = await jpost('/api/reviews', { productId: 'review-test-bag', reference: ref, phone: '06 12 34 56 78', rating: 5, comment: 'Très beau sac, bien emballé et livré rapidement à Agadir.', verified: false });
assert.equal(sub.status, 201);
const created: any = await sub.json();
assert.equal(created.status, 'pending'); assert.equal(created.verified, true);
assert.equal((await jpost('/api/reviews', { productId: 'review-test-bag', reference: ref, phone: '0612345678', rating: 1, comment: 'Encore' })).status, 409, 'one review per order and product');
track = await (await jpost('/api/track-order', { reference: ref, phone: '0612345678' })).json();
assert.deepEqual(track.tracking.reviewableItems, [], 'already reviewed');

// Photo: real PNG, one-time token
const png = readFileSync(process.env.GB_TEST_PNG!);
const photo = (token: string, body: Uint8Array | Buffer = png, type = 'image/png') => f(`/api/reviews/${created.id}/photo`, { method: 'POST', headers: { 'Content-Type': type, 'X-Review-Token': token }, body });
assert.equal((await photo('wrong-token')).status, 403);
assert.equal((await photo(created.photoToken, Buffer.from('<html>'), 'image/png')).status, 400, 'fake image refused');
assert.equal((await photo(created.photoToken)).status, 201);
assert.equal((await photo(created.photoToken)).status, 403, 'token is single use');

// Product-page review without an order: pending, never verified (even if the browser claims it)
const anon = await jpost('/api/products/review-test-bag/reviews', { rating: 4, name: 'Youssef El Amrani', comment: 'Joli modèle, conforme aux photos.', verified: true });
assert.equal(anon.status, 201); const anonR: any = await anon.json(); assert.equal(anonR.verified, false);

// Nothing public before moderation
let pub: any = await (await f('/api/products/review-test-bag/reviews')).json();
assert.equal(pub.reviews.length, 1, 'pending reviews are not public');
let feat: any = await (await f('/api/reviews/featured')).json();
assert.equal(feat.show, false); assert.deepEqual(feat.reviews, []);

// Admin moderation
assert.equal((await f('/api/admin/reviews')).status, 401, 'admin only');
let list: any = await (await f('/api/admin/reviews?status=pending', { headers: admin })).json();
assert.equal(list.counts.pending, 2); assert.equal(list.reviews[0].orderReference !== undefined || list.reviews[1].orderReference !== undefined, true);
const ver = list.reviews.find((r: any) => r.verified), unv = list.reviews.find((r: any) => !r.verified);
assert.ok(ver.photo?.startsWith('/api/product-media/') && ver.city === 'Agadir' && ver.name === 'Salma');
assert.equal(((await (await adminJson('/api/admin/reviews/' + ver.id, 'PATCH', { featured: true })).json()) as any).featured, false, 'pending review cannot be featured');
for (const r of [ver, unv]) assert.equal((await adminJson('/api/admin/reviews/' + r.id, 'PATCH', { status: 'approved', featured: true })).status, 200);
pub = await (await f('/api/products/review-test-bag/reviews')).json();
assert.equal(pub.reviews.length, 3); assert.equal(pub.reviews[0].verified, true, 'verified first');
assert.ok(!JSON.stringify(pub).match(/0612345678|GB-|Benali|Rue Test/), 'no phone, reference, surname or address in public output');
const products: any[] = await (await f('/api/admin/products', { headers: admin })).json();
const p = products.find(x => x.id === 'review-test-bag');
assert.equal(p.reviewsCount, 3, 'rating computed from approved reviews only'); assert.equal(p.rating, 4.3);

// Homepage section: hidden below 3 featured, shown from 3
feat = await (await f('/api/reviews/featured')).json();
assert.equal(feat.show, false, 'only 2 featured');
const legacyId = (await (await f('/api/admin/reviews?status=approved', { headers: admin })).json() as any).reviews.find((r: any) => r.name === 'Amina Saidi' || r.name === 'Amina').id;
await adminJson('/api/admin/reviews/' + legacyId, 'PATCH', { featured: true });
feat = await (await f('/api/reviews/featured')).json();
assert.equal(feat.show, true); assert.equal(feat.reviews.length, 3);
assert.ok(feat.reviews.some((r: any) => r.verified && r.photo && r.city === 'Agadir'));
assert.ok(!JSON.stringify(feat).includes(ref), 'no order reference on the homepage');

// Reject → leaves the homepage and the rating
await adminJson('/api/admin/reviews/' + unv.id, 'PATCH', { status: 'rejected' });
feat = await (await f('/api/reviews/featured')).json();
assert.equal(feat.show, false, 'back under the minimum');
list = await (await f('/api/admin/reviews?status=rejected', { headers: admin })).json();
assert.equal(list.reviews[0].featured, false);
assert.equal(((await (await f('/api/admin/products', { headers: admin })).json()) as any[]).find(x => x.id === 'review-test-bag').reviewsCount, 2);

// Featured limit: 20
const ids: string[] = [];
for (let i = 0; i < 19; i++) {
  const r: any = await (await jpost('/api/products/review-test-bag/reviews', { rating: 5, name: 'Client' + i, comment: 'Avis de test numéro ' + i })).json();
  ids.push(r.id);
}
let accepted = 0, refused = 0;
for (const id of ids) {
  await adminJson('/api/admin/reviews/' + id, 'PATCH', { status: 'approved' });
  const r = await adminJson('/api/admin/reviews/' + id, 'PATCH', { featured: true });
  if (r.status === 200) accepted++; else if (r.status === 409) refused++;
}
assert.equal(accepted, 18, '2 already featured + 18 = 20'); assert.equal(refused, 1, '21st refused');
feat = await (await f('/api/reviews/featured')).json();
assert.equal(feat.reviews.length, 20);

// Delete
assert.equal((await adminJson('/api/admin/reviews/' + unv.id, 'DELETE')).status, 200);
assert.equal((await adminJson('/api/admin/reviews/' + unv.id, 'DELETE')).status, 404);
console.log('Local reviews integration passed: legacy kept, delivered-order verification, photo token, moderation, ratings, homepage threshold, 20 featured limit, privacy');
