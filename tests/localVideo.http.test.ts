import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// End-to-end product video test against Wrangler dev with LOCAL D1 + LOCAL R2 (Miniflare).
// NEVER point this script at a public URL or remote storage.
const base = process.env.GB_TEST_BASE_URL;
if (!base || !/^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(base)) throw new Error('GB_TEST_BASE_URL must be localhost 127.0.0.1 (not remote).');
const mp4 = readFileSync(process.env.GB_TEST_MP4!);   // real H.264 MP4, vertical
const webm = readFileSync(process.env.GB_TEST_WEBM!); // real VP9 WebM, horizontal
const f = (path: string, init?: RequestInit) => fetch(base + path, init);

const login = await f('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base },
  body: JSON.stringify({ username: 'ci_test_admin', password: 'CI_Only_Not_A_Real_Password_2026' }) });
assert.equal(login.status, 200, 'admin login');
const cookie = login.headers.get('set-cookie')!.split(';')[0];
const admin = { Cookie: cookie, Origin: base };
const upload = (body: Uint8Array | Buffer, type: string, headers: Record<string, string> = admin) =>
  f('/api/admin/videos', { method: 'POST', headers: { ...headers, 'Content-Type': type }, body });

// Storage + security
const storage: any = await (await f('/api/admin/video-storage', { headers: admin })).json();
assert.equal(storage.uploads, true, 'R2 bound locally'); assert.equal(storage.maxBytes, 50 * 1024 * 1024);
assert.equal((await f('/api/admin/video-storage')).status, 401, 'storage info is admin-only');
assert.equal((await upload(mp4, 'video/mp4', {})).status, 401, 'upload requires admin session');
assert.equal((await upload(mp4, 'text/plain')).status, 415, 'type checked');
assert.equal((await upload(mp4, 'video/quicktime')).status, 415, 'MOV refused');
assert.equal((await upload(webm, 'video/mp4')).status, 400, 'signature must match declared type');
assert.equal((await upload(Buffer.from('<html>fake video</html>'), 'video/mp4')).status, 400, 'fake file refused');
assert.equal((await upload(Buffer.alloc(50 * 1024 * 1024 + 10), 'video/mp4')).status, 413, '50 MB limit');

// Real uploads
const r1 = await upload(mp4, 'video/mp4'); assert.equal(r1.status, 201, 'MP4 uploaded');
const u1: any = await r1.json(); assert.match(u1.url, /^\/api\/product-video\/[a-f0-9-]{36}\.mp4$/); assert.equal(u1.size, mp4.length);
const r2 = await upload(webm, 'video/webm'); assert.equal(r2.status, 201, 'WebM uploaded');
const u2: any = await r2.json();
const p1 = u1.url, p2 = u2.url;
assert.ok(p1.startsWith('/api/product-video/'), 'site-relative URL');

// Playback delivery: full file, byte ranges (seeking / iOS), HEAD
const full = await f(p1); assert.equal(full.status, 200);
assert.equal(full.headers.get('content-type'), 'video/mp4'); assert.equal(full.headers.get('accept-ranges'), 'bytes');
assert.ok(Buffer.from(await full.arrayBuffer()).equals(mp4), 'stored bytes identical to the uploaded file');
const part = await f(p1, { headers: { Range: 'bytes=0-99' } });
assert.equal(part.status, 206); assert.equal(part.headers.get('content-range'), `bytes 0-99/${mp4.length}`);
assert.ok(Buffer.from(await part.arrayBuffer()).equals(mp4.subarray(0, 100)));
const tail = await f(p1, { headers: { Range: 'bytes=-64' } });
assert.equal(tail.status, 206); assert.ok(Buffer.from(await tail.arrayBuffer()).equals(mp4.subarray(mp4.length - 64)));
const open = await f(p1, { headers: { Range: `bytes=${mp4.length - 10}-` } });
assert.equal(open.status, 206); assert.equal((await open.arrayBuffer()).byteLength, 10);
assert.equal((await f(p1, { headers: { Range: `bytes=${mp4.length + 5}-` } })).status, 416);
const head = await f(p1, { method: 'HEAD' }); assert.equal(head.status, 200); assert.equal(head.headers.get('content-length'), String(mp4.length));
assert.equal((await f('/api/product-video/00000000-0000-0000-0000-000000000000.mp4')).status, 404);
assert.equal((await f(p2)).headers.get('content-type'), 'video/webm');

// Save with a product (draft), including an external link and invalid entries
const product = (videos: unknown[], extra: Record<string, unknown> = {}) => ({
  id: 'video-test-bag', name: { fr: 'Sac vidéo test', ar: 'صاك', en: 'Video test bag' }, price: 299, category: 'sacs', gender: 'women',
  description: { fr: 'Test', ar: 'Test', en: 'Test' }, features: { fr: [], ar: [], en: [] },
  image: 'https://images.example/bag.jpg', images: ['https://images.example/bag.jpg'], additionalImages: [],
  rating: 0, reviewsCount: 0, inStock: true, stockStatus: 'in_stock', videos, ...extra,
});
const created = await f('/api/products', { method: 'POST', headers: { ...admin, 'Content-Type': 'application/json' }, body: JSON.stringify(product([
  { url: u1.absoluteUrl, size: u1.size, width: 360, height: 640, duration: 2, poster: 'https://images.example/cover.jpg' },
  { url: u2.url, width: 640, height: 360 },
  { url: 'https://cdn.example/lookbook.mp4' },
  { url: 'http://cdn.example/insecure.mp4' },
  { url: 'https://evil.example/api/product-video/0f8fad5b-d9cb-469f-a165-70867728950e.mp4' },
])) });
assert.equal(created.status, 200, 'product with videos saved');
const saved: any = ((await created.json()) as any).product;
assert.deepEqual(saved.videos.map((v: any) => v.source), ['upload', 'upload', 'external'], 'invalid links dropped');

const adminList: any[] = await (await f('/api/admin/products', { headers: admin })).json();
const stored = adminList.find(p => p.id === 'video-test-bag');
assert.equal(stored.videos.length, 3, 'videos persisted in D1 with the product'); assert.equal(stored.videos[0].poster, 'https://images.example/cover.jpg');

// Publish → visible on the storefront with its videos
const pub = await f('/api/products/video-test-bag', { method: 'PUT', headers: { ...admin, 'Content-Type': 'application/json' },
  body: JSON.stringify(product(stored.videos, { isActive: true, visibilityChanged: true })) });
assert.equal(pub.status, 200);
const publicList: any[] = await (await f('/api/products')).json();
assert.equal(publicList.find(p => p.id === 'video-test-bag')?.videos.length, 3, 'storefront receives the videos');

// Edit: reorder + delete the WebM → its R2 object is removed after saving
const reordered = [stored.videos[2], stored.videos[0]];
const edit = await f('/api/products/video-test-bag', { method: 'PUT', headers: { ...admin, 'Content-Type': 'application/json' }, body: JSON.stringify(product(reordered)) });
assert.equal(edit.status, 200);
const after: any = ((await edit.json()) as any).product;
assert.deepEqual(after.videos.map((v: any) => v.url), [stored.videos[2].url, stored.videos[0].url], 'order kept');
assert.equal((await f(p2)).status, 404, 'removed upload deleted from R2');
assert.equal((await f(p1, { headers: { Range: 'bytes=0-9' } })).status, 206, 'kept upload still served');

// Replace: a new upload takes the place of the MP4 → old file deleted
const r3 = await upload(mp4, 'video/mp4'); const u3: any = await r3.json();
await f('/api/products/video-test-bag', { method: 'PUT', headers: { ...admin, 'Content-Type': 'application/json' }, body: JSON.stringify(product([after.videos[0], { url: u3.url }])) });
assert.equal((await f(p1)).status, 404, 'replaced upload deleted');
assert.equal((await f(u3.url, { method: 'HEAD' })).status, 200);

// Remove every video → product works like before
const none = await f('/api/products/video-test-bag', { method: 'PUT', headers: { ...admin, 'Content-Type': 'application/json' }, body: JSON.stringify(product([])) });
const plain: any = ((await none.json()) as any).product;
assert.equal(plain.videos, undefined, 'no empty videos field stored');
assert.equal((await f(u3.url)).status, 404);

// Existing products without videos are untouched
const catalog: any[] = await (await f('/api/products')).json();
const legacy = catalog.find(p => p.id === 'tente-dome-camping-2-3-personnes');
assert.ok(legacy && legacy.videos === undefined && legacy.image, 'existing product without videos unchanged');
console.log('Local product video integration passed: auth, type/size/signature checks, R2 upload, range streaming, save, publish, reorder, replace, delete, legacy products');
