/**
 * Structured retrieval over the LIVE catalog (the same published products as
 * GET /api/products). Nothing is cached or hardcoded: every request scores the
 * products currently stored in D1.
 */
import { TermIndex, normalize } from './text';
import { COLOR_TERMS, GENDER_TERMS, OCCASION_TERMS } from './lexicon';
import type { SearchFilters } from './intent';

type Localized = { fr: string; ar: string; en: string };

/** Customer-facing product fields only (no supplier, source URL or internal flags). */
export interface AssistantProduct {
  /** Genre enregistré : prioritaire sur les mots de la fiche. */
  gender?: 'men' | 'women';
  id: string;
  name: Localized;
  description: Localized;
  features: { fr: string[]; ar: string[]; en: string[] };
  category: string;
  subcategory?: string;
  tags?: string[];
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  image: string;
  images: string[];
  additionalImages: string[];
  colors?: string[];
  sizes?: string[];
  inStock: boolean;
  stockStatus: 'in_stock' | 'limited' | 'out_of_stock';
  rating: number;
  reviewsCount: number;
  bestSeller?: boolean;
  newArrival?: boolean;
  featured?: boolean;
  isDemo?: boolean;
  url: string;
}

const str = (v: unknown, max = 400) => typeof v === 'string' ? v.slice(0, max) : '';
const loc = (v: any, max = 400): Localized => {
  const fr = str(v?.fr, max) || str(v?.en, max) || str(v?.ar, max);
  return { fr, ar: str(v?.ar, max) || fr, en: str(v?.en, max) || fr };
};
const strArr = (v: unknown, max = 20, len = 80) => Array.isArray(v)
  ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()).map(x => x.trim().slice(0, len)).slice(0, max) : [];
const httpsImage = (v: unknown) => typeof v === 'string' && (/^https:\/\//.test(v) || /^\/api\/product-media\/[a-f0-9-]{36}$/.test(v)) ? v : '';

export function toAssistantProduct(p: any): AssistantProduct | null {
  if (!p || typeof p !== 'object' || typeof p.id !== 'string') return null;
  if (p.isActive === false || p.adminDeletedAt) return null;
  const price = Number(p.price);
  if (!Number.isFinite(price) || price <= 0) return null;
  const original = Number(p.originalPrice);
  const hasDiscount = Number.isFinite(original) && original > price;
  const stockStatus: AssistantProduct['stockStatus'] = p.inStock === false || p.stockStatus === 'out_of_stock'
    ? 'out_of_stock' : p.stockStatus === 'limited' ? 'limited' : 'in_stock';
  const images = strArr(p.images, 12, 1500).map(httpsImage).filter(Boolean);
  const image = httpsImage(p.image) || images[0] || '';
  const featuresRaw = p.features || {};
  const colors = strArr(p.colors, 24, 40);
  const sizes = strArr(p.sizes, 30, 20);
  return {
    id: p.id,
    name: loc(p.name, 200),
    description: loc(p.description, 1200),
    features: { fr: strArr(featuresRaw.fr, 10, 160), ar: strArr(featuresRaw.ar, 10, 160), en: strArr(featuresRaw.en, 10, 160) },
    category: str(p.category, 64),
    ...(p.subcategory ? { subcategory: str(p.subcategory, 64) } : {}),
    ...(Array.isArray(p.tags) ? { tags: strArr(p.tags, 20, 40) } : {}),
    price,
    ...(hasDiscount ? { originalPrice: original, discountPercent: Math.round((1 - price / original) * 100) } : {}),
    image,
    images: images.length ? images : (image ? [image] : []),
    additionalImages: strArr(p.additionalImages, 12, 1500).map(httpsImage).filter(Boolean),
    ...(colors.length ? { colors } : {}),
    ...(sizes.length ? { sizes } : {}),
    inStock: stockStatus !== 'out_of_stock',
    stockStatus,
    rating: Number.isFinite(Number(p.rating)) ? Number(p.rating) : 0,
    reviewsCount: Number.isFinite(Number(p.reviewsCount)) ? Number(p.reviewsCount) : 0,
    ...(p.bestSeller ? { bestSeller: true } : {}),
    ...(p.newArrival || (typeof p.createdAt === 'string' && Date.now() - Date.parse(p.createdAt) <= 7 * 864e5) ? { newArrival: true } : {}),
    ...(p.featured ? { featured: true } : {}),
    ...(p.isDemo ? { isDemo: true } : {}),
    url: '/?product=' + encodeURIComponent(p.id),
  };
}

export interface CategoryInfo { id: string; name: Localized }

interface Indexed {
  p: AssistantProduct;
  name: TermIndex;
  all: TermIndex;
  colorIdx: TermIndex;
}

function indexProduct(p: AssistantProduct, categories: Map<string, CategoryInfo>): Indexed {
  const cat = categories.get(p.category);
  const nameText = [p.name.fr, p.name.ar, p.name.en].join(' ');
  const allText = [nameText, p.description.fr, p.description.en, p.description.ar, ...(p.tags || []), p.subcategory || '',
    p.category, cat?.name.fr || '', cat?.name.ar || '', cat?.name.en || '', ...(p.colors || []), ...p.features.fr, ...p.features.en].join(' ');
  return { p, name: new TermIndex(nameText), all: new TermIndex(allText), colorIdx: new TermIndex((p.colors || []).join(' ')) };
}

function colorMatch(x: Indexed, colors: string[]): boolean {
  return colors.some(c => {
    const terms = COLOR_TERMS[c] || [c];
    if (x.p.colors?.length) return !!x.colorIdx.hasAny(terms);
    return !!x.name.hasAny(terms) || !!x.all.hasAny(terms);
  });
}

const sizeKey = (s: string) => normalize(s).replace(/\s/g, '');
function sizeMatch(p: AssistantProduct, size: string): boolean {
  if (!p.sizes?.length) return false;
  const k = sizeKey(size);
  return p.sizes.some(s => sizeKey(s) === k || sizeKey(s).split(/[/-]/).includes(k));
}

export interface SearchResult {
  products: AssistantProduct[];
  /** Filters that had to be relaxed to find alternatives (empty = exact match). */
  relaxed: Array<'size' | 'color' | 'budget' | 'gender' | 'category' | 'discount' | 'new'>;
  exact: boolean;
  totalMatches: number;
}

const GIFT_CATEGORIES = ['parfums', 'bijoux', 'montres', 'sacs', 'echarpes', 'portefeuilles', 'lunettes'];

export function searchCatalog(
  products: AssistantProduct[],
  filters: SearchFilters,
  categories: CategoryInfo[],
  opts: { limit?: number; best?: boolean; boostIds?: string[]; boostTerms?: string[]; excludeIds?: string[]; lockBudget?: boolean } = {},
): SearchResult {
  const limit = opts.limit ?? 12;
  const catMap = new Map(categories.map(c => [c.id, c]));
  const exclude = new Set(opts.excludeIds || []);
  const indexed = products.filter(p => !exclude.has(p.id)).map(p => indexProduct(p, catMap));
  const keywords = (filters.keywords || []).map(normalize).filter(Boolean);
  const boostTerms = (opts.boostTerms || []).map(normalize).filter(t => t.length >= 3);
  const boostIds = new Set(opts.boostIds || []);
  const occasionTerms = filters.occasion ? OCCASION_TERMS[filters.occasion] || [] : [];

  type Rule = { key: SearchResult['relaxed'][number]; test: (x: Indexed) => boolean };
  const rules: Rule[] = [];
  if (filters.categories?.length) {
    const set = new Set(filters.categories);
    rules.push({ key: 'category', test: x => set.has(x.p.category) || (!!x.p.subcategory && set.has(x.p.subcategory)) });
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    rules.push({ key: 'budget', test: x => (filters.minPrice === undefined || x.p.price >= filters.minPrice) && (filters.maxPrice === undefined || x.p.price <= filters.maxPrice) });
  }
  if (filters.colors?.length) rules.push({ key: 'color', test: x => colorMatch(x, filters.colors!) });
  if (filters.size) rules.push({ key: 'size', test: x => sizeMatch(x.p, filters.size!) });
  if (filters.discountOnly) rules.push({ key: 'discount', test: x => !!x.p.originalPrice });
  if (filters.newOnly) rules.push({ key: 'new', test: x => !!x.p.newArrival });
  if (filters.gender) {
    const g = filters.gender, other = g === 'women' ? 'men' : 'women';
    const own = GENDER_TERMS[g], opposite = GENDER_TERMS[other];
    // Only exclude products explicitly made for the other gender; unisex/unlabelled items stay.
    rules.push({ key: 'gender', test: x => x.p.gender ? x.p.gender === g : x.p.category === g || !!x.all.hasAny(own) || (x.p.category !== other && !x.all.hasAny(opposite)) });
  }

  // "Cheaper"/"pricier" requests never relax the price limit (that would contradict the request).
  const relaxOrder = (['size', 'new', 'discount', 'color', 'budget', 'gender', 'category'] as SearchResult['relaxed'])
    .filter(k => !(opts.lockBudget && (k === 'budget' || k === 'category')));
  const relaxed: SearchResult['relaxed'] = [];
  const available = (x: Indexed) => x.p.stockStatus !== 'out_of_stock';
  let active = rules.slice();
  let pool = indexed.filter(x => active.every(r => r.test(x)));
  const exactPool = pool;
  // Requested item unavailable or missing → progressively relax to suggest alternatives.
  while (!pool.some(available) && active.length) {
    const next = relaxOrder.find(k => active.some(r => r.key === k));
    if (!next) break;
    if (next === 'budget' && (filters.maxPrice !== undefined || filters.minPrice !== undefined)) {
      // Widen the budget by 30% before dropping it entirely.
      const widened = active.map(r => r.key !== 'budget' ? r : {
        key: 'budget' as const,
        test: (x: Indexed) => (filters.minPrice === undefined || x.p.price >= filters.minPrice * 0.7) && (filters.maxPrice === undefined || x.p.price <= filters.maxPrice * 1.3),
      });
      const widenedPool = indexed.filter(x => widened.every(r => r.test(x)));
      relaxed.push('budget');
      if (widenedPool.some(available)) { active = widened; pool = widenedPool; break; }
      active = active.filter(r => r.key !== 'budget');
    } else {
      relaxed.push(next);
      active = active.filter(r => r.key !== next);
    }
    pool = indexed.filter(x => active.every(r => r.test(x)));
  }

  const scored = pool.map(x => {
    let s = 0;
    for (const k of keywords) { if (x.name.has(k)) s += 4; else if (x.all.has(k)) s += 1.5; }
    for (const t of boostTerms) if (x.name.has(t)) s += 1;
    for (const t of occasionTerms) if (x.all.has(t)) s += 1.5;
    if (filters.gender && (x.p.gender === filters.gender || x.p.category === filters.gender || x.all.hasAny(GENDER_TERMS[filters.gender]))) s += 1.5;
    if (filters.gift && GIFT_CATEGORIES.includes(x.p.category)) s += 1;
    if (boostIds.has(x.p.id)) s += 2;
    if (x.p.bestSeller) s += opts.best ? 3 : 0.8;
    if (x.p.featured) s += 0.4;
    if (x.p.newArrival) s += filters.newOnly ? 2 : 0.3;
    if (x.p.originalPrice) s += filters.discountOnly ? 2 : 0.2;
    s += Math.min(x.p.rating, 5) * 0.1;
    if (!available(x)) s -= 100;
    return { x, s };
  });
  // When free-text keywords were given and some products match them, keep only those.
  const keywordHits = keywords.length ? scored.filter(r => keywords.some(k => r.x.all.has(k))) : [];
  const ranked = (keywordHits.length ? keywordHits : scored).sort((a, b) => b.s - a.s || a.x.p.price - b.x.p.price);

  let list = ranked.map(r => r.x.p);
  if (filters.gift && !filters.categories?.length) {
    // Diversify gift ideas across categories.
    const seen = new Map<string, number>();
    list = list.filter(p => { const c = seen.get(p.category) || 0; seen.set(p.category, c + 1); return c < 2; });
  }
  const availableList = list.filter(p => p.stockStatus !== 'out_of_stock');
  return {
    products: availableList.slice(0, limit),
    relaxed,
    exact: relaxed.length === 0 && exactPool.some(available),
    totalMatches: availableList.length,
  };
}

/** Products similar to a reference: same category, close price, shared colours/keywords. */
export function similarProducts(products: AssistantProduct[], ref: AssistantProduct, limit = 9): AssistantProduct[] {
  const refName = new TermIndex(ref.name.fr + ' ' + ref.name.en);
  return products
    .filter(p => p.id !== ref.id && p.stockStatus !== 'out_of_stock')
    .map(p => {
      let s = 0;
      if (p.category === ref.category) s += 5;
      if (p.subcategory && p.subcategory === ref.subcategory) s += 2;
      const ratio = p.price / ref.price;
      s += ratio > 0.6 && ratio < 1.5 ? 2 - Math.abs(1 - ratio) * 2 : 0;
      const name = new TermIndex(p.name.fr + ' ' + p.name.en);
      for (const t of refName.tokens) if (t.length >= 4 && name.has(t)) s += 0.7;
      if (ref.colors && p.colors && p.colors.some(c => ref.colors!.includes(c))) s += 0.5;
      return { p, s };
    })
    .filter(r => r.s >= 3)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map(r => r.p);
}

/** Complementary products for the cart: other categories, availability first. */
export function complementaryProducts(products: AssistantProduct[], cartIds: string[], limit = 6): AssistantProduct[] {
  const inCart = products.filter(p => cartIds.includes(p.id));
  const cartCats = new Set(inCart.map(p => p.category));
  const PAIRS: Record<string, string[]> = {
    sacs: ['portefeuilles', 'echarpes', 'lunettes', 'bijoux'], chaussures: ['sacs', 'accessoires-mode'],
    sandales: ['sacs', 'lunettes'], echarpes: ['sacs', 'bijoux'], lunettes: ['sacs', 'montres'],
    montres: ['bijoux', 'portefeuilles'], portefeuilles: ['montres', 'sacs'], bijoux: ['montres', 'parfums'],
    parfums: ['bijoux', 'montres'], women: ['sacs', 'bijoux', 'chaussures'], men: ['montres', 'portefeuilles', 'chaussures'],
  };
  const wanted = new Set([...cartCats].flatMap(c => PAIRS[c] || []).filter(c => !cartCats.has(c)));
  return products
    .filter(p => !cartIds.includes(p.id) && p.stockStatus !== 'out_of_stock' && (wanted.size ? wanted.has(p.category) : !cartCats.has(p.category)))
    .sort((a, b) => Number(!!b.bestSeller) - Number(!!a.bestSeller) || a.price - b.price)
    .slice(0, limit);
}

/** Compact one-line description sent to the AI model (never the whole catalog). */
export function productLine(p: AssistantProduct, categories: Map<string, CategoryInfo>): string {
  const cat = categories.get(p.category)?.name.fr || p.category;
  const parts = [
    `id=${p.id}`, `name="${p.name.fr}"${p.name.ar && p.name.ar !== p.name.fr ? ` / "${p.name.ar}"` : ''}`,
    `category=${cat}`, `price=${p.price} MAD`,
    p.originalPrice ? `previous_price=${p.originalPrice} MAD (-${p.discountPercent}%)` : '',
    p.colors?.length ? `colors=${p.colors.join(', ')}` : '',
    p.sizes?.length ? `sizes=${p.sizes.join(', ')}` : '',
    `availability=${p.stockStatus}`,
    p.bestSeller ? 'best_seller=yes' : '', p.newArrival ? 'new_arrival=yes' : '',
    `summary="${p.description.fr.replace(/\s+/g, ' ').slice(0, 160)}"`,
  ];
  return parts.filter(Boolean).join(' | ');
}
