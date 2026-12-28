/**
 * Enregistrement d'une fiche produit : seule porte d'écriture, partagée par l'éditeur de l'administration
 * (/api/products) et par le serveur MCP (cloudflare/mcp). Une création reste toujours en brouillon ;
 * la publication est une mise à jour explicite (visibilityChanged + isActive).
 */
import { sanitizeProductVideos, uploadedVideoKey } from '../src/productVideos';
import { GENDER_ATTR, parseGender, resolveGender, syncGenderSpec } from '../src/gender';
import { placeFor } from './gender';
import { audit, type Principal } from './staff';
import { adminVariantPayload, COMPUTED_FIELDS, planVariantSave } from './variants';

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export const withoutCosts = (p: any) => { const { purchasePrice: _c, ...rest } = p || {}; return rest; };

/** Registry of files stored in R2 (audit, cleanup). Created on first use: no manual migration needed. */
let mediaTableReady: Promise<unknown> | null = null;
export function ensureMediaTable(db: D1Database) {
  return mediaTableReady ??= db.prepare('CREATE TABLE IF NOT EXISTS media_objects (key TEXT PRIMARY KEY, kind TEXT NOT NULL, content_type TEXT NOT NULL, size INTEGER NOT NULL DEFAULT 0, product_id TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at TEXT)').run()
    .catch(err => { mediaTableReady = null; throw err; });
}


/** Internal sourcing and cost data never leave the admin API. */
const INTERNAL_PRODUCT_FIELDS = ['supplier','sourceUrl','purchasePrice','needsSupplierVerification','imageRightsConfirmed','readyToPublish','adminDeletedAt','internalNotes','visibilityChanged','priceMissing'];
export const publicProductView = (p: any) => { const out = {...p}; for (const k of INTERNAL_PRODUCT_FIELDS) delete out[k]; return out; };

export const MAX_IMAGE_BYTES = 750_000;
/** Enregistre une photo déjà vérifiée et optimisée ; elle est servie par /api/product-media/<id>. */
export async function storeMedia(db: D1Database, mime: string, bytes: Uint8Array): Promise<string> {
  await db.prepare('CREATE TABLE IF NOT EXISTS product_media (id TEXT PRIMARY KEY, content_type TEXT NOT NULL, body BLOB NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
  const id = crypto.randomUUID();
  const written = await db.prepare('INSERT INTO product_media (id,content_type,body) VALUES (?,?,?)').bind(id, mime, bytes).run();
  if (!written.success) throw new Error('Media was not saved');
  return id;
}

export interface ProductWrite { env: { DB: D1Database; MEDIA_BUCKET?: R2Bucket }; request: Request; principal: Principal; method: 'POST' | 'PUT'; id: string; payload: any; host: string }
export async function writeProduct({ env, request, principal, method, id, payload, host }: ProductWrite): Promise<Response> {
  const p = payload;
  // A draft may be saved before its price is known (never invented); it cannot be published until a price exists.
  const priceMissing = p?.priceMissing === true && !(p.price > 0);
  if (!p || typeof p.name?.fr !== 'string' || !p.name.fr.trim() || (!priceMissing && (!Number.isFinite(p.price) || p.price <= 0))) return json({error:'Invalid product'},400);
  if (method === 'POST') {
    const already = await env.DB.prepare('SELECT data_json FROM products WHERE id=?').bind(id).first<{data_json:string}>();
    if (already && !JSON.parse(already.data_json)?.adminDeletedAt) return json({error:'Product ID already exists'},409);
  }
  // Preserve the stored visibility on edits, unless the caller explicitly supplies a boolean.
  const previous = method === 'PUT'
    ? await env.DB.prepare('SELECT active,data_json FROM products WHERE id=?').bind(id).first<{active:number,data_json:string}>()
    : null;
  // A deleted product cannot be revived by a stale Admin form.
  if (previous && JSON.parse(previous.data_json)?.adminDeletedAt) return json({error:'Product not found'},404);
  // On updates, changing visibility requires an explicit opt-in, not merely
  // an isActive field in a stale product form. Prevent accidental publishing.
  // New products always enter Draft, even if a stale or forged admin form
  // submits isActive=true. Publishing is a deliberate separate PUT action.
  const active = method === 'PUT' && previous
    ? (p.visibilityChanged === true && typeof p.isActive === 'boolean'
      ? p.isActive : previous.active === 1)
    : false;
  // Provisional sourced products must not be offered for sale unless their
  // media and supply checks have been explicitly completed by the merchant.
  // Existing ordinary products and historical orders are unaffected.
  if(active && id.startsWith('gb_source_')) {
    const gallery=[p.image,...(Array.isArray(p.images)?p.images:[]),...(Array.isArray(p.additionalImages)?p.additionalImages:[])]
      .filter((value:unknown)=>typeof value==='string' && /^https:\/\//.test(value as string));
    if(p.needsSupplierVerification===true || p.imageRightsConfirmed!==true ||
       p.readyToPublish!==true || new Set(gallery).size<6 || p.inStock!==true) {
      return json({error:'Publish blocked: verify stock, supplier, image rights and six distinct product photos.'},422);
    }
  }
  const { adminDeletedAt: _ignored, variantConfig: variantInput, ...cleanPayload } = p;
  for (const k of COMPUTED_FIELDS) delete cleanPayload[k];
  delete cleanPayload.variantMode; delete cleanPayload.priceMissing;
  // Only validated video metadata is stored; the files stay in R2 or at their HTTPS source.
  const videos = sanitizeProductVideos(p.videos, host);
  const row: any = { ...cleanPayload, id, isActive: active };
  // Purchase price: only staff with product_costs.edit can set it; otherwise the stored value is kept.
  const storedBefore = previous ? JSON.parse(previous.data_json) : null;
  if (principal.permissions.has('product_costs.edit')) {
    const cost = Number(p.purchasePrice);
    if (p.purchasePrice === undefined || p.purchasePrice === null || p.purchasePrice === '') delete row.purchasePrice;
    else if (!Number.isFinite(cost) || cost < 0 || cost > 1_000_000) return json({error:'Invalid purchase price'},400);
    else row.purchasePrice = Math.round(cost * 100) / 100;
  } else {
    delete row.purchasePrice;
    if (storedBefore?.purchasePrice !== undefined) row.purchasePrice = storedBefore.purchasePrice;
  }
  if (videos.length) row.videos = videos; else delete row.videos;
  // Textes ALT des photos (produit simple) : l'éditeur ne les envoie pas, il ne doit pas les effacer.
  if (row.imageAlts === undefined && storedBefore?.imageAlts) row.imageAlts = storedBefore.imageAlts;
  if (priceMissing) { row.price = 0; row.priceMissing = true; }
  // Variants: validated here, then written in the same atomic batch as the product.
  // Older clients that do not send variantConfig leave the stored variants untouched.
  if (storedBefore?.variantMode) row.variantMode = storedBefore.variantMode;
  const input: any = variantInput && typeof variantInput === 'object' ? variantInput
    : active && previous?.active !== 1 && row.variantMode === 'variants' ? await adminVariantPayload(env.DB, id, true).then(d => ({ config: d.config, variants: d.variants.map((v: any) => ({ ...v, stockBefore: v.stock })) })) : null;
  // Genre : la valeur envoyée, sinon la caractéristique « Genre », sinon la valeur déjà enregistrée, sinon une information explicite de la fiche.
  const specs = Array.isArray(input?.config?.specs) ? input.config.specs : undefined;
  const gender = parseGender(p.gender) || (specs?.some((s: any) => s?.attr === GENDER_ATTR) ? resolveGender({ specs }) : parseGender(storedBefore?.gender) || resolveGender({ ...row, gender: undefined }));
  delete row.gender;
  if (gender) {
    row.gender = gender;
    const place = placeFor(row, gender); row.category = place.category;
    if (place.subcategory) row.subcategory = place.subcategory; else delete row.subcategory;
    if (specs) input.config = { ...input.config, specs: syncGenderSpec(specs, gender) };
  }
  const plan = input ? await planVariantSave(env.DB, row, active, input, principal, host) : null;
  if (plan && !plan.ok) return json((plan as any).body, (plan as any).status);
  if (plan?.ok) Object.assign(row, plan.patch);
  else if (row.variantMode === 'variants' && storedBefore) for (const k of ['image','images','additionalImages','colors','sizes']) row[k] = storedBefore[k];
  if (active && row.price <= 0 && row.variantMode !== 'variants') return json({error:'publish_blocked',problems:[{code:'missing_price'}]},422);
  // Une nouvelle mise en ligne exige un genre ; un produit déjà publié reste en ligne et apparaît dans « Genre à vérifier ».
  if (active && previous?.active !== 1 && !gender) return json({error:'publish_blocked',problems:[{code:'missing_gender'}]},422);
  const saveProduct = env.DB.prepare('INSERT INTO products (id,source_url,supplier,category,name_fr,price_mad,image_url,active,data_json) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET category=excluded.category,name_fr=excluded.name_fr,price_mad=excluded.price_mad,image_url=excluded.image_url,active=excluded.active,data_json=excluded.data_json,updated_at=CURRENT_TIMESTAMP')
    .bind(id,p.sourceUrl || null,p.supplier || null,row.category || '',p.name.fr,row.price > 0 ? row.price : 0.01,row.image || '',row.isActive ? 1 : 0,JSON.stringify(row));
  if (plan?.ok) {
    try { await env.DB.batch([saveProduct, ...plan.statements]); }
    catch (e) { if (/UNIQUE constraint failed/i.test(String((e as any)?.message))) return json({error:'duplicate_sku'},409); throw e; }
    await audit(env.DB, request, principal, 'product.variants_saved', 'product', id, undefined, plan.summary);
  } else await saveProduct.run();
  // Uploaded videos removed or replaced in this edit are deleted from R2 (after the product is saved).
  if (previous && env.MEDIA_BUCKET) {
    const before = sanitizeProductVideos(JSON.parse(previous.data_json)?.videos, host).map(v => uploadedVideoKey(v.url)).filter(Boolean) as string[];
    const kept = new Set(videos.map(v => uploadedVideoKey(v.url)).filter(Boolean));
    // A video moved into a colour gallery or a variant is still in use.
    const inVariants = input ? JSON.stringify(input) : row.variantMode ? JSON.stringify(await adminVariantPayload(env.DB, id, false)) : '';
    const removed = before.filter(k => !kept.has(k) && !inVariants.includes(k)).map(k => 'products/videos/' + k);
    if (removed.length) {
      try {
        await env.MEDIA_BUCKET.delete(removed);
        await ensureMediaTable(env.DB);
        for (const k of removed) await env.DB.prepare('UPDATE media_objects SET deleted_at=CURRENT_TIMESTAMP WHERE key=?').bind(k).run();
      } catch (e) { console.error('[GLOBABOX] video cleanup failed', e); }
    }
  }
  if (videos.length) {
    try {
      await ensureMediaTable(env.DB);
      for (const v of videos) { const k = uploadedVideoKey(v.url); if (k) await env.DB.prepare('UPDATE media_objects SET product_id=? WHERE key=?').bind(id,'products/videos/'+k).run(); }
    } catch (e) { console.error('[GLOBABOX] video link failed', e); }
  }
  await audit(env.DB, request, principal, method === 'POST' ? 'product.created' : 'product.updated', 'product', id,
    storedBefore ? {price:storedBefore.price, isActive:storedBefore.isActive, stockStatus:storedBefore.stockStatus} : undefined,
    {price:row.price, isActive:row.isActive, stockStatus:row.stockStatus});
  return json({success:true,product:principal.permissions.has('product_costs.view') ? row : withoutCosts(row)});
}
