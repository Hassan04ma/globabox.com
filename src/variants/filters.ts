/** Filtres du catalogue : chaque combinaison (couleur + taille + prix) est évaluée sur la même variante. */
import type { Product } from '../data';
import { COLOR_ATTR, normName, type L10n } from './types';
import { valueOf, variantsOf } from './model';
import { COLOR_FAMILIES, familyOfName } from './families';

export interface CatalogFilterState { colors: string[]; sizes: string[]; shoes: string[]; attrs: Record<string, string[]>; available: boolean; promo: boolean; isNew: boolean }
export const emptyFilters = (): CatalogFilterState => ({ colors: [], sizes: [], shoes: [], attrs: {}, available: false, promo: false, isNew: false });
export const countFilters = (f: CatalogFilterState) => f.colors.length + f.sizes.length + f.shoes.length + Object.values(f.attrs).reduce((n, v) => n + v.length, 0) + Number(f.available) + Number(f.promo) + Number(f.isNew);

interface Unit { colorId?: string; family?: string; size?: string; shoe?: string; attrs: Record<string, string>; price: number; available: boolean; promo: boolean }
const SHOE_CATEGORY = /chauss|sandal|shoe|basket/i;
const isShoeSize = (p: Product, s: string) => /^\d{2}([.,]5)?$/.test(s) && Number(s.replace(',', '.')) <= 55 && SHOE_CATEGORY.test(`${p.category} ${p.subcategory || ''}`);

function unitsOf(p: Product): Unit[] {
  const pv = variantsOf(p);
  if (pv) return pv.items.map(i => {
    const c = valueOf(pv, COLOR_ATTR, i.options[COLOR_ATTR]);
    const label = (attr: string) => valueOf(pv, attr, i.options[attr])?.label.fr;
    const attrs = Object.fromEntries(pv.axes.filter(a => ![COLOR_ATTR, 'taille', 'pointure'].includes(a.attr)).map(a => [a.attr, normName(label(a.attr) || '')]));
    return { colorId: c?.id, family: c ? c.family || familyOfName(c.label.fr) : undefined, size: label('taille'), shoe: label('pointure'), attrs, price: i.price, available: i.available, promo: !!i.originalPrice && i.originalPrice > i.price };
  });
  const base = { attrs: {}, price: p.price, available: p.inStock !== false && p.stockStatus !== 'out_of_stock', promo: !!p.originalPrice && p.originalPrice > p.price };
  const colors: Array<string | undefined> = p.colors?.length ? p.colors : [undefined], sizes: Array<string | undefined> = p.sizes?.length ? p.sizes : [undefined];
  return colors.flatMap(c => sizes.map(s => ({ ...base, family: c ? familyOfName(c) : undefined, ...(s ? (isShoeSize(p, s) ? { shoe: s } : { size: s }) : {}) })));
}
export const isNewProduct = (p: Product, now = Date.now()) => !!p.newArrival || (!!p.createdAt && now - Date.parse(p.createdAt) <= 30 * 864e5);

/** null = produit exclu ; sinon les couleurs qui correspondent (pour afficher la bonne photo sur la carte). */
export function matchProduct(p: Product, f: CatalogFilterState, min: number | '' = '', max: number | '' = ''): { colorIds: string[] } | null {
  if (f.isNew && !isNewProduct(p)) return null;
  const any = (list: string[], v?: string) => !list.length || (!!v && list.includes(v));
  const needStock = f.available || f.sizes.length > 0 || f.shoes.length > 0;
  const ok = unitsOf(p).filter(u => any(f.colors, u.family) && any(f.sizes, u.size) && any(f.shoes, u.shoe) && (!needStock || u.available) && (!f.promo || u.promo) &&
    (min === '' || u.price >= Number(min)) && (max === '' || u.price <= Number(max)) &&
    Object.entries(f.attrs).every(([attr, list]) => !list.length || list.includes(u.attrs[attr]) || (p.specs || []).some(s => s.attr === attr && list.includes(normName(s.value.fr)))));
  return ok.length ? { colorIds: [...new Set(ok.map(u => u.colorId).filter((x): x is string => !!x))] } : null;
}

export interface Facet { id: string; label: L10n; count: number; hex?: string }
const ALPHA = ['XXXS', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', '6XL', '7XL', '8XL', '9XL', '10XL'];
const rank = (s: string) => { const a = ALPHA.indexOf(s.toUpperCase()); return a >= 0 ? a : 100 + (parseFloat(s.replace(/^[^\d]*/, '').replace(',', '.')) || 9000); };
const same = (s: string): L10n => ({ fr: s, ar: s, en: s });

/** Valeurs réellement présentes dans la liste, avec le nombre de produits. */
export function facetsOf(products: Product[]) {
  const maps = { colors: new Map<string, Facet>(), sizes: new Map<string, Facet>(), shoes: new Map<string, Facet>() };
  const attrs = new Map<string, { name: L10n; values: Map<string, Facet> }>();
  const add = (m: Map<string, Facet>, id: string, label: L10n, hex?: string) => { const x = m.get(id); if (x) x.count++; else m.set(id, { id, label, count: 1, ...(hex ? { hex } : {}) }); };
  for (const p of products) {
    const units = unitsOf(p), pv = variantsOf(p);
    for (const fam of new Set(units.map(u => u.family))) { const f = COLOR_FAMILIES.find(x => x.id === fam); if (f) add(maps.colors, f.id, f, f.hex); }
    const labels = new Map<string, L10n>((pv?.axes || []).flatMap(a => a.values.map(v => [`${a.attr}:${v.label.fr}`, v.label] as const)));
    for (const s of new Set(units.map(u => u.size))) if (s) add(maps.sizes, s, labels.get('taille:' + s) || same(s));
    for (const s of new Set(units.map(u => u.shoe))) if (s) add(maps.shoes, s, labels.get('pointure:' + s) || same(s));
    const found = new Map<string, { attr: string; name: L10n; value: L10n }>();
    for (const s of p.specs || []) if (s.filterable && s.value.fr) found.set(`${s.attr}:${normName(s.value.fr)}`, s);
    for (const a of pv?.axes || []) if (![COLOR_ATTR, 'taille', 'pointure'].includes(a.attr)) for (const v of a.values) found.set(`${a.attr}:${normName(v.label.fr)}`, { attr: a.attr, name: a.name, value: v.label });
    for (const s of found.values()) { let g = attrs.get(s.attr); if (!g) attrs.set(s.attr, g = { name: s.name, values: new Map() }); add(g.values, normName(s.value.fr), s.value); }
  }
  const order = COLOR_FAMILIES.map(f => f.id);
  return {
    colors: [...maps.colors.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)),
    sizes: [...maps.sizes.values()].sort((a, b) => rank(a.id) - rank(b.id)), shoes: [...maps.shoes.values()].sort((a, b) => rank(a.id) - rank(b.id)),
    attrs: [...attrs].map(([attr, g]) => ({ attr, name: g.name, values: [...g.values.values()].sort((a, b) => a.label.fr.localeCompare(b.label.fr)) })),
  };
}
