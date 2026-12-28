import type { Language, Product } from './types';
import { genderOfId, type Gender } from './gender';

export interface StoreSubcategory {
  id: string;
  parent: string;
  name: Record<Language,string>;
  terms: string[];
  /** Réservée à un genre ; absente = compatible Homme et Femme. */
  gender?: Gender;
}
/** Sous-catégorie ajoutée ou modifiée dans l'administration (enregistrée avec sa catégorie). */
export interface CustomSubcategory { id: string; name: Record<Language,string>; gender?: Gender; isActive?: boolean }
const sub=(parent:string,id:string,fr:string,ar:string,en:string,terms:string[]):StoreSubcategory=>({parent,id,name:{fr,ar,en},terms,...(genderOfId(id)?{gender:genderOfId(id)}:{})});

export const STORE_SUBCATEGORIES:StoreSubcategory[] = [
 sub('women','sacs-femme','Sacs à main','حقائب اليد','Handbags',['handbag','sac à main','حقيبة يد']),
 sub('women','chaussures-femme','Chaussures femme','أحذية نسائية','Women’s Shoes',['chaussures femme','women shoes','أحذية نسائية']),
 sub('women','sandales-femme','Sandales femme','صنادل نسائية','Women’s Sandals',['sandales femme','women sandals','صندل نسائي']),
 sub('women','foulards-femme','Foulards & châles','أوشحة وشالات','Scarves & Shawls',['foulard','châle','shawl','scarf','كاشكول','شال']),
 sub('women','accessoires-femme','Accessoires femme','إكسسوارات نسائية','Women’s Accessories',['accessoire femme','bijou','lunettes','إكسسوار نسائي']),
 sub('men','sacs-homme','Sacs homme','حقائب رجالية','Men’s Bags',['sac homme','men bag','حقيبة رجالية']),
 sub('men','chaussures-homme','Chaussures homme','أحذية رجالية','Men’s Shoes',['chaussures homme','men shoes','أحذية رجالية']),
 sub('men','sandales-homme','Sandales homme','صنادل رجالية','Men’s Sandals',['sandales homme','men sandals','صندل رجالي']),
 sub('men','echarpes-homme','Écharpes & cache-cols','أوشحة وكاشكولات رجالية','Men’s Scarves',['écharpe','cache-col','scarf','كاشكول','وشاح']),
 sub('men','accessoires-homme','Accessoires homme','إكسسوارات رجالية','Men’s Accessories',['ceinture','portefeuille','montre','accessoire homme','حزام','محفظة']),
 sub('sacs','sacs-main','Sacs à main','حقائب اليد','Handbags',['sac à main','handbag','حقيبة يد']),
 sub('sacs','sacs-bandouliere','Sacs bandoulière','حقائب كتف','Crossbody Bags',['bandoulière','crossbody','حقيبة كتف']),
 sub('sacs','sacs-dos','Sacs à dos','حقائب ظهر','Backpacks',['sac à dos','backpack','حقيبة ظهر']),
 sub('sacs','sacs-homme','Sacs homme','حقائب رجالية','Men’s Bags',['sac homme','men bag','حقيبة رجالية']),
 sub('chaussures','baskets','Baskets & sneakers','أحذية رياضية','Sneakers',['basket','sneaker','حذاء رياضي']),
 sub('chaussures','chaussures-ville','Chaussures de ville','أحذية رسمية','Dress Shoes',['chaussure ville','dress shoes','أحذية رسمية']),
 sub('chaussures','chaussures-confort','Chaussures confort','أحذية مريحة','Comfort Shoes',['confort','comfort shoes','أحذية مريحة']),
 sub('sandales','sandales-femme','Sandales femme','صنادل نسائية','Women’s Sandals',['sandales femme','women sandals','صندل نسائي']),
 sub('sandales','sandales-homme','Sandales homme','صنادل رجالية','Men’s Sandals',['sandales homme','men sandals','صندل رجالي']),
 sub('echarpes','foulards','Foulards','فولارات','Foulards',['foulard','وشاح نسائي']),
 sub('echarpes','chales','Châles & étoles','شالات','Shawls',['châle','étoles','shawl','شال']),
 sub('echarpes','cachecols','Cache-cols','كاشكولات','Neck Warmers',['cache-col','cachecol','كاشكول']),
 sub('accessoires-mode','lunettes','Lunettes','نظارات','Eyewear',['lunettes','sunglasses','نظارات']),
 sub('accessoires-mode','bijoux','Bijoux & montres','مجوهرات وساعات','Jewelry & Watches',['bijou','montre','jewelry','ساعة','مجوهرات']),
 sub('accessoires-mode','ceintures','Ceintures','أحزمة','Belts',['ceinture','belt','حزام']),
 sub('portefeuilles','portefeuilles','Portefeuilles','محافظ','Wallets',['portefeuille','wallet','محفظة']),
 sub('portefeuilles','porte-cartes','Porte-cartes','حافظات البطاقات','Card Holders',['porte-cartes','card holder','حافظة بطاقات']),
 // Parfums: exactly two subcategories (no unisex, no gift sets).
 sub('parfums','parfums-homme','Parfums Homme','عطور رجالية','Men’s Fragrances',['parfum homme','pour homme','eau de toilette homme','for men','عطر رجالي','عطور رجالية']),
 sub('parfums','parfums-femme','Parfums Femme','عطور نسائية','Women’s Fragrances',['parfum femme','pour femme','eau de parfum femme','for women','for her','عطر نسائي','عطور نسائية'])
];

/** Réglages de l'administration, par catégorie ; remplis par registerCategories (storefrontDepartments.ts). */
let custom=new Map<string,CustomSubcategory[]>();
export const registerSubcategories=(all:Map<string,CustomSubcategory[]>)=>{custom=all;};
const merged=(parent:string):Array<StoreSubcategory&{isActive?:boolean}>=>{
 const own=custom.get(parent)||[],base=STORE_SUBCATEGORIES.filter(x=>x.parent===parent);
 return [...base.map(b=>{const o=own.find(x=>x.id===b.id);return o?{...b,name:o.name,isActive:o.isActive}:b;}),
  ...own.filter(o=>!base.some(b=>b.id===o.id)).map(o=>({id:o.id,parent,name:o.name,terms:[],...(o.gender?{gender:o.gender}:{}),isActive:o.isActive}))];
};
/** Sous-catégories proposées, limitées à celles compatibles avec un genre s'il est indiqué. */
export const getStoreSubcategories=(parent:string,gender?:Gender):StoreSubcategory[]=>merged(parent).filter(x=>x.isActive!==false&&(!gender||!x.gender||x.gender===gender));
export const allSubcategories=(parent:string)=>merged(parent);
export const findSubcategory=(parent:string,id?:string)=>id?merged(parent).find(x=>x.id===id):undefined;
/** Garde la sous-catégorie si elle convient au genre, prend son équivalent (parfums-femme → parfums-homme) ou la retire. */
export function alignSubcategory(parent:string,id:string|undefined,gender:Gender|undefined):string|undefined{
 const sub=findSubcategory(parent,id);
 if(!id||!gender||!sub?.gender||sub.gender===gender)return id||undefined;
 const twin=id.replace(/-(homme|femme)$/,gender==='men'?'-homme':'-femme');
 return twin!==id&&findSubcategory(parent,twin)?twin:undefined;
}
const normal=(value:unknown)=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function matchesSubcategory(product:Product,subcatId:string):boolean {
 const rule=STORE_SUBCATEGORIES.find(x=>x.id===subcatId);
 const tagged=(product as Product & {subcategory?:string;subCategory?:string}).subcategory ||
   (product as Product & {subcategory?:string;subCategory?:string}).subCategory;
 if(tagged)return tagged===subcatId;
 if(!rule)return false;
 const searchable=normal([product.name?.fr,product.name?.ar,product.name?.en,product.description?.fr,product.description?.ar,product.description?.en].filter(Boolean).join(' '));
 return rule.terms.some(t=>searchable.includes(normal(t)));
}
