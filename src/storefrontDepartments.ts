import type { Category, Product } from './types';

const img = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=85`;

/**
 * Fashion-first public navigation. Legacy order/product records remain untouched:
 * department ids are stable keys stored on products and in D1 category overrides,
 * so existing ids (sacs, echarpes, accessoires-mode, …) are never renamed.
 */
export const STORE_DEPARTMENTS: Category[] = [
  { id:'women', name:{fr:'Mode Femme',ar:'أزياء نسائية',en:'Women'}, image:img('photo-1483985988355-763728e1935b') },
  { id:'men', name:{fr:'Mode Homme',ar:'أزياء رجالية',en:'Men'}, image:img('photo-1516257984-b1b4d707412e') },
  { id:'sacs', name:{fr:'Sacs',ar:'الحقائب',en:'Bags'}, image:img('photo-1584917865442-de89df76afd3') },
  { id:'chaussures', name:{fr:'Chaussures',ar:'الأحذية',en:'Shoes'}, image:img('photo-1543163521-1bf539c55dd2') },
  { id:'sandales', name:{fr:'Sandales',ar:'الصنادل',en:'Sandals'}, image:img('photo-1603487742131-4160ec999306') },
  { id:'echarpes', name:{fr:'Foulards',ar:'الأوشحة والفولارات',en:'Scarves'}, image:img('photo-1601924994987-69e26d50dc26') },
  { id:'lunettes', name:{fr:'Lunettes',ar:'النظارات',en:'Eyewear'}, image:img('photo-1511499767150-a48a237f0083') },
  { id:'montres', name:{fr:'Montres',ar:'الساعات',en:'Watches'}, image:img('photo-1523170335258-f5ed11844a49') },
  { id:'portefeuilles', name:{fr:'Portefeuilles',ar:'المحافظ',en:'Wallets'}, image:img('photo-1627123424574-724758594e93') },
  { id:'bijoux', name:{fr:'Bijoux',ar:'المجوهرات',en:'Jewelry'}, image:img('photo-1611652022419-a9419f74343d') },
  { id:'parfums', name:{fr:'Parfums',ar:'العطور',en:'Fragrances'}, image:img('photo-1588405748880-12d1d2a59f75') },
  { id:'accessoires-mode', name:{fr:'Accessoires',ar:'الإكسسوارات',en:'Accessories'}, image:img('photo-1611652022419-a9419f74343d') }
];

/** Visual category navigation shown above the homepage hero, in this exact order. */
export const HOME_CATEGORY_IDS = ['sacs','chaussures','sandales','echarpes','lunettes','montres','portefeuilles','bijoux','parfums'] as const;

/** Do not expose unrelated legacy departments in the fashion storefront. */
export const HIDDEN_LEGACY_CATEGORIES = new Set([
  'technologie','cuisine','beaute','automobile','rangement','sacs_trekking',
  'camping','tentes','sacs_de_couchage','rechauds','tables_chaises','chasse',
  'peche','outdoor-tools','sport_loisirs','maison','jardin','entretien',
  'eclairage','animaux','bureau','enfants','moins_99','offres_packs'
]);

/** Product categories are intentionally exact: unrelated old inventory is not relabelled as fashion. */
export const CATEGORY_GROUPS: Record<string,string[]> = {
  women: ['women'],
  men: ['men'],
  sacs: ['sacs'],
  chaussures: ['chaussures'],
  sandales: ['sandales'],
  echarpes: ['echarpes'],
  lunettes: ['lunettes'],
  montres: ['montres'],
  portefeuilles: ['portefeuilles'],
  bijoux: ['bijoux'],
  parfums: ['parfums'],
  'accessoires-mode': ['accessoires-mode']
};

const normal = (value: unknown) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const WATCH_TERMS = ['montre','watch','ساعة','ساعات'];
const productText = (p: Product) => normal([p.name?.fr, p.name?.ar, p.name?.en].filter(Boolean).join(' '));
const productSub = (p: Product) => (p as Product & {subcategory?:string}).subcategory || '';

/**
 * Products created before the dedicated eyewear, watch and jewelry departments
 * existed were filed under "accessoires-mode" with a subcategory. They keep their
 * stored category and are additionally surfaced in the matching new department.
 */
const LEGACY_ACCESSORY_LINKS: Record<string,(p:Product)=>boolean> = {
  lunettes: p => productSub(p) === 'lunettes',
  montres: p => productSub(p) === 'bijoux' && WATCH_TERMS.some(t => productText(p).includes(normal(t))),
  bijoux: p => productSub(p) === 'bijoux' && !WATCH_TERMS.some(t => productText(p).includes(normal(t)))
};

export const isPublicStoreCategory = (id: string) =>
  Object.values(CATEGORY_GROUPS).some(ids => ids.includes(id)) && !HIDDEN_LEGACY_CATEGORIES.has(id);

export const matchesStoreDepartment = (product: Product, departmentId: string) => {
  if ((CATEGORY_GROUPS[departmentId] || [departmentId]).includes(product.category)) return true;
  const legacy = LEGACY_ACCESSORY_LINKS[departmentId];
  return !!legacy && product.category === 'accessoires-mode' && legacy(product);
};

/**
 * Names that earlier releases stored as defaults. When a D1 category override still
 * carries one of them, the storefront shows the current short department name;
 * any name the owner customised in the admin is kept as-is.
 */
const LEGACY_DEFAULT_NAMES: Record<string, string[]> = {
  sacs: ['Sacs & Maroquinerie', 'الحقائب والمنتجات الجلدية', 'Bags & Leather'],
  echarpes: ['Écharpes & Foulards', 'الأوشحة والكاشكولات', 'Scarves & Shawls'],
  portefeuilles: ['Portefeuilles & Ceintures', 'المحافظ والأحزمة', 'Wallets & Belts']
};
export function departmentLabel(id: string, liveName: Partial<Record<'fr'|'ar'|'en', string>> | undefined, language: 'fr'|'ar'|'en'): string {
  const fallback = STORE_DEPARTMENTS.find(d => d.id === id)?.name;
  const live = liveName?.[language]?.trim();
  if (live && !(LEGACY_DEFAULT_NAMES[id] || []).includes(live)) return live;
  return fallback?.[language] || fallback?.fr || live || id;
}
