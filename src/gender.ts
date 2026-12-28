/**
 * Genre d'un produit : Homme ou Femme, enregistré dans la fiche (`gender`) et utilisé partout
 * (menus, recommandations, filtres, imports, connecteur ChatGPT, flux Google).
 *
 * Un produit sans genre enregistré n'est classé que par une information explicite : caractéristique « Genre »,
 * rayon, sous-catégorie ou mot « homme » / « femme » dans son nom ou ses mots-clés. Jamais par sa couleur ni par
 * sa description. Une information absente ou contradictoire laisse le produit « à vérifier ».
 */
import type { SpecValue } from './variants/types';

export type Gender = 'men' | 'women';
type Lang = 'fr' | 'ar' | 'en';
type L3 = Record<Lang, string>;
export const GENDERS: readonly Gender[] = ['men', 'women'];
export const GENDER_LABEL: Record<Gender, L3> = { men: { fr: 'Homme', ar: 'رجال', en: 'Men' }, women: { fr: 'Femme', ar: 'نساء', en: 'Women' } };
/** Suffixe accordé avec une rubrique : « Portefeuilles Homme », « محافظ رجالية », « Men’s wallets ». */
export const withGender = (name: string, gender: Gender, lang: Lang) =>
  lang === 'fr' ? `${name} ${GENDER_LABEL[gender].fr}` : lang === 'ar' ? `${name} ${gender === 'men' ? 'للرجال' : 'للنساء'}` : `${gender === 'men' ? 'Men’s' : 'Women’s'} ${name.toLowerCase()}`;
export const GENDER_ATTR = 'genre';
/** Même valeur que l'option « Genre » de la bibliothèque d'attributs. */
export const GENDER_SPEC: Record<Gender, L3> = { men: { fr: 'Homme', ar: 'رجال', en: 'Men' }, women: { fr: 'Femme', ar: 'نساء', en: 'Women' } };

const normal = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f\u064B-\u065F]/g, '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
const WORDS: Record<Gender, string[]> = {
  men: ['homme', 'hommes', 'men', 'mens', 'man', 'masculin', 'رجالي', 'رجاليه', 'رجالية', 'للرجال', 'رجال'],
  women: ['femme', 'femmes', 'women', 'womens', 'woman', 'ladies', 'feminin', 'نسائي', 'نساييه', 'نساءيه', 'نسائية', 'نسائيه', 'للنساء', 'نساء'],
};
for (const g of GENDERS) WORDS[g] = [...new Set(WORDS[g].map(normal))];

/** Valeur saisie ou importée (« Homme », « H », « women », « رجال »…) ; undefined si elle ne désigne pas un seul genre. */
export function parseGender(value: unknown): Gender | undefined {
  const v = normal(value);
  if (!v) return undefined;
  if (v === 'h' || v === 'm' || v === 'male') return 'men';
  if (v === 'f' || v === 'female') return 'women';
  return GENDERS.find(g => WORDS[g].includes(v));
}
/** Genre porté par l'identifiant d'une sous-catégorie (parfums-homme, sandales-femme…). */
export const genderOfId = (id?: string): Gender | undefined => /-(homme|hommes)$/.test(id || '') ? 'men' : /-(femme|femmes)$/.test(id || '') ? 'women' : undefined;

type Classifiable = { gender?: unknown; name?: Partial<L3>; tags?: unknown; category?: string; subcategory?: string; specs?: SpecValue[] };
const specGender = (specs?: SpecValue[]) => specs?.find(s => s?.attr === GENDER_ATTR)?.value?.fr;

/** Genre certain d'un produit, ou undefined (« à vérifier »). */
export function resolveGender(p: Classifiable | null | undefined): Gender | undefined {
  if (!p) return undefined;
  if (p.gender === 'men' || p.gender === 'women') return p.gender;
  const spec = specGender(p.specs);
  // Une caractéristique renseignée fait foi, y compris « Mixte » ou « Enfant » qui restent à vérifier.
  if (spec) return parseGender(spec);
  const found = new Set<Gender>();
  if (p.category === 'men' || p.category === 'women') found.add(p.category);
  const sub = genderOfId(p.subcategory); if (sub) found.add(sub);
  const words = new Set([p.name?.fr, p.name?.ar, p.name?.en, ...(Array.isArray(p.tags) ? p.tags : [])].flatMap(t => normal(t).split(' ')));
  for (const g of GENDERS) if (WORDS[g].some(w => words.has(w))) found.add(g);
  return found.size === 1 ? [...found][0] : undefined;
}

/** Caractéristique « Genre » alignée sur le genre de la fiche (filtre de la boutique, flux Google). */
export function syncGenderSpec(specs: SpecValue[], gender: Gender): SpecValue[] {
  const next: SpecValue = { attr: GENDER_ATTR, name: { fr: 'Genre', ar: 'الجنس', en: 'Gender' }, value: GENDER_SPEC[gender], filterable: true };
  return specs.some(s => s.attr === GENDER_ATTR) ? specs.map(s => s.attr === GENDER_ATTR ? { ...s, value: next.value } : s) : [...specs, next];
}
