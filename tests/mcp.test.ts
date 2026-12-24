import assert from 'node:assert/strict';
import { handleMcpRoutes } from '../cloudflare/mcp';
import { fileUrlAllowed, sniffImage } from '../cloudflare/mcp/images';
import { isAllowedRedirect } from '../cloudflare/mcp/oauth';
import { check } from '../cloudflare/mcp/schema';
import { chatgptPrincipal, TOOLS, toolList } from '../cloudflare/mcp/tools';

// Adresses de fichiers : ChatGPT uniquement.
for (const u of ['https://files.oaiusercontent.com/file-x?sig=1', 'https://sdmntpr.eu.oaiusercontent.com/a', 'https://chatgpt.com/backend-api/estuary/content?id=1']) assert.ok(fileUrlAllowed(u), u);
for (const u of ['http://files.oaiusercontent.com/a', 'https://oaiusercontent.com.evil.example/a', 'https://eviloaiusercontent.com/a', 'https://files.oaiusercontent.com:8443/a', 'https://u:p@files.oaiusercontent.com/a', 'https://127.0.0.1/a', 'https://chatgpt.com.evil.example/a', 'data:image/png;base64,AA', 'x']) assert.equal(fileUrlAllowed(u), null, u);
assert.ok(fileUrlAllowed('http://127.0.0.1:9/a', 'http://127.0.0.1:9')); assert.equal(fileUrlAllowed('http://127.0.0.1:10/a', 'http://127.0.0.1:9'), null);
assert.equal(sniffImage(new TextEncoder().encode('<svg onload=alert(1)>')), null); assert.equal(sniffImage(new Uint8Array([255, 216, 255, 0])), 'image/jpeg');

for (const u of ['https://chatgpt.com/connector_platform_oauth_redirect', 'https://chatgpt.com/connector/oauth/AbC_1-2']) assert.ok(isAllowedRedirect(u));
for (const u of ['https://chatgpt.com/', 'https://chatgpt.com/connector/oauth/a/../../x', 'https://chatgpt.com.evil.example/connector/oauth/a', 'http://chatgpt.com/connector/oauth/a', 'https://chatgpt.com/connector/oauth/a?x=1', null]) assert.equal(isAllowedRedirect(u), false, String(u));

// Droits de ChatGPT : jamais les coûts, commandes, clients, finances, personnel.
const all = chatgptPrincipal('g', new Set(['products.read', 'products.write', 'products.publish']));
assert.equal(all.isOwner, false); for (const p of all.permissions) assert.match(p, /^(products|categories|inventory)\./); assert.ok(!all.permissions.has('products.delete'));
assert.equal(chatgptPrincipal('g', new Set(['products.read'])).permissions.has('products.edit'), false);

// Schémas : chaque champ documenté, objets fermés.
const walk = (s: any, path: string) => { assert.ok(s.type, path); if (path.includes('.')) assert.ok(s.description || path.endsWith('[]'), 'description manquante : ' + path); if (s.type === 'object' && !path.includes('upload_product_images.images')) assert.equal(s.additionalProperties, false, path); for (const [k, v] of Object.entries(s.properties || {})) walk(v, `${path}.${k}`); if (s.items) walk(s.items, path + '[]'); for (const r of s.required || []) assert.ok(s.properties[r], path + r); };
assert.equal(toolList.length, 9); for (const t of TOOLS) walk(t.inputSchema, t.name);
const errs: string[] = [], out = check(TOOLS.find(t => t.name === 'update_product')!.inputSchema, { product_id: 'a', sku: null, compare_at_price: null, tags: null, constructor: 1 }, '', errs);
assert.deepEqual(Object.keys(out).sort(), ['compare_at_price', 'product_id', 'sku']); assert.equal(errs.length, 1, errs.join());

// CIMD : document d'identité de ChatGPT, lu uniquement sur chatgpt.com.
const DB = { prepare: () => ({ bind() { return this; }, run: async () => ({}), first: async () => null, all: async () => ({ results: [] }) }), batch: async () => [] };
const env: any = { DB }, real = globalThis.fetch, cid = 'https://chatgpt.com/oauth/client.json', calls: string[] = [];
const ask = (client_id: string, extra = {}) => { const url = new URL('https://globabox.com/api/oauth/authorize?' + new URLSearchParams({ response_type: 'code', client_id, redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect', code_challenge: 'a'.repeat(43), code_challenge_method: 'S256', resource: 'https://globabox.com/mcp', ...extra })); return handleMcpRoutes(new Request(url), env, url); };
try {
  let doc: any = { client_id: cid, client_name: 'ChatGPT <b>', redirect_uris: ['https://chatgpt.com/connector_platform_oauth_redirect'] };
  globalThis.fetch = (async (u: any) => { calls.push(String(u)); return Response.json(doc); }) as any;
  const good = (await ask(cid))!; assert.equal(good.status, 200); const html = await good.text(); assert.ok(html.includes('ChatGPT &lt;b&gt;'));
  assert.match((await ask(cid, { resource: 'https://autre.example/mcp' }))!.headers.get('location')!, /error=invalid_target/);
  const n = calls.length; assert.equal((await ask('https://evil.example/client.json'))!.status, 400); assert.equal((await ask('https://127.0.0.1/x'))!.status, 400); assert.equal(calls.length, n, 'no request to other hosts');
  doc = { ...doc, client_id: 'https://chatgpt.com/autre.json' }; assert.equal((await ask(cid))!.status, 400, 'client_id must match the document');
  doc = { client_id: cid, redirect_uris: ['https://evil.example/cb'] }; assert.equal((await ask(cid))!.status, 400);
} finally { globalThis.fetch = real; }

// Sans limiteur configuré, tout est refusé ; les autres adresses du site ne sont pas touchées.
const go = (p: string, init?: RequestInit) => { const url = new URL('https://globabox.com' + p); return handleMcpRoutes(new Request(url, init), env, url); };
assert.equal((await go('/mcp', { method: 'POST', body: '{}' }))!.status, 429); assert.equal((await go('/api/oauth/register', { method: 'POST', body: '{}' }))!.status, 429);
for (const p of ['/', '/api/products', '/api/orders', '/mcpx', '/api/oauthx']) assert.equal(await go(p), null, p);
console.log('MCP unit tests passed');
