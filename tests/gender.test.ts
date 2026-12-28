/** Genre Homme / Femme, adresses, menus, recommandations et carrousel (sans navigateur). */
import assert from 'node:assert/strict';
import { parseGender, resolveGender, syncGenderSpec, withGender } from '../src/gender';
import { alignSubcategory, getStoreSubcategories } from '../src/storefrontSubcategories';
import { matchesStoreDepartment, isPublicStoreCategory, registerCategories, STORE_DEPARTMENTS } from '../src/storefrontDepartments';
import { buildMenu, crumbsOf, parsePath, pathOf, rubrics } from '../src/navigation';
import { recommendProducts } from '../src/recommendations';
import { buildPageMeta, injectPageMeta } from '../src/seo';
import { slotOf, visibleFor } from '../src/components/ProductCarousel';
import { discountOf } from '../src/components/Price';
import { placeFor } from '../cloudflare/gender';
import { readFileSync } from 'node:fs';

const t = (fr: string) => ({ fr, ar: '', en: '' });
const product = (id: string, o: any = {}): any => ({ id, name: t(o.nom || id), price: 200, category: 'portefeuilles', description: t(''), features: { fr: [], ar: [], en: [] }, image: '', images: [], additionalImages: [], inStock: true, isActive: true, ...o });
const spec = (v: string, attr = 'genre') => ({ attr, name: t(attr), value: t(v) });

// ----- Classement -----
for (const [v, g] of [['Homme', 'men'], ['hommes', 'men'], ['H', 'men'], ['Women', 'women'], ['Femme', 'women'], ['نساء', 'women'], ['رجال', 'men'], ['Mixte', undefined], ['', undefined], [null, undefined]] as const) assert.equal(parseGender(v), g, String(v));
assert.equal(resolveGender(product('a', { nom: 'Montre homme acier' })), 'men');
assert.equal(resolveGender(product('a', { name: { fr: 'Montre', ar: 'ساعة رجالية', en: '' } })), 'men');
assert.equal(resolveGender(product('a', { name: { fr: 'Sac', ar: 'حقيبة يد نسائية', en: '' } })), 'women');
assert.equal(resolveGender(product('a', { specs: [spec('Femme')] })), 'women');
assert.equal(resolveGender(product('a', { gender: 'men', specs: [spec('Femme')] })), 'men', 'le genre enregistré prime');
assert.equal(resolveGender(product('a', { subcategory: 'parfums-homme' })), 'men');
for (const p of [{ nom: 'Portefeuille rose' }, { nom: 'Portefeuille noir', specs: [spec('Noir', 'couleur')] }, { nom: 'Montre homme et femme' }, { specs: [spec('Mixte')], nom: 'Sac femme' }, { nom: 'Portefeuille', description: t('Idéal pour homme') }, { nom: 'Parfum mandarine' }]) assert.equal(resolveGender(product('a', p)), undefined, 'ambigu : ' + JSON.stringify(p));
assert.deepEqual(syncGenderSpec([spec('Lacoste', 'marque') as any], 'men').map(s => [s.attr, s.value.fr]), [['marque', 'Lacoste'], ['genre', 'Homme']]);
assert.deepEqual(syncGenderSpec([spec('Femme') as any], 'men').map(s => s.value.fr), ['Homme']);

// ----- Sous-catégories compatibles -----
assert.deepEqual(getStoreSubcategories('parfums', 'men').map(s => s.id), ['parfums-homme']);
assert.equal(alignSubcategory('parfums', 'parfums-femme', 'men'), 'parfums-homme');
assert.equal(alignSubcategory('portefeuilles', 'porte-cartes', 'men'), 'porte-cartes');
assert.deepEqual(placeFor({ category: 'women', subcategory: 'sacs-femme' }, 'men'), { category: 'men', subcategory: 'sacs-homme' });
assert.deepEqual(placeFor({ category: 'portefeuilles', subcategory: 'porte-cartes' }, 'women'), { category: 'portefeuilles', subcategory: 'porte-cartes' });
assert.equal(matchesStoreDepartment(product('a', { gender: 'men' }), 'men'), true);
assert.equal(matchesStoreDepartment(product('a', { gender: 'men' }), 'women'), false);

// ----- Adresses -----
assert.equal(pathOf({ gender: 'men', category: 'portefeuilles' }, 'fr'), '/fr/homme/portefeuilles');
assert.equal(pathOf({ gender: 'women', category: 'accessoires-mode' }, 'ar'), '/ar/femme/accessoires');
assert.equal(pathOf({ gender: 'women', category: 'echarpes' }, 'en'), '/en/femme/foulards');
assert.equal(pathOf({ gender: 'men', category: 'accessoires-mode', subcategory: 'ceintures' }, 'fr'), '/fr/homme/ceintures');
assert.equal(pathOf({ category: 'men' }, 'fr'), '/fr/homme');
assert.equal(pathOf({ category: 'sacs' }, 'en'), '/?category=sacs', 'les anciennes adresses ne changent pas');
for (const lang of ['fr', 'ar', 'en'] as const) for (const gender of ['men', 'women'] as const) for (const r of rubrics()) {
  const back = parsePath(pathOf({ gender, category: r.category, subcategory: r.subcategory }, lang));
  assert.deepEqual([back?.language, back?.gender, back?.category, back?.subcategory], [lang, gender, r.category, r.subcategory]);
}
for (const bad of ['/fr/homme/inconnu', '/de/homme', '/homme', '/fr/homme/sacs/extra', '/api/products']) assert.equal(parsePath(bad), null, bad);

// ----- Menus : aucune rubrique vide, aucun mélange -----
const shop = [product('w1', { gender: 'women' }), product('w2', { gender: 'women', category: 'sacs' }), product('m1', { gender: 'men', subcategory: 'porte-cartes' }), product('x', {}), product('d', { gender: 'men', category: 'montres', isActive: false })];
const menu = buildMenu(shop, [], 'fr'), men = menu.genders.find(g => g.target.gender === 'men')!;
assert.deepEqual(men.children.map(c => c.href), ['/fr/homme/portefeuilles', '/fr/homme/porte-cartes']);
assert.deepEqual(menu.categories.find(c => c.target.category === 'portefeuilles')!.children.map(c => [c.label, c.count]), [['Portefeuilles Femme', 1], ['Portefeuilles Homme', 1], ['Voir tous les portefeuilles', 3]]);
assert.deepEqual(menu.categories.find(c => c.target.category === 'montres')!.children, [], 'un brouillon ne crée pas de rubrique');
assert.deepEqual(crumbsOf({ gender: 'men', category: 'portefeuilles' }, 'fr').map(c => c.label), ['Accueil', 'Homme', 'Portefeuilles Homme']);
assert.equal(withGender('Wallets', 'men', 'en'), 'Men’s wallets');

// ----- Catégories du marchand -----
const own = { id: 'casquettes', name: { fr: 'Casquettes', ar: 'قبعات', en: 'Caps' }, image: '/x.jpg' };
registerCategories([own]); assert.equal(isPublicStoreCategory('casquettes'), false, 'jamais publiée sans accord');
registerCategories([{ ...own, storefront: true, subcategories: [{ id: 'casquettes-homme', name: own.name, gender: 'men', isActive: true }] }]);
assert.equal(isPublicStoreCategory('casquettes'), true); assert.equal(parsePath('/fr/homme/casquettes')?.category, 'casquettes');
assert.deepEqual(getStoreSubcategories('casquettes', 'women'), []);
registerCategories([]); assert.equal(isPublicStoreCategory('casquettes'), false);

// ----- Recommandations -----
const base = product('base', { gender: 'women', subcategory: 'porte-cartes', specs: [spec('Coach', 'marque')] });
const all = [base, product('homme', { gender: 'men' }), product('inconnu'), product('brouillon', { gender: 'women', isActive: false }), product('meilleur', { gender: 'women', category: 'parfums', price: 900, bestSeller: true }), product('complement', { gender: 'women', category: 'sacs', price: 900 }),
  product('prix', { gender: 'women', category: 'parfums', price: 210 }), product('marque', { gender: 'women', category: 'sacs', price: 900, specs: [spec('Coach', 'marque')] }), product('epuise', { gender: 'women', inStock: false, stockStatus: 'out_of_stock' }), product('meme', { gender: 'women' }), product('meme-sous', { gender: 'women', subcategory: 'porte-cartes', price: 400 })];
assert.deepEqual(recommendProducts(base, [...all, all[9]]).map(p => p.id), ['meme-sous', 'meme', 'epuise', 'marque', 'prix', 'complement', 'meilleur']);
assert.equal(recommendProducts(base, Array.from({ length: 40 }, (_, i) => product('p' + i, { gender: 'women' }))).length, 20);
assert.deepEqual(recommendProducts(product('q'), all).map(p => p.id), ['inconnu'], 'genre inconnu : jamais mélangé');

// ----- Carrousel : chaque carte n'apparaît qu'une fois et les places visibles sont toujours remplies -----
assert.deepEqual([1440, 1024, 768, 390, 320].map(visibleFor), [5, 4, 3, 2, 2]);
for (const [count, visible] of [[6, 5], [5, 4], [3, 2], [20, 5]]) for (let pos = -count; pos < count * 2; pos += .25) {
  const slots = Array.from({ length: count }, (_, i) => slotOf(i, pos, count)).sort((a, b) => a - b);
  for (let s = 0; s < visible; s++) assert.ok(slots.some(x => x > s - 1 && x <= s) && slots.some(x => x >= s && x < s + 1), `trou à ${pos} (${count}/${visible})`);
  assert.equal(new Set(slots.map(x => x.toFixed(3))).size, count);
}

// ----- Prix -----
assert.equal(discountOf(150, 180), 17); assert.equal(discountOf(150, 150), 0); assert.equal(discountOf(150, 120), 0); assert.equal(discountOf(150, undefined), 0);

// ----- SEO -----
for (const lang of ['fr', 'ar', 'en'] as const) for (const gender of ['men', 'women'] as const) for (const d of STORE_DEPARTMENTS.filter(x => x.id !== 'men' && x.id !== 'women')) {
  const m = buildPageMeta({ language: lang, gender, category: d.id });
  assert.equal(m.canonical, 'https://globabox.com' + pathOf({ gender, category: d.id }, lang)); assert.equal(m.alternates?.length, 4); assert.ok(m.description.length > 60 && m.description.length <= 160, m.description); assert.ok(m.breadcrumb && !m.noindex);
}
const html = injectPageMeta(readFileSync('index.html', 'utf8'), buildPageMeta({ language: 'ar', gender: 'men', category: 'portefeuilles', empty: true }), 'ar');
assert.match(html, /<html lang="ar" dir="rtl">/); assert.match(html, /<link rel="canonical" href="https:\/\/globabox\.com\/ar\/homme\/portefeuilles" \/>/); assert.match(html, /name="robots" content="noindex, follow"/);
assert.equal(html.match(/hreflang=/g)!.length, 4); assert.equal(html.match(/<title>/g)!.length, 1); assert.match(html, /BreadcrumbList/);
console.log('gender tests passed');
