import type { Category, Product } from './types';
import { resolveGender } from './gender';
import { registerSubcategories, type CustomSubcategory } from './storefrontSubcategories';

const img = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=85`;
/** Professional studio photos (Pexels licence: free commercial use, no attribution required). */
const pex = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800&h=800&fit=crop`;

/**
 * Fashion-first public navigation. Legacy order/product records remain untouched:
 * department ids are stable keys stored on products and in D1 category overrides,
 * so existing ids (sacs, echarpes, accessoires-mode, …) are never renamed.
 */
export const STORE_DEPARTMENTS: Category[] = [
  { id:'women', name:{fr:'Mode Femme',ar:'أزياء نسائية',en:'Women'}, image:img('photo-1483985988355-763728e1935b') },
  { id:'men', name:{fr:'Mode Homme',ar:'أزياء رجالية',en:'Men'}, image:img('photo-1516257984-b1b4d707412e') },
  { id:'sacs', name:{fr:'Sacs',ar:'الحقائب',en:'Bags'}, image:pex(26954381) },
  { id:'chaussures', name:{fr:'Chaussures',ar:'الأحذية',en:'Shoes'}, image:pex(27035626) },
  { id:'sandales', name:{fr:'Sandales',ar:'الصنادل',en:'Sandals'}, image:pex(26965817) },
  { id:'echarpes', name:{fr:'Foulards',ar:'الأوشحة والفولارات',en:'Scarves'}, image:pex(17740560) },
  { id:'lunettes', name:{fr:'Lunettes',ar:'النظارات',en:'Eyewear'}, image:pex(36312853) },
  { id:'montres', name:{fr:'Montres',ar:'الساعات',en:'Watches'}, image:pex(16189380) },
  { id:'bracelets', name:{fr:'Bracelets',ar:'الأساور',en:'Bracelets'}, image:pex(29502931) },
  { id:'portefeuilles', name:{fr:'Portefeuilles',ar:'المحافظ',en:'Wallets'}, image:pex(23371092) },
  { id:'bijoux', name:{fr:'Bijoux',ar:'المجوهرات',en:'Jewelry'}, image:pex(29502931) },
  { id:'parfums', name:{fr:'Parfums',ar:'العطور',en:'Fragrances'}, image:pex(11059440) },
  { id:'accessoires-mode', name:{fr:'Accessoires',ar:'الإكسسوارات',en:'Accessories'}, image:img('photo-1611652022419-a9419f74343d') }
];

/** Focal point of each category photo in the square tiles (CSS object-position + zoom). */
export const CATEGORY_IMAGE_FOCUS: Record<string,{position:string;zoom?:number}> = {
  echarpes: { position: '78% 22%', zoom: 1.7 },
  montres: { position: '50% 60%', zoom: 1.45 },
  parfums: { position: '50% 72%', zoom: 1.15 }
};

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
  bracelets: ['bracelets'],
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
const BRACELET_TERMS = ['bracelet','سوار','اساور','أساور'];
const LEGACY_ACCESSORY_LINKS: Record<string,(p:Product)=>boolean> = {
  lunettes: p => productSub(p) === 'lunettes',
  montres: p => productSub(p) === 'bijoux' && WATCH_TERMS.some(t => productText(p).includes(normal(t))),
  bijoux: p => productSub(p) === 'bijoux' && !WATCH_TERMS.some(t => productText(p).includes(normal(t)))
};

/** Rayons rangés sous Mode Femme / Mode Homme avant la séparation par genre : rubrique d'aujourd'hui. */
const LEGACY_GENDER_SUBS: Record<string,string> = {
  'sacs-femme':'sacs','sacs-homme':'sacs','chaussures-femme':'chaussures','chaussures-homme':'chaussures',
  'sandales-femme':'sandales','sandales-homme':'sandales','foulards-femme':'echarpes','echarpes-homme':'echarpes',
  'accessoires-femme':'accessoires-mode','accessoires-homme':'accessoires-mode'
};

export type ManagedCategory = Category & { isActive?: boolean; /** Catégorie créée dans l'administration et montrée aux clients. */ storefront?: boolean; subcategories?: CustomSubcategory[] };
/**
 * Catégories créées par le marchand. Le Worker et la boutique les enregistrent ici dès qu'elles sont lues,
 * pour que les menus, les filtres et les contrôles de publication les traitent comme les rayons d'origine.
 */
let custom: ManagedCategory[] = [];
export function registerCategories(all: ManagedCategory[]) {
  custom = all.filter(c => c.storefront === true && c.isActive !== false && !HIDDEN_LEGACY_CATEGORIES.has(c.id) && !CATEGORY_GROUPS[c.id]);
  registerSubcategories(new Map(all.filter(c => c.subcategories?.length).map(c => [c.id, c.subcategories!])));
}
export const customDepartments = () => custom;
/** Tous les rayons publics : ceux du code, puis ceux du marchand. */
export const publicDepartments = (): Category[] => [...STORE_DEPARTMENTS, ...custom];

export const isPublicStoreCategory = (id: string) =>
  (Object.values(CATEGORY_GROUPS).some(ids => ids.includes(id)) || custom.some(c => c.id === id)) && !HIDDEN_LEGACY_CATEGORIES.has(id);

export const matchesStoreDepartment = (product: Product, departmentId: string) => {
  // Mode Femme / Mode Homme réunissent tous les produits de ce genre, quel que soit leur rayon.
  if (departmentId === 'women' || departmentId === 'men') return resolveGender(product) === departmentId;
  if ((CATEGORY_GROUPS[departmentId] || [departmentId]).includes(product.category)) return true;
  if ((product.category === 'women' || product.category === 'men') && LEGACY_GENDER_SUBS[productSub(product)] === departmentId) return true;
  if (departmentId === 'bracelets' && product.category === 'bijoux') return BRACELET_TERMS.some(t => productText(product).includes(normal(t)));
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
  const fallback = publicDepartments().find(d => d.id === id)?.name;
  const live = liveName?.[language]?.trim();
  if (live && !(LEGACY_DEFAULT_NAMES[id] || []).includes(live)) return live;
  return fallback?.[language] || fallback?.fr || live || id;
}

/** Previous built-in photos: when a saved category still points at one of them, the new professional photo is shown instead. */
const LEGACY_DEFAULT_IMAGE_IDS = ['photo-1584917865442-de89df76afd3','photo-1543163521-1bf539c55dd2','photo-1603487742131-4160ec999306','photo-1601924994987-69e26d50dc26','photo-1511499767150-a48a237f0083','photo-1523170335258-f5ed11844a49','photo-1627123424574-724758594e93','photo-1611652022419-a9419f74343d','photo-1588405748880-12d1d2a59f75'];
export function departmentImage(id: string, liveImage?: string | null): string {
  const fallback = STORE_DEPARTMENTS.find(d => d.id === id)?.image || '';
  if (!liveImage) return fallback;
  if (LEGACY_DEFAULT_IMAGE_IDS.some(legacy => liveImage.includes(legacy))) return fallback;
  return liveImage;
}
