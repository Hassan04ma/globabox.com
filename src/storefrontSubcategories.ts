import type { Language, Product } from './types';

export interface StoreSubcategory { id:string; parent:string; name:Record<Language,string>; terms:string[]; }
const sub=(parent:string,id:string,fr:string,ar:string,en:string,terms:string[]):StoreSubcategory=>({parent,id,name:{fr,ar,en},terms});

/** Searchable subcategories for verified Moroccan regional products. */
export const STORE_SUBCATEGORIES:StoreSubcategory[]=[
 sub('huiles','huile-olive','Huile d’olive','زيت الزيتون','Olive Oil',['huile olive','زيت الزيتون','huile d’olive']),
 sub('huiles','huiles-vegetales','Huiles végétales','زيوت نباتية','Vegetable Oils',['huile végétale','زيت نباتي']),
 sub('miel','miels-regionaux','Miels régionaux','عسل المناطق','Regional Honey',['miel','عسل']),
 sub('miel','produits-ruche','Produits de la ruche','منتجات الخلية','Bee Products',['propolis','pollen','gelée royale','حبوب اللقاح','العكبر']),
 sub('amlou','amlou-traditionnel','Amlou traditionnel','أملو تقليدي','Traditional Amlou',['amlou','أملو']),
 sub('amlou','amandes-noix','Amandes & noix','اللوز والجوز','Almonds & Nuts',['amande','noix','لوز','جوز']),
 sub('dattes','dattes','Dattes','التمور','Dates',['datte','تمر']),
 sub('dattes','fruits-seches','Fruits séchés','فواكه مجففة','Dried Fruit',['fruit séché','فواكه مجففة']),
 sub('epices','epices','Épices','التوابل','Spices',['épice','épices','توابل','زعفران','cumin','curcuma']),
 sub('epices','herbes','Herbes aromatiques','أعشاب عطرية','Aromatic Herbs',['herbe','thym','romarin','زعتر','إكليل الجبل']),
 sub('cereales','couscous','Couscous','الكسكس','Couscous',['couscous','كسكس']),
 sub('cereales','cereales-legumineuses','Céréales & légumineuses','الحبوب والقطاني','Grains & Pulses',['céréale','lentille','pois chiche','حبوب','عدس','حمص']),
 sub('argan','huile-argan','Huile d’argan','زيت الأركان','Argan Oil',['argan','أركان']),
 sub('argan','soins-argan','Soins à l’argan','العناية بالأركان','Argan Care',['soin argan','cosmétique argan','تجميل الأركان']),
 sub('artisanat','artisanat-maison','Artisanat pour la maison','صناعة تقليدية للمنزل','Home Crafts',['artisanat','زربية','نسيج','فخار','خزف','poterie','tissage'])
];
export const getStoreSubcategories=(parent:string)=>STORE_SUBCATEGORIES.filter(x=>x.parent===parent);
const normal=(value:unknown)=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function matchesSubcategory(product:Product,subcatId:string):boolean{
 const rule=STORE_SUBCATEGORIES.find(x=>x.id===subcatId); if(!rule)return false;
 const tagged=(product as Product & {subcategory?:string;subCategory?:string}).subcategory ||
  (product as Product & {subcategory?:string;subCategory?:string}).subCategory;
 if(tagged)return tagged===subcatId;
 const searchable=normal([product.name?.fr,product.name?.ar,product.name?.en,product.description?.fr,product.description?.ar,product.description?.en].filter(Boolean).join(' '));
 return rule.terms.some(term=>searchable.includes(normal(term)));
}
