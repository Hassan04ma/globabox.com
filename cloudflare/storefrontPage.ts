/** Pages /fr/homme/portefeuilles : index.html servi avec le titre, la description et les liens de la page demandée. */
import { inRubric, parsePath, publishedProducts } from '../src/navigation';
import { buildPageMeta, injectPageMeta } from '../src/seo';
import { resolveGender } from '../src/gender';
import { categoryList } from './categories';

export async function storefrontPage(request: Request, env: { DB: D1Database; ASSETS: Fetcher }, url: URL, catalog: () => Promise<any[]>): Promise<Response | null> {
  // Les catégories du marchand sont enregistrées avant de lire l'adresse : leurs rubriques deviennent valides.
  const categories = env.DB ? await categoryList(env.DB).catch(() => []) : [];
  const route = parsePath(url.pathname), shell = await env.ASSETS.fetch(new Request(new URL('/', url), { headers: { accept: 'text/html' } }));
  if (!shell.ok) return null;
  const language = route?.language || (url.pathname.slice(1, 3).toLowerCase() as 'fr' | 'ar' | 'en'), sub = url.searchParams.get('subcategory') || route?.subcategory;
  let empty = false;
  if (route?.gender) try { empty = !publishedProducts(await catalog()).some(p => resolveGender(p) === route.gender && (!route.category || inRubric(p, { category: route.category, subcategory: route.subcategory }))); }
    catch (e) { console.error('[GLOBABOX] page catalogue failed', e); }
  const meta = buildPageMeta({ language, gender: route?.gender, category: route?.category, subcategory: sub, categories, empty });
  if (!route) meta.noindex = true;
  const html = injectPageMeta(await shell.text(), meta, language);
  return new Response(request.method === 'HEAD' ? null : html, { status: route ? 200 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'X-Content-Type-Options': 'nosniff' } });
}
