import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { deflateSync } from 'node:zlib';

// ChatGPT connector against Wrangler dev + LOCAL D1. Never point at production.
const base = process.env.GB_TEST_BASE_URL, filesPort = Number(process.env.GB_TEST_FILES_PORT);
if (!base || !/^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(base)) throw new Error('GB_TEST_BASE_URL must be localhost');
let n = 1, ip = 1; const nextIp = () => `198.52.${Math.floor(ip / 250)}.${ip++ % 250}`;
const f = (path: string, init: RequestInit = {}) => fetch(base + path, { redirect: 'manual', ...init, headers: { 'cf-connecting-ip': nextIp(), ...(init.headers || {}) } });
/** Fait vieillir des jetons dans la base LOCALE du test, au lieu d'attendre une heure. */
const sql = (command: string) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--config', 'wrangler.staging.jsonc', '--local', '--persist-to', process.env.GB_TEST_PERSIST!, '--command', command], { stdio: 'pipe' });
const USER = 'ci_test_admin', PASS = 'CI_Only_Not_A_Real_Password_2026', section = (s: string) => console.log('· ' + s);

// ---------- Photos de test ----------
const crc = (b: Buffer) => { let c = ~0; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0); } return ~c >>> 0; };
function png(w: number, h: number, rgb: number[]) {
  const chunk = (t: string, d: Buffer) => { const x = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc(x)); return Buffer.concat([n, x, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const raw = Buffer.alloc(h * (1 + w * 3)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) raw[y * (1 + w * 3) + 1 + x * 3 + k] = (rgb[k] + ((x + y) >> 5)) & 255;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const files: Record<string, Buffer> = { '/noir.png': png(1600, 1000, [30, 30, 30]), '/beige.png': png(1300, 1300, [200, 170, 130]), '/bag.png': png(900, 700, [120, 40, 40]), '/tiny.png': png(50, 50, [1, 2, 3]), '/fake.png': Buffer.from('<script>alert(1)</script>') };
const server = createServer((q, s) => {
  if (q.url === '/redirect') { s.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data' }); return s.end(); }
  if (q.url === '/huge') { s.writeHead(200); const b = Buffer.alloc(1_000_000); let n = 0; const go = () => { while (n++ < 30) if (!s.write(b)) return s.once('drain', go); s.end(); }; return void go(); }
  const b = files[q.url || '']; s.writeHead(b ? 200 : 404); s.end(b);
}).listen(filesPort, '127.0.0.1');
const file = (name: string) => ({ download_url: `http://127.0.0.1:${filesPort}/${name}`, file_id: 'file_' + name, mime_type: 'image/png', file_name: name });

// ---------- OAuth, comme le fait ChatGPT ----------
const REDIRECT = 'https://chatgpt.com/connector_platform_oauth_redirect', RESOURCE = base + '/mcp', OAUTH_CHALLENGE = /resource_metadata="([^"]+)"/;
const form = (path: string, values: Record<string, string>, headers: Record<string, string> = {}) => f(path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(values) });
const register = async () => (await (await f('/api/oauth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'ChatGPT', redirect_uris: [REDIRECT], token_endpoint_auth_method: 'none' }) })).json() as any).client_id as string;
const pkce = () => { const verifier = randomBytes(40).toString('base64url'); return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') }; };
const request = (client_id: string, challenge: string, scope = 'products.read products.write products.publish') => ({ response_type: 'code', client_id, redirect_uri: REDIRECT, scope, state: 'st&te', code_challenge: challenge, code_challenge_method: 'S256', resource: RESOURCE });
async function connect(scope?: string) {
  const client = await register(), p = pkce(), r = await form('/api/oauth/authorize', { ...request(client, p.challenge, scope), username: USER, password: PASS, decision: 'allow' }, { Origin: base! });
  assert.equal(r.status, 303, await r.text());
  const back = new URL(r.headers.get('location')!); assert.equal(back.origin + back.pathname, REDIRECT); assert.equal(back.searchParams.get('state'), 'st&te'); assert.equal(back.searchParams.get('iss'), base);
  const exchange = { grant_type: 'authorization_code', code: back.searchParams.get('code')!, client_id: client, redirect_uri: REDIRECT, code_verifier: p.verifier, resource: RESOURCE };
  const t = await form('/api/oauth/token', exchange), body: any = await t.json(); assert.equal(t.status, 200, JSON.stringify(body));
  return { client, exchange, ...body } as { client: string; exchange: Record<string, string>; access_token: string; refresh_token: string; scope: string };
}

section('Découverte et authentification');
{
  const r = await f('/mcp', { method: 'POST', body: '{}' }); assert.equal(r.status, 401);
  const meta = r.headers.get('www-authenticate')!.match(OAUTH_CHALLENGE)![1]; assert.equal(meta, base + '/.well-known/oauth-protected-resource/mcp');
  const pr: any = await (await fetch(meta)).json(); assert.equal(pr.resource, RESOURCE); assert.deepEqual(pr.authorization_servers, [base]);
  const as: any = await (await f('/.well-known/oauth-authorization-server')).json();
  assert.equal(as.issuer, base); assert.deepEqual(as.code_challenge_methods_supported, ['S256']); assert.equal(as.client_id_metadata_document_supported, true); assert.equal(as.authorization_response_iss_parameter_supported, true);
  assert.equal((await f('/api/oauth/register', { method: 'POST', body: JSON.stringify({ redirect_uris: ['https://evil.example/cb'] }) })).status, 400, 'foreign redirect refused');
  const client = await register(), p = pkce(), q = request(client, p.challenge);
  const page = await f('/api/oauth/authorize?' + new URLSearchParams(q)); assert.equal(page.status, 200); assert.equal(page.headers.get('x-frame-options'), 'DENY'); assert.match(await page.text(), /Autoriser ChatGPT/);
  assert.equal((await f('/api/oauth/authorize?' + new URLSearchParams({ ...q, redirect_uri: 'https://evil.example/cb' }))).status, 400, 'never redirects elsewhere');
  assert.match((await f('/api/oauth/authorize?' + new URLSearchParams({ ...q, code_challenge_method: 'plain' }))).headers.get('location')!, /error=invalid_request/);
  const xss = await (await f('/api/oauth/authorize?' + new URLSearchParams({ ...q, state: '"><script>x</script>' }))).text(); assert.ok(!xss.includes('<script>x'));
  assert.equal((await form('/api/oauth/authorize', { ...q, username: USER, password: PASS, decision: 'allow' })).status, 403, 'no Origin = refused');
  assert.equal((await form('/api/oauth/authorize', { ...q, username: USER, password: PASS, decision: 'allow' }, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await form('/api/oauth/authorize', { ...q, username: USER, password: 'wrong-password', decision: 'allow' }, { Origin: base })).status, 401);
  assert.match((await form('/api/oauth/authorize', { ...q, decision: 'deny' }, { Origin: base })).headers.get('location')!, /error=access_denied.*iss=/);
}
const login = await f('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify({ username: USER, password: PASS }) });
const cookie = login.headers.get('set-cookie')!.split(';')[0];
const admin = (path: string, method = 'GET', body?: unknown, c = cookie) => f(path, { method, headers: { Cookie: c, Origin: base, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
{
  // Un employé, même gestionnaire de produits, ne peut pas connecter ChatGPT.
  const made: any = await (await admin('/api/admin/staff', 'POST', { username: 'produits.mcp', name: 'P', role: 'product_manager' })).json(), p = pkce();
  assert.equal((await form('/api/oauth/authorize', { ...request(await register(), p.challenge), username: 'produits.mcp', password: made.temporaryPassword, decision: 'allow' }, { Origin: base })).status, 403);
}
const main = await connect(), token = main.access_token;
{
  const wrong = await connect(); // Rejouer un code coupe la connexion qu'il avait ouverte.
  assert.equal((await form('/api/oauth/token', wrong.exchange)).status, 400);
  assert.equal((await rpc('ping', {}, wrong.access_token)).status, 401, 'code replay revokes the grant');
  const p = pkce(), client = await register(), r = await form('/api/oauth/authorize', { ...request(client, p.challenge), username: USER, password: PASS, decision: 'allow' }, { Origin: base });
  const code = new URL(r.headers.get('location')!).searchParams.get('code')!;
  assert.equal((await form('/api/oauth/token', { grant_type: 'authorization_code', code, client_id: client, redirect_uri: REDIRECT, code_verifier: 'x'.repeat(50) })).status, 400, 'bad PKCE');
  const again = await connect('products.read'), n = await form('/api/oauth/token', { grant_type: 'refresh_token', refresh_token: again.refresh_token, client_id: again.client, resource: RESOURCE }), fresh: any = await n.json();
  assert.equal(n.status, 200); assert.notEqual(fresh.refresh_token, again.refresh_token); assert.equal(fresh.scope, 'products.read');
  assert.equal((await form('/api/oauth/token', { grant_type: 'refresh_token', refresh_token: fresh.refresh_token, client_id: again.client, scope: 'products.write' })).status, 400, 'no scope escalation');
  assert.equal((await form('/api/oauth/token', { grant_type: 'refresh_token', refresh_token: fresh.refresh_token, client_id: 'other' })).status, 400);
  assert.equal((await form('/api/oauth/token', { grant_type: 'refresh_token', refresh_token: fresh.refresh_token, client_id: again.client, resource: 'https://other.example/mcp' })).status, 400);
  assert.equal((await rpc('ping', {}, fresh.refresh_token)).status, 401, 'refresh token is not an access token');
}

// ---------- Appels MCP ----------
const MODERN = '2026-07-28';
async function rpc(method: string, params: any = {}, tk = token, headers: Record<string, string> = {}) {
  const r = await f('/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: 'Bearer ' + tk, ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: n++, method, params }) });
  return { status: r.status, body: await r.json().catch(() => null) as any };
}
const modern = (method: string, params: any = {}, headers: Record<string, string> = {}, version = MODERN) => rpc(method, { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': version, 'io.modelcontextprotocol/clientCapabilities': {} } }, token, { 'MCP-Protocol-Version': version, 'Mcp-Method': method, ...(method === 'tools/call' ? { 'Mcp-Name': params.name } : {}), ...headers });
async function tool(name: string, args: any = {}, tk = token) { const r = await rpc('tools/call', { name, arguments: args }, tk); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.ok(r.body.result, JSON.stringify(r.body)); return { ...r.body.result.structuredContent, _error: r.body.result.isError, _raw: r.body.result }; }
const ok = async (name: string, args: any = {}) => { const r = await tool(name, args); assert.equal(r._error, false, `${name}: ${JSON.stringify(r).slice(0, 900)}`); return r; };
const no = async (name: string, args: any, code: string, tk = token) => { const r = await tool(name, args, tk); assert.equal(r._error, true, `${name} should fail`); assert.equal(r.error, code, JSON.stringify(r).slice(0, 900)); return r; };

section('Protocole MCP, deux générations');
const TOOL_NAMES = ['list_categories', 'list_attributes', 'search_products', 'get_product', 'upload_product_images', 'create_product', 'update_product', 'preview_product', 'publish_product'];
{
  const i = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } }); assert.equal(i.body.result.protocolVersion, '2025-06-18');
  assert.equal((await rpc('initialize', { protocolVersion: '1999-01-01' })).body.result.protocolVersion, '2025-11-25');
  assert.deepEqual((await rpc('ping')).body.result, {}); assert.equal((await rpc('nope')).body.error.code, -32601);
  const l = (await rpc('tools/list')).body.result.tools; assert.deepEqual(l.map((t: any) => t.name), TOOL_NAMES);
  for (const t of l) { assert.equal(t.inputSchema.type, 'object'); assert.ok(t.description.startsWith('Use this')); assert.equal(t.securitySchemes[0].type, 'oauth2'); assert.deepEqual(t.securitySchemes, t._meta.securitySchemes); assert.equal(typeof t.annotations.readOnlyHint, 'boolean'); }
  assert.deepEqual(l.find((t: any) => t.name === 'upload_product_images')._meta['openai/fileParams'], ['images']);
  const d = await modern('server/discover'); assert.equal(d.status, 200, JSON.stringify(d.body)); assert.equal(d.body.result.resultType, 'complete'); assert.ok(d.body.result.supportedVersions.includes(MODERN));
  const ml = await modern('tools/list'); assert.equal(ml.body.result.tools.length, 9); assert.equal(typeof ml.body.result.ttlMs, 'number'); assert.ok(ml.body.result.cacheScope);
  assert.equal((await modern('tools/call', { name: 'list_categories', arguments: {} })).body.result.resultType, 'complete');
  assert.equal((await modern('tools/list', {}, { 'Mcp-Method': 'ping' })).body.error.code, -32020); assert.equal((await modern('tools/call', { name: 'list_categories' }, { 'Mcp-Name': 'publish_product' })).status, 400);
  const u = await modern('tools/list', {}, {}, '2099-01-01'); assert.equal(u.status, 400); assert.equal(u.body.error.code, -32022); assert.ok(u.body.error.data.supported.includes(MODERN));
  assert.equal((await modern('nope')).status, 404); assert.equal((await rpc('tools/call', { name: 'delete_product' })).body.error.code, -32602);
  const auth = { Authorization: 'Bearer ' + token };
  assert.equal((await f('/mcp', { method: 'POST', headers: auth, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) })).status, 202);
  assert.equal((await f('/mcp', { headers: auth })).status, 405); assert.equal((await f('/mcp', { method: 'DELETE', headers: auth })).status, 405);
  assert.equal((await f('/mcp', { method: 'POST', headers: { ...auth, Origin: 'https://evil.example' }, body: '{}' })).status, 403);
  assert.equal((await f('/mcp', { method: 'POST', headers: auth, body: '{bad' })).status, 400); assert.equal((await f('/mcp', { method: 'POST', headers: auth, body: '[]' })).status, 400);
  assert.equal((await f('/mcp', { method: 'POST', headers: auth, body: 'x'.repeat(600_000) })).status, 413);
}

section('Isolation : ni commandes, ni clients, ni paiements');
for (const p of ['/api/orders', '/api/admin/customers', '/api/admin/crm/customers', '/api/admin/finance/overview', '/api/admin/staff', '/api/admin/me', '/api/admin/audit']) assert.ok([401, 403, 404].includes((await f(p, { headers: { Authorization: 'Bearer ' + token } })).status), p);

section('Catégories, couleurs, tailles');
{
  // Tout premier appel sur une base sans les tables de variantes.
  assert.equal((await ok('search_products', { query: 'atl' })).total, 0);
  const c = await ok('list_categories'); assert.ok(c.categories.some((x: any) => x.id === 'chaussures')); assert.ok(c.categories.find((x: any) => x.id === 'women').subcategories.length);
  assert.ok((await ok('list_attributes', { kind: 'colors', query: 'noir' })).items.some((x: any) => x.id === 'noir'));
  assert.ok((await ok('list_attributes', { kind: 'colors', query: 'أسود' })).total > 0);
  assert.ok((await ok('list_attributes', { kind: 'sizes', category: 'chaussures', query: '39' })).items.some((x: any) => x.size_group === 'shoes-eu'));
  assert.ok((await ok('list_attributes', { kind: 'attributes' })).items.some((x: any) => x.id === 'marque'));
}

section('Photos');
let noir = '', beige = '', bag = '';
{
  const r = await ok('upload_product_images', { images: [file('noir.png'), file('beige.png'), file('tiny.png')] });
  assert.equal(r.uploaded, 2, JSON.stringify(r)); assert.equal(r.images[2].error, 'image_too_small'); noir = r.images[0].url; beige = r.images[1].url;
  const m = await fetch(noir), b = Buffer.from(await m.arrayBuffer()); assert.equal(m.headers.get('content-type'), 'image/webp'); assert.equal(b.toString('latin1', 8, 12), 'WEBP'); assert.ok(b.length <= 750_000);
  assert.equal(r.images[0].width, 1200); assert.equal(r.images[0].height, 1200);
  const again = await ok('upload_product_images', { images: [file('noir.png')] }); assert.equal(again.images[0].url, noir); assert.equal(again.images[0].already_uploaded, true);
  bag = (await ok('upload_product_images', { images: [file('bag.png')] })).images[0].url;
  await no('upload_product_images', { images: [file('fake.png')] }, 'not_an_image'); await no('upload_product_images', { images: [file('redirect')] }, 'file_host_refused'); await no('upload_product_images', { images: [file('huge')] }, 'file_too_large');
  await no('upload_product_images', { images: [file('missing.png')] }, 'file_unavailable');
  for (const u of ['http://169.254.169.254/x', 'https://evil.example/a.png', 'file:///etc/passwd', 'https://oaiusercontent.com.evil.example/a']) await no('upload_product_images', { images: [{ download_url: u, file_id: 'x' }] }, 'file_host_refused');
}

const t3 = (fr: string, ar: string, en: string) => ({ fr, ar, en });
const shoe = {
  name: t3('Baskets Atlas en toile', 'حذاء رياضي أطلس من القماش', 'Atlas Canvas Sneakers'), description: t3('Baskets légères en toile.', 'حذاء خفيف من القماش.', 'Light canvas sneakers.'), category: 'chaussures', brand: 'Atlas', gender: 'Homme', price: 299, compare_at_price: 399, sku: 'ATL-01',
  variants: ['39', '40'].flatMap(size => [{ color: 'Noir', size, stock: 4 }, { color: 'beige', size, stock: 0, price: 319 }]).map((v, i) => i === 0 ? { ...v, promo_price: 249 } : v),
  colors: [{ color: 'Noir', images: [{ url: '', alt: t3('Baskets noires vues de profil', 'حذاء أسود من الجانب', 'Black sneakers, side view') }] }, { color: 'beige', images: [{ url: '', alt: t3('Baskets beiges', 'حذاء بيج', 'Beige sneakers') }] }],
  specs: [{ attribute: 'matiere', value: { fr: 'Toile', ar: 'قماش', en: 'Canvas' } }], seo: { slug: 'baskets-atlas-toile', title: 'Baskets Atlas en toile', description: 'Baskets Atlas légères, livrées partout au Maroc.' },
};
shoe.colors[0].images[0].url = noir; shoe.colors[1].images[0].url = beige;
const publicList = async () => (await (await f('/api/products')).json() as any) as any[];
const find = async (id: string) => { const l: any = await publicList(); return (Array.isArray(l) ? l : l.products).find((p: any) => p.id === id); };

section('Création d’un brouillon avec variantes');
const id = 'baskets-atlas-toile';
{
  const p = await ok('create_product', shoe);
  assert.equal(p.product_id, id); assert.equal(p.status, 'draft'); assert.equal(p.variants.length, 4); assert.equal(p.brand, 'Atlas'); assert.equal(p.gender, 'Homme');
  assert.equal(new Set(p.variants.map((v: any) => v.sku)).size, 4); assert.ok(p.variants.every((v: any) => v.sku.startsWith('ATL-01')), JSON.stringify(p.variants)); assert.equal(p.variants[0].promo_price_mad, 249); assert.equal(p.variants[1].price_mad, 319);
  assert.equal(p.ready_to_publish, true, JSON.stringify(p.blocking)); assert.deepEqual(p.advice, [], JSON.stringify(p.advice)); assert.equal(p.colors[0].images[0].alt.ar, 'حذاء أسود من الجانب');
  assert.equal(await find(id), undefined, 'draft is not public'); assert.equal((await f('/api/products/' + id)).status === 200, false);
  const raw = JSON.stringify(await tool('get_product', { product_id: id })); assert.ok(!raw.includes('purchasePrice'));
}

section('Doublons et validation');
{
  await no('create_product', { ...shoe, seo: {}, sku: 'ZZZ-1' }, 'possible_duplicate');
  await no('create_product', { name: { fr: 'Tout autre article' }, category: 'sacs', sku: 'atl-01', allow_duplicate: true }, 'duplicate_reference');
  await no('create_product', { name: { fr: 'Pochette unique' }, category: 'sacs', images: [{ url: noir }] }, 'possible_duplicate');
  await no('create_product', { name: { fr: 'Pochette lune' }, category: 'sacs', seo: { slug: id } }, 'slug_taken');
  await no('create_product', { name: { fr: 'X' }, category: 'inconnue' }, 'unknown_category');
  await no('create_product', { name: { fr: 'Pochette lune' }, category: 'sacs', images: [{ url: 'https://evil.example/a.png' }] }, 'unknown_image');
  await no('create_product', { name: { fr: 'Pochette lune' }, category: 'sacs', price: 100, compare_at_price: 90 }, 'compare_at_not_higher');
  await no('create_product', { name: { fr: 'Pochette lune' }, category: 'women', variants: [{ color: 'zorglub', size: 'M' }] }, 'unknown_color');
  await no('create_product', { name: { fr: 'Pochette lune' }, category: 'women', variants: [{ color: 'noir', size: 'M' }, { color: 'noir', size: 'M' }] }, 'duplicate_combination');
  await no('create_product', { name: { fr: 'Pochette lune' }, category: 'women', variants: [{ color: 'noir', size: 'M' }, { color: 'noir' }] }, 'incomplete_variant');
  for (const bad of [{ price: -5 }, { price: '100' }, { isActive: true }, { purchasePrice: 3 }, { stock: 1.5 }, { name: { fr: '' } }, { __proto__x: 1 }]) await no('create_product', { name: { fr: 'Pochette lune' }, category: 'sacs', ...bad }, 'invalid_arguments');
  const r = await no('create_product', {}, 'invalid_arguments'); assert.equal(r.details.length, 2);
  assert.equal((await ok('search_products', { query: 'pochette' })).total, 0, 'refusals create nothing');
  assert.equal((await ok('search_products', { query: 'atl-01' })).products[0].product_id, id); assert.equal((await ok('search_products', { query: 'أطلس' })).total, 1);
}

section('Aperçu et accord du propriétaire');
const approveAt = async (link: string, extra: Record<string, string> = {}, headers: Record<string, string> = { Cookie: cookie, Origin: base! }) => { const path = new URL(link).pathname, html = await (await f(path)).text(), version = html.match(/name="version" value="([a-f0-9]+)"/)?.[1] || ''; return form(path, { version, ...extra }, headers); };
let link = '';
{
  await no('publish_product', { product_id: id }, 'owner_approval_required'); assert.equal(await find(id), undefined);
  const v = await ok('preview_product', { product_id: id }); link = v.preview_url; assert.equal(v.approved_by_owner, false);
  const path = new URL(link).pathname, html = await (await f(path)).text(); assert.match(html, /Baskets Atlas en toile/); assert.match(html, /Mot de passe/);
  const data = await f(path + '/data'), d: any = await data.json(); assert.equal(data.status, 200); assert.equal(d.id, id); assert.equal(d.variants.items?.length ?? d.variants.variants?.length ?? d.variants.length, 4, JSON.stringify(d.variants).slice(0, 300)); assert.ok(!/purchasePrice|supplier/.test(JSON.stringify(d)));
  assert.equal((await approveAt(link, {}, { Origin: base! })).status, 401, 'approval needs the owner'); assert.equal((await approveAt(link, {}, { Cookie: cookie, Origin: 'https://evil.example' })).status, 403);
  assert.equal((await approveAt(link, { version: 'a'.repeat(32) })).status, 409); assert.equal((await approveAt(link, {}, { Authorization: 'Bearer ' + token, Origin: base! })).status, 401, 'ChatGPT cannot approve itself');
  await no('publish_product', { product_id: id }, 'owner_approval_required');
  assert.match(await (await approveAt(link)).text(), /Accord enregistré/); assert.equal((await ok('preview_product', { product_id: id })).approved_by_owner, true);
  // Toute modification après l'accord l'annule.
  await ok('update_product', { product_id: id, price: 289 }); await no('publish_product', { product_id: id }, 'owner_approval_required');
  // Un enregistrement refusé ne fait pas perdre l'accord du propriétaire (SKU pris entre-temps par un autre produit).
  await approveAt(link); const clash = (await ok('get_product', { product_id: id })).variants[0].sku;
  sql(`INSERT INTO products (id, category, name_fr, price_mad, image_url, active, data_json) VALUES ('conflit', 'sacs', 'Conflit', 1, '', 0, json_object('id','conflit','name',json_object('fr','Conflit'),'sku','${clash}'))`);
  await no('publish_product', { product_id: id }, 'duplicate_sku'); assert.equal(await find(id), undefined);
  sql("DELETE FROM products WHERE id = 'conflit'"); assert.equal((await ok('preview_product', { product_id: id })).approved_by_owner, true, 'approval kept after a failed save');
  assert.equal((await ok('publish_product', { product_id: id })).result, 'published');
  const live = await find(id); assert.ok(live); assert.equal(live.price > 0, true); assert.ok(!JSON.stringify(live).includes('purchasePrice'));
  assert.equal((await ok('publish_product', { product_id: id })).result, 'already_published');
  assert.equal((await f('/api/mcp/preview/' + 'a'.repeat(64))).status, 404);
}

section('Modification d’un produit en ligne : en attente jusqu’à l’accord');
{
  const before = JSON.stringify(await find(id));
  const u = await ok('update_product', { product_id: id, description: { fr: 'Nouvelle description.' }, variants: [{ color: 'noir', size: '39', stock: 9 }, { color: 'noir', size: '41', stock: 2 }] });
  assert.equal(u.result, 'awaiting_approval'); assert.equal(u.pending_changes, true); assert.equal(u.variants.length, 5); assert.equal(JSON.stringify(await find(id)), before, 'shop unchanged');
  const pub: any = await (await f(new URL(u.preview_url).pathname + '/data')).json(); assert.equal(pub.description.fr, 'Nouvelle description.');
  await no('publish_product', { product_id: id }, 'owner_approval_required');
  // Vente entre-temps : le stock est ajusté par différence, la vente n'est pas effacée.
  const d: any = await (await admin(`/api/admin/products/${id}/variants`)).json(), v39 = d.variants?.find((v: any) => v.options.couleur === 'noir' && Object.values(v.options).some((x: any) => String(x).includes('39')));
  assert.ok(v39, 'variant visible in the admin editor: ' + JSON.stringify(d).slice(0, 300));
  const order = await f('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullName: 'Client Test', phoneNumber: '0612345678', city: 'Agadir', deliveryAddress: 'Rue Test 1, Agadir', items: [{ productId: id, variantId: v39.id, quantity: 1, price: 249 }], total: 249 + 35 }) });
  assert.ok(order.ok, 'order ' + await order.clone().text());
  const sold: any = await order.json(); for (const status of ['confirmed', 'shipped', 'delivered']) { const r = await admin('/api/orders/' + sold.order.id, 'PUT', { status }); assert.ok(r.ok, status + await r.text()); }
  await approveAt(u.preview_url); assert.equal((await ok('publish_product', { product_id: id })).result, 'published');
  const g = await ok('get_product', { product_id: id }); assert.equal(g.description.fr, 'Nouvelle description.'); assert.equal(g.description.ar, 'حذاء خفيف من القماش.', 'other languages kept'); assert.equal(g.variants.find((v: any) => v.sku === v39.sku).stock, 8, '9 demandés, 1 vendu entre-temps'); assert.equal(g.pending_changes, undefined);
  await no('publish_product', { product_id: 'inconnu' }, 'product_not_found'); await no('update_product', { product_id: id, seo: { slug: 'autre' } }, 'slug_locked'); await no('update_product', { product_id: id }, 'invalid_arguments');
  // Modifié dans l'administration pendant l'attente : la préparation de ChatGPT n'écrase rien.
  await ok('update_product', { product_id: id, price: 310 });
  const all: any = await (await admin('/api/admin/products')).json(), cur = (Array.isArray(all) ? all : all.products).find((p: any) => p.id === id);
  assert.equal((await admin('/api/products/' + id, 'PUT', { ...cur, seoTitle: 'Titre fixé par Hassan' })).status, 200);
  await no('publish_product', { product_id: id }, 'product_changed'); const after = await ok('get_product', { product_id: id }); assert.equal(after.seo.title, 'Titre fixé par Hassan'); assert.equal(after.price_mad, 289);
}

section('Produit simple : stock, promotion, ALT, SKU retiré');
{
  const p = await ok('create_product', { name: t3('Sac Rubis', 'حقيبة روبي', 'Ruby Bag'), category: 'sacs', gender: 'Femme', images: [{ url: bag, alt: t3('Sac rouge', 'حقيبة حمراء', 'Red bag') }] });
  assert.equal(p.product_id, 'sac-rubis'); assert.equal(p.ready_to_publish, false); assert.ok(p.blocking.some((b: any) => b.code === 'missing_price')); await no('publish_product', { product_id: 'sac-rubis' }, 'publish_blocked');
  assert.equal((await approveAt(p.preview_url)).status, 409, 'incomplete sheet cannot be approved');
  const q = await ok('update_product', { product_id: 'sac-rubis', price: 450, compare_at_price: 600, stock: 3 }); assert.equal(q.stock, 3); assert.equal(q.compare_at_price_mad, 600); assert.equal(q.images[0].alt.en, 'Red bag');
  assert.equal((await ok('update_product', { product_id: 'sac-rubis', compare_at_price: null })).compare_at_price_mad, null);
  await approveAt(q.preview_url, { username: USER, password: PASS }, { Origin: base! }); await ok('publish_product', { product_id: 'sac-rubis' });
  const live = await find('sac-rubis'); assert.equal(live.price, 450); assert.equal(live.inStock, true); assert.equal(Object.values(live.imageAlts as any).length, 1);
  const n = await ok('update_product', { product_id: id, remove_variant_skus: [(await ok('get_product', { product_id: id })).variants.at(-1).sku] }); assert.equal(n.variants.length, 4);
}

section('Publication directe par le propriétaire depuis l’aperçu');
{
  // Sans genre certain (absent ou « Mixte »), un produit se crée en brouillon mais ne peut pas être publié.
  for (const gender of [undefined, 'Mixte']) { const g = await ok('create_product', { name: { fr: 'Étui Agate' + (gender || '') }, category: 'sacs', price: 90, images: [{ url: bag }], allow_duplicate: true, ...(gender ? { gender } : {}) }); assert.ok(g.blocking.some((b: any) => b.code === 'missing_gender')); }
  const d = await ok('create_product', { name: t3('Sac Topaze', 'حقيبة توباز', 'Topaz Bag'), category: 'sacs', gender: 'Femme', price: 320, stock: 4, sku: 'TOP-1', images: [{ url: bag }], allow_duplicate: true }), pid = d.product_id, now = { action: 'publish' };
  sql(`UPDATE products SET data_json = json_set(data_json, '$.purchasePrice', 111) WHERE id = '${pid}'`);
  assert.equal((await approveAt(d.preview_url, { ...now, username: USER, password: 'mauvais-mot-de-passe' }, { Origin: base! })).status, 401); assert.equal((await approveAt(d.preview_url, now, { Cookie: cookie, Origin: 'https://evil.example' })).status, 403);
  assert.equal((await approveAt(d.preview_url, now, { Authorization: 'Bearer ' + token, Origin: base! })).status, 401, 'ChatGPT cannot publish from the page'); assert.equal(await find(pid), undefined);
  assert.equal((await approveAt(d.preview_url, { ...now, version: 'b'.repeat(32) })).status, 409); assert.equal(await find(pid), undefined);
  // Un accord seul ne met rien en ligne.
  assert.match(await (await approveAt(d.preview_url)).text(), /pas encore en ligne/); assert.equal(await find(pid), undefined);
  const done = await approveAt(d.preview_url, now), html = await done.text(); assert.equal(done.status, 200); assert.match(html, /Cette fiche est en ligne/); assert.ok(html.includes('/?product=' + pid));
  const live = await find(pid); assert.equal(live.price, 320); assert.equal(live.inStock, true); assert.ok(!JSON.stringify(live).includes('purchasePrice'));
  const kept: any = await (await f('/api/admin/products', { headers: { Cookie: cookie } })).json(); assert.equal(kept.find((x: any) => x.id === pid).purchasePrice, 111, 'purchase price kept');
  assert.equal((await ok('publish_product', { product_id: pid })).result, 'already_published'); assert.equal((await approveAt(d.preview_url, now)).status, 409);
  // Modification d'un produit en ligne, appliquée depuis la page.
  const u = await ok('update_product', { product_id: pid, price: 310 }); assert.equal((await find(pid)).price, 320); await approveAt(u.preview_url, now); assert.equal((await find(pid)).price, 310);
}

section('Droits limités, révocation, journal, débit');
{
  const reader = await connect('products.read');
  for (const [name, args] of [['create_product', { name: { fr: 'Z' }, category: 'sacs' }], ['publish_product', { product_id: id }], ['upload_product_images', { images: [file('bag.png')] }]] as const) { const r = await no(name, args, 'insufficient_scope', reader.access_token); assert.match(r._raw._meta['mcp/www_authenticate'][0], /insufficient_scope/); }
  assert.equal((await tool('search_products', {}, reader.access_token))._error, false);
  assert.equal((await form('/api/oauth/connections', {}, { Origin: base })).status, 401);
  const html = await (await f('/api/oauth/connections', { headers: { Cookie: cookie } })).text(), grants = [...html.matchAll(/name="revoke" value="([^"]+)"/g)].map(m => m[1]); assert.ok(grants.length >= 2);
  await form('/api/oauth/revoke', { token: reader.refresh_token }); assert.equal((await rpc('ping', {}, reader.access_token)).status, 401);
  const log = JSON.stringify(await (await admin('/api/admin/audit?limit=200')).json());
  for (const a of ['mcp.connected', 'mcp.create_product', 'mcp.publish_approved', 'mcp.publish_product', 'mcp.upload_product_images']) assert.ok(log.includes(a), 'audit ' + a);
  assert.ok(!log.includes(token) && !log.includes('download_url'));
  let limited = 0; const flood = await connect('products.read'); for (let i = 0; i < 135 && !limited; i++) if ((await rpc('ping', {}, flood.access_token)).status === 429) limited = i;
  assert.ok(limited > 0, 'rate limit applies'); console.log('  limite atteinte après', limited, 'appels');
  await form('/api/oauth/connections', { revoke: 'all-unknown' }, { Origin: base, Cookie: cookie }); assert.equal((await rpc('ping')).status !== 401, true);
}
section('Expirations et réutilisation de jetons');
{
  const old = await connect('products.read'), reuse = await connect('products.read'), refresh = (c: typeof old, t = c.refresh_token) => form('/api/oauth/token', { grant_type: 'refresh_token', refresh_token: t, client_id: c.client });
  const next: any = await (await refresh(reuse)).json(); assert.equal((await refresh(reuse)).status, 200, 'two refreshes at the same time are tolerated');
  const draft = await ok('create_product', { name: { fr: 'Ceinture Saphir' }, category: 'sacs', gender: 'Homme', price: 90, images: [{ url: bag }], allow_duplicate: true }); await approveAt(draft.preview_url);
  const h = (t: string) => createHash('sha256').update(t).digest('hex');
  const p = pkce(), client = await register(), a = await form('/api/oauth/authorize', { ...request(client, p.challenge), username: USER, password: PASS, decision: 'allow' }, { Origin: base }), code = new URL(a.headers.get('location')!).searchParams.get('code')!;
  sql(`UPDATE mcp_tokens SET expires_at = 1 WHERE hash = '${h(old.access_token)}'; UPDATE mcp_tokens SET rotated_at = 1 WHERE hash = '${h(reuse.refresh_token)}'; UPDATE mcp_codes SET expires_at = 1 WHERE hash = '${h(code)}'; UPDATE mcp_approvals SET expires_at = 1; UPDATE mcp_previews SET expires_at = 1;`);
  assert.equal((await rpc('ping', {}, old.access_token)).status, 401, 'expired access token'); assert.equal((await refresh(old)).status, 200, 'refresh still works');
  assert.equal((await form('/api/oauth/token', { grant_type: 'authorization_code', code, client_id: client, redirect_uri: REDIRECT, code_verifier: p.verifier })).status, 400, 'expired code');
  assert.equal((await refresh(reuse)).status, 400); assert.equal((await rpc('ping', {}, next.access_token)).status, 401, 'reuse of an old refresh token cuts the whole connection');
  const late = await connect(); await no('publish_product', { product_id: draft.product_id }, 'owner_approval_required', late.access_token); assert.equal((await f(new URL(draft.preview_url).pathname)).status, 404, 'expired preview');
  const store = execFileSync('sh', ['-c', `cat $(find ${process.env.GB_TEST_PERSIST} -name '*.sqlite*')`], { maxBuffer: 1e9 }); for (const t of [token, main.refresh_token, late.access_token]) assert.ok(!store.includes(t), 'tokens are only stored hashed');
}
server.close();
console.log('MCP / ChatGPT connector tests passed');
process.exit(0);
