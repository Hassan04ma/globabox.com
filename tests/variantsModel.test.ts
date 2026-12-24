import { familyOfHex } from '../src/variants/families';
import assert from 'node:assert/strict';
import { BUILTIN_COLORS, COLOR_FAMILIES } from '../src/variants/colorLibrary';
import { BUILTIN_SIZES, sizeSeries } from '../src/variants/sizeLibrary';
import { BUILTIN_ATTRIBUTES, recommendedAttributes } from '../src/variants/attributeLibrary';
import { normName, type AdminVariant, type VariantConfig } from '../src/variants/types';
import { buildPublicVariants, cardView, combinations, effectivePrice, expandCards, initialSelection, makeSku, mediaFor, productForVariant, publishProblems, resolveByLabels, selectValue, valueState } from '../src/variants/model';
import { swatchStyle } from '../src/variants/swatch';
import { buildPageMeta } from '../src/seo';

// ---- Bibliothèques
assert.ok(BUILTIN_COLORS.length >= 300, 'at least 300 colours');
const REQUIRED = `Noir;Noir profond;Noir mat;Noir brillant;Anthracite;Gris clair;Gris foncé;Gris perle;Gris souris;Argenté;Graphite;Blanc;Blanc cassé;Blanc crème;Ivoire;Écru;Beige;Beige clair;Beige foncé;Beige sable;Champagne;Nude;Greige;Taupe;Lin;Vanille;Marron;Marron clair;Marron foncé;Chocolat;Chocolat noir;Café;Espresso;Camel;Cognac;Caramel;Noisette;Cappuccino;Terracotta;Acajou;Rouge;Rouge cerise;Bordeaux;Burgundy;Grenat;Rouge vin;Rose;Rose poudré;Rose pastel;Rose gold;Fuchsia;Framboise;Corail;Saumon;Vieux rose;Bleu;Bleu marine;Bleu ciel;Bleu roi;Bleu nuit;Bleu électrique;Bleu pétrole;Bleu pastel;Turquoise;Denim;Vert;Vert olive;Vert kaki;Vert militaire;Vert forêt;Vert émeraude;Vert sauge;Vert menthe;Vert bouteille;Jaune;Jaune moutarde;Jaune pastel;Orange;Orange brûlé;Violet;Lavande;Lilas;Mauve;Prune;Doré;Cuivré;Bronze;Multicolore;Bicolore;Tricolore;Imprimé léopard;Imprimé floral;Zèbre;Python;Carreaux;Rayures;Monogramme;Dégradé;Métallisé`.split(';');
for (const n of REQUIRED) assert.ok(BUILTIN_COLORS.some(c => c.name.fr === n), 'missing colour ' + n);
for (const k of ['fr', 'ar', 'en'] as const) assert.equal(new Set(BUILTIN_COLORS.map(c => normName(c.name[k]))).size, BUILTIN_COLORS.length, 'unique names ' + k);
assert.equal(new Set(BUILTIN_COLORS.map(c => c.id)).size, BUILTIN_COLORS.length);
for (const c of BUILTIN_COLORS) { assert.ok(c.hex.every(h => /^#[0-9A-F]{6}$/i.test(h)), c.id); assert.ok(COLOR_FAMILIES.some(f => f.id === c.family)); assert.ok(swatchStyle(c).background); }
const size = (group: string, label: string) => BUILTIN_SIZES.some(s => s.group === group && s.label.fr === label);
for (const s of ['XXXS', 'M', '10XL']) assert.ok(size('alpha', s)); for (const s of ['28', '80']) assert.ok(size('cloth-eu', s));
for (const s of ['15', '39', '39.5', '55']) assert.ok(size('shoes-eu', s), s);
for (const [g, s] of [['waist', 'W22'], ['waist', 'W60'], ['length', 'L26'], ['length', 'L40'], ['wl', 'W32 L34'], ['bags', 'Nano'], ['bags', 'Oversize'], ['bags', 'Taille unique'], ['volume', '100 ml'], ['weight-kg', '1 kg'], ['kids-months', '6 mois'], ['shoes-us', 'US 9.5'], ['shoes-cm', '24.5 cm']]) assert.ok(size(g, s), g + s);
assert.equal(new Set(BUILTIN_SIZES.map(s => s.id)).size, BUILTIN_SIZES.length, 'unique size ids');
assert.deepEqual(sizeSeries(36, 38, 0.5), [36, 36.5, 37, 37.5, 38]); assert.deepEqual(sizeSeries(5, 1, 1), []); assert.deepEqual(sizeSeries(1, 9e9, 1), []);
assert.equal(recommendedAttributes(BUILTIN_ATTRIBUTES, 'parfums').some(a => a.id === 'contenance'), true);
assert.ok(BUILTIN_ATTRIBUTES.length >= 25);

// ---- Prix
const pr = (x: any) => ({ price: null, compareAt: null, promoPrice: null, promoStart: null, promoEnd: null, ...x });
const now = Date.parse('2026-12-24T12:00:00Z');
assert.deepEqual(effectivePrice(pr({}), { price: 300, originalPrice: 400 }, now), { price: 300, originalPrice: 400, promo: false }, 'inherits parent');
assert.equal(effectivePrice(pr({ price: 350 }), { price: 300, originalPrice: 400 }, now).originalPrice, undefined, 'own price does not inherit the parent old price');
assert.equal(effectivePrice(pr({ price: 350, promoPrice: 299, promoStart: '2026-12-20T00:00:00Z', promoEnd: '2026-12-31T00:00:00Z' }), { price: 300 }, now).price, 299);
assert.equal(effectivePrice(pr({ price: 350, promoPrice: 299, promoEnd: '2026-12-01T00:00:00Z' }), { price: 300 }, now).price, 350, 'expired promotion ignored');
assert.equal(effectivePrice(pr({ price: 350, promoPrice: 299, promoStart: '2027-01-01T00:00:00Z' }), { price: 300 }, now).price, 350, 'future promotion ignored');

// ---- Produit 2 couleurs × 2 pointures, la combinaison Noir 39 épuisée, Beige 40 inexistante
const l = (s: string) => ({ fr: s, ar: s, en: s });
const config: VariantConfig = { mode: 'variants', cardMode: 'per_color', specs: [], shipping: {},
  axes: [{ attr: 'couleur', name: l('Couleur'), type: 'color', values: [{ id: 'noir', label: l('Noir'), hex: ['#000000'], family: 'noir' }, { id: 'beige', label: l('Beige'), hex: ['#D9C3A0'], family: 'beige' }, { id: 'rouge', label: l('Rouge'), hex: ['#D0121B'] }] },
    { attr: 'pointure', name: l('Pointure'), type: 'buttons', values: [{ id: 'eu-39', label: l('39') }, { id: 'eu-40', label: l('40') }] }],
  colors: [{ id: 'noir', images: [{ url: '/n1' }, { url: '/n2' }], videos: [] }, { id: 'beige', images: [], videos: [] }] };
assert.equal(combinations(config.axes).length, 6);
const mk = (id: string, options: any, extra: any = {}): AdminVariant => ({ id, sku: id.toUpperCase(), options, ...pr({}), cost: 99, stock: 5, reserved: 0, lowStock: 1, images: [], videos: [], forceOut: false, active: true, isDefault: false, position: 0, ...extra });
const variants = [mk('n39', { couleur: 'noir', pointure: 'eu-39' }, { stock: 2, reserved: 2 }), mk('n40', { couleur: 'noir', pointure: 'eu-40' }, { price: 450 }), mk('b39', { couleur: 'beige', pointure: 'eu-39' }), mk('r39', { couleur: 'rouge', pointure: 'eu-39' }, { active: false })];
const pv = buildPublicVariants(config, variants, { price: 400 }, now)!;
assert.ok(!JSON.stringify(pv).includes('cost') && !JSON.stringify(pv).includes('99'), 'cost never public');
assert.deepEqual(pv.axes[0].values.map(v => v.id), ['noir', 'beige'], 'hidden variant removes its colour');
assert.equal(pv.items.find(i => i.id === 'n39')!.available, false, 'fully reserved = unavailable');
assert.equal(valueState(pv, { couleur: 'noir' }, 'pointure', 'eu-39'), 'out'); assert.equal(valueState(pv, { couleur: 'noir' }, 'pointure', 'eu-40'), 'ok');
assert.equal(valueState(pv, { couleur: 'beige' }, 'pointure', 'eu-40'), 'none');
assert.deepEqual(selectValue(pv, { couleur: 'noir', pointure: 'eu-40' }, 'couleur', 'beige'), { couleur: 'beige', pointure: 'eu-39' }, 'the only size left is applied');
assert.deepEqual(initialSelection(pv, { variantId: 'n40' }), { couleur: 'noir', pointure: 'eu-40' });
assert.deepEqual(mediaFor(pv, 'beige').images, [], 'an empty gallery never shows another colour');
const product: any = { id: 'p', name: l('Chaussure'), description: l('d'), price: 400, image: '/n1', images: ['/n1'], additionalImages: [], category: 'chaussures', inStock: true, rating: 0, reviewsCount: 0, features: { fr: [], ar: [], en: [] }, variants: pv };
assert.equal(productForVariant(product, 'n40').price, 450); assert.equal(productForVariant(product, 'b39').image, '', 'no fallback on another colour');
assert.equal(resolveByLabels(pv, 'noir', '40')!.id, 'n40'); assert.equal(resolveByLabels(pv, 'Noir'), undefined, 'ambiguous size is not guessed');
assert.equal(expandCards([product]).length, 2); assert.equal(expandCards([{ ...product, variants: { ...pv, cardMode: 'single' } }]).length, 1);
assert.equal(cardView(product, 'noir').price, 450); assert.equal(cardView(product, 'beige').image, '');
const taken = new Set<string>(); assert.equal(makeSku('GB', config.axes, variants[0].options, taken), 'GB-NOIR-39'); assert.equal(makeSku('GB', config.axes, variants[0].options, taken), 'GB-NOIR-39-2');
assert.deepEqual(publishProblems(config, variants, { price: 0 }).map(p => p.code), ['missing_price', 'missing_photo']);

// ---- SEO : une URL canonique unique (parent), une offre et une URL partageable par variante
const meta: any = buildPageMeta({ language: 'fr', product });
assert.equal(meta.canonical, 'https://globabox.com/?product=p');
assert.equal(meta.jsonLd['@type'], 'ProductGroup'); assert.equal(meta.jsonLd.hasVariant.length, 3);
assert.equal(meta.jsonLd.hasVariant[1].offers.url, 'https://globabox.com/?product=p&variant=n40');
assert.equal(new Set(meta.jsonLd.hasVariant.map((v: any) => v.sku)).size, 3);
assert.equal((buildPageMeta({ language: 'fr', product: { ...product, variants: undefined } }).jsonLd as any)['@type'], 'Product');
// Famille proposée par la pipette.
for (const [hex, family] of [['#9A4B22', 'marron'], ['#000000', 'noir'], ['#FFFFFF', 'blanc'], ['#D9C3A0', 'beige'], ['#B3122E', 'rouge'], ['#1F8A3B', 'vert'], ['#1F5FBF', 'bleu'], ['#808080', 'gris'], ['#F29CB7', 'rose'], ['#6A2C91', 'violet']]) assert.equal(familyOfHex(hex), family, hex);
console.log(`variant model tests passed (${BUILTIN_COLORS.length} colours, ${BUILTIN_SIZES.length} sizes, ${BUILTIN_ATTRIBUTES.length} attributes)`);
