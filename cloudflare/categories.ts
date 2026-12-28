/** Catégories de la boutique : valeurs du code + modifications enregistrées dans D1 (category_overrides). */
import { CATEGORIES } from '../src/data';
import { HIDDEN_LEGACY_CATEGORIES, registerCategories, STORE_DEPARTMENTS } from '../src/storefrontDepartments';
import { parseGender } from '../src/gender';
import { STORE_SUBCATEGORIES, type CustomSubcategory } from '../src/storefrontSubcategories';

export type CategoryRecord = {
  id: string;
  name: {fr:string;ar:string;en:string};
  image: string;
  description: {fr:string;ar:string;en:string};
  isActive: boolean;
  /** Catégorie créée par le marchand et montrée dans la boutique (les rayons d'origine le sont toujours). */
  storefront?: boolean;
  /** Sous-catégories ajoutées ou renommées dans l'administration. */
  subcategories?: CustomSubcategory[];
};
const CATEGORY_ID_RE = /^[a-z0-9][a-z0-9_-]{1,63}$/;
const MAX_CATEGORY_TEXT = 200;
const categoryText = (value: unknown, max = MAX_CATEGORY_TEXT) =>
  typeof value === 'string' ? value.trim().slice(0,max) : '';
const safeCategoryImage = (value: unknown) => {
  if (typeof value !== 'string' || value.length > 1500) return false;
  if (/^\/api\/product-media\/[a-f0-9-]{36}$/.test(value)) return true;
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password; }
  catch { return false; }
};
function parseSubcategories(list:any[], parent:string):CustomSubcategory[]|null {
  if (list.length>60) return null;
  const out:CustomSubcategory[]=[];
  for (const s of list) {
    const id=categoryText(s?.id,64), fr=categoryText(s?.name?.fr,80);
    if (!CATEGORY_ID_RE.test(id) || !fr || out.some(x=>x.id===id)) return null;
    // Un identifiant déjà utilisé sous une autre catégorie rendrait le classement ambigu.
    const builtin=STORE_SUBCATEGORIES.find(x=>x.id===id&&x.parent===parent), gender=builtin?.gender||parseGender(s?.gender);
    out.push({id,name:{fr,ar:categoryText(s.name?.ar,80)||fr,en:categoryText(s.name?.en,80)||fr},...(gender?{gender}:{}),isActive:s?.isActive!==false});
  }
  return out;
}
export function parseCategoryPayload(payload:any, fallback?:CategoryRecord):CategoryRecord|null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const id = categoryText(payload.id,64);
  const fr=categoryText(payload.name?.fr);
  const ar=categoryText(payload.name?.ar);
  const en=categoryText(payload.name?.en);
  const image=typeof payload.image==='string'?payload.image.trim():'';
  if (!CATEGORY_ID_RE.test(id) || !fr || !image || !safeCategoryImage(image)) return null;
  const description = {
    fr:categoryText(payload.description?.fr,500),
    ar:categoryText(payload.description?.ar,500),
    en:categoryText(payload.description?.en,500)
  };
  const subcategories = Array.isArray(payload.subcategories) ? parseSubcategories(payload.subcategories, id) : fallback?.subcategories;
  if (subcategories === null) return null;
  const storefront = !STORE_DEPARTMENTS.some(d=>d.id===id) && !HIDDEN_LEGACY_CATEGORIES.has(id) &&
    (typeof payload.storefront==='boolean'?payload.storefront:fallback?.storefront===true);
  return {...(storefront?{storefront:true}:{}),...(subcategories?.length?{subcategories}:{}),id,name:{fr,ar:ar||fr,en:en||fr},image,description,
    isActive:typeof payload.isActive==='boolean'?payload.isActive:(fallback?.isActive??true)};
}
export async function categoryList(db:D1Database, includeInactive=false):Promise<CategoryRecord[]> {
  // Overrides allow editing builtin categories without deleting their defaults.
  await db.prepare('CREATE TABLE IF NOT EXISTS category_overrides (id TEXT PRIMARY KEY, data_json TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
  const rows=await db.prepare('SELECT id,data_json,active FROM category_overrides').all<{id:string;data_json:string;active:number}>();
  const overrides=new Map<string,CategoryRecord>();
  for(const row of rows.results) {
    try { const parsed=JSON.parse(row.data_json) as CategoryRecord;
      overrides.set(row.id,{...parsed,isActive:row.active===1}); }
    catch { console.error('Invalid category override',row.id); }
  }
  const fromDefault:CategoryRecord[]=[...STORE_DEPARTMENTS, ...CATEGORIES.filter(cat=>!STORE_DEPARTMENTS.some(dept=>dept.id===cat.id))].map(cat=>({
    id:cat.id,name:cat.name,image:cat.image,
    description:cat.description||{fr:'',ar:'',en:''},isActive:true
  }));
  const all=fromDefault.map(cat=>overrides.get(cat.id)||cat);
  const ids=new Set(fromDefault.map(cat=>cat.id));
  for(const [id,cat] of overrides) if(!ids.has(id)) all.push(cat);
  registerCategories(all);
  // Historic camping departments remain available in the admin for data safety,
  // but are never accidentally made public by the new storefront.
  const mainIds=new Set(STORE_DEPARTMENTS.map(dept=>dept.id));
  return includeInactive?all:all.filter(cat=>cat.isActive && (mainIds.has(cat.id) || (cat.storefront===true && !HIDDEN_LEGACY_CATEGORIES.has(cat.id))));
}
