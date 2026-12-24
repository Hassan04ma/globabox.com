/**
 * Serveur d'autorisation OAuth 2.1 du connecteur ChatGPT.
 *
 * - Code d'autorisation + PKCE S256 obligatoire, clients publics, audience liée à l'URL du serveur MCP (RFC 8707).
 * - Clients : Client ID Metadata Document (CIMD) ou enregistrement dynamique (DCR). Dans les deux cas,
 *   seules les adresses de retour de ChatGPT sont acceptées : un autre site ne peut pas obtenir de code.
 * - Seul le propriétaire peut autoriser, avec son mot de passe d'administration.
 * - Codes et jetons sont aléatoires, stockés hachés et révocables. Le jeton de renouvellement change à chaque usage ;
 *   la réutilisation d'un ancien jeton coupe la connexion.
 */
import { audit, authenticate, safeEqual } from '../staff';
import { allowed, DAY, ensureMcpSchema, hashOf, HOUR, ipOf, json, MINUTE, randomToken, type McpEnv } from './common';
import { esc, loginFields, notice, ownerFor, ownerLogin, page, sameOrigin } from './pages';

export const SCOPES: Record<string, string> = {
  'products.read': 'Consulter les produits, catégories, couleurs, tailles et stocks',
  'products.write': 'Ajouter des photos, créer des brouillons et préparer des modifications',
  'products.publish': 'Publier une fiche après votre accord sur globabox.com',
};
const ALL_SCOPES = Object.keys(SCOPES);
const ACCESS_TTL = HOUR, REFRESH_TTL = 60 * DAY, CODE_TTL = 5 * MINUTE;
/** Deux renouvellements simultanés de ChatGPT ne doivent pas couper la connexion. */
const ROTATION_GRACE = MINUTE;

export const resourceOf = (url: URL) => url.origin + '/mcp';
export const metadataUrl = (url: URL) => url.origin + '/.well-known/oauth-protected-resource/mcp';
/** Adresses de retour officielles de ChatGPT (developers.openai.com/plugins/build/auth). */
export const isAllowedRedirect = (u: unknown): u is string => typeof u === 'string'
  && (u === 'https://chatgpt.com/connector_platform_oauth_redirect' || /^https:\/\/chatgpt\.com\/connector\/oauth\/[A-Za-z0-9_-]{1,200}$/.test(u));

export function challenge(url: URL, error?: string, description?: string, scope = ALL_SCOPES.join(' ')) {
  return 'Bearer ' + [`resource_metadata="${metadataUrl(url)}"`, `scope="${scope}"`, ...(error ? [`error="${error}"`, `error_description="${description || error}"`] : [])].join(', ');
}

// ---------- Clients ----------
interface Client { id: string; name: string; redirectUris: string[] }
const clientName = (v: unknown) => typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 80) || 'ChatGPT' : 'ChatGPT';
async function findClient(env: McpEnv, id: string): Promise<Client | null> {
  if (id.startsWith('https://')) {
    // CIMD : l'identifiant est l'adresse d'un document publié par ChatGPT. Aucun autre domaine n'est contacté.
    let u: URL; try { u = new URL(id); } catch { return null; }
    if (u.host !== 'chatgpt.com' || u.pathname === '/' || u.username || u.password || u.hash || id.length > 500) return null;
    try {
      const r = await fetch(u.href, { redirect: 'manual', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
      if (r.status !== 200 || Number(r.headers.get('content-length') || 0) > 65_536) return null;
      const text = await r.text(); if (text.length > 65_536) return null;
      const d = JSON.parse(text);
      if (d?.client_id !== id || !Array.isArray(d.redirect_uris)) return null;
      return { id, name: clientName(d.client_name), redirectUris: d.redirect_uris.filter(isAllowedRedirect) };
    } catch (e) { console.error('[GLOBABOX] client metadata unavailable', e); return null; }
  }
  const row = await env.DB.prepare('SELECT * FROM mcp_clients WHERE id = ?').bind(id).first<{ id: string; name: string; redirect_uris: string }>();
  return row ? { id: row.id, name: row.name, redirectUris: JSON.parse(row.redirect_uris) } : null;
}
async function register(request: Request, env: McpEnv): Promise<Response> {
  if (Number(request.headers.get('content-length') || 0) > 16_384) return json({ error: 'invalid_client_metadata' }, 400);
  const b: any = await request.json().catch(() => null), uris = b?.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every(isAllowedRedirect)) return json({ error: 'invalid_redirect_uri', error_description: 'Only ChatGPT redirect URIs are accepted.' }, 400);
  const id = 'gbc_' + crypto.randomUUID().replace(/-/g, ''), name = clientName(b.client_name), now = Date.now();
  await env.DB.batch([
    // Les enregistrements jamais autorisés ne s'accumulent pas.
    env.DB.prepare('DELETE FROM mcp_clients WHERE created_at < ? AND id NOT IN (SELECT client_id FROM mcp_grants)').bind(now - DAY),
    env.DB.prepare('INSERT INTO mcp_clients (id, name, redirect_uris, created_at) VALUES (?,?,?,?)').bind(id, name, JSON.stringify(uris), now),
  ]);
  return json({ client_id: id, client_id_issued_at: Math.floor(now / 1000), client_name: name, redirect_uris: uris, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: ALL_SCOPES.join(' ') }, 201);
}

// ---------- Autorisation ----------
const PARAMS = ['response_type', 'client_id', 'redirect_uri', 'scope', 'state', 'code_challenge', 'code_challenge_method', 'resource'];
const back = (uri: string, url: URL, values: Record<string, string>) => {
  const u = new URL(uri); for (const [k, v] of Object.entries({ ...values, iss: url.origin })) if (v) u.searchParams.set(k, v);
  return new Response(null, { status: 303, headers: { Location: u.href, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
};
async function authorize(request: Request, env: McpEnv, url: URL): Promise<Response> {
  const form = request.method === 'POST' ? await request.formData().catch(() => new FormData()) : null;
  const q = (k: string) => String((form ? form.get(k) : url.searchParams.get(k)) || '');
  if (form && !sameOrigin(request)) return page('Connexion refusée', notice('Cette demande ne vient pas de globabox.com.', 'bad'), { status: 403 });
  const client = await findClient(env, q('client_id')), redirect = q('redirect_uri');
  // Client ou adresse de retour inconnus : on n'envoie jamais le navigateur ailleurs.
  if (!client || !isAllowedRedirect(redirect) || !client.redirectUris.includes(redirect))
    return page('Connexion impossible', notice('Cette application n’est pas reconnue. Dans ChatGPT, supprimez la connexion puis recommencez.', 'bad'), { status: 400 });
  const state = q('state').slice(0, 2000), fail = (error: string, error_description: string) => back(redirect, url, { error, error_description, state });
  if (q('response_type') !== 'code') return fail('unsupported_response_type', 'Only response_type=code is supported.');
  if (q('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(q('code_challenge'))) return fail('invalid_request', 'PKCE with S256 is required.');
  if (q('resource') && q('resource').replace(/\/$/, '') !== resourceOf(url)) return fail('invalid_target', `Unknown resource. Expected ${resourceOf(url)}.`);
  const asked = q('scope').split(/\s+/).filter(s => ALL_SCOPES.includes(s)), scopes = asked.length ? ALL_SCOPES.filter(s => asked.includes(s)) : ALL_SCOPES;

  const show = (error = '', status = 200) => page('Connecter ChatGPT à GLOBABOX', `${error ? notice(error, 'bad') : ''}
    <div class="card"><p><strong>${esc(client.name)}</strong> demande à gérer vos fiches produits.</p><h2>ChatGPT pourra</h2><ul>${scopes.map(s => `<li>${esc(SCOPES[s])}</li>`).join('')}</ul>
    <h2>ChatGPT ne pourra jamais</h2><ul><li>Voir ou modifier les commandes, les clients ou les paiements</li><li>Voir les prix d’achat</li><li>Supprimer un produit</li><li>Publier sans votre accord sur globabox.com</li></ul></div>
    <form method="post" action="/api/oauth/authorize" class="card">${PARAMS.map(k => `<input type="hidden" name="${k}" value="${esc(q(k))}">`).join('')}${loginFields}
    <button class="full" name="decision" value="allow">Autoriser ChatGPT</button><button class="full alt" name="decision" value="deny" formnovalidate>Refuser</button></form>
    <p class="muted">Vérifiez que l’adresse de cette page commence par ${esc(url.origin)}. Votre mot de passe n’est jamais transmis à ChatGPT.</p>`, { status, formAction: 'https://chatgpt.com' });
  if (!form) return show();
  if (form.get('decision') !== 'allow') return fail('access_denied', 'The owner refused the connection.');
  const r = await ownerLogin(request, env, form);
  if (!r.owner) return show(r.error, r.status);
  const code = randomToken('gbx_'), grant = 'grt_' + crypto.randomUUID(), now = Date.now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO mcp_grants (id, client_id, client_name, scope, resource, created_at) VALUES (?,?,?,?,?,?)').bind(grant, client.id, client.name, scopes.join(' '), resourceOf(url), now),
    env.DB.prepare('INSERT INTO mcp_codes (hash, grant_id, client_id, redirect_uri, challenge, expires_at) VALUES (?,?,?,?,?,?)').bind(await hashOf(code), grant, client.id, redirect, q('code_challenge'), now + CODE_TTL),
  ]);
  await audit(env.DB, request, r.owner, 'mcp.connected', 'mcp', grant, undefined, { client: client.name, scopes });
  return back(redirect, url, { code, state });
}

// ---------- Jetons ----------
const revokeGrant = (env: McpEnv, id: string) => env.DB.prepare('UPDATE mcp_grants SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL').bind(Date.now(), id).run();
async function issue(env: McpEnv, grant: string, scope: string): Promise<Response> {
  const access = randomToken('gba_'), refresh = randomToken('gbr_'), now = Date.now();
  const add = (hash: string, kind: string, ttl: number) => env.DB.prepare('INSERT INTO mcp_tokens (hash, kind, grant_id, scope, expires_at) VALUES (?,?,?,?,?)').bind(hash, kind, grant, scope, now + ttl);
  await env.DB.batch([
    add(await hashOf(access), 'access', ACCESS_TTL), add(await hashOf(refresh), 'refresh', REFRESH_TTL),
    env.DB.prepare('DELETE FROM mcp_tokens WHERE expires_at < ?').bind(now - DAY),
    env.DB.prepare('DELETE FROM mcp_codes WHERE expires_at < ?').bind(now - DAY),
  ]);
  return json({ access_token: access, token_type: 'Bearer', expires_in: ACCESS_TTL / 1000, refresh_token: refresh, scope }, 200, { Pragma: 'no-cache' });
}
const base64url = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function token(request: Request, env: McpEnv, url: URL): Promise<Response> {
  const f = new URLSearchParams((await request.text()).slice(0, 16_384)), g = (k: string) => f.get(k) || '', now = Date.now();
  const bad = (error: string, error_description: string) => json({ error, error_description }, 400);
  if (g('resource') && g('resource').replace(/\/$/, '') !== resourceOf(url)) return bad('invalid_target', `Expected ${resourceOf(url)}.`);
  if (g('grant_type') === 'authorization_code') {
    const hash = await hashOf(g('code'));
    const row = await env.DB.prepare('UPDATE mcp_codes SET used_at = ? WHERE hash = ? AND used_at IS NULL RETURNING *').bind(now, hash).first<any>();
    if (!row) {
      const used = await env.DB.prepare('SELECT grant_id FROM mcp_codes WHERE hash = ?').bind(hash).first<{ grant_id: string }>();
      if (used) await revokeGrant(env, used.grant_id);
      return bad('invalid_grant', 'Unknown or already used code.');
    }
    const verifier = g('code_verifier');
    const proof = /^[A-Za-z0-9._~-]{43,128}$/.test(verifier) ? base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))) : '';
    if (row.expires_at < now || row.client_id !== g('client_id') || row.redirect_uri !== g('redirect_uri') || !safeEqual(proof, row.challenge)) { await revokeGrant(env, row.grant_id); return bad('invalid_grant', 'The code does not match this request.'); }
    const grant = await env.DB.prepare('SELECT scope FROM mcp_grants WHERE id = ? AND revoked_at IS NULL').bind(row.grant_id).first<{ scope: string }>();
    return grant ? issue(env, row.grant_id, grant.scope) : bad('invalid_grant', 'Connection revoked.');
  }
  if (g('grant_type') === 'refresh_token') {
    const hash = await hashOf(g('refresh_token'));
    const row = await env.DB.prepare("SELECT t.*, g.client_id, g.resource, g.scope AS granted, g.revoked_at FROM mcp_tokens t JOIN mcp_grants g ON g.id = t.grant_id WHERE t.hash = ? AND t.kind = 'refresh'").bind(hash).first<any>();
    if (!row || row.revoked_at || row.expires_at < now || row.client_id !== g('client_id') || row.resource !== resourceOf(url)) return bad('invalid_grant', 'Refresh token expired or revoked.');
    if (row.rotated_at && now - row.rotated_at > ROTATION_GRACE) {
      await revokeGrant(env, row.grant_id);
      await audit(env.DB, request, { id: 'mcp', name: 'chatgpt' }, 'mcp.token_reuse_blocked', 'mcp', row.grant_id);
      return bad('invalid_grant', 'Refresh token already used.');
    }
    const asked = g('scope').split(/\s+/).filter(Boolean), granted = String(row.granted).split(' ');
    if (asked.some(s => !granted.includes(s))) return bad('invalid_scope', 'Scope exceeds the original grant.');
    await env.DB.prepare('UPDATE mcp_tokens SET rotated_at = COALESCE(rotated_at, ?) WHERE hash = ?').bind(now, hash).run();
    return issue(env, row.grant_id, asked.length ? asked.join(' ') : row.granted);
  }
  return bad('unsupported_grant_type', 'Use authorization_code or refresh_token.');
}

export interface Access { grantId: string; scopes: Set<string>; clientName: string }
/** Jeton d'accès valide, non expiré, non révoqué et émis pour ce serveur précis ; sinon null. */
export async function verifyAccess(request: Request, env: McpEnv, url: URL): Promise<Access | null> {
  const t = (request.headers.get('authorization') || '').match(/^Bearer (gba_[a-f0-9]{64})$/i)?.[1]; if (!t) return null;
  const now = Date.now();
  const row = await env.DB.prepare("SELECT t.scope, t.expires_at, g.id, g.client_name, g.resource, g.last_used_at, g.revoked_at FROM mcp_tokens t JOIN mcp_grants g ON g.id = t.grant_id WHERE t.hash = ? AND t.kind = 'access'").bind(await hashOf(t)).first<any>();
  if (!row || row.revoked_at || row.expires_at <= now || row.resource !== resourceOf(url)) return null;
  if (!row.last_used_at || now - row.last_used_at > 5 * MINUTE) await env.DB.prepare('UPDATE mcp_grants SET last_used_at = ? WHERE id = ?').bind(now, row.id).run();
  return { grantId: row.id, scopes: new Set(String(row.scope).split(' ')), clientName: row.client_name };
}

// ---------- Connexions actives ----------
async function connections(request: Request, env: McpEnv): Promise<Response> {
  let message = '', kind: 'good' | 'bad' = 'good', cookie: string | undefined, owner = (await authenticate(request, env))?.isOwner || false;
  if (request.method === 'POST') {
    if (!sameOrigin(request)) return page('Demande refusée', notice('Cette demande ne vient pas de globabox.com.', 'bad'), { status: 403 });
    const form = await request.formData().catch(() => new FormData()), r = await ownerFor(request, env, form);
    if (!r.owner) { message = r.error!; kind = 'bad'; owner = false; }
    else {
      owner = true; cookie = r.cookie; const id = String(form.get('revoke') || '');
      if (id) { await revokeGrant(env, id); await audit(env.DB, request, r.owner, 'mcp.revoked', 'mcp', id); message = 'Connexion coupée. ChatGPT n’a plus accès à vos produits.'; }
    }
  }
  const top = message ? notice(message, kind) : '', headers = cookie ? { 'Set-Cookie': cookie } : undefined;
  if (!owner) return page('Connexions ChatGPT', `${top}<form method="post" class="card">${loginFields}<button class="full">Se connecter</button></form>`, { status: kind === 'bad' ? 401 : 200 });
  const rows = (await env.DB.prepare('SELECT * FROM mcp_grants WHERE revoked_at IS NULL AND EXISTS (SELECT 1 FROM mcp_tokens t WHERE t.grant_id = mcp_grants.id AND t.expires_at > ?) ORDER BY created_at DESC').bind(Date.now()).all<any>()).results;
  const date = (n: number | null) => n ? new Date(n).toLocaleString('fr-FR', { timeZone: 'Africa/Casablanca', dateStyle: 'medium', timeStyle: 'short' }) : 'jamais';
  return page('Connexions ChatGPT', `${top}${rows.length ? rows.map(g => `<form method="post" class="card"><h2>${esc(g.client_name)}</h2><p class="muted">Autorisée le ${esc(date(g.created_at))}<br>Dernière utilisation : ${esc(date(g.last_used_at))}</p><ul>${String(g.scope).split(' ').map(s => `<li>${esc(SCOPES[s] || s)}</li>`).join('')}</ul><input type="hidden" name="revoke" value="${esc(g.id)}"><button class="alt">Couper cette connexion</button></form>`).join('') : notice('Aucune connexion active.')}`, { headers });
}

export async function handleOAuth(request: Request, env: McpEnv, url: URL): Promise<Response | null> {
  const path = url.pathname, method = request.method, get = method === 'GET' || method === 'HEAD';
  if (path === '/.well-known/oauth-protected-resource' || path === '/.well-known/oauth-protected-resource/mcp')
    return get ? json({ resource: resourceOf(url), authorization_servers: [url.origin], scopes_supported: ALL_SCOPES, bearer_methods_supported: ['header'], resource_name: 'GLOBABOX — gestion des produits' }, 200, { 'Access-Control-Allow-Origin': '*' }) : json({ error: 'method_not_allowed' }, 405);
  if (path === '/.well-known/oauth-authorization-server') {
    const at = (p: string) => url.origin + '/api/oauth/' + p;
    return get ? json({
      issuer: url.origin, authorization_endpoint: at('authorize'), token_endpoint: at('token'), registration_endpoint: at('register'), revocation_endpoint: at('revoke'),
      scopes_supported: ALL_SCOPES, response_types_supported: ['code'], response_modes_supported: ['query'], grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none'], revocation_endpoint_auth_methods_supported: ['none'], code_challenge_methods_supported: ['S256'],
      client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true,
    }, 200, { 'Access-Control-Allow-Origin': '*' }) : json({ error: 'method_not_allowed' }, 405);
  }
  if (path.startsWith('/.well-known/oauth-')) return json({ error: 'not_found' }, 404);
  if (!path.startsWith('/api/oauth/')) return null;
  if (!env.DB) return json({ error: 'temporarily_unavailable' }, 503);
  if (method === 'POST' && !await allowed(env.MCP_RATE_LIMITER, 'oauth:' + ipOf(request))) return json({ error: 'temporarily_unavailable', error_description: 'Too many requests.' }, 429, { 'Retry-After': '60' });
  await ensureMcpSchema(env.DB);
  if (path === '/api/oauth/authorize' && (method === 'GET' || method === 'POST')) return authorize(request, env, url);
  if (path === '/api/oauth/connections' && (method === 'GET' || method === 'POST')) return connections(request, env);
  if (path === '/api/oauth/token' && method === 'POST') return token(request, env, url);
  if (path === '/api/oauth/register' && method === 'POST') return register(request, env);
  if (path === '/api/oauth/revoke' && method === 'POST') {
    const t = new URLSearchParams((await request.text()).slice(0, 4096)).get('token') || '';
    const row = await env.DB.prepare('SELECT grant_id FROM mcp_tokens WHERE hash = ?').bind(await hashOf(t)).first<{ grant_id: string }>();
    if (row) await revokeGrant(env, row.grant_id);
    return new Response(null, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }
  return json({ error: 'not_found' }, 404);
}
