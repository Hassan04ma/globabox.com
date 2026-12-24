/** Page privée d'aperçu : la fiche telle qu'elle sera en boutique, et l'accord du propriétaire pour la publier. */
import { audit, authenticate } from '../staff';
import { allowed, ensureMcpSchema, ipOf, json, ToolError, type McpEnv } from './common';
import { esc, loginFields, notice, ownerFor, page, sameOrigin } from './pages';
import { approve, isApproved, load, previewProductId, publicPreview, publish, versionOf, view, type Ctx, type Stored } from './products';
import { chatgptPrincipal } from './tools';

const LANG = [['fr', 'Français'], ['ar', 'Arabe'], ['en', 'Anglais']] as const;
export async function handlePreview(request: Request, env: McpEnv, url: URL): Promise<Response | null> {
  const m = url.pathname.match(/^\/api\/mcp\/preview\/([a-f0-9]{64})(\/data)?$/); if (!m || !env.DB) return null;
  if (!await allowed(env.MCP_RATE_LIMITER, 'preview:' + ipOf(request))) return json({ error: 'too_many_requests' }, 429);
  await ensureMcpSchema(env.DB);
  const gone = (status = 404) => m[2] ? json({ error: 'preview_expired' }, status) : page('Aperçu expiré', notice('Ce lien n’est plus valable. Demandez un nouvel aperçu dans ChatGPT.', 'bad'), { status });
  const id = await previewProductId(env, m[1]); if (!id) return gone();
  const ctx: Ctx = { env, request, url, principal: chatgptPrincipal('preview', new Set(['products.read'])) };
  let s: Stored; try { s = await load(ctx, id); } catch (e) { if (e instanceof ToolError) return gone(); throw e; }
  if (m[2]) return request.method === 'GET' ? json(await publicPreview(ctx, s)) : json({ error: 'method_not_allowed' }, 405);

  let version = await versionOf(s.payload), v: any = view(ctx, s), live = s.active && !s.pending;
  let message = '', status = 200, cookie: string | undefined, owner = !!(await authenticate(request, env))?.isOwner;
  if (request.method === 'POST') {
    if (!sameOrigin(request)) return page('Demande refusée', notice('Cette demande ne vient pas de globabox.com.', 'bad'), { status: 403 });
    const form = await request.formData().catch(() => new FormData());
    const refuse = (text: string, code: number) => { message = notice(text, 'bad'); status = code; };
    if (live) refuse('Cette fiche est déjà en ligne.', 409);
    else if (form.get('version') !== version) refuse('La fiche a changé depuis l’ouverture de cette page. Vérifiez la nouvelle version ci-dessous avant de donner votre accord.', 409);
    else if (!v.ready_to_publish) refuse('La fiche est incomplète : elle ne peut pas encore être publiée.', 422);
    else {
      const r = await ownerFor(request, env, form);
      if (!r.owner) refuse(r.error!, r.status!);
      else { cookie = r.cookie; owner = true; await approve(ctx, id, version, r.owner.id); await audit(env.DB, request, r.owner, 'mcp.publish_approved', 'product', id, undefined, { version });
        if (form.get('action') === 'publish') {
          // Le propriétaire publie lui-même : mêmes contrôles que publish_product, et les prix d'achat enregistrés restent intacts (aucun droit dessus).
          const as = { ...chatgptPrincipal('preview', new Set(['products.read', 'products.publish'])), id: r.owner.id, username: r.owner.username, name: r.owner.name };
          let outcome = '';
          try { outcome = await publish({ ...ctx, principal: as }, id); }
          catch (e) {
            if (!(e instanceof ToolError)) console.error('[GLOBABOX] publish from preview failed', e);
            outcome = e instanceof ToolError ? e.code : 'internal_error';
            refuse(`Rien n’a été publié. ${e instanceof ToolError ? e.message : 'Erreur interne : réessayez dans un instant.'} (${outcome})`, e instanceof ToolError ? 409 : 500);
          }
          await audit(env.DB, request, r.owner, 'mcp.publish_product', 'product', id, undefined, { outcome, from: 'preview_page' });
          s = await load(ctx, id); version = await versionOf(s.payload); v = view(ctx, s); live = s.active && !s.pending;
        }
      }
    }
  } else if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method_not_allowed' }, 405);

  const ok = !live && await isApproved(ctx, id, version), money = (n: number | null) => n ? n.toLocaleString('fr-FR') + '\u00a0DH' : '—';
  const photos = (list: any[]) => `<div class="photos">${list.map(i => `<img src="${esc(i.url)}" alt="${esc(i.alt?.fr || '')}" loading="lazy">`).join('')}</div>`;
  const facts: Array<[string, unknown]> = [['Catégorie', v.category], ['Marque', v.brand], ['Prix', money(v.price_mad)], ['Prix barré', money(v.compare_at_price_mad)], ['SKU', v.sku], ...(v.variants ? [] : [['Stock', v.stock ?? 'non renseigné'] as [string, unknown]]), ['Adresse', `/?product=${id}`], ['Titre SEO', v.seo.title], ['Description SEO', v.seo.description]];
  const variants = v.variants ? `<div class="card"><h2>${v.variants.length} variante${v.variants.length > 1 ? 's' : ''}</h2><div class="scroll"><table><tr><th>SKU</th><th>Couleur</th><th>Taille</th><th>Prix</th><th>Promotion</th><th>Stock</th></tr>${v.variants.map((x: any) => `<tr><td>${esc(x.sku)}${x.active ? '' : ' (masquée)'}</td><td>${esc(x.color ?? '—')}</td><td>${esc(x.size ?? '—')}</td><td>${esc(money(x.price_mad))}</td><td>${esc(money(x.promo_price_mad))}</td><td>${esc(x.stock)}</td></tr>`).join('')}</table></div></div>` : '';
  const publishButton = `<button class="full" name="action" value="publish">${s.pending ? 'Appliquer en boutique maintenant' : 'Publier maintenant'}</button>`, hidden = `<input type="hidden" name="version" value="${version}">${owner ? '' : loginFields}`;
  const decision = live ? `<div class="card good" role="status">Cette fiche est en ligne. Aucune modification en attente. <a href="${esc(v.store_url)}">Voir la fiche en boutique</a></div>`
    : ok ? `${notice('Accord enregistré pour une heure. La fiche n’est pas encore en ligne : publiez-la ici, ou écrivez « Publie » dans ChatGPT.', 'good')}<form method="post" class="card">${hidden}${publishButton}</form>`
    : !v.ready_to_publish ? `<div class="card bad"><h2>À compléter avant publication</h2><ul>${v.blocking.map((b: any) => `<li>${esc(b.message)}</li>`).join('')}</ul></div>`
    : `<form method="post" class="card"><h2>${s.pending ? 'Appliquer ces modifications en boutique ?' : 'Publier cette fiche ?'}</h2><p>Votre accord vaut pour cette version exacte, une seule fois. Rien n’est visible par vos clients avant.</p>${hidden}${publishButton}<button class="full alt">Donner seulement mon accord, ChatGPT publiera</button></form>`;
  return page(v.name.fr, `<p class="muted">${s.pending ? 'Produit en ligne, modifications en attente' : s.active ? 'Produit en ligne' : 'Brouillon, invisible en boutique'}</p>${message}${decision}
    ${v.advice.length && !live ? `<div class="card"><h2>Conseils</h2><ul>${v.advice.map((a: any) => `<li>${esc(a.message)}</li>`).join('')}</ul></div>` : ''}
    <div class="grid"><div class="card"><h2>Informations</h2><table>${facts.map(([k, x]) => `<tr><th>${esc(k)}</th><td>${esc(x ?? '—')}</td></tr>`).join('')}</table></div>
    <div class="card"><h2>Photos</h2>${v.colors?.some((c: any) => c.images.length) ? '' : photos(v.images)}${(v.colors || []).map((c: any) => `<p class="muted">${esc(c.name.fr)}</p>${photos(c.images)}`).join('')}</div></div>${variants}
    <div class="grid">${LANG.map(([k, n]) => `<div class="card" lang="${k}" dir="${k === 'ar' ? 'rtl' : 'ltr'}"><h2>${n} : ${esc(v.name[k])}</h2><p class="pre">${esc(v.description[k] || '—')}</p></div>`).join('')}</div>
    <div class="card"><h2>En boutique</h2><div class="frames"><div><p class="muted">Mobile</p><iframe title="Aperçu mobile" src="/?preview=${m[1]}" width="390" height="760"></iframe></div><div class="desk"><p class="muted">Ordinateur</p><iframe title="Aperçu ordinateur" src="/?preview=${m[1]}" width="1060" height="760"></iframe></div></div></div>`,
  { wide: true, status, headers: cookie ? { 'Set-Cookie': cookie } : undefined });
}
