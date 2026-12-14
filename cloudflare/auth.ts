/**
 * Server-side admin authentication for the GLOBABOX Worker.
 *
 * Sessions are stored in D1 (`admin_sessions`), so logout revokes the session
 * immediately and an old cookie can never be replayed. The cookie carries only
 * a random session id plus an HMAC; no credentials or state.
 */
export interface AdminEnv {
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  ADMIN_API_KEY?: string;
  DB?: D1Database;
}
const encoder = new TextEncoder();
const cookieName = 'gb_admin';
const secureCookie = 'HttpOnly; Secure; SameSite=Strict; Path=/api';
export const SESSION_TTL_SECONDS = 12 * 60 * 60;
const SESSION_ID_RE = /^[a-f0-9]{64}$/;

async function mac(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
  return Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
}
export function constantTimeEqual(a: string, b: string) {
  const aa = encoder.encode(a), bb = encoder.encode(b);
  // Compare against equal-length buffers so length differences leak nothing extra.
  const len = Math.max(aa.length, bb.length);
  let diff = aa.length ^ bb.length;
  for (let i=0; i<len; i++) diff |= (aa[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}
function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
}
let sessionTableReady = false;
async function ensureSessionTable(db: D1Database) {
  if (sessionTableReady) return;
  // Same definition as migration 0002; a new, independent table (no data touched).
  await db.prepare('CREATE TABLE IF NOT EXISTS admin_sessions (id TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at INTEGER NOT NULL, revoked_at TEXT)').run();
  sessionTableReady = true;
}
function readCookie(request: Request): string | null {
  const raw = (request.headers.get('cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith(cookieName+'='));
  return raw ? raw.slice(cookieName.length+1) : null;
}
async function sessionId(request: Request, env: AdminEnv): Promise<string | null> {
  if (!env.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 32 || !env.DB) return null;
  const value = readCookie(request);
  if (!value) return null;
  const parts = value.split('.');
  if (parts.length !== 2 || !SESSION_ID_RE.test(parts[0])) return null;
  if (!constantTimeEqual(parts[1], await mac('session:'+parts[0], env.ADMIN_SESSION_SECRET))) return null;
  await ensureSessionTable(env.DB);
  const row = await env.DB.prepare('SELECT expires_at, revoked_at FROM admin_sessions WHERE id=? LIMIT 1')
    .bind(parts[0]).first<{expires_at:number; revoked_at:string|null}>();
  if (!row || row.revoked_at || Number(row.expires_at) <= Date.now()) return null;
  return parts[0];
}
const sameOrigin = (request: Request) => {
  const origin = request.headers.get('origin');
  return !!origin && origin === new URL(request.url).origin;
};
export async function isAdmin(request: Request, env: AdminEnv): Promise<boolean> {
  const header = request.headers.get('x-admin-api-key');
  if (header && env.ADMIN_API_KEY && env.ADMIN_API_KEY.length>=32 && constantTimeEqual(header,env.ADMIN_API_KEY)) return true;
  if (!await sessionId(request,env)) return false;
  if (['GET','HEAD'].includes(request.method)) return true;
  // State-changing admin calls must come from the store's own origin (CSRF).
  return sameOrigin(request);
}
export async function handleAdminAuth(request: Request, env: AdminEnv): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const noStore = {'Cache-Control':'no-store'};
  if (path === '/api/admin/session' && request.method === 'GET') {
    return Response.json({authenticated: !!await sessionId(request, env)},{headers:noStore});
  }
  if (path === '/api/admin/logout' && request.method === 'POST') {
    if (!sameOrigin(request)) return Response.json({error:'Origin mismatch'},{status:403});
    const id = await sessionId(request, env);
    if (id && env.DB) {
      // Revoke server-side: the old cookie is rejected even if it was copied.
      await env.DB.prepare('UPDATE admin_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=?').bind(id).run();
    }
    return Response.json({authenticated:false},{headers:{...noStore,'Set-Cookie':cookieName+'=; '+secureCookie+'; Max-Age=0'}});
  }
  if (path === '/api/admin/login' && request.method === 'POST') {
    if (!sameOrigin(request)) return Response.json({error:'Origin mismatch'},{status:403});
    if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 12 || !env.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 32 || !env.DB)
      return Response.json({error:'Admin login not configured'},{status:503});
    let data: any;
    try { data = await request.json(); } catch { return Response.json({error:'Invalid body'},{status:400}); }
    const userOk = constantTimeEqual(String(data?.username||'').slice(0,200),env.ADMIN_USERNAME||'admin');
    const passOk = constantTimeEqual(String(data?.password||'').slice(0,500),env.ADMIN_PASSWORD);
    if (!userOk || !passOk) return Response.json({error:'Unauthorized'},{status:401});
    await ensureSessionTable(env.DB);
    const id = randomId();
    const saved = await env.DB.prepare('INSERT INTO admin_sessions (id,expires_at) VALUES (?,?)')
      .bind(id, Date.now() + SESSION_TTL_SECONDS*1000).run();
    if (!saved.success) return Response.json({error:'Session could not be created'},{status:503});
    const value = id+'.'+await mac('session:'+id,env.ADMIN_SESSION_SECRET);
    return Response.json({authenticated:true},{headers:{...noStore,'Set-Cookie':cookieName+'='+value+'; '+secureCookie+'; Max-Age='+SESSION_TTL_SECONDS}});
  }
  return null;
}
