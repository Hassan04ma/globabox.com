/**
 * Serveur MCP, transport Streamable HTTP sans session : une requête POST, une réponse JSON.
 * Deux générations du protocole sont acceptées, car ChatGPT et les autres clients migrent à leur rythme :
 * 2026-07-28 (sans initialize, version annoncée à chaque requête) et 2025-03-26 à 2025-11-25 (initialize).
 */
import { allowed, ensureMcpSchema, ipOf, json, ToolError, type McpEnv } from './common';
import { challenge, verifyAccess, type Access } from './oauth';
import { check } from './schema';
import { chatgptPrincipal, INSTRUCTIONS, logCall, toolList, TOOLS } from './tools';
import type { Ctx } from './products';
import { ensureVariantSchema } from '../variants';

export const MODERN = '2026-07-28', LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'];
const SUPPORTED = [MODERN, ...LEGACY], META = 'io.modelcontextprotocol/';
const SERVER = { name: 'globabox-products', title: 'GLOBABOX — Produits', version: '1.0.0' };
const MAX_BODY = 512 * 1024, LIST_TTL = 5 * 60_000;

const rpc = (id: unknown, result: unknown) => json({ jsonrpc: '2.0', id, result });
const fail = (id: unknown, code: number, message: string, status = 200, data?: unknown) => json({ jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } }, status);

async function readText(request: Request): Promise<string | null> {
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY || !request.body) return null;
  const chunks: Uint8Array[] = []; let size = 0; const reader = request.body.getReader();
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > MAX_BODY) { await reader.cancel(); return null; } chunks.push(value); }
  return new TextDecoder().decode(await new Blob(chunks as BlobPart[]).arrayBuffer());
}

async function callTool(ctx: Ctx, access: Access, params: any) {
  const tool = TOOLS.find(t => t.name === params?.name)!;
  const answer = (data: Record<string, unknown>, isError = false, _meta?: Record<string, unknown>) => ({ content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data, isError, ...(_meta ? { _meta } : {}) });
  if (!access.scopes.has(tool.scope)) return answer({ error: 'insufficient_scope', message: `Cette connexion n'autorise pas « ${tool.title} ». Reconnectez GLOBABOX dans ChatGPT.` }, true, { 'mcp/www_authenticate': [challenge(ctx.url, 'insufficient_scope', 'Additional permission required', tool.scope)] });
  const errors: string[] = [], args = check(tool.inputSchema, params.arguments ?? {}, '', errors);
  if (errors.length) { await logCall(ctx, tool, args, 'invalid_arguments'); return answer({ error: 'invalid_arguments', message: 'Certains champs sont invalides. Corrigez-les puis recommencez.', details: errors }, true); }
  try {
    await ensureVariantSchema(ctx.env.DB);
    const out = await tool.run(ctx, args);
    await logCall(ctx, tool, args, String(out.result || 'ok'), String(out.product_id || ''));
    return answer(out);
  } catch (e) {
    if (!(e instanceof ToolError)) console.error('[GLOBABOX] MCP tool failed', tool.name, e);
    const x = e instanceof ToolError ? e : new ToolError('internal_error', 'Erreur interne : rien n’a été confirmé. Vérifiez avec get_product avant de recommencer.');
    await logCall(ctx, tool, args, x.code);
    return answer({ error: x.code, message: x.message, ...x.extra }, true);
  }
}

export async function handleMcp(request: Request, env: McpEnv, url: URL): Promise<Response> {
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin && origin !== 'https://chatgpt.com') return fail(null, -32600, 'Origin not allowed', 403);
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' });
  if (!env.DB) return fail(null, -32603, 'Temporarily unavailable', 503);
  await ensureMcpSchema(env.DB);
  const access = await verifyAccess(request, env, url);
  if (!await allowed(env.MCP_RATE_LIMITER, access ? 'mcp:' + access.grantId : 'mcp-ip:' + ipOf(request))) return json({ jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Too many requests. Wait one minute.' } }, 429, { 'Retry-After': '60' });
  if (!access) { const sent = !!request.headers.get('authorization'); return json({ error: sent ? 'invalid_token' : 'unauthorized' }, 401, { 'WWW-Authenticate': sent ? challenge(url, 'invalid_token', 'The access token is invalid or expired') : challenge(url) }); }

  const text = await readText(request); if (text === null) return fail(null, -32600, 'Request body missing or too large', 413);
  let m: any; try { m = JSON.parse(text); } catch { return fail(null, -32700, 'Parse error', 400); }
  if (!m || typeof m !== 'object' || Array.isArray(m) || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return fail(null, -32600, 'Expected one JSON-RPC request', 400);
  const hasId = typeof m.id === 'string' || typeof m.id === 'number';
  if (!hasId) return m.id === undefined ? new Response(null, { status: 202 }) : fail(null, -32600, 'Invalid request id', 400);

  const id = m.id, params = m.params && typeof m.params === 'object' ? m.params : {}, header = request.headers.get('mcp-protocol-version'), asked = params._meta?.[META + 'protocolVersion'];
  const modern = asked !== undefined || header === MODERN || m.method === 'server/discover';
  if (modern) {
    if (typeof asked !== 'string') return header ? fail(id, -32020, 'Header mismatch: MCP-Protocol-Version has no matching _meta value', 400) : fail(id, -32602, `Missing _meta["${META}protocolVersion"]`, 400);
    if (header !== asked) return fail(id, -32020, 'Header mismatch: MCP-Protocol-Version', 400);
    if (asked !== MODERN) return fail(id, -32022, 'Unsupported protocol version', 400, { supported: SUPPORTED, requested: asked });
    if (request.headers.get('mcp-method') !== m.method) return fail(id, -32020, 'Header mismatch: Mcp-Method', 400);
    if (m.method === 'tools/call' && request.headers.get('mcp-name') !== params.name) return fail(id, -32020, 'Header mismatch: Mcp-Name', 400);
    const caps = params._meta[META + 'clientCapabilities'];
    if (!caps || typeof caps !== 'object') return fail(id, -32602, `Missing _meta["${META}clientCapabilities"]`, 400);
  } else if (header && m.method !== 'initialize' && !LEGACY.includes(header)) return fail(id, -32022, 'Unsupported protocol version', 400, { supported: SUPPORTED, requested: header });
  const done = (result: Record<string, unknown>) => rpc(id, modern ? { resultType: 'complete', ...result, _meta: { ...(result._meta as object), [META + 'serverInfo']: SERVER } } : result);

  if (m.method === 'server/discover') return done({ supportedVersions: SUPPORTED, capabilities: { tools: {} }, instructions: INSTRUCTIONS, ttlMs: LIST_TTL, cacheScope: 'public' });
  if (m.method === 'initialize' && !modern) return done({ protocolVersion: LEGACY.includes(params.protocolVersion) ? params.protocolVersion : LEGACY[0], capabilities: { tools: { listChanged: false } }, serverInfo: SERVER, instructions: INSTRUCTIONS });
  if (m.method === 'ping' && !modern) return done({});
  if (m.method === 'tools/list') return done({ tools: toolList, ...(modern ? { ttlMs: LIST_TTL, cacheScope: 'public' } : {}) });
  if (m.method === 'tools/call') {
    if (!TOOLS.some(t => t.name === params.name)) return fail(id, -32602, `Unknown tool: ${String(params.name).slice(0, 80)}`, modern ? 400 : 200);
    return done(await callTool({ env, request, url, principal: chatgptPrincipal(access.grantId, access.scopes) }, access, params));
  }
  return fail(id, -32601, 'Method not found', modern ? 404 : 200);
}
