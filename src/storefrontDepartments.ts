import type { Category } from './types';

/**
 * Public customer-facing departments for JDOOR.
 * Legacy categories remain available in Admin for order/product history,
 * but only the terroir departments below appear in the public storefront.
 */
export const STORE_DEPARTMENTS: Category[] = [
  { id:'huiles', name:{fr:'Huiles & huiles d’olive',ar:'الزيوت وزيت الزيتون',en:'Oils & Olive Oil'}, image:'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=900&h=700&q=85', description:{fr:'Huiles et spécialités oléicoles du terroir marocain.',ar:'زيوت ومنتجات الزيتون من خيرات المغرب.',en:'Oils and olive specialties from Morocco.'}},
  { id:'miel', name:{fr:'Miel & produits de la ruche',ar:'العسل ومنتجات الخلية',en:'Honey & Bee Products'}, image:'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=900&h=700&q=85', description:{fr:'Miels et produits de la ruche, selon leur origine vérifiée.',ar:'عسل ومنتجات الخلية حسب المصدر المثبت.',en:'Honey and bee products with verified origins.'}},
  { id:'amlou', name:{fr:'Amlou & fruits secs',ar:'أملو والفواكه الجافة',en:'Amlou & Nuts'}, image:'https://images.unsplash.com/photo-1505576399277-565b52d4ac71?auto=format&fit=crop&w=900&h=700&q=85', description:{fr:'Amlou, amandes et fruits secs.',ar:'أملو واللوز والفواكه الجافة.',en:'Amlou, almonds and dried fruits.'}},
  { id:'dattes', name:{fr:'Dattes & fruits séchés',ar:'التمور والفواكه المجففة',en:'Dates & Dried Fruit'}, image:'https://images.unsplash.com/photo-1601493700631-2b16ec4b4716?auto=format&fit=crop&w=900&h=700&q=85', description:{fr:'Dattes et fruits séchés issus des régions du Maroc.',ar:'تمور وفواكه مجففة من مناطق المغرب.',en:'Dates and dried fruit from Moroccan regions.'}},
  { id:'epices', name:{fr:'Épices & herbes',ar:'التوابل والأعشاب',en:'Spices & Herbs'}, image:'https://images.unsplash.com/photo-1532336414038-cf19250c5757?auto=format&fit=crop&w=900&h=700&q=85', description:{fr:'Épices, herbes et mélanges traditionnels.',ar:'توابل وأعشاب وخلطات تقليدية.',en:'Spices, herbs and traditional blends.'}},
  { id:'cereales', name:{fr:'Couscous & céréales',ar:'الكسكس والحبوب',en:'Couscous & Grains'}, image:'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&h=700&q=85', description:{fr:'Couscous, céréales et produits de la terre.',ar:'كسكس وحبوب ومنتجات الأرض.',en:'Couscous, grains and products of the land.'}},
  { id:'argan', name:{fr:'Produits d’argan',ar:'منتجات الأركان',en:'Argan Products'}, image:'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=900&h=700&q=85', description:{fr:'Produits à base d’argan, avec composition et usage précisés.',ar:'منتجات الأركان مع توضيح المكونات والاستعمال.',en:'Argan-based products with clearly stated ingredients and uses.'}},
  { id:'artisanat', name:{fr:'Artisanat & savoir-faire',ar:'الصناعة التقليدية والصنعة المحلية',en:'Crafts & Local Know-how'}, image:'https://images.unsplash.com/photo-1604072366595-e75dc92d6bdc?auto=format&fit=crop&w=900&h=700&q=85', description:{fr:'Objets et créations issus des savoir-faire régionaux.',ar:'منتجات وحرف من مهارات وصناعات المناطق المغربية.',en:'Objects and creations from regional craft traditions.'}}
];

export const HIDDEN_LEGACY_CATEGORIES = new Set([
  'sacs_trekking','camping','tentes','sacs_de_couchage','rechauds','tables_chaises',
  'chasse','peche','outdoor-tools','chaussures','moins_99','offres_packs',
  'technologie','cuisine','beaute','automobile','mode','rangement','maison',
  'sport_loisirs','enfants','jardin','entretien','eclairage','animaux','bureau',
  'accessoires','casquettes'
]);

export const CATEGORY_GROUPS: Record<string,string[]> = {
  huiles:['huiles'], miel:['miel'], amlou:['amlou'], dattes:['dattes'],
  epices:['epices'], cereales:['cereales'], argan:['argan'], artisanat:['artisanat']
};

export const isPublicStoreCategory = (id:string) =>
  Object.values(CATEGORY_GROUPS).some(ids=>ids.includes(id)) && !HIDDEN_LEGACY_CATEGORIES.has(id);

export const matchesStoreDepartment = (productCategory:string,departmentId:string) =>
  (CATEGORY_GROUPS[departmentId] || [departmentId]).includes(productCategory);
