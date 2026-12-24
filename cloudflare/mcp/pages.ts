/** Pages HTML réservées au propriétaire : connexion de ChatGPT, accord de publication, connexions actives. Sans JavaScript. */
import { authenticate, createSession, verifyCredentials, type Principal } from '../staff';
import { allowed, ipOf, type McpEnv } from './common';

export const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const CSS = `*{box-sizing:border-box}body{margin:0;background:#F7F3ED;color:#3d3128;font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:460px;margin:0 auto;padding:32px 16px 56px}main.wide{max-width:1180px}
h1{font-size:24px;line-height:1.25;margin:20px 0 8px;color:#59483B}h2{font-size:17px;margin:0 0 10px;color:#59483B}p{margin:0 0 12px}.logo{height:40px;display:block}.card{background:#fff;border:1px solid #e8dfd1;border-radius:16px;padding:20px;margin:16px 0}
label{display:block;font-weight:600;font-size:14px;margin:12px 0 4px}input[type=text],input[type=password]{width:100%;min-height:46px;border:1px solid #cdbfa9;border-radius:10px;padding:8px 12px;font:inherit;background:#fff}
button{min-height:46px;border-radius:10px;border:1px solid #59483B;background:#59483B;color:#fff;font:inherit;font-weight:700;padding:8px 18px;cursor:pointer}button.alt{background:#fff;color:#59483B}button.full{width:100%;margin-top:16px}:focus-visible{outline:3px solid #b98b45;outline-offset:2px}
ul{padding-inline-start:20px;margin:0 0 8px}.muted{color:#6b5d50;font-size:14px}.bad{background:#fdf0ed;border-color:#e2a89b;color:#7d2718}.good{background:#eef6ec;border-color:#b5d0ae;color:#2f4a2b}table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:start;padding:8px;border-top:1px solid #eee4d6;vertical-align:top}.scroll{overflow-x:auto}
.grid{display:grid;gap:16px}@media(min-width:900px){.grid{grid-template-columns:1fr 1fr}}.photos{display:flex;gap:8px;flex-wrap:wrap}.photos img{width:88px;height:88px;object-fit:contain;border:1px solid #eee4d6;border-radius:8px;background:#fff}.frames{display:flex;gap:20px;flex-wrap:wrap;align-items:flex-start}.frames iframe{border:1px solid #cdbfa9;border-radius:12px;background:#fff;max-width:100%}.pre{white-space:pre-wrap}@media(max-width:899px){.desk{display:none}}`;

export function page(title: string, body: string, o: { status?: number; wide?: boolean; formAction?: string; headers?: Record<string, string> } = {}): Response {
  return new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} — GLOBABOX</title><link rel="icon" href="/brand/favicon.svg"><style>${CSS}</style></head><body><main${o.wide ? ' class="wide"' : ''}><img class="logo" src="/brand/globabox-mark.svg" alt="GLOBABOX"><h1>${esc(title)}</h1>${body}</main></body></html>`, {
    status: o.status || 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
      // « same-origin » et non « no-referrer » : sinon le navigateur envoie « Origin: null » avec les formulaires.
      'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https:; frame-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'${o.formAction ? ' ' + o.formAction : ''}`,
      ...o.headers,
    },
  });
}
export const notice = (text: string, kind: 'bad' | 'good' | '' = '') => `<div class="card ${kind}" role="${kind === 'bad' ? 'alert' : 'status'}">${esc(text)}</div>`;
export const loginFields = '<label for="u">Identifiant du propriétaire</label><input id="u" name="username" type="text" autocomplete="username" autocapitalize="none" required><label for="p">Mot de passe</label><input id="p" name="password" type="password" autocomplete="current-password" required>';

export const sameOrigin = (r: Request) => r.headers.get('origin') === new URL(r.url).origin;
/** Vérifie identifiant et mot de passe du propriétaire, avec la même limite d'essais que la connexion à l'administration. */
export async function ownerLogin(request: Request, env: McpEnv, form: FormData): Promise<{ owner?: Principal; error?: string; status?: number }> {
  if (!await allowed(env.ADMIN_RATE_LIMITER, ipOf(request))) return { error: 'Trop d’essais. Réessayez dans une minute.', status: 429 };
  const p = await verifyCredentials(request, env, String(form.get('username') || '').trim().slice(0, 64), String(form.get('password') || '').slice(0, 200));
  if (!p) return { error: 'Identifiant ou mot de passe incorrect.', status: 401 };
  return p.isOwner ? { owner: p } : { error: 'Seul le compte propriétaire peut autoriser ChatGPT et ses publications.', status: 403 };
}
/** Propriétaire déjà connecté à l'administration, sinon identifiants du formulaire (une session est alors ouverte). */
export async function ownerFor(request: Request, env: McpEnv, form: FormData): Promise<{ owner?: Principal; error?: string; status?: number; cookie?: string }> {
  const current = await authenticate(request, env);
  if (current?.isOwner) return { owner: current };
  if (!form.get('password')) return { error: 'Connectez-vous avec le compte propriétaire.', status: 401 };
  const r = await ownerLogin(request, env, form);
  return r.owner ? { ...r, cookie: await createSession(env, request, 'owner') } : r;
}
