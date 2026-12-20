/**
 * Deterministic intent + filter extraction. Runs before (and independently of)
 * any AI model, so the catalog search keeps working when the AI is unavailable.
 */
import { TermIndex, normalize } from './text';
import {
  CATEGORY_TERMS, CLOTHING_TERMS, GENDER_TERMS, COLOR_TERMS, OCCASION_TERMS, GIFT_TERMS,
  CHEAPER_TERMS, PRICIER_TERMS, SIMILAR_TERMS, COMPARE_TERMS, DISCOUNT_TERMS, NEW_TERMS,
  BEST_TERMS, CART_TERMS, DELIVERY_TERMS, PAYMENT_TERMS, RETURN_TERMS, HUMAN_TERMS,
  TRACKING_TERMS, GREETING_TERMS, MORE_TERMS, PRODUCT_QUESTION_TERMS, SIZE_KEYWORDS, LETTER_SIZES, STOPWORDS,
  OPEN_VERBS, HOME_TERMS, CHECKOUT_TERMS, ADD_VERBS, REMOVE_VERBS, QTY_VERBS, OUTFIT_TERMS, THIS_PRODUCT_TERMS, quantityFrom,
} from './lexicon';

export interface SearchFilters {
  categories?: string[];
  gender?: 'women' | 'men';
  colors?: string[];
  size?: string;
  minPrice?: number;
  maxPrice?: number;
  occasion?: string;
  gift?: boolean;
  discountOnly?: boolean;
  newOnly?: boolean;
  keywords?: string[];
}

export type Topic = 'search' | 'similar' | 'compare' | 'cart' | 'delivery' | 'payment' | 'returns'
  | 'human' | 'tracking' | 'greeting' | 'product_question' | 'more' | 'outfit' | 'home' | 'checkout'
  | 'cart_add' | 'cart_remove' | 'cart_update' | 'unknown';

export interface ParsedMessage {
  topic: Topic;
  filters: SearchFilters;
  /** True when the message refines the previous search ("cheaper", "in brown"). */
  refinement: boolean;
  cheaper: boolean;
  pricier: boolean;
  best: boolean;
  /** Explicit "show/open" verb: navigation may be executed on the page. */
  open: boolean;
  /** "All products" wording (navigate the full catalogue with filters). */
  allProducts: boolean;
  quantity?: number;
  refersToThis: boolean;
}

export interface DynamicCategory { id: string; names: string[] }

const CURRENCY = '(?:dh|dhs|mad|drh|dirham|dirhams|درهم|دراهم|ده|درهما)';
const NUM = '(\\d{2,6})';

function parseBudget(text: string): { min?: number; max?: number } {
  const t = ' ' + text + ' ';
  const range = t.match(new RegExp(`\\s(?:entre|between|ما بين|بين|من|mn|men|ma bin|bin)\\s+${NUM}\\s*${CURRENCY}?\\s+(?:et|and|to|و|ل|الى|حتى|l|w|hta|a)\\s+${NUM}`));
  if (range) {
    const a = Number(range[1]), b = Number(range[2]);
    if (a > 0 && b > 0) return { min: Math.min(a, b), max: Math.max(a, b) };
  }
  const max = t.match(new RegExp(`\\s(?:moins de|moins que|max|maximum|pas plus de|jusqu a|budget|under|below|less than|up to|at most|within|اقل من|باقل من|اقل|تحت|ما يفوتش|ماشي كثر من|ma ykounch kter mn|ma yfoutch|ta7t|t7t|a9al mn|aqal mn|kal mn|b|ب|f|في|bi)\\s+${NUM}`));
  if (max) return { max: Number(max[1]) };
  const maxAfter = t.match(new RegExp(`\\s${NUM}\\s*${CURRENCY}?\\s+(?:max|maximum|ou moins|or less|او اقل|ola a9al|wla kal)\\b`));
  if (maxAfter) return { max: Number(maxAfter[1]) };
  const min = t.match(new RegExp(`\\s(?:plus de|au dessus de|minimum|more than|over|above|at least|اكثر من|فوق|كثر من|kter mn|ktar mn|fo9|fou9)\\s+${NUM}`));
  if (min) return { min: Number(min[1]) };
  const bare = t.match(new RegExp(`\\s${NUM}\\s*${CURRENCY}\\s`));
  if (bare) return { max: Number(bare[1]) };
  const glued = t.match(/\s(\d{2,6})(?:dh|dhs|mad|drh)\s/);
  if (glued) return { max: Number(glued[1]) };
  return {};
}

function parseSize(text: string, raw: string, footwear: boolean): string | undefined {
  const t = ' ' + text + ' ';
  const kw = SIZE_KEYWORDS.map(k => k.replace(/ /g, '\\s')).join('|');
  const numeric = t.match(new RegExp(`\\s(?:${kw})\\s*(?:de|du|n|no|nr|ديال|dyal)?\\s*(\\d{2}(?:\\s?[.,/]\\s?\\d)?)`));
  if (numeric) return numeric[1].replace(/\s/g, '');
  const letter = t.match(new RegExp(`\\s(?:${kw})\\s*(${LETTER_SIZES.join('|')})\\s`));
  if (letter) return letter[1].toUpperCase();
  if (footwear) {
    const nums = [...t.matchAll(/\s(\d{2})\s/g)].map(m => Number(m[1])).filter(v => v >= 30 && v <= 48);
    const priced = parseBudget(text);
    const candidate = nums.find(v => v !== priced.max && v !== priced.min);
    if (candidate) return String(candidate);
  }
  const standalone = raw.match(/\b(XXS|XS|XXL|XXXL|2XL|3XL|4XL|XL)\b/);
  if (standalone) return standalone[1].toUpperCase();
  return undefined;
}

const n2 = (list: string[]) => list.map(normalize);

export function parseMessage(rawMessage: string, dynamicCategories: DynamicCategory[] = []): ParsedMessage {
  // "montre-moi" is a verb, not the watch category.
  const message = rawMessage.replace(/montre(z|s)?[\s-]+(moi|nous|lui|leur)\b/gi, 'affiche-moi');
  const idx = new TermIndex(message);
  const filters: SearchFilters = {};
  const categories = new Set<string>();
  for (const [id, terms] of Object.entries(CATEGORY_TERMS)) if (idx.hasAny(terms)) categories.add(id);
  for (const cat of dynamicCategories) {
    if (categories.has(cat.id)) continue;
    if (cat.names.some(name => name.length >= 3 && (name.includes(' ') ? idx.has(name) : idx.variants.has(name)))) categories.add(cat.id);
  }
  const women = !!idx.hasAny(GENDER_TERMS.women), men = !!idx.hasAny(GENDER_TERMS.men);
  if (women !== men) filters.gender = women ? 'women' : 'men';
  if (idx.hasAny(CLOTHING_TERMS)) {
    if (filters.gender) categories.add(filters.gender);
    else { categories.add('women'); categories.add('men'); }
  }
  if (categories.size) filters.categories = [...categories];

  const colors = Object.entries(COLOR_TERMS).filter(([, terms]) => idx.hasAny(terms)).map(([c]) => c);
  if (colors.length) filters.colors = colors;
  const footwear = categories.has('chaussures') || categories.has('sandales');
  const size = parseSize(idx.text, message, footwear || !categories.size);
  if (size) filters.size = size;
  const budget = parseBudget(idx.text);
  if (budget.min !== undefined && !(size && String(budget.min) === size)) filters.minPrice = budget.min;
  if (budget.max !== undefined && !(size && String(budget.max) === size)) filters.maxPrice = budget.max;
  for (const [occ, terms] of Object.entries(OCCASION_TERMS)) if (idx.hasAny(terms)) { filters.occasion = occ; break; }
  if (idx.hasAny(GIFT_TERMS)) filters.gift = true;
  if (idx.hasAny(DISCOUNT_TERMS)) filters.discountOnly = true;
  if (idx.hasAny(NEW_TERMS)) filters.newOnly = true;

  const vocabulary = new Set<string>([
    ...Object.values(CATEGORY_TERMS).flat(), ...CLOTHING_TERMS, ...Object.values(GENDER_TERMS).flat(),
    ...Object.values(COLOR_TERMS).flat(), ...Object.values(OCCASION_TERMS).flat(), ...GIFT_TERMS,
    ...SIZE_KEYWORDS, ...LETTER_SIZES,
    ...[CHEAPER_TERMS, PRICIER_TERMS, SIMILAR_TERMS, COMPARE_TERMS, DISCOUNT_TERMS, NEW_TERMS, BEST_TERMS, CART_TERMS,
      DELIVERY_TERMS, PAYMENT_TERMS, RETURN_TERMS, HUMAN_TERMS, TRACKING_TERMS, GREETING_TERMS, MORE_TERMS, PRODUCT_QUESTION_TERMS,
      OPEN_VERBS, HOME_TERMS, CHECKOUT_TERMS, ADD_VERBS, REMOVE_VERBS, QTY_VERBS, OUTFIT_TERMS, THIS_PRODUCT_TERMS]
      .flat().flatMap(term => term.split(' ')),
  ]);
  const keywords = idx.tokens.filter(tok => tok.length >= 3 && !/^\d+$/.test(tok) && !/^\d+(dh|dhs|mad)$/.test(tok) &&
    !STOPWORDS.has(tok) && !vocabulary.has(tok));
  // Keep clothing words as keywords: they narrow "robe" vs "veste" inside the women/men departments.
  const clothingWords = idx.tokens.filter(tok => CLOTHING_TERMS.includes(tok));
  const allKeywords = [...new Set([...keywords, ...clothingWords])].slice(0, 8);
  if (allKeywords.length) filters.keywords = allKeywords;

  const cheaper = !!idx.hasAny(CHEAPER_TERMS);
  const pricier = !!idx.hasAny(PRICIER_TERMS);
  const best = !!idx.hasAny(BEST_TERMS);
  const hasFilter = !!(filters.categories || filters.colors || filters.size || filters.minPrice !== undefined ||
    filters.maxPrice !== undefined || filters.gender || filters.occasion || filters.gift || filters.discountOnly || filters.newOnly);

  const open = !!idx.hasAny(OPEN_VERBS);
  const cartWord = !!idx.hasAny(CART_TERMS);
  const refersToThis = !!idx.hasAny(THIS_PRODUCT_TERMS);
  const quantity = quantityFrom(idx.tokens);
  const allProducts = !!idx.hasAny(n2(['tous les produits', 'tout le catalogue', 'all products', 'everything', 'جميع المنتجات', 'كاع المنتجات', 'كل المنتجات', 'ga3 les produits', 'kolchi']));

  let topic: Topic = 'unknown';
  if (idx.hasAny(QTY_VERBS) && quantity !== undefined && (cartWord || refersToThis)) topic = 'cart_update';
  else if (idx.hasAny(REMOVE_VERBS) && (cartWord || refersToThis)) topic = 'cart_remove';
  else if (idx.hasAny(ADD_VERBS) && (cartWord || (refersToThis && !filters.categories))) topic = 'cart_add';
  else if (idx.hasAny(CHECKOUT_TERMS)) topic = 'checkout';
  else if (idx.hasAny(HOME_TERMS)) topic = 'home';
  else if (idx.hasAny(OUTFIT_TERMS)) topic = 'outfit';
  else if (idx.hasAny(COMPARE_TERMS)) topic = 'compare';
  else if (idx.hasAny(SIMILAR_TERMS)) topic = 'similar';
  else if (idx.hasAny(TRACKING_TERMS) && !hasFilter) topic = 'tracking';
  else if (idx.hasAny(CART_TERMS) && !filters.categories) topic = 'cart';
  else if (idx.hasAny(RETURN_TERMS) && !filters.categories) topic = 'returns';
  else if (idx.hasAny(DELIVERY_TERMS) && !filters.categories) topic = 'delivery';
  else if (idx.hasAny(PAYMENT_TERMS) && !filters.categories) topic = 'payment';
  else if (idx.hasAny(HUMAN_TERMS) && !hasFilter) topic = 'human';
  else if (idx.hasAny(PRODUCT_QUESTION_TERMS) && !filters.categories && !filters.colors && filters.maxPrice === undefined) topic = 'product_question';
  else if (hasFilter || cheaper || pricier || best || allKeywords.length) topic = 'search';
  else if (idx.hasAny(MORE_TERMS)) topic = 'more';
  else if (idx.hasAny(GREETING_TERMS)) topic = 'greeting';

  const refinement = !filters.categories && (cheaper || pricier || !!filters.colors || !!filters.size ||
    filters.maxPrice !== undefined || filters.minPrice !== undefined || !!filters.gender);
  return { topic, filters, refinement, cheaper, pricier, best, open, allProducts, quantity, refersToThis };
}

/**
 * Merge with the previous search so "Something cheaper" / "Do you have it in brown?"
 * keep the earlier category, gender and size.
 */
export function mergeWithContext(parsed: ParsedMessage, previous: SearchFilters | undefined, lastShownPrices: number[]): SearchFilters {
  const f = { ...parsed.filters };
  if (previous && parsed.refinement) {
    if (!f.categories && previous.categories) f.categories = previous.categories;
    if (!f.gender && previous.gender) f.gender = previous.gender;
    if (!f.size && previous.size && !f.colors) f.size = previous.size;
    if (!f.colors && previous.colors) f.colors = previous.colors;
    if (f.maxPrice === undefined && previous.maxPrice !== undefined && !parsed.pricier) f.maxPrice = previous.maxPrice;
    if (f.minPrice === undefined && previous.minPrice !== undefined && !parsed.cheaper) f.minPrice = previous.minPrice;
    if (!f.occasion && previous.occasion) f.occasion = previous.occasion;
    if (!f.gift && previous.gift) f.gift = previous.gift;
    if (!f.keywords && previous.keywords) f.keywords = previous.keywords;
  }
  if (parsed.cheaper && lastShownPrices.length) {
    const cap = Math.min(...lastShownPrices) - 0.01;
    f.maxPrice = f.maxPrice === undefined ? cap : Math.min(f.maxPrice, cap);
    if (f.minPrice !== undefined && f.minPrice >= f.maxPrice) delete f.minPrice;
  }
  if (parsed.pricier && lastShownPrices.length) {
    f.minPrice = Math.max(f.minPrice ?? 0, Math.max(...lastShownPrices) + 0.01);
    if (f.maxPrice !== undefined && f.maxPrice <= f.minPrice) delete f.maxPrice;
  }
  return f;
}

/** Sanitizes filters received back from the browser (untrusted). */
export function sanitizeFilters(raw: unknown): SearchFilters | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const strList = (v: unknown, max: number) => Array.isArray(v)
    ? v.filter((x): x is string => typeof x === 'string' && /^[\p{L}\p{N} _-]{1,64}$/u.test(x)).slice(0, max) : undefined;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e6 ? v : undefined;
  const out: SearchFilters = {};
  const categories = strList(r.categories, 12); if (categories?.length) out.categories = categories;
  if (r.gender === 'women' || r.gender === 'men') out.gender = r.gender;
  const colors = strList(r.colors, 6)?.filter(c => c in COLOR_TERMS); if (colors?.length) out.colors = colors;
  if (typeof r.size === 'string' && /^[A-Za-z0-9.,/ -]{1,12}$/.test(r.size)) out.size = r.size;
  const min = num(r.minPrice), max = num(r.maxPrice);
  if (min !== undefined) out.minPrice = min;
  if (max !== undefined) out.maxPrice = max;
  if (typeof r.occasion === 'string' && r.occasion in OCCASION_TERMS) out.occasion = r.occasion;
  if (r.gift === true) out.gift = true;
  if (r.discountOnly === true) out.discountOnly = true;
  if (r.newOnly === true) out.newOnly = true;
  const keywords = strList(r.keywords, 8)?.map(normalize).filter(Boolean); if (keywords?.length) out.keywords = keywords;
  return out;
}
