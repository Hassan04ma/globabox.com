/**
 * GLOBABOX staff accounts, roles, permissions, revocable sessions and audit log.
 *
 * - The primary OWNER is the account configured in Cloudflare secrets (ADMIN_USERNAME / ADMIN_PASSWORD).
 *   It is not stored in D1, cannot be edited, suspended or deleted through the API, and always has every permission.
 * - Staff accounts live in D1 (staff_users). Passwords: PBKDF2-SHA256, 100,000 iterations, random salt.
 * - Sessions are random tokens stored hashed in D1 (staff_sessions): they can be listed and revoked.
 * - Every admin endpoint checks a permission on the server (requirePermission), never only in the UI.
 * - Staff can never grant more than they have, edit themselves, touch the owner, or manage administrators
 *   (only the owner can).
 */

export const MODULES = {
  dashboard: ['view'],
  orders: ['view', 'view_all', 'create', 'edit', 'delete', 'export', 'assign'],
  confirmation: ['view', 'edit'],
  products: ['view', 'create', 'edit', 'delete', 'export', 'approve'],
  product_costs: ['view', 'edit'],
  categories: ['view', 'create', 'edit', 'delete'],
  customers: ['view', 'export'],
  reviews: ['view', 'approve', 'delete'],
  storefront: ['view', 'edit'],
  marketing: ['view', 'edit'],
  reports: ['view', 'export'],
  staff: ['view', 'create', 'edit', 'delete'],
  audit: ['view'],
  settings: ['view', 'edit'],
  shipping: ['view', 'create', 'edit', 'delete'],
  integrations: ['view', 'edit'],
  finance: ['view', 'edit', 'export'],
  cod: ['view', 'edit', 'import'],
  inventory: ['view', 'edit', 'adjust'],
  suppliers: ['view', 'create', 'edit', 'delete'],
  returns: ['view', 'create', 'edit', 'approve'],
  crm: ['view', 'edit', 'export'],
  tickets: ['view', 'create', 'edit'],
  tasks: ['view', 'create', 'edit', 'assign'],
  notifications: ['view'],
} as const;
export type Module = keyof typeof MODULES;
export type Permission = `${Module}.${string}`;
export const ALL_PERMISSIONS: string[] = Object.entries(MODULES).flatMap(([m, acts]) => acts.map(a => `${m}.${a}`));

const P = (m: Module, acts: readonly string[] = MODULES[m]) => acts.map(a => `${m}.${a}`);
/** Every employee gets their notifications and the tasks assigned to them. */
const COMMON = ['notifications.view', 'tasks.view', 'tasks.edit'];

export const ROLES: Record<string, { label: { fr: string; ar: string; en: string }; permissions: string[] }> = {
  owner: { label: { fr: 'Propriétaire', ar: 'المالك', en: 'Owner' }, permissions: ALL_PERMISSIONS },
  admin: { label: { fr: 'Administrateur', ar: 'مسؤول', en: 'Administrator' }, permissions: ALL_PERMISSIONS },
  product_manager: { label: { fr: 'Gestionnaire produits', ar: 'مسؤول المنتجات', en: 'Product manager' },
    permissions: ['dashboard.view', ...P('products'), ...P('categories'), 'reviews.view', 'storefront.view', 'inventory.view', 'inventory.edit', ...P('suppliers'), ...COMMON] },
  confirmation_agent: { label: { fr: 'Agent de confirmation', ar: 'عون التأكيد', en: 'Confirmation agent' },
    permissions: ['dashboard.view', 'orders.view', 'orders.edit', ...P('confirmation'), 'products.view', 'crm.view', ...COMMON] },
  tracking_agent: { label: { fr: 'Agent de suivi', ar: 'عون التتبع', en: 'Tracking agent' },
    permissions: ['dashboard.view', 'orders.view', 'orders.view_all', 'orders.edit', 'products.view', 'shipping.view', 'shipping.create', 'shipping.edit', 'returns.view', 'returns.create', 'integrations.view', ...COMMON] },
  warehouse_manager: { label: { fr: 'Responsable entrepôt', ar: 'مسؤول المخزن', en: 'Warehouse manager' },
    permissions: ['dashboard.view', 'orders.view', 'orders.view_all', 'orders.edit', 'products.view', 'products.edit', ...P('shipping'), ...P('inventory'), 'suppliers.view', ...P('returns'), 'tasks.create', 'tasks.assign', ...COMMON] },
  support_agent: { label: { fr: 'Service client', ar: 'خدمة الزبناء', en: 'Customer support' },
    permissions: ['dashboard.view', 'orders.view', 'orders.view_all', 'customers.view', 'reviews.view', 'reviews.approve', 'products.view', 'crm.view', 'crm.edit', ...P('tickets'), 'returns.view', 'returns.create', 'shipping.view', ...COMMON] },
  accountant: { label: { fr: 'Comptable', ar: 'محاسب', en: 'Accountant' },
    permissions: ['dashboard.view', 'orders.view', 'orders.view_all', 'orders.export', 'products.view', 'product_costs.view', 'reports.view', 'reports.export', ...P('finance'), ...P('cod'), 'shipping.view', 'returns.view', 'inventory.view', 'suppliers.view', ...COMMON] },
  marketing_manager: { label: { fr: 'Responsable marketing', ar: 'مسؤول التسويق', en: 'Marketing manager' },
    permissions: ['dashboard.view', 'products.view', ...P('storefront'), ...P('marketing'), 'reviews.view', 'reviews.approve', 'reports.view', 'crm.view', 'crm.export', ...COMMON] },
};
export const ASSIGNABLE_ROLES = Object.keys(ROLES).filter(r => r !== 'owner');

export interface Principal {
  id: string; username: string; name: string; role: string; isOwner: boolean;
  permissions: Set<string>; sessionId?: string; mustChangePassword?: boolean;
}

export interface StaffEnv {
  DB: D1Database; ADMIN_USERNAME?: string; ADMIN_PASSWORD?: string; ADMIN_SESSION_SECRET?: string; ADMIN_API_KEY?: string;
}

const enc = new TextEncoder();
const COOKIE = 'gb_admin';
const COOKIE_ATTR = 'HttpOnly; Secure; SameSite=Strict; Path=/api';
const SESSION_TTL_S = 12 * 60 * 60;
const PBKDF2_ITER = 100_000;
const MAX_FAILED = 5, LOCK_MINUTES = 15;

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const randomHex = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));
export async function sha256(s: string) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
export function safeEqual(a: string, b: string) {
  const x = enc.encode(a), y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}
async function hmac(value: string, secret: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(value)));
}
export async function hashPassword(password: string, salt = randomHex(16), iterations = PBKDF2_ITER) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations }, key, 256);
  return { hash: hex(bits), salt, iterations };
}
/** Readable temporary password (shown once to the owner, must be changed at first login). */
export function temporaryPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return Array.from(bytes, b => alphabet[b % alphabet.length]).join('').replace(/(.{4})(?=.)/g, '$1-');
}
export function passwordPolicy(p: unknown): p is string {
  return typeof p === 'string' && p.length >= 12 && p.length <= 200 && /[a-zA-Z]/.test(p) && /[0-9]/.test(p);
}

let schemaReady: Promise<void> | null = null;
export function ensureStaffSchema(db: D1Database) {
  return schemaReady ??= (async () => {
    for (const st of [
      db.prepare(`CREATE TABLE IF NOT EXISTS staff_users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, display_name TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', role TEXT NOT NULL, extra_permissions TEXT NOT NULL DEFAULT '[]', denied_permissions TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'active', password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, password_iterations INTEGER NOT NULL,
        must_change_password INTEGER NOT NULL DEFAULT 1, failed_logins INTEGER NOT NULL DEFAULT 0, locked_until TEXT, last_login_at TEXT,
        created_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
      db.prepare(`CREATE TABLE IF NOT EXISTS staff_sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        expires_at TEXT NOT NULL, last_seen_at TEXT, ip TEXT NOT NULL DEFAULT '', user_agent TEXT NOT NULL DEFAULT '', revoked_at TEXT)`),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_staff_sessions_user ON staff_sessions(user_id, revoked_at)'),
      db.prepare(`CREATE TABLE IF NOT EXISTS audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, actor_id TEXT NOT NULL,
        actor_name TEXT NOT NULL DEFAULT '', action TEXT NOT NULL, entity TEXT NOT NULL DEFAULT '', entity_id TEXT NOT NULL DEFAULT '',
        before_json TEXT, after_json TEXT, ip TEXT NOT NULL DEFAULT '')`),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_log(at DESC)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_log(actor_id, at DESC)'),
    ]) await st.run();
  })().catch(e => { schemaReady = null; throw e; });
}

function ownerPrincipal(env: StaffEnv, sessionId?: string): Principal {
  return { id: 'owner', username: env.ADMIN_USERNAME || 'admin', name: 'Propriétaire', role: 'owner', isOwner: true, permissions: new Set(ALL_PERMISSIONS), sessionId };
}
const parseList = (v: string) => { try { const a = JSON.parse(v); return Array.isArray(a) ? a.filter((x: unknown) => typeof x === 'string' && ALL_PERMISSIONS.includes(x as string)) : []; } catch { return []; } };
export function effectivePermissions(role: string, extra: string[], denied: string[]) {
  const set = new Set([...(ROLES[role]?.permissions || []), ...extra]);
  for (const d of denied) set.delete(d);
  // Seeing all orders implies seeing orders; editing implies viewing.
  for (const p of [...set]) { const [m] = p.split('.'); set.add(`${m}.view`); }
  return set;
}

const cookieOf = (request: Request) => (request.headers.get('cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1) || '';
const clientIp = (r: Request) => (r.headers.get('cf-connecting-ip') || '').slice(0, 64);

/** Identifies the caller (or null). Mutations also require a same-origin request (CSRF). */
export async function authenticate(request: Request, env: StaffEnv): Promise<Principal | null> {
  const key = request.headers.get('x-admin-api-key');
  if (key && env.ADMIN_API_KEY && env.ADMIN_API_KEY.length >= 32 && safeEqual(key, env.ADMIN_API_KEY)) return ownerPrincipal(env);
  const raw = cookieOf(request);
  let principal: Principal | null = null;
  if (raw.startsWith('s.')) {
    const token = raw.slice(2);
    if (!/^[a-f0-9]{64}$/.test(token)) return null;
    await ensureStaffSchema(env.DB);
    const sid = await sha256(token);
    const row = await env.DB.prepare(`SELECT s.id, s.user_id, s.expires_at, s.revoked_at, s.last_seen_at, u.username, u.display_name, u.role, u.status,
      u.extra_permissions, u.denied_permissions, u.must_change_password FROM staff_sessions s LEFT JOIN staff_users u ON u.id = s.user_id WHERE s.id=?`).bind(sid).first<any>();
    if (!row || row.revoked_at || Date.parse(row.expires_at + 'Z') < Date.now()) return null;
    if (row.user_id === 'owner') principal = ownerPrincipal(env, sid);
    else {
      if (row.status !== 'active' || !row.role) return null;
      principal = { id: row.user_id, username: row.username, name: row.display_name || row.username, role: row.role, isOwner: false,
        permissions: effectivePermissions(row.role, parseList(row.extra_permissions), parseList(row.denied_permissions)), sessionId: sid,
        mustChangePassword: Number(row.must_change_password) === 1 };
    }
    if (!row.last_seen_at || Date.now() - Date.parse(row.last_seen_at + 'Z') > 5 * 60_000)
      await env.DB.prepare('UPDATE staff_sessions SET last_seen_at=CURRENT_TIMESTAMP WHERE id=?').bind(sid).run();
  } else if (/^\d+\.[a-f0-9]{64}$/.test(raw) && env.ADMIN_SESSION_SECRET && env.ADMIN_SESSION_SECRET.length >= 32) {
    // Legacy owner cookie issued before staff accounts existed (valid until it expires, max 12 h).
    const [stamp, mac] = raw.split('.');
    const age = Date.now() - Number(stamp);
    if (age >= 0 && age <= SESSION_TTL_S * 1000 && safeEqual(mac, await hmac(stamp, env.ADMIN_SESSION_SECRET))) principal = ownerPrincipal(env);
  }
  if (!principal) return null;
  if (!['GET', 'HEAD'].includes(request.method)) {
    const origin = request.headers.get('origin');
    if (!origin || origin !== new URL(request.url).origin) return null;
  }
  return principal;
}

/** ok → principal is set; !ok → response is the 401/403 to return. */
export interface Guard { ok: boolean; principal: Principal; response: Response }
const deny = (status: number, error: string): Guard => ({ ok: false, principal: null as unknown as Principal, response: Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } }) });
/** Server-side permission check used by every admin endpoint. */
export async function requirePermission(request: Request, env: StaffEnv, ...anyOf: string[]): Promise<Guard> {
  const p = await authenticate(request, env);
  if (!p) return deny(401, 'Unauthorized');
  // A staff member with a temporary password can only change it.
  if (p.mustChangePassword) return deny(403, 'password_change_required');
  if (anyOf.length && !anyOf.some(x => p.permissions.has(x))) return deny(403, 'Forbidden');
  return { ok: true, principal: p, response: null as unknown as Response };
}

export async function audit(db: D1Database, request: Request, actor: Principal | { id: string; name: string }, action: string, entity = '', entityId = '', before?: unknown, after?: unknown) {
  try {
    await ensureStaffSchema(db);
    const j = (v: unknown) => v === undefined ? null : JSON.stringify(v).slice(0, 8000);
    await db.prepare('INSERT INTO audit_log (actor_id,actor_name,action,entity,entity_id,before_json,after_json,ip) VALUES (?,?,?,?,?,?,?,?)')
      .bind(actor.id, ('username' in actor ? actor.username : actor.name) || '', action, entity, String(entityId).slice(0, 120), j(before), j(after), clientIp(request)).run();
  } catch (e) { console.error('[GLOBABOX] audit log failed', e); }
}

export async function createSession(env: StaffEnv, request: Request, userId: string) {
  await ensureStaffSchema(env.DB);
  const token = randomHex(32);
  const expires = new Date(Date.now() + SESSION_TTL_S * 1000).toISOString().replace('T', ' ').slice(0, 19);
  await env.DB.prepare('INSERT INTO staff_sessions (id,user_id,expires_at,ip,user_agent) VALUES (?,?,?,?,?)')
    .bind(await sha256(token), userId, expires, clientIp(request), (request.headers.get('user-agent') || '').slice(0, 200)).run();
  return `${COOKIE}=s.${token}; ${COOKIE_ATTR}; Max-Age=${SESSION_TTL_S}`;
}
const json = (data: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const sameOrigin = (r: Request) => r.headers.get('origin') === new URL(r.url).origin;
export const publicPrincipal = (p: Principal) => ({ id: p.id, username: p.username, name: p.name, role: p.role, isOwner: p.isOwner, permissions: [...p.permissions].sort(), mustChangePassword: !!p.mustChangePassword });

/**
 * Checks a username and password: owner (Cloudflare secrets) or staff account, with lockout and audit log.
 * Shared by the admin login and by the owner pages of the ChatGPT connection (cloudflare/mcp). Callers rate-limit by IP.
 */
export async function verifyCredentials(request: Request, env: StaffEnv, username: string, password: string): Promise<Principal | null> {
  if (env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length >= 12 && safeEqual(username.toLowerCase(), (env.ADMIN_USERNAME || 'admin').toLowerCase())) {
    if (!safeEqual(password, env.ADMIN_PASSWORD)) { await audit(env.DB, request, { id: 'owner', name: username }, 'login.failed', 'staff', 'owner'); return null; }
    await audit(env.DB, request, ownerPrincipal(env), 'login', 'staff', 'owner');
    return ownerPrincipal(env);
  }
  await ensureStaffSchema(env.DB);
  const u = await env.DB.prepare('SELECT * FROM staff_users WHERE username=?').bind(username).first<any>();
  // Same answer and similar cost for unknown users, wrong passwords, suspended and locked accounts.
  if (!u) { await hashPassword(password, 'x'.repeat(32)); return null; }
  if (u.locked_until && Date.parse(u.locked_until + 'Z') > Date.now()) { await hashPassword(password, u.password_salt); return null; }
  const h = await hashPassword(password, u.password_salt, Number(u.password_iterations));
  if (!safeEqual(h.hash, u.password_hash) || u.status !== 'active') {
    const failed = Number(u.failed_logins) + 1;
    await env.DB.prepare(`UPDATE staff_users SET failed_logins=?, locked_until=CASE WHEN ?>=${MAX_FAILED} THEN datetime('now','+${LOCK_MINUTES} minutes') ELSE locked_until END WHERE id=?`)
      .bind(failed >= MAX_FAILED ? 0 : failed, failed, u.id).run();
    await audit(env.DB, request, { id: u.id, name: u.username }, failed >= MAX_FAILED ? 'login.locked' : 'login.failed', 'staff', u.id);
    return null;
  }
  await env.DB.prepare('UPDATE staff_users SET failed_logins=0, locked_until=NULL, last_login_at=CURRENT_TIMESTAMP WHERE id=?').bind(u.id).run();
  await audit(env.DB, request, { id: u.id, name: u.username }, 'login', 'staff', u.id);
  return { id: u.id, username: u.username, name: u.display_name || u.username, role: u.role, isOwner: false,
    permissions: effectivePermissions(u.role, parseList(u.extra_permissions), parseList(u.denied_permissions)), mustChangePassword: Number(u.must_change_password) === 1 };
}

/** /api/admin/session, /login, /logout, /me/password. */
export async function handleAuthRoutes(request: Request, env: StaffEnv): Promise<Response | null> {
  const path = new URL(request.url).pathname, method = request.method;
  if (path === '/api/admin/session' && method === 'GET') {
    const p = await authenticate(request, env);
    return json(p ? { authenticated: true, user: publicPrincipal(p) } : { authenticated: false });
  }
  if (path === '/api/admin/logout' && method === 'POST') {
    if (!sameOrigin(request)) return json({ error: 'Origin mismatch' }, 403);
    const raw = cookieOf(request);
    if (raw.startsWith('s.') && /^[a-f0-9]{64}$/.test(raw.slice(2))) {
      try { await ensureStaffSchema(env.DB); await env.DB.prepare('UPDATE staff_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=? AND revoked_at IS NULL').bind(await sha256(raw.slice(2))).run(); } catch { /* */ }
    }
    return json({ authenticated: false }, 200, { 'Set-Cookie': `${COOKIE}=; ${COOKIE_ATTR}; Max-Age=0` });
  }
  if (path === '/api/admin/login' && method === 'POST') {
    if (!sameOrigin(request)) return json({ error: 'Origin mismatch' }, 403);
    let data: any; try { data = await request.json(); } catch { return json({ error: 'Invalid body' }, 400); }
    const username = String(data?.username || '').trim().slice(0, 64), password = String(data?.password || '').slice(0, 200);
    const principal = await verifyCredentials(request, env, username, password);
    if (!principal) return json({ error: 'Unauthorized' }, 401);
    const cookie = await createSession(env, request, principal.id);
    return json({ authenticated: true, user: publicPrincipal(principal) }, 200, { 'Set-Cookie': cookie });
  }
  if (path === '/api/admin/me/password' && method === 'POST') {
    const p = await authenticate(request, env);
    if (!p) return json({ error: 'Unauthorized' }, 401);
    if (p.isOwner) return json({ error: 'owner_password_in_cloudflare' }, 400);
    let data: any; try { data = await request.json(); } catch { return json({ error: 'Invalid body' }, 400); }
    const u = await env.DB.prepare('SELECT password_hash,password_salt,password_iterations FROM staff_users WHERE id=?').bind(p.id).first<any>();
    if (!u || !safeEqual((await hashPassword(String(data?.currentPassword || ''), u.password_salt, Number(u.password_iterations))).hash, u.password_hash)) return json({ error: 'wrong_password' }, 403);
    if (!passwordPolicy(data?.newPassword) || data.newPassword === data.currentPassword) return json({ error: 'weak_password' }, 400);
    const h = await hashPassword(data.newPassword);
    await env.DB.prepare('UPDATE staff_users SET password_hash=?, password_salt=?, password_iterations=?, must_change_password=0, updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(h.hash, h.salt, h.iterations, p.id).run();
    // Other sessions of this account are closed after a password change.
    await env.DB.prepare('UPDATE staff_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND id<>? AND revoked_at IS NULL').bind(p.id, p.sessionId || '').run();
    await audit(env.DB, request, p, 'password.changed', 'staff', p.id);
    return json({ success: true });
  }
  return null;
}

/* ------------------------------------------------------------------ staff management */

const USERNAME_RE = /^[a-z0-9._-]{3,40}$/i;
const clean = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, max) : '';
const staffOut = (u: any) => ({
  id: u.id, username: u.username, name: u.display_name, email: u.email, phone: u.phone, role: u.role, status: u.status,
  extraPermissions: parseList(u.extra_permissions), deniedPermissions: parseList(u.denied_permissions),
  permissions: [...effectivePermissions(u.role, parseList(u.extra_permissions), parseList(u.denied_permissions))].sort(),
  mustChangePassword: Number(u.must_change_password) === 1, locked: !!(u.locked_until && Date.parse(u.locked_until + 'Z') > Date.now()),
  lastLoginAt: u.last_login_at || null, createdAt: u.created_at, createdBy: u.created_by,
});

/** Can `actor` give `target` these permissions/role? (no escalation) */
function grantCheck(actor: Principal, role: string, extra: string[]): string | null {
  if (!ASSIGNABLE_ROLES.includes(role)) return 'invalid_role';
  if (role === 'admin' && !actor.isOwner) return 'only_owner_manages_admins';
  const wanted = effectivePermissions(role, extra, []);
  for (const p of wanted) if (!actor.permissions.has(p)) return 'cannot_grant_more_than_you_have';
  return null;
}

export async function handleStaffRoutes(request: Request, env: StaffEnv, url: URL): Promise<Response | null> {
  const path = url.pathname, method = request.method;
  if (path === '/api/admin/roles' && method === 'GET') {
    const g = await requirePermission(request, env, 'staff.view'); if (!g.ok) return g.response;
    return json({ roles: Object.entries(ROLES).map(([id, r]) => ({ id, label: r.label, permissions: r.permissions })), modules: MODULES });
  }
  if (path === '/api/admin/staff' && method === 'GET') {
    const g = await requirePermission(request, env, 'staff.view'); if (!g.ok) return g.response;
    await ensureStaffSchema(env.DB);
    const rows = await env.DB.prepare('SELECT * FROM staff_users ORDER BY created_at DESC').all<any>();
    const sessions = await env.DB.prepare("SELECT user_id, COUNT(*) AS n FROM staff_sessions WHERE revoked_at IS NULL AND expires_at > datetime('now') GROUP BY user_id").all<any>();
    const active = new Map(sessions.results.map(s => [s.user_id, Number(s.n)]));
    return json({ me: publicPrincipal(g.principal), staff: rows.results.map(u => ({ ...staffOut(u), activeSessions: active.get(u.id) || 0 })), ownerActiveSessions: active.get('owner') || 0 });
  }
  if (path === '/api/admin/staff' && method === 'POST') {
    const g = await requirePermission(request, env, 'staff.create'); if (!g.ok) return g.response;
    await ensureStaffSchema(env.DB);
    let b: any; try { b = await request.json(); } catch { return json({ error: 'Invalid body' }, 400); }
    const username = clean(b?.username, 40).toLowerCase(), role = String(b?.role || '');
    const extra = Array.isArray(b?.extraPermissions) ? b.extraPermissions.filter((x: unknown) => typeof x === 'string' && ALL_PERMISSIONS.includes(x as string)) : [];
    if (!USERNAME_RE.test(username) || username === (env.ADMIN_USERNAME || 'admin').toLowerCase()) return json({ error: 'invalid_username' }, 400);
    const bad = grantCheck(g.principal, role, extra); if (bad) return json({ error: bad }, 403);
    if (await env.DB.prepare('SELECT 1 FROM staff_users WHERE username=?').bind(username).first()) return json({ error: 'username_taken' }, 409);
    const temp = temporaryPassword(); const h = await hashPassword(temp);
    const id = 'stf_' + crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO staff_users (id,username,display_name,email,phone,role,extra_permissions,status,password_hash,password_salt,password_iterations,must_change_password,created_by)
      VALUES (?,?,?,?,?,?,?,'active',?,?,?,1,?)`).bind(id, username, clean(b?.name, 80) || username, clean(b?.email, 120), clean(b?.phone, 32), role, JSON.stringify(extra), h.hash, h.salt, h.iterations, g.principal.id).run();
    await audit(env.DB, request, g.principal, 'staff.created', 'staff', id, undefined, { username, role, extra });
    // The temporary password is returned once and never stored in clear.
    return json({ success: true, id, username, temporaryPassword: temp }, 201);
  }
  const m = path.match(/^\/api\/admin\/staff\/(stf_[a-f0-9-]{36})(\/reset|\/sessions)?$/);
  if (m) {
    const id = m[1], sub = m[2] || '';
    const needed = method === 'GET' ? 'staff.view' : method === 'DELETE' && !sub ? 'staff.delete' : 'staff.edit';
    const g = await requirePermission(request, env, needed); if (!g.ok) return g.response;
    await ensureStaffSchema(env.DB);
    const u = await env.DB.prepare('SELECT * FROM staff_users WHERE id=?').bind(id).first<any>();
    if (!u) return json({ error: 'not_found' }, 404);
    if (method !== 'GET') {
      if (u.id === g.principal.id) return json({ error: 'cannot_modify_yourself' }, 403);
      if (u.role === 'admin' && !g.principal.isOwner) return json({ error: 'only_owner_manages_admins' }, 403);
    }
    if (sub === '/sessions' && method === 'GET') {
      const s = await env.DB.prepare("SELECT id,created_at,last_seen_at,ip,user_agent,expires_at FROM staff_sessions WHERE user_id=? AND revoked_at IS NULL AND expires_at > datetime('now') ORDER BY created_at DESC").bind(id).all<any>();
      return json({ sessions: s.results.map(x => ({ id: x.id.slice(0, 12), createdAt: x.created_at, lastSeenAt: x.last_seen_at, ip: x.ip, userAgent: x.user_agent, expiresAt: x.expires_at })) });
    }
    if (sub === '/sessions' && method === 'DELETE') {
      const r = await env.DB.prepare('UPDATE staff_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL').bind(id).run();
      await audit(env.DB, request, g.principal, 'staff.sessions_revoked', 'staff', id, undefined, { count: r.meta?.changes || 0 });
      return json({ success: true, revoked: r.meta?.changes || 0 });
    }
    if (sub === '/reset' && method === 'POST') {
      const temp = temporaryPassword(); const h = await hashPassword(temp);
      await env.DB.prepare('UPDATE staff_users SET password_hash=?, password_salt=?, password_iterations=?, must_change_password=1, failed_logins=0, locked_until=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(h.hash, h.salt, h.iterations, id).run();
      await env.DB.prepare('UPDATE staff_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL').bind(id).run();
      await audit(env.DB, request, g.principal, 'staff.access_reset', 'staff', id);
      return json({ success: true, temporaryPassword: temp });
    }
    if (!sub && method === 'GET') return json({ staff: staffOut(u) });
    if (!sub && method === 'PATCH') {
      let b: any; try { b = await request.json(); } catch { return json({ error: 'Invalid body' }, 400); }
      const role = b?.role !== undefined ? String(b.role) : u.role;
      const extra = Array.isArray(b?.extraPermissions) ? b.extraPermissions.filter((x: unknown) => typeof x === 'string' && ALL_PERMISSIONS.includes(x as string)) : parseList(u.extra_permissions);
      const denied = Array.isArray(b?.deniedPermissions) ? b.deniedPermissions.filter((x: unknown) => typeof x === 'string' && ALL_PERMISSIONS.includes(x as string)) : parseList(u.denied_permissions);
      const status = b?.status !== undefined ? String(b.status) : u.status;
      if (!['active', 'suspended', 'deactivated'].includes(status)) return json({ error: 'invalid_status' }, 400);
      const bad = grantCheck(g.principal, role, extra); if (bad) return json({ error: bad }, 403);
      const before = staffOut(u);
      await env.DB.prepare('UPDATE staff_users SET display_name=?, email=?, phone=?, role=?, extra_permissions=?, denied_permissions=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
        .bind(b?.name !== undefined ? clean(b.name, 80) : u.display_name, b?.email !== undefined ? clean(b.email, 120) : u.email, b?.phone !== undefined ? clean(b.phone, 32) : u.phone,
          role, JSON.stringify(extra), JSON.stringify(denied), status, id).run();
      if (status !== 'active') await env.DB.prepare('UPDATE staff_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL').bind(id).run();
      const after = staffOut(await env.DB.prepare('SELECT * FROM staff_users WHERE id=?').bind(id).first<any>());
      await audit(env.DB, request, g.principal, 'staff.updated', 'staff', id, { role: before.role, status: before.status, extra: before.extraPermissions, denied: before.deniedPermissions },
        { role: after.role, status: after.status, extra: after.extraPermissions, denied: after.deniedPermissions });
      return json({ success: true, staff: after });
    }
    if (!sub && method === 'DELETE') {
      // Accounts are deactivated rather than erased: their audit history must keep pointing to someone.
      await env.DB.prepare("UPDATE staff_users SET status='deactivated', updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
      await env.DB.prepare('UPDATE staff_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL').bind(id).run();
      await audit(env.DB, request, g.principal, 'staff.deactivated', 'staff', id);
      return json({ success: true });
    }
  }
  if (path === '/api/admin/owner/sessions' && method === 'DELETE') {
    const g = await requirePermission(request, env); if (!g.ok) return g.response;
    if (!g.principal.isOwner) return json({ error: 'Forbidden' }, 403);
    await ensureStaffSchema(env.DB);
    const r = await env.DB.prepare("UPDATE staff_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id='owner' AND revoked_at IS NULL AND id<>?").bind(g.principal.sessionId || '').run();
    await audit(env.DB, request, g.principal, 'owner.other_sessions_revoked', 'staff', 'owner', undefined, { count: r.meta?.changes || 0 });
    return json({ success: true, revoked: r.meta?.changes || 0 });
  }
  if (path === '/api/admin/audit' && method === 'GET') {
    const g = await requirePermission(request, env, 'audit.view'); if (!g.ok) return g.response;
    await ensureStaffSchema(env.DB);
    const actor = url.searchParams.get('actor'), action = url.searchParams.get('action'), from = url.searchParams.get('from'), to = url.searchParams.get('to');
    const where: string[] = [], binds: unknown[] = [];
    if (actor) { where.push('actor_id=?'); binds.push(actor.slice(0, 60)); }
    if (action) { where.push('action LIKE ?'); binds.push(action.replace(/[%_]/g, '').slice(0, 40) + '%'); }
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) { where.push('at >= ?'); binds.push(from); }
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) { where.push("at < date(?, '+1 day')"); binds.push(to); }
    const rows = await env.DB.prepare(`SELECT * FROM audit_log ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 300`).bind(...binds).all<any>();
    const parse = (v: string | null) => { if (!v) return undefined; try { return JSON.parse(v); } catch { return v; } };
    return json({ entries: rows.results.map(r => ({ id: r.id, at: r.at, actorId: r.actor_id, actorName: r.actor_name, action: r.action, entity: r.entity, entityId: r.entity_id, before: parse(r.before_json), after: parse(r.after_json), ip: r.ip })) });
  }
  return null;
}
