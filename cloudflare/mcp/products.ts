/**
 * Fiches produits vues par ChatGPT.
 *
 * Une fiche est manipulée sous la forme exacte envoyée par l'éditeur (« payload » : produit + variantConfig) et
 * enregistrée par writeProduct, donc avec les mêmes contrôles. Un produit déjà en ligne n'est jamais modifié
 * directement : la nouvelle version attend dans mcp_revisions l'accord du propriétaire, puis publish_product.
 */
import { categoryList } from '../categories';
import { libraryList } from '../library';
import { publicProductView, writeProduct } from '../productWrite';
import { hashOf, HOUR, randomToken, DAY, ToolError, type McpEnv } from './common';
import { adminVariantPayload, imageUrl, planVariantSave, withPublicVariants, type VariantData } from '../variants';
import type { Principal } from '../staff';
import { isPublicStoreCategory } from '../../src/storefrontDepartments';
import { GENDER_ATTR, parseGender, resolveGender } from '../../src/gender';
import { getStoreSubcategories } from '../../src/storefrontSubcategories';
import { comboKey, emptyConfig, makeSku, publishProblems, skuBase } from '../../src/variants/model';
import { SIZE_GROUPS } from '../../src/variants/sizeLibrary';
import { isHex } from '../../src/variants/swatch';
import { COLOR_ATTR, normName, SIZE_ATTRS, slugify, type Axis, type AxisValue, type L10n, type LibraryAttribute, type LibraryColor, type LibrarySize, type MediaImage, type VariantConfig } from '../../src/variants/types';

export interface Ctx { env: McpEnv; request: Request; url: URL; principal: Principal }
type Text3 = Partial<Record<'fr' | 'ar' | 'en', string>>;
const LANGS = ['fr', 'ar', 'en'] as const;
const text3 = (next: Text3 | undefined, before?: Partial<L10n>): L10n => { const v = { ...before, ...next }, fr = (v.fr || '').trim(); return { fr, ar: (v.ar || '').trim() || fr, en: (v.en || '').trim() || fr }; };
const altIn = (a?: Text3) => { const out = Object.fromEntries(LANGS.map(k => [k, (a?.[k] || '').trim()]).filter(([, t]) => t)); return Object.keys(out).length ? out as Partial<L10n> : undefined; };

// ---------- Lecture ----------
export interface Stored { id: string; active: boolean; product: any; payload: any; pending: boolean; baseChanged: boolean }
async function livePayload(ctx: Ctx, id: string, product: any) {
  const d = await adminVariantPayload(ctx.env.DB, id, false), { purchasePrice: _c, ...rest } = product;
  const variantConfig = product.variantMode === 'variants'
    // stockBefore : seul l'écart est appliqué, une vente survenue entre-temps n'est donc jamais effacée.
    ? { config: d.config, variants: (d.variants as any[]).map(({ reserved: _r, ...v }) => ({ ...v, stockBefore: v.stock })) }
    : { config: { ...d.config, mode: 'simple' }, stock: { tracked: d.stock.tracked, onHand: (d.stock as any).onHand ?? 0, before: (d.stock as any).onHand ?? 0, lowStock: (d.stock as any).lowStock ?? 2 } };
  return { ...rest, ...(rest.price > 0 ? {} : { priceMissing: true }), variantConfig };
}
const stable = (v: any): any => Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, stable(v[k])])) : v;
/** Empreinte de ce qui sera publié. Le stock est ignoré pour comparer deux états d'un produit en vente. */
export async function versionOf(payload: any, withStock = true): Promise<string> {
  const { isActive: _a, visibilityChanged: _v, inStock: _i, stockStatus: _s, rating: _r, reviewsCount: _n, updatedAt: _u, variantConfig: c, ...p } = payload;
  const variants = c?.variants?.map(({ stock, stockBefore: _b, id: _id, ...v }: any) => ({ ...v, ...(withStock ? { stock } : {}) }));
  return (await hashOf(JSON.stringify(stable({ p, config: c?.config, variants, stock: withStock ? c?.stock?.onHand : null })))).slice(0, 32);
}
export async function load(ctx: Ctx, id: string): Promise<Stored> {
  await categoryList(ctx.env.DB); // enregistre les catégories du marchand, utilisées par review()
  const row = await ctx.env.DB.prepare('SELECT active, data_json FROM products WHERE id = ?').bind(id).first<{ active: number; data_json: string }>();
  const product = row && JSON.parse(row.data_json);
  if (!row || product.adminDeletedAt) throw new ToolError('product_not_found', `Aucun produit « ${id} ». Utilisez search_products pour trouver le bon identifiant.`);
  const current = await livePayload(ctx, id, product), active = row.active === 1;
  const rev = active ? await ctx.env.DB.prepare('SELECT payload_json, base_version FROM mcp_revisions WHERE product_id = ?').bind(id).first<{ payload_json: string; base_version: string }>() : null;
  if (!rev) return { id, active, product, payload: current, pending: false, baseChanged: false };
  return { id, active, product, payload: JSON.parse(rev.payload_json), pending: true, baseChanged: rev.base_version !== await versionOf(current, false) };
}
export const dropRevision = (ctx: Ctx, id: string) => ctx.env.DB.prepare('DELETE FROM mcp_revisions WHERE product_id = ?').bind(id);

export async function categories(ctx: Ctx) {
  return (await categoryList(ctx.env.DB)).filter(c => isPublicStoreCategory(c.id)).map(c => ({ id: c.id, name: c.name, subcategories: getStoreSubcategories(c.id).map((s: any) => ({ id: s.id, name: s.name ?? s.label, ...(s.gender ? { gender: s.gender === 'men' ? 'Homme' : 'Femme' } : {}) })) }));
}

// ---------- Bibliothèque : couleurs, tailles, attributs ----------
class Library {
  private colors?: Promise<LibraryColor[]>; private sizes?: Promise<LibrarySize[]>; private attrs?: Promise<LibraryAttribute[]>;
  constructor(private db: D1Database) {}
  color = async () => (await (this.colors ??= libraryList(this.db, 'color'))).filter(c => c.active);
  size = async () => (await (this.sizes ??= libraryList(this.db, 'size'))).filter(s => s.active);
  attribute = async () => (await (this.attrs ??= libraryList(this.db, 'attribute'))).filter(a => a.active);
}
const matches = (id: string, l: L10n, asked: string) => id === asked || LANGS.some(k => normName(l[k]) === normName(asked));
async function resolveColor(lib: Library, asked: string, extra?: { name?: Text3; hex?: string }): Promise<AxisValue> {
  const all = await lib.color(), c = all.find(x => x.id === asked) || all.find(x => matches(x.id, x.name, asked));
  if (c) return { id: c.id, label: c.name, hex: c.hex, kind: c.kind, family: c.family, ...(c.image ? { image: c.image } : {}) };
  if (extra?.hex && isHex(extra.hex) && slugify(asked)) return { id: slugify(asked), label: text3(extra.name, { fr: asked }), hex: [extra.hex.toUpperCase()], kind: 'solid' };
  const near = all.filter(x => LANGS.some(k => normName(asked).split(' ').some(w => w.length > 2 && normName(x.name[k]).includes(w)))).slice(0, 10).map(x => ({ id: x.id, name: x.name.fr }));
  throw new ToolError('unknown_color', `Couleur « ${asked} » absente de la bibliothèque. Choisissez une couleur proche, ou décrivez-la dans « colors » avec un code hex.`, { suggestions: near });
}
const SHOES = ['chaussures', 'sandales'];
const defaultGroups = (category: string) => SHOES.includes(category) ? ['shoes-eu'] : category === 'women' || category === 'men' ? ['alpha', 'cloth-eu'] : category === 'sacs' ? ['bags'] : category === 'montres' ? ['watches', 'accessories'] : category === 'echarpes' ? ['scarves', 'accessories'] : category === 'bijoux' ? ['rings', 'accessories'] : category === 'parfums' ? ['volume'] : ['accessories'];
async function resolveSize(lib: Library, asked: string, category: string, group?: string): Promise<{ attr: string; value: AxisValue }> {
  const all = await lib.size(), out = (s: LibrarySize) => ({ attr: SIZE_GROUPS.find(g => g.id === s.group)?.attr || 'taille', value: { id: s.id, label: s.label } });
  const exact = all.find(s => s.id === asked); if (exact) return out(exact);
  const same = all.filter(s => matches(s.id, s.label, asked));
  for (const g of group ? [group] : defaultGroups(category)) { const s = same.find(x => x.group === g); if (s) return out(s); }
  if (!group && same.length === 1) return out(same[0]);
  throw new ToolError(same.length ? 'ambiguous_size' : 'unknown_size', same.length ? `La taille « ${asked} » existe dans plusieurs familles : précisez size_group.` : `Taille « ${asked} » inconnue. Consultez list_attributes (kind = sizes).`, { candidates: same.slice(0, 10).map(s => ({ id: s.id, size_group: s.group })), size_groups: SIZE_GROUPS.map(g => g.id) });
}
async function resolveAttribute(lib: Library, asked: string) {
  const a = (await lib.attribute()).find(x => matches(x.id, x.name, asked));
  if (!a) throw new ToolError('unknown_attribute', `Caractéristique « ${asked} » inconnue. Consultez list_attributes (kind = attributes).`);
  return a;
}
const optionOf = (a: LibraryAttribute, asked: string) => a.options.find(o => matches(o.id, o.label, asked));

// ---------- Photos ----------
async function checkImages(ctx: Ctx, asked: Array<{ url: string; alt?: Text3 }>, payload: any): Promise<MediaImage[]> {
  const known = JSON.stringify(payload), out: MediaImage[] = [];
  for (const x of asked) {
    const url = imageUrl(x.url), id = url?.match(/^\/api\/product-media\/([a-f0-9-]{36})$/)?.[1];
    // Uniquement des photos envoyées par upload_product_images, ou déjà présentes sur cette fiche.
    const ok = url && (id ? await ctx.env.DB.prepare('SELECT 1 FROM product_media WHERE id = ?').bind(id).first().catch(() => null) : known.includes(JSON.stringify(url)));
    if (!ok) throw new ToolError('unknown_image', `Photo inconnue : ${String(x.url).slice(0, 120)}. Envoyez d'abord la photo avec upload_product_images et utilisez l'adresse renvoyée.`);
    if (out.some(i => i.url === url)) continue;
    const alt = altIn(x.alt); out.push({ url: url!, ...(alt ? { alt } : {}) });
  }
  return out;
}

// ---------- Création et modification ----------
export const blankProduct = () => ({ name: { fr: '', ar: '', en: '' }, description: { fr: '', ar: '', en: '' }, features: { fr: [], ar: [], en: [] }, category: '', tags: [], image: '', images: [], additionalImages: [], fallbackImage: '', fallbackImages: [], videos: [],
  rating: 0, reviewsCount: 0, inStock: false, stockStatus: 'out_of_stock', bestSeller: false, newArrival: false, featured: false, price: 0, priceMissing: true, isActive: false, createdAt: new Date().toISOString(),
  variantConfig: { config: emptyConfig(), stock: { tracked: false, onHand: 0, before: 0, lowStock: 2 } } as any });

const put = (o: any, k: string, v: unknown) => { if (v === undefined) return; if (v === null || v === '') delete o[k]; else o[k] = v; };

/** Applique les champs reçus de ChatGPT sur une fiche. Un champ absent ne change rien. */
export async function applyArgs(ctx: Ctx, base: any, a: any): Promise<any> {
  const p = structuredClone(base), lib = new Library(ctx.env.DB), cfg: VariantConfig = p.variantConfig.config;
  if (a.name) p.name = text3(a.name, p.name.fr ? p.name : undefined);
  if (!p.name.fr) throw new ToolError('name_required', 'Le nom du produit en français est obligatoire.');
  if (a.description) p.description = text3(a.description, p.description);
  if (a.features) for (const k of LANGS) if (a.features[k]) p.features = { ...p.features, [k]: a.features[k].map((s: string) => s.trim()).filter(Boolean) };
  if (a.category !== undefined && a.category !== p.category) {
    const all = await categories(ctx);
    if (!all.some(c => c.id === a.category)) throw new ToolError('unknown_category', `Catégorie « ${a.category} » inconnue.`, { categories: all.map(c => c.id) });
    p.category = a.category; if (a.subcategory === undefined) delete p.subcategory;
  }
  if (a.subcategory) { const subs = getStoreSubcategories(p.category).map((s: any) => s.id); if (!subs.includes(a.subcategory)) throw new ToolError('unknown_subcategory', `Sous-catégorie « ${a.subcategory} » inconnue pour ${p.category}.`, { subcategories: subs }); }
  put(p, 'subcategory', a.subcategory);

  if (a.price !== undefined) { if (a.price === null) { p.price = 0; p.priceMissing = true; } else { p.price = a.price; delete p.priceMissing; } }
  put(p, 'originalPrice', a.compare_at_price);
  if (p.originalPrice !== undefined && p.price > 0 && p.originalPrice <= p.price) {
    if (a.compare_at_price !== undefined || a.price !== undefined) throw new ToolError('compare_at_not_higher', 'Le prix barré (compare_at_price) doit être supérieur au prix de vente. Envoyez compare_at_price = null pour retirer la promotion.');
  }
  put(p, 'sku', a.sku); put(p, 'barcode', a.barcode); if (a.tags) p.tags = [...new Set<string>(a.tags.map((t: string) => t.trim()).filter(Boolean))];
  if (a.seo) { put(p, 'seoTitle', a.seo.title); put(p, 'seoDescription', a.seo.description); }
  for (const [k, f] of [['best_seller', 'bestSeller'], ['new_arrival', 'newArrival'], ['featured', 'featured']] as const) if (a[k] !== undefined) p[f] = a[k];

  // Marque, genre et caractéristiques : mêmes « Caractéristiques » que dans l'éditeur.
  const setSpec = (at: LibraryAttribute, value: L10n | null) => { cfg.specs = cfg.specs.filter(s => s.attr !== at.id); if (value) cfg.specs.push({ attr: at.id, name: at.name, value, ...(at.filterable ? { filterable: true } : {}) }); };
  if (a.brand !== undefined) setSpec(await resolveAttribute(lib, 'marque'), a.brand ? { fr: a.brand, ar: a.brand, en: a.brand } : null);
  if (a.gender !== undefined) { const at = await resolveAttribute(lib, 'genre'); setSpec(at, a.gender ? optionOf(at, a.gender)!.label : null); }
  for (const s of a.specs || []) { const at = await resolveAttribute(lib, s.attribute); setSpec(at, s.value ? optionOf(at, s.value.fr)?.label || text3(s.value) : null); }
  // Le genre de la fiche (menus Homme / Femme, recommandations) suit la caractéristique « Genre ».
  if (a.gender !== undefined || a.specs?.length) { const g = parseGender(cfg.specs.find(s => s.attr === GENDER_ATTR)?.value.fr); if (g) p.gender = g; else delete p.gender; }
  if (a.shipping) for (const [k, f] of [['weight_g', 'weightG'], ['length_cm', 'lengthCm'], ['width_cm', 'widthCm'], ['height_cm', 'heightCm'], ['depth_cm', 'depthCm']] as const) put(cfg.shipping, f, a.shipping[k]);

  if (a.images) {
    const imgs = await checkImages(ctx, a.images, base);
    p.image = imgs[0]?.url || ''; p.images = imgs.map(i => i.url); p.additionalImages = p.images.slice(1);
    p.imageAlts = Object.fromEntries(imgs.filter(i => i.alt).map(i => [i.url, i.alt]));
  }

  if (a.variants?.length || a.replace_variants) await applyVariants(ctx, lib, p, cfg, a);
  else if (a.remove_variant_skus?.length) removeVariants(p, cfg, a.remove_variant_skus);
  if (a.colors) await applyColors(ctx, lib, base, cfg, a.colors);
  if (a.one_card_per_color !== undefined) cfg.cardMode = a.one_card_per_color ? 'per_color' : 'single';

  if (cfg.mode === 'variants') {
    if (a.stock !== undefined) throw new ToolError('stock_per_variant', 'Ce produit a des variantes : indiquez le stock dans chaque variante.');
    p.inStock = p.variantConfig.variants.some((v: any) => v.active && v.stock > 0); p.stockStatus = p.inStock ? 'in_stock' : 'out_of_stock';
  } else if (a.stock !== undefined || a.low_stock_alert !== undefined) {
    const s = p.variantConfig.stock; s.tracked = true;
    if (a.stock !== undefined) s.onHand = a.stock; if (a.low_stock_alert !== undefined) s.lowStock = a.low_stock_alert;
    p.inStock = s.onHand > 0; p.stockStatus = !p.inStock ? 'out_of_stock' : s.onHand <= s.lowStock ? 'limited' : 'in_stock';
  }
  return p;
}

const axisOrder = (attr: string) => attr === COLOR_ATTR ? 0 : SIZE_ATTRS.includes(attr) ? 1 : 2;
async function applyVariants(ctx: Ctx, lib: Library, p: any, cfg: VariantConfig, a: any) {
  const vc = p.variantConfig;
  if (cfg.mode !== 'variants' || a.replace_variants) { cfg.axes = []; vc.variants = []; }
  if (!a.variants?.length) throw new ToolError('variants_required', 'replace_variants demande la nouvelle liste « variants ».');
  if (cfg.mode !== 'variants') { cfg.mode = 'variants'; delete vc.stock; }
  const axes = structuredClone(cfg.axes), attrs = await lib.attribute();
  const add = (attr: string, value: AxisValue) => {
    let ax = axes.find(x => x.attr === attr);
    if (!ax) { const at = attrs.find(x => x.id === attr); axes.push(ax = { attr, name: at?.name || { fr: attr, ar: attr, en: attr }, type: attr === COLOR_ATTR ? 'color' : at && ['buttons', 'thumbs'].includes(at.type) ? at.type : 'buttons', values: [] } as Axis); }
    if (!ax.values.some(v => v.id === value.id)) ax.values.push(value);
    return value.id;
  };
  const wanted: Array<{ options: Record<string, string>; v: any }> = [];
  for (const v of a.variants) {
    const options: Record<string, string> = {};
    if (v.color) options[COLOR_ATTR] = add(COLOR_ATTR, await resolveColor(lib, v.color, a.colors?.find((c: any) => c.color === v.color)));
    if (v.size) { const s = await resolveSize(lib, v.size, p.category, v.size_group || a.size_group); options[s.attr] = add(s.attr, s.value); }
    for (const o of v.options || []) {
      const at = await resolveAttribute(lib, o.attribute);
      if (at.id === COLOR_ATTR || SIZE_ATTRS.includes(at.id)) throw new ToolError('use_color_and_size', 'Utilisez les champs « color » et « size » pour la couleur et la taille.');
      if (at.usage === 'spec') throw new ToolError('not_a_variant_attribute', `« ${at.name.fr} » décrit le produit, pas une variante : utilisez « specs ».`);
      const opt = optionOf(at, o.value); options[at.id] = add(at.id, opt ? { id: opt.id, label: opt.label } : { id: slugify(o.value) || 'v-' + (await hashOf(o.value)).slice(0, 8), label: { fr: o.value, ar: o.value, en: o.value } });
    }
    wanted.push({ options, v });
  }
  axes.sort((x, y) => axisOrder(x.attr) - axisOrder(y.attr));
  if (!axes.length) throw new ToolError('variant_without_option', 'Chaque variante doit avoir au moins une couleur, une taille ou une option.');
  const seen = new Set<string>();
  for (const [i, { options }] of wanted.entries()) {
    const missing = axes.filter(x => !options[x.attr]);
    if (missing.length) throw new ToolError('incomplete_variant', `Variante n° ${i + 1} : il manque ${missing.map(x => x.name.fr).join(', ')}. Toutes les variantes doivent utiliser les mêmes options.`);
    const k = comboKey(options); if (seen.has(k)) throw new ToolError('duplicate_combination', `Variante n° ${i + 1} : cette combinaison est déjà dans la liste.`); seen.add(k);
  }
  const rows: any[] = vc.variants;
  if (rows.some(r => axes.some(x => !r.options[x.attr]))) throw new ToolError('axes_changed', 'Ces variantes ajoutent une nouvelle option aux variantes existantes. Renvoyez la liste complète avec replace_variants = true.');
  if (a.remove_variant_skus?.length) removeVariants(p, cfg, a.remove_variant_skus);
  cfg.axes = axes;
  const byCombo = new Map(rows.map(r => [comboKey(r.options), r])), taken = new Set<string>(rows.map(r => String(r.sku).toUpperCase()).filter(Boolean));
  for (const { v } of wanted) if (v.sku) taken.add(v.sku.toUpperCase());
  for (const { options, v } of wanted) {
    let r = byCombo.get(comboKey(options));
    if (!r) vc.variants.push(r = { sku: '', options, price: null, compareAt: null, promoPrice: null, promoStart: null, promoEnd: null, stock: 0, stockBefore: 0, lowStock: 2, images: [], videos: [], forceOut: false, active: true, isDefault: false });
    for (const [k, f] of [['price', 'price'], ['compare_at_price', 'compareAt'], ['promo_price', 'promoPrice'], ['promo_start', 'promoStart'], ['promo_end', 'promoEnd'], ['stock', 'stock'], ['low_stock_alert', 'lowStock'], ['active', 'active']] as const) if (v[k] !== undefined) r[f] = v[k];
    put(r, 'barcode', v.barcode);
    if (v.sku) r.sku = v.sku; else if (!r.sku) r.sku = makeSku(skuBase(p), cfg.axes, options, taken);
    if (v.default) { for (const x of vc.variants) x.isDefault = false; r.isDefault = true; }
  }
  // Une combinaison supprimée par replace_variants puis recréée garde son stock réel (géré par planVariantSave).
  prune(vc, cfg);
}
function removeVariants(p: any, cfg: VariantConfig, skus: string[]) {
  const vc = p.variantConfig, gone = new Set(skus.map(s => s.toUpperCase()));
  if (cfg.mode !== 'variants') throw new ToolError('no_variants', 'Ce produit n’a pas de variantes.');
  for (const s of gone) if (!vc.variants.some((v: any) => v.sku.toUpperCase() === s)) throw new ToolError('unknown_sku', `Aucune variante avec le SKU ${s}.`);
  const left = vc.variants.filter((v: any) => !gone.has(v.sku.toUpperCase()));
  vc.variants.splice(0, vc.variants.length, ...left); prune(vc, cfg);
}
const prune = (vc: any, cfg: VariantConfig) => { for (const x of cfg.axes) x.values = x.values.filter(v => vc.variants.some((r: any) => r.options[x.attr] === v.id)); };
async function applyColors(ctx: Ctx, lib: Library, base: any, cfg: VariantConfig, asked: any[]) {
  const axis = cfg.axes.find(x => x.attr === COLOR_ATTR);
  for (const c of asked) {
    const id = axis?.values.find(v => matches(v.id, v.label, c.color))?.id || (await resolveColor(lib, c.color, c)).id;
    if (!axis?.values.some(v => v.id === id)) throw new ToolError('color_without_variant', `La couleur « ${c.color} » n'a aucune variante. Ajoutez-la d'abord dans « variants ».`);
    if (!c.images) continue;
    const images = await checkImages(ctx, c.images, base), entry = cfg.colors.find(x => x.id === id);
    if (entry) entry.images = images; else cfg.colors.push({ id, images, videos: [] });
  }
}

// ---------- Contrôles ----------
/** Avec des couleurs, la galerie principale est recopiée de la couleur par défaut : son texte ALT est celui de la couleur. */
const mainImages = (p: any): MediaImage[] => { const inColors = (p.variantConfig.config.colors as VariantConfig['colors']).flatMap(c => c.images); return (p.images || []).map((url: string) => { const alt = p.imageAlts?.[url] || inColors.find(i => i.url === url)?.alt; return { url, ...(alt ? { alt } : {}) }; }); };
export interface Issue { code: string; message: string }
export function review(p: any, live = false): { blocking: Issue[]; advice: Issue[] } {
  const blocking: Issue[] = [], advice: Issue[] = [], cfg: VariantConfig = p.variantConfig.config, multi = cfg.mode === 'variants', rows = p.variantConfig.variants || [];
  const no = (code: string, message: string) => blocking.push({ code, message }), tip = (code: string, message: string) => advice.push({ code, message });
  if (!isPublicStoreCategory(p.category)) no('missing_category', 'Catégorie manquante ou non visible dans la boutique.');
  if (!live && !resolveGender({ ...p, specs: cfg.specs })) no('missing_gender', 'Genre manquant : précisez Homme ou Femme (champ « gender »).');
  if (multi) for (const x of publishProblems(cfg, rows, { price: p.price })) no(x.code, x.code === 'missing_price' ? `Prix manquant : ${x.detail}` : x.code === 'missing_photo' ? `Aucune photo pour la couleur ${x.detail}` : 'Aucune variante active.');
  else if (!(p.price > 0)) no('missing_price', 'Prix de vente manquant.');
  const photos: MediaImage[] = [...mainImages(p), ...(multi ? cfg.colors.flatMap(c => c.images) : [])];
  if (!photos.length) no('missing_photo', 'Aucune photo.');
  if (!p.description.fr) tip('missing_description', 'Description française manquante.');
  for (const [k, n] of [['ar', 'arabe'], ['en', 'anglais']] as const) {
    if (p.name[k] === p.name.fr) tip('name_' + k, `Nom en ${n} manquant (le français est affiché).`);
    if (p.description.fr && p.description[k] === p.description.fr) tip('description_' + k, `Description en ${n} manquante (le français est affiché).`);
  }
  if (!p.seoTitle || !p.seoDescription) tip('seo', 'Titre ou description SEO manquant.');
  if (photos.some(i => !i.alt)) tip('image_alt', 'Des photos n’ont pas de texte ALT.');
  if (!p.inStock) tip('out_of_stock', 'Aucun stock renseigné : le produit sera affiché en rupture.');
  return { blocking, advice };
}

/** Produits qui ressemblent à cette fiche : référence, code-barres, photo identique ou nom presque identique. */
export async function duplicates(ctx: Ctx, p: any, selfId = ''): Promise<{ hard: any[]; soft: any[] }> {
  const db = ctx.env.DB, cfg = p.variantConfig, list = (rows: any[]) => rows.map(r => ({ ...JSON.parse(r.data_json), _active: r.active === 1 }));
  const [products, variants, configs] = await Promise.all([
    db.prepare('SELECT active, data_json FROM products WHERE id <> ?').bind(selfId).all<any>(),
    db.prepare('SELECT product_id, sku, barcode FROM product_variants WHERE deleted_at IS NULL AND product_id <> ?').bind(selfId).all<any>(),
    db.prepare('SELECT product_id, data_json FROM product_variant_config WHERE product_id <> ?').bind(selfId).all<any>(),
  ]);
  const others = list(products.results).filter(x => !x.adminDeletedAt), alive = new Map(others.map(x => [x.id, x]));
  const up = (v: unknown) => String(v || '').trim().toUpperCase(), rows = cfg.variants || [];
  const skus = new Set([p.sku, ...rows.map((v: any) => v.sku)].map(up).filter(Boolean)), codes = new Set([p.barcode, ...rows.map((v: any) => v.barcode)].map(up).filter(Boolean));
  const hard: any[] = [], soft: any[] = [], card = (x: any, reason: string, value?: string) => ({ product_id: x.id, name: x.name?.fr, status: x._active ? 'published' : 'draft', reason, ...(value ? { value } : {}) });
  for (const x of others) { if (skus.has(up(x.sku))) hard.push(card(x, 'same_sku', x.sku)); if (codes.has(up(x.barcode))) hard.push(card(x, 'same_barcode', x.barcode)); }
  for (const v of variants.results) { const x = alive.get(v.product_id); if (!x) continue; if (skus.has(up(v.sku))) hard.push(card(x, 'same_sku', v.sku)); if (codes.has(up(v.barcode))) hard.push(card(x, 'same_barcode', v.barcode)); }
  const words = (s?: string) => new Set(normName(s || '').split(' ').filter(w => w.length > 2)), mine = words(p.name.fr);
  const media = [...new Set([...(p.images || []), ...(cfg.config.colors || []).flatMap((c: any) => c.images.map((i: any) => i.url))].filter((u: string) => u.startsWith('/api/product-media/')))] as string[];
  const configOf = new Map(configs.results.map(c => [c.product_id, c.data_json as string]));
  for (const x of others) {
    if (media.length) { const all = JSON.stringify([x.image, x.images, x.additionalImages]) + (configOf.get(x.id) || ''); if (media.some(u => all.includes(u))) { soft.push(card(x, 'same_photo')); continue; } }
    const theirs = words(x.name?.fr), common = [...mine].filter(w => theirs.has(w)).length, union = new Set([...mine, ...theirs]).size;
    if (normName(x.name?.fr) === normName(p.name.fr) || (union > 0 && common / union >= 0.75)) soft.push(card(x, 'similar_name'));
  }
  return { hard: hard.slice(0, 10), soft: soft.slice(0, 10) };
}
async function refuseTakenCodes(ctx: Ctx, p: any, id: string) {
  const d = await duplicates(ctx, p, id);
  if (d.hard.length) throw new ToolError('duplicate_reference', 'Cette référence (SKU) ou ce code-barres appartient déjà à un autre produit.', { matches: d.hard });
  return d;
}

// ---------- Enregistrement ----------
const MESSAGES: Record<string, string> = {
  duplicate_sku: 'Ce SKU est déjà utilisé.', invalid_sku: 'SKU invalide : lettres, chiffres, espaces, points, tirets et barres obliques seulement.', invalid_barcode: 'Code-barres invalide (8 à 14 chiffres).', invalid_price: 'Prix de variante invalide.',
  promo_not_lower: 'Le prix promotionnel doit être inférieur au prix de vente.', invalid_promo_dates: 'Dates de promotion invalides : la fin doit suivre le début.', too_many_variants: 'Trop de variantes (400 maximum).', too_many_axes: 'Trop d’options (4 maximum).',
  variant_reserved: 'Cette variante est réservée par une commande : désactivez-la (active = false) au lieu de la supprimer.', stock_changed: 'Le stock a changé entre-temps (vente). Relisez le produit avec get_product, puis recommencez.', publish_blocked: 'La fiche est incomplète.', 'Product ID already exists': 'Ce slug existe déjà.',
};
const toError = (status: number, body: any) => { const { error, ...extra } = body || {}; return new ToolError(/^[a-z_]+$/.test(error || '') ? error : 'refused', MESSAGES[error] || String(error || `Enregistrement refusé (${status}).`), extra); };
async function write(ctx: Ctx, method: 'POST' | 'PUT', id: string, payload: any) {
  const r = await writeProduct({ env: ctx.env, request: ctx.request, principal: ctx.principal, method, id, payload, host: ctx.url.host });
  if (!r.ok) throw toError(r.status, await r.json());
}

export async function create(ctx: Ctx, args: any): Promise<string> {
  const p = await applyArgs(ctx, blankProduct(), args), d = await refuseTakenCodes(ctx, p, '');
  if (d.soft.length && !args.allow_duplicate) throw new ToolError('possible_duplicate', 'Un produit très proche existe déjà. Rien n’a été créé. Demandez au propriétaire s’il faut modifier ce produit (update_product) ou créer quand même (allow_duplicate = true).', { matches: d.soft });
  const base = args.seo?.slug || slugify(p.name.fr) || 'produit-' + crypto.randomUUID().slice(0, 8);
  const taken = async (id: string) => !!await ctx.env.DB.prepare('SELECT 1 FROM products WHERE id = ?').bind(id).first();
  let id = base;
  if (await taken(id)) { if (args.seo?.slug) throw new ToolError('slug_taken', `Le slug « ${id} » est déjà utilisé.`); for (let n = 2; await taken(id); n++) id = `${base}-${n}`; }
  await write(ctx, 'POST', id, { ...p, id });
  return id;
}

export async function update(ctx: Ctx, id: string, args: any): Promise<'draft_saved' | 'awaiting_approval'> {
  const s = await load(ctx, id);
  if (args.seo?.slug && args.seo.slug !== id) throw new ToolError('slug_locked', 'Le slug est fixé à la création : le changer casserait les liens, les commandes et le référencement existants.');
  if (s.baseChanged) { await dropRevision(ctx, id).run(); throw new ToolError('product_changed', 'Ce produit a été modifié dans l’administration depuis la préparation de cette version. L’ancienne préparation est annulée : relisez-le avec get_product, puis recommencez.'); }
  const next = await applyArgs(ctx, s.payload, args);
  await refuseTakenCodes(ctx, next, id);
  if (!s.active) { await write(ctx, 'PUT', id, { ...next, visibilityChanged: false }); return 'draft_saved'; }
  // Produit en ligne : contrôle complet maintenant, application seulement après accord.
  const plan = await planVariantSave(ctx.env.DB, { ...next, id }, true, next.variantConfig, ctx.principal, ctx.url.host);
  if (!plan.ok) { const e = plan as any; throw toError(e.status, e.body); }
  const base = await versionOf(await livePayload(ctx, id, s.product), false);
  await ctx.env.DB.prepare('INSERT INTO mcp_revisions (product_id, payload_json, base_version, updated_at) VALUES (?,?,?,?) ON CONFLICT(product_id) DO UPDATE SET payload_json = excluded.payload_json, base_version = excluded.base_version, updated_at = excluded.updated_at').bind(id, JSON.stringify(next), base, Date.now()).run();
  return 'awaiting_approval';
}

// ---------- Aperçu, accord, publication ----------
export async function newPreview(ctx: Ctx, id: string) {
  const t = randomToken(''), now = Date.now();
  await ctx.env.DB.batch([
    ctx.env.DB.prepare('DELETE FROM mcp_previews WHERE expires_at < ?').bind(now),
    ctx.env.DB.prepare('INSERT INTO mcp_previews (hash, product_id, expires_at) VALUES (?,?,?)').bind(await hashOf(t), id, now + DAY),
  ]);
  return { url: `${ctx.url.origin}/api/mcp/preview/${t}`, expires_at: new Date(now + DAY).toISOString() };
}
export async function previewProductId(env: McpEnv, token: string): Promise<string | null> {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return (await env.DB.prepare('SELECT product_id FROM mcp_previews WHERE hash = ? AND expires_at > ?').bind(await hashOf(token), Date.now()).first<{ product_id: string }>())?.product_id || null;
}
/** Fiche telle que la boutique l'afficherait une fois publiée (aucun champ interne). */
export async function publicPreview(ctx: Ctx, s: Stored) {
  const { variantConfig: vc, ...p } = s.payload, unsaved = new Map<string, VariantData>();
  unsaved.set(s.id, { config: vc.config, variants: (vc.variants || []).map((v: any, i: number) => ({ ...v, id: v.id || 'apercu-' + i, position: i })) });
  const plan = await planVariantSave(ctx.env.DB, { ...p, id: s.id }, false, vc, ctx.principal, ctx.url.host);
  const row = { ...p, id: s.id, variantMode: vc.config.mode, ...(plan.ok ? plan.patch : {}), isActive: true };
  return publicProductView((await withPublicVariants(ctx.env.DB, [row], s.id, unsaved))[0]);
}
export async function approve(ctx: Ctx, id: string, version: string, by: string) {
  await ctx.env.DB.prepare('INSERT INTO mcp_approvals (product_id, version, approved_by, expires_at) VALUES (?,?,?,?) ON CONFLICT(product_id) DO UPDATE SET version = excluded.version, approved_by = excluded.approved_by, expires_at = excluded.expires_at').bind(id, version, by, Date.now() + HOUR).run();
}
export const isApproved = async (ctx: Ctx, id: string, version: string) => !!await ctx.env.DB.prepare('SELECT 1 FROM mcp_approvals WHERE product_id = ? AND version = ? AND expires_at > ?').bind(id, version, Date.now()).first();

export async function publish(ctx: Ctx, id: string): Promise<'published' | 'already_published'> {
  const s = await load(ctx, id);
  if (s.active && !s.pending) return 'already_published';
  if (s.baseChanged) { await dropRevision(ctx, id).run(); throw new ToolError('product_changed', 'Ce produit a été modifié dans l’administration depuis la préparation de cette version. Rien n’a été publié : relisez-le et préparez à nouveau la modification.'); }
  const { blocking } = review(s.payload, s.active);
  if (blocking.length) throw new ToolError('publish_blocked', 'La fiche est incomplète. Rien n’a été publié.', { problems: blocking });
  const version = await versionOf(s.payload);
  // L'accord est consommé en une seule opération : il ne peut servir qu'une fois, pour cette version exacte.
  const ok = await ctx.env.DB.prepare('DELETE FROM mcp_approvals WHERE product_id = ? AND version = ? AND expires_at > ? RETURNING approved_by, expires_at').bind(id, version, Date.now()).first<{ approved_by: string; expires_at: number }>();
  if (!ok) throw new ToolError('owner_approval_required', 'Le propriétaire doit d’abord donner son accord sur globabox.com. Envoyez-lui le lien ci-dessous, attendez qu’il confirme, puis rappelez publish_product.', { approval_url: (await newPreview(ctx, id)).url });
  try { await write(ctx, 'PUT', id, { ...s.payload, isActive: true, visibilityChanged: true }); }
  catch (e) {
    // Rien n'a été publié : l'accord, toujours lié à cette version exacte et à son échéance, est rendu.
    if (e instanceof ToolError) await ctx.env.DB.prepare('INSERT INTO mcp_approvals (product_id, version, approved_by, expires_at) VALUES (?,?,?,?) ON CONFLICT(product_id) DO NOTHING').bind(id, version, ok.approved_by, ok.expires_at).run();
    throw e;
  }
  await dropRevision(ctx, id).run();
  return 'published';
}

// ---------- Réponses ----------
const optionLabels = (cfg: VariantConfig, options: Record<string, string>) => Object.fromEntries(cfg.axes.map(a => [a.attr === COLOR_ATTR ? 'color' : SIZE_ATTRS.includes(a.attr) ? 'size' : a.attr, a.values.find(v => v.id === options[a.attr])?.label.fr]));
export function view(ctx: Ctx, s: Stored, full = true) {
  const p = s.payload, vc = p.variantConfig, cfg: VariantConfig = vc.config, multi = cfg.mode === 'variants', abs = (u: string) => u.startsWith('/') ? ctx.url.origin + u : u;
  const spec = (id: string) => cfg.specs.find(x => x.attr === id)?.value.fr, image = (i: MediaImage) => ({ url: abs(i.url), ...(i.alt ? { alt: i.alt } : {}) });
  return {
    product_id: s.id, status: s.active ? 'published' : 'draft', ...(s.pending ? { pending_changes: true, note: 'Ces valeurs incluent des modifications pas encore visibles dans la boutique.' } : {}),
    name: p.name, category: p.category, subcategory: p.subcategory ?? null, brand: spec('marque') ?? null, gender: spec('genre') ?? ({ men: 'Homme', women: 'Femme' } as Record<string, string>)[resolveGender({ ...p, specs: cfg.specs }) || ''] ?? null,
    price_mad: p.price > 0 ? p.price : null, compare_at_price_mad: p.originalPrice ?? null, sku: p.sku ?? null, barcode: p.barcode ?? null,
    ...(multi ? {} : { stock: vc.stock?.tracked ? vc.stock.onHand : null }),
    ...(full ? { description: p.description, features: p.features, tags: p.tags || [], specs: cfg.specs.map(x => ({ attribute: x.attr, value: x.value })), images: mainImages(p).map(image) } : { image_count: new Set([...(p.images || []), ...cfg.colors.flatMap(c => c.images.map(i => i.url))]).size }),
    ...(multi ? {
      ...(full ? { colors: (cfg.axes.find(a => a.attr === COLOR_ATTR)?.values || []).map(v => ({ color: v.id, name: v.label, images: (cfg.colors.find(c => c.id === v.id)?.images || []).map(image) })) } : {}),
      variants: vc.variants.map((v: any) => ({ sku: v.sku, ...optionLabels(cfg, v.options), price_mad: v.price ?? (p.price > 0 ? p.price : null), compare_at_price_mad: v.compareAt ?? null, promo_price_mad: v.promoPrice ?? null, promo_start: v.promoStart ?? null, promo_end: v.promoEnd ?? null, stock: v.stock, active: v.active, ...(v.isDefault ? { default: true } : {}), ...(v.barcode ? { barcode: v.barcode } : {}) })),
    } : {}),
    seo: { slug: s.id, title: p.seoTitle ?? null, description: p.seoDescription ?? null },
    store_url: s.active ? `${ctx.url.origin}/?product=${encodeURIComponent(s.id)}` : null,
    ...(() => { const r = review(p, s.active); return { ready_to_publish: !r.blocking.length, blocking: r.blocking, advice: r.advice }; })(),
  };
}

export async function search(ctx: Ctx, a: any) {
  const rows = (await ctx.env.DB.prepare('SELECT active, data_json, updated_at FROM products ORDER BY updated_at DESC').all<any>()).results;
  const variants = (await ctx.env.DB.prepare('SELECT product_id, sku, barcode FROM product_variants WHERE deleted_at IS NULL').all<any>()).results;
  const codes = new Map<string, string[]>(); for (const v of variants) codes.set(v.product_id, [...(codes.get(v.product_id) || []), v.sku, v.barcode].filter(Boolean));
  const words = normName(a.query || '').split(' ').filter(Boolean), ref = String(a.query || '').trim().toUpperCase();
  const found = rows.map(r => ({ p: JSON.parse(r.data_json), active: r.active === 1, updated: r.updated_at })).filter(({ p, active }) => {
    if (p.adminDeletedAt || (a.status === 'draft' && active) || (a.status === 'published' && !active) || (a.category && p.category !== a.category)) return false;
    if (!words.length) return !ref;
    const refs = [p.id, p.sku, p.barcode, ...(codes.get(p.id) || [])].filter(Boolean).map((x: string) => String(x).toUpperCase());
    const text = normName([p.name?.fr, p.name?.ar, p.name?.en, ...(p.tags || [])].join(' '));
    return refs.some(x => x.includes(ref)) || words.every(w => text.includes(w));
  });
  const offset = a.offset || 0, limit = a.limit || 20;
  return { total: found.length, offset, products: found.slice(offset, offset + limit).map(({ p, active, updated }) => ({ product_id: p.id, name: p.name, status: active ? 'published' : 'draft', category: p.category, price_mad: p.price > 0 ? p.price : null, sku: p.sku ?? null, variant_count: p.variantMode === 'variants' ? variants.filter(v => v.product_id === p.id).length : 0, in_stock: p.inStock !== false, updated_at: updated })) };
}

export async function attributes(ctx: Ctx, a: any) {
  const lib = new Library(ctx.env.DB), q = normName(a.query || ''), hit = (id: string, l: L10n) => !q || id.includes(q) || LANGS.some(k => normName(l[k]).includes(q)), limit = a.limit || 100;
  const cut = (all: any[]) => ({ total: all.length, items: all.slice(0, limit), ...(all.length > limit ? { hint: 'Liste tronquée : précisez « query ».' } : {}) });
  if (a.kind === 'colors') return { kind: a.kind, ...cut((await lib.color()).filter(c => hit(c.id, c.name)).sort((x, y) => Number(!!y.favorite) - Number(!!x.favorite)).map(c => ({ id: c.id, name: c.name, hex: c.hex }))) };
  if (a.kind === 'sizes') {
    const groups = a.size_group ? [a.size_group] : a.category ? defaultGroups(a.category) : null;
    return { kind: a.kind, size_groups: SIZE_GROUPS.map(g => ({ id: g.id, name: g.name.fr })), ...cut((await lib.size()).filter(s => (!groups || groups.includes(s.group)) && hit(s.id, s.label)).map(s => ({ id: s.id, label: s.label, size_group: s.group }))) };
  }
  if (a.kind === 'brands') {
    const rows = (await ctx.env.DB.prepare("SELECT json_extract(s.value,'$.value.fr') AS brand, COUNT(*) AS n FROM product_variant_config c JOIN products p ON p.id = c.product_id AND COALESCE(json_extract(p.data_json,'$.adminDeletedAt'),'') = '', json_each(c.data_json,'$.specs') s WHERE json_extract(s.value,'$.attr') = 'marque' GROUP BY brand ORDER BY n DESC").all<any>()).results;
    return { kind: a.kind, note: 'Une nouvelle marque est créée simplement en l’indiquant dans « brand ».', ...cut(rows.filter(r => !q || normName(r.brand).includes(q)).map(r => ({ name: r.brand, products: r.n }))) };
  }
  return { kind: 'attributes', ...cut((await lib.attribute()).filter(x => x.id !== COLOR_ATTR && !SIZE_ATTRS.includes(x.id) && hit(x.id, x.name) && (!a.category || x.categories.includes('*') || x.categories.includes(a.category))).map(x => ({ id: x.id, name: x.name, usable_as: x.usage === 'both' ? ['variant', 'spec'] : [x.usage], ...(x.unit ? { unit: x.unit } : {}), values: x.options.map(o => o.label.fr) }))) };
}
