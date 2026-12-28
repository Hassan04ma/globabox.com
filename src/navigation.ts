/**
 * Navigation Homme / Femme : rubriques, adresses propres (/fr/homme/portefeuilles) et menus.
 * Les anciennes adresses (/?category=…, /?product=…) restent valables et inchangées.
 */
import type { Language, Product } from './types';
import { GENDER_LABEL, resolveGender, withGender, type Gender } from './gender';
import { customDepartments, departmentLabel, isPublicStoreCategory, matchesStoreDepartment, type ManagedCategory } from './storefrontDepartments';
import { findSubcategory, matchesSubcategory } from './storefrontSubcategories';

type L3 = Record<Language, string>;
export const LANGUAGES: readonly Language[] = ['fr', 'ar', 'en'];
export interface Rubric { slug: string; category: string; subcategory?: string; name?: L3 }
/** Ordre des menus. Porte-cartes et ceintures sont des sous-catégories présentées comme des rubriques. */
const RUBRICS: Rubric[] = [
  { slug: 'sacs', category: 'sacs' }, { slug: 'portefeuilles', category: 'portefeuilles' },
  { slug: 'porte-cartes', category: 'portefeuilles', subcategory: 'porte-cartes' },
  { slug: 'montres', category: 'montres' }, { slug: 'bracelets', category: 'bracelets' }, { slug: 'lunettes', category: 'lunettes' },
  { slug: 'chaussures', category: 'chaussures' }, { slug: 'sandales', category: 'sandales' },
  { slug: 'foulards', category: 'echarpes' },
  { slug: 'ceintures', category: 'accessoires-mode', subcategory: 'ceintures' },
  { slug: 'bijoux', category: 'bijoux' }, { slug: 'parfums', category: 'parfums' }, { slug: 'accessoires', category: 'accessoires-mode' },
];
export const rubrics = (): Rubric[] => [...RUBRICS, ...customDepartments().filter(c => !RUBRICS.some(r => r.slug === c.id)).map(c => ({ slug: c.id, category: c.id }))];
export const rubricName = (r: Rubric, lang: Language, categories: ManagedCategory[] = []) =>
  r.subcategory ? findSubcategory(r.category, r.subcategory)?.name[lang] || r.slug : departmentLabel(r.category, categories.find(c => c.id === r.category)?.name, lang);
export const inRubric = (p: Product, r: Pick<Rubric, 'category' | 'subcategory'>) => matchesStoreDepartment(p, r.category) && (!r.subcategory || matchesSubcategory(p, r.subcategory));

// ---------- Adresses ----------
export interface Target { gender?: Gender; category?: string; subcategory?: string }
export interface Route extends Target { language: Language; slug?: string }
const GENDER_SLUG: Record<Gender, string> = { men: 'homme', women: 'femme' };

/** Lit /fr, /fr/homme, /fr/homme/portefeuilles. null : adresse étrangère à ce plan (dont une rubrique inconnue). */
export function parsePath(pathname: string): Route | null {
  const m = pathname.toLowerCase().match(/^\/(fr|ar|en)(?:\/(homme|femme))?(?:\/([a-z0-9_-]+))?\/?$/);
  if (!m) return null;
  const language = m[1] as Language, gender: Gender | undefined = m[2] === 'homme' ? 'men' : m[2] === 'femme' ? 'women' : undefined;
  if (!m[3]) return { language, gender };
  const r = rubrics().find(x => x.slug === m[3]);
  return r ? { language, gender, slug: r.slug, category: r.category, subcategory: r.subcategory } : null;
}
/** Adresse d'une sélection. Sans genre, l'adresse historique est conservée. */
export function pathOf({ gender, category, subcategory }: Target, language: Language): string {
  if (category === 'women' || category === 'men') { gender = category; category = undefined; }
  if (gender) {
    const all = rubrics(), exact = subcategory ? all.find(r => r.category === category && r.subcategory === subcategory) : undefined;
    const r = exact || all.find(x => x.category === category && !x.subcategory);
    const base = `/${language}/${GENDER_SLUG[gender]}`;
    return !category ? base : r ? `${base}/${r.slug}${subcategory && !exact ? `?subcategory=${encodeURIComponent(subcategory)}` : ''}` : `${base}?category=${encodeURIComponent(category)}`;
  }
  return category ? `/?category=${encodeURIComponent(category)}${subcategory ? `&subcategory=${encodeURIComponent(subcategory)}` : ''}` : '/';
}

// ---------- Libellés ----------
export function targetLabel(t: Target, lang: Language, categories: ManagedCategory[] = []): string {
  if (!t.category) return t.gender ? GENDER_LABEL[t.gender][lang] : '';
  if (t.category === 'women' || t.category === 'men') return GENDER_LABEL[t.category][lang];
  const sub = findSubcategory(t.category, t.subcategory);
  const name = sub?.name[lang] || departmentLabel(t.category, categories.find(c => c.id === t.category)?.name, lang);
  // « Parfums Homme » porte déjà son genre.
  return t.gender && !sub?.gender ? withGender(name, t.gender, lang) : name;
}

// ---------- Menus ----------
export interface MenuLink { key: string; label: string; href: string; target: Target; count: number }
export interface MenuEntry extends MenuLink { children: MenuLink[] }
export interface StoreMenu { genders: MenuEntry[]; categories: MenuEntry[] }
export const publishedProducts = <T extends Product>(products: T[]) => products.filter(p => p.isActive !== false && (p.isActive as unknown) !== 'FALSE' && isPublicStoreCategory(p.category));

const TOP = ['sacs', 'portefeuilles', 'chaussures', 'sandales', 'foulards', 'lunettes', 'montres', 'bracelets', 'bijoux', 'parfums', 'accessoires'];
const FEMININE = ['chaussures', 'sandales', 'lunettes', 'montres'];
/** Menus calculés sur le catalogue réel : une rubrique sans produit n'est jamais proposée sous Homme ou Femme. */
export function buildMenu(products: Product[], categories: ManagedCategory[], lang: Language): StoreMenu {
  const live = publishedProducts(products).map(p => ({ p, g: resolveGender(p) })), off = (id: string) => categories.find(c => c.id === id)?.isActive === false;
  const all = rubrics().filter(r => !off(r.category));
  const link = (target: Target, label: string): MenuLink => ({ key: `${target.gender || 'tous'}-${target.category || ''}-${target.subcategory || ''}`, label, href: pathOf(target, lang), target,
    count: live.filter(({ p, g }) => (!target.gender || g === target.gender) && (!target.category || inRubric(p, { category: target.category, subcategory: target.subcategory }))).length });
  const genders = (['women', 'men'] as Gender[]).map(gender => ({ ...link({ gender }, GENDER_LABEL[gender][lang]),
    children: all.map(r => link({ gender, category: r.category, subcategory: r.subcategory }, rubricName(r, lang, categories))).filter(x => x.count > 0) }));
  const place = (r: Rubric) => TOP.includes(r.slug) ? TOP.indexOf(r.slug) : TOP.length;
  const top = all.filter(r => !r.subcategory).sort((a, b) => place(a) - place(b));
  const entries = top.map(r => {
    const name = rubricName(r, lang, categories), base = link({ category: r.category }, name);
    const split = (['women', 'men'] as Gender[]).map(gender => link({ gender, category: r.category }, withGender(name, gender, lang))).filter(x => x.count > 0);
    const everything = { ...base, label: { fr: `Voir ${FEMININE.includes(r.slug) ? 'toutes les' : 'tous les'} ${name.toLowerCase()}`, ar: `عرض الكل: ${name}`, en: `View all ${name.toLowerCase()}` }[lang] };
    return { ...base, children: split.length ? [...split, everything] : [] };
  });
return { genders, categories: entries };
}

/** Fil d'Ariane d'une sélection ou d'un produit (Accueil compris, sans la page courante pour un produit). */
export function crumbsOf(t: Target, lang: Language, categories: ManagedCategory[] = []): Array<{ label: string; href: string; target: Target }> {
  const out: Array<{ label: string; href: string; target: Target }> = [], add = (target: Target, label = targetLabel(target, lang, categories)) => out.push({ label, href: pathOf(target, lang), target });
  add({}, { fr: 'Accueil', ar: 'الرئيسية', en: 'Home' }[lang]);
  const gender = t.category === 'women' || t.category === 'men' ? t.category : t.gender, category = t.category === 'women' || t.category === 'men' ? undefined : t.category;
  if (gender) add({ gender });
  if (category) add({ gender, category });
  if (category && t.subcategory && findSubcategory(category, t.subcategory)) add({ gender, category, subcategory: t.subcategory });
  return out;
}
