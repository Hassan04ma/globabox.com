import type { Category } from './types';

/** Fashion-first public navigation. Legacy order/product records remain untouched. */
export const STORE_DEPARTMENTS: Category[] = [
  { id:'women', name:{fr:'Mode Femme',ar:'أزياء نسائية',en:'Women'}, image:'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85' },
  { id:'men', name:{fr:'Mode Homme',ar:'أزياء رجالية',en:'Men'}, image:'https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=900&q=85' },
  { id:'sacs', name:{fr:'Sacs & Maroquinerie',ar:'الحقائب والمنتجات الجلدية',en:'Bags & Leather'}, image:'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85' },
  { id:'chaussures', name:{fr:'Chaussures',ar:'الأحذية',en:'Shoes'}, image:'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=900&q=85' },
  { id:'sandales', name:{fr:'Sandales',ar:'الصنادل',en:'Sandals'}, image:'https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&w=900&q=85' },
  { id:'echarpes', name:{fr:'Écharpes & Foulards',ar:'الأوشحة والكاشكولات',en:'Scarves & Shawls'}, image:'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?auto=format&fit=crop&w=900&q=85' },
  { id:'accessoires-mode', name:{fr:'Accessoires',ar:'الإكسسوارات',en:'Accessories'}, image:'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=85' },
  { id:'portefeuilles', name:{fr:'Portefeuilles & Ceintures',ar:'المحافظ والأحزمة',en:'Wallets & Belts'}, image:'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=85' }
];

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
  'accessoires-mode': ['accessoires-mode'],
  portefeuilles: ['portefeuilles']
};

export const isPublicStoreCategory = (id: string) =>
  Object.values(CATEGORY_GROUPS).some(ids => ids.includes(id)) && !HIDDEN_LEGACY_CATEGORIES.has(id);

export const matchesStoreDepartment = (productCategory: string, departmentId: string) =>
  (CATEGORY_GROUPS[departmentId] || [departmentId]).includes(productCategory);
