/**
 * Règles communes serveur + navigateur : prix effectif, disponibilité, résolution d'une variante,
 * galerie d'une couleur. Le serveur recalcule toujours tout avant d'enregistrer une commande.
 */
import type { Product } from '../data';
import { COLOR_ATTR, SIZE_ATTRS, normName, slugify, type AdminVariant, type Axis, type AxisValue, type ColorMedia, type L10n, type MediaImage, type MediaVideo, type OrderOption, type PublicVariant, type PublicVariants, type SizeGuide, type VariantConfig } from './types';

export type Lang = 'fr' | 'ar' | 'en';
export const MAX_QTY = 20, MAX_VARIANTS = 400, MAX_AXES = 4;
export const comboKey = (options: Record<string, string>) => Object.keys(options).sort().map(k => `${k}:${options[k]}`).join('|');
const round = (n: number) => Math.round(n * 100) / 100;

type PriceSource = { price: number | null; compareAt: number | null; promoPrice: number | null; promoStart: string | null; promoEnd: string | null };
/** Prix appliqué à l'instant `now` : promotion datée, sinon prix de la variante, sinon prix du produit parent. */
export function effectivePrice(v: PriceSource, base: { price: number; originalPrice?: number }, now = Date.now()): { price: number; originalPrice?: number; promo: boolean; until?: string } {
  const own = v.price !== null && v.price > 0;
  const regular = own ? v.price! : base.price;
  const compare = v.compareAt ?? (own ? null : base.originalPrice ?? null);
  const started = !v.promoStart || Date.parse(v.promoStart) <= now, running = !v.promoEnd || Date.parse(v.promoEnd) > now;
  const promo = v.promoPrice !== null && v.promoPrice > 0 && v.promoPrice < regular && started && running;
  const price = round(promo ? v.promoPrice! : regular);
  const original = promo ? Math.max(regular, compare || 0) : compare || 0;
  return { price, ...(original > price ? { originalPrice: round(original) } : {}), promo, ...(promo && v.promoEnd ? { until: v.promoEnd } : {}) };
}

/** Vue publique : ne contient ni prix d'achat, ni variante masquée, ni stock exact au-delà de MAX_QTY. */
export function buildPublicVariants(config: VariantConfig, variants: AdminVariant[], base: { price: number; originalPrice?: number }, now = Date.now(), sizeGuide?: SizeGuide): PublicVariants | null {
  if (config.mode !== 'variants') return null;
  const items: PublicVariant[] = variants.filter(v => v.active).sort((a, b) => a.position - b.position).flatMap(v => {
    const p = effectivePrice(v, base, now);
    if (!(p.price > 0)) return [];
    const free = Math.max(0, (v.stock || 0) - (v.reserved || 0)), available = !v.forceOut && free > 0;
    return [{ id: v.id, sku: v.sku, ...(v.barcode ? { barcode: v.barcode } : {}), options: v.options, price: p.price, ...(p.originalPrice ? { originalPrice: p.originalPrice } : {}), ...(p.until ? { promoUntil: p.until } : {}),
      available, ...(available && free <= v.lowStock ? { low: true } : {}), maxQty: available ? Math.min(MAX_QTY, free) : 0,
      ...(v.images.length ? { images: v.images } : {}), ...(v.videos.length ? { videos: v.videos } : {}), ...(v.isDefault ? { isDefault: true } : {}), ...(v.dims && Object.keys(v.dims).length ? { dims: v.dims } : {}) }];
  });
  if (!items.length) return null;
  const used = (attr: string) => new Set(items.map(i => i.options[attr]));
  const axes = config.axes.map(a => { const u = used(a.attr); return { ...a, values: a.values.filter(x => u.has(x.id)) }; }).filter(a => a.values.length);
  const colors = config.colors.filter(c => used(COLOR_ATTR).has(c.id));
  const prices = items.map(i => i.price);
  return { cardMode: config.cardMode, axes, colors, items, priceMin: Math.min(...prices), priceMax: Math.max(...prices), ...(sizeGuide?.active ? { sizeGuide } : {}) };
}

export const variantsOf = (p: unknown): PublicVariants | null => { const v = (p as any)?.variants; return v && Array.isArray(v.items) && v.items.length ? v : null; };
export const colorAxis = (pv: PublicVariants | null) => pv?.axes.find(a => a.attr === COLOR_ATTR) || null;
export const valueOf = (pv: { axes: Axis[] }, attr: string, id: string): AxisValue | undefined => pv.axes.find(a => a.attr === attr)?.values.find(v => v.id === id);
export const defaultVariant = (pv: PublicVariants) => pv.items.find(i => i.isDefault && i.available) || pv.items.find(i => i.available) || pv.items.find(i => i.isDefault) || pv.items[0];
export const findVariant = (pv: PublicVariants, options: Record<string, string | undefined>) => pv.items.find(i => pv.axes.every(a => i.options[a.attr] === options[a.attr]));
export const variantById = (pv: PublicVariants | null, id?: string | null) => (id && pv?.items.find(i => i.id === id)) || undefined;

/** Pour chaque valeur d'un axe : combinaison disponible, épuisée ou inexistante avec les autres choix déjà faits. */
export function valueState(pv: PublicVariants, selection: Record<string, string | undefined>, attr: string, id: string): 'ok' | 'out' | 'none' {
  // La couleur reste toujours sélectionnable : elle pilote la galerie, les autres axes s'y adaptent.
  const match = pv.items.filter(i => i.options[attr] === id && (attr === COLOR_ATTR || pv.axes.every(a => a.attr === attr || !selection[a.attr] || i.options[a.attr] === selection[a.attr])));
  return !match.length ? 'none' : match.some(i => i.available) ? 'ok' : 'out';
}

/** Change une option en conservant les autres choix lorsqu'ils existent encore pour cette valeur. */
export function selectValue(pv: PublicVariants, selection: Record<string, string | undefined>, attr: string, id: string): Record<string, string | undefined> {
  const next: Record<string, string | undefined> = { [attr]: id };
  for (const a of pv.axes) {
    if (a.attr === attr) continue;
    const pool = pv.items.filter(i => Object.entries(next).every(([k, v]) => !v || i.options[k] === v));
    const values = a.values.filter(v => pool.some(i => i.options[a.attr] === v.id));
    const keep = selection[a.attr];
    // Un choix unique est appliqué d'office ; sinon le client choisit explicitement sa taille.
    next[a.attr] = keep && pool.some(i => i.options[a.attr] === keep) ? keep : values.length === 1 ? values[0].id : undefined;
  }
  return next;
}
export function initialSelection(pv: PublicVariants, opts: { variantId?: string | null; colorId?: string | null } = {}): Record<string, string | undefined> {
  const exact = variantById(pv, opts.variantId);
  if (exact) return { ...exact.options };
  const axis = colorAxis(pv), first = defaultVariant(pv);
  if (axis) return selectValue(pv, {}, COLOR_ATTR, axis.values.some(v => v.id === opts.colorId) ? opts.colorId! : first.options[COLOR_ATTR]);
  const sel: Record<string, string | undefined> = {};
  for (const a of pv.axes) if (a.values.length === 1) sel[a.attr] = a.values[0].id;
  return sel;
}

/**
 * Médias à afficher : ceux de la variante, sinon ceux de sa couleur. Une couleur sans photo renvoie une liste vide
 * (l'interface affiche alors « photos bientôt disponibles ») : jamais la photo d'une autre couleur.
 */
export function mediaFor(pv: PublicVariants, colorId?: string, variant?: PublicVariant): { images: MediaImage[]; videos: MediaVideo[]; colorScoped: boolean } {
  const color: ColorMedia | undefined = pv.colors.find(c => c.id === colorId);
  const colorScoped = !!colorAxis(pv);
  return { images: variant?.images?.length ? variant.images : color?.images || [], videos: variant?.videos?.length ? variant.videos : color?.videos || [], colorScoped };
}

export const optionList = (pv: { axes: Axis[] }, options: Record<string, string>): OrderOption[] => pv.axes.flatMap(a => {
  const v = valueOf(pv, a.attr, options[a.attr]);
  return v ? [{ attr: a.attr, name: a.name, value: v.label, ...(a.attr === COLOR_ATTR && v.hex?.[0] ? { hex: v.hex[0] } : {}) }] : [];
});
export const textOf = (l: Partial<L10n> | undefined, lang: Lang) => l?.[lang] || l?.fr || '';
export const optionsText = (options: OrderOption[] | undefined, lang: Lang) => (options || []).map(o => `${textOf(o.name, lang)} : ${textOf(o.value, lang)}`).join(' · ');

/** Produit « vu » à travers une variante : le panier, WhatsApp et la confirmation utilisent ainsi le bon prix, la bonne photo et le bon SKU. */
export function productForVariant<T extends Product>(product: T, variantId: string): T & { variantId?: string; variantOptions?: OrderOption[]; variantMaxQty?: number } {
  const pv = variantsOf(product), v = variantById(pv, variantId);
  if (!pv || !v) return product;
  const media = mediaFor(pv, v.options[COLOR_ATTR], v);
  const image = media.images[0]?.url || (media.colorScoped ? '' : product.image);
  const { originalPrice: _o, ...rest } = product as any;
  return { ...rest, price: v.price, ...(v.originalPrice ? { originalPrice: v.originalPrice } : {}), sku: v.sku, image, inStock: v.available, stockStatus: v.available ? (v.low ? 'limited' : 'in_stock') : 'out_of_stock', variantId: v.id, variantOptions: optionList(pv, v.options), variantMaxQty: v.maxQty };
}
export const colorLabelOf = (o?: OrderOption[]) => o?.find(x => x.attr === COLOR_ATTR)?.value.fr;
export const sizeLabelOf = (o?: OrderOption[]) => o?.find(x => SIZE_ATTRS.includes(x.attr))?.value.fr;

/** Retrouve une variante à partir de libellés libres (ancien panier, assistante GLOBA). */
export function resolveByLabels(pv: PublicVariants, color?: string, size?: string): PublicVariant | undefined {
  const has = (attr: string[], label: string) => (i: PublicVariant) => attr.some(a => { const v = valueOf(pv, a, i.options[a]); return v && [v.label.fr, v.label.ar, v.label.en, v.id].some(x => normName(x) === normName(label)); });
  let pool = pv.items;
  if (color) pool = pool.filter(has([COLOR_ATTR], color));
  if (size) pool = pool.filter(has(SIZE_ATTRS, size));
  return pool.length === 1 ? pool[0] : undefined;
}

/** Toutes les combinaisons possibles des valeurs choisies (aperçu avant création). */
export function combinations(axes: Axis[]): Record<string, string>[] {
  const real = axes.filter(a => a.values.length);
  if (!real.length) return [];
  return real.reduce<Record<string, string>[]>((acc, a) => acc.flatMap(c => a.values.map(v => ({ ...c, [a.attr]: v.id }))), [{}]);
}
const code = (s: string, n: number) => slugify(s).split('-').filter(Boolean).map((w, _i, all) => all.length > 1 ? w.slice(0, Math.max(2, Math.floor(n / all.length))) : w.slice(0, n)).join('').toUpperCase().slice(0, n + 2);
export function skuBase(product: { sku?: string; name?: { fr?: string }; id?: string }) {
  const words = slugify(product.name?.fr || '').split('-').filter(w => w.length > 2).slice(0, 2);
  return (product.sku || '').trim() || 'GB-' + (words.map(w => w.slice(0, words.length > 1 ? 4 : 6)).join('').toUpperCase() || 'PROD') + (product.id ? '-' + product.id.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() : '');
}
export function makeSku(base: string, axes: Axis[], options: Record<string, string>, taken: Set<string>): string {
  // Un axe à valeur unique (« Taille unique ») n'aide pas à distinguer : il n'allonge pas le SKU.
  const useful = axes.filter(a => a.values.length > 1);
  const parts = (useful.length ? useful : axes.slice(0, 1)).map(a => { const v = a.values.find(x => x.id === options[a.attr]); return v ? (/^[\d.,]+$/.test(v.label.fr) ? v.label.fr.replace(/[.,]/, '-') : code(v.label.fr, a.attr === COLOR_ATTR ? 6 : 4)) : ''; }).filter(Boolean);
  const root = [base, ...parts].join('-').slice(0, 56);
  let sku = root, n = 2;
  while (taken.has(sku.toUpperCase())) sku = `${root}-${n++}`;
  taken.add(sku.toUpperCase());
  return sku;
}
/** Ce qui manque avant publication d'un produit à variantes. */
export function publishProblems(config: VariantConfig, variants: AdminVariant[], base: { price: number }): Array<{ code: string; detail?: string }> {
  if (config.mode !== 'variants') return [];
  const active = variants.filter(v => v.active), out: Array<{ code: string; detail?: string }> = [];
  if (!active.length) out.push({ code: 'no_active_variant' });
  const noPrice = active.filter(v => !((v.price ?? base.price) > 0));
  if (noPrice.length) out.push({ code: 'missing_price', detail: noPrice.map(v => v.sku).slice(0, 8).join(', ') });
  const axis = config.axes.find(a => a.attr === COLOR_ATTR);
  for (const v of axis?.values || []) {
    const mine = active.filter(x => x.options[COLOR_ATTR] === v.id);
    if (mine.length && !config.colors.find(c => c.id === v.id)?.images.length && mine.some(x => !x.images.length)) out.push({ code: 'missing_photo', detail: v.label.fr });
  }
  return out;
}
export const emptyConfig = (): VariantConfig => ({ mode: 'simple', cardMode: 'single', axes: [], colors: [], specs: [], shipping: {} });

/** Carte séparée par couleur (option par produit) : un seul produit parent, donc ni stock ni commande dupliqués. */
export type CardProduct = Product & { cardColor?: string };
export function expandCards(products: Product[]): CardProduct[] {
  return products.flatMap(p => {
    const pv = variantsOf(p), axis = colorAxis(pv);
    return pv?.cardMode === 'per_color' && axis && axis.values.length > 1 ? axis.values.map(v => ({ ...p, cardColor: v.id })) : [p];
  });
}
/** Photo, prix et disponibilité d'une carte pour une couleur donnée. */
export function cardView(p: Product, colorId?: string) {
  const pv = variantsOf(p), axis = colorAxis(pv);
  if (!pv) return { image: p.image, price: p.price, originalPrice: p.originalPrice, available: p.inStock !== false && p.stockStatus !== 'out_of_stock', from: false, label: undefined as L10n | undefined, colorId: undefined as string | undefined };
  const color = axis ? (axis.values.some(v => v.id === colorId) ? colorId! : defaultVariant(pv).options[COLOR_ATTR]) : undefined;
  const pool = color ? pv.items.filter(i => i.options[COLOR_ATTR] === color) : pv.items;
  const open = pool.filter(i => i.available), use = open.length ? open : pool;
  const best = use.reduce((a, b) => (b.price < a.price ? b : a));
  const media = mediaFor(pv, color, best.images?.length ? best : undefined);
  return { image: media.images[0]?.url || (media.colorScoped ? '' : p.image), price: best.price, originalPrice: best.originalPrice, available: open.length > 0, from: use.some(i => i.price !== best.price), label: color ? axis!.values.find(v => v.id === color)?.label : undefined, colorId: color };
}

/** Détail d'une ligne de commande tel qu'enregistré à l'achat ; les anciennes commandes n'ont que taille et couleur en texte. */
export function itemDetails(item: { options?: OrderOption[]; selectedColor?: string; selectedSize?: string; sku?: string }, lang: Lang = 'fr'): string {
  const values = item.options?.length ? item.options.map(o => textOf(o.value, lang)) : [item.selectedColor, item.selectedSize].filter(Boolean);
  const text = [...values, ...(item.sku ? [`SKU ${item.sku}`] : [])].join(' · ');
  return text ? ` (${text})` : '';
}
