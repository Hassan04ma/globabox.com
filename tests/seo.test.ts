import assert from 'node:assert/strict';
import { buildPageMeta, CATEGORY_META } from '../src/seo';
import { STORE_DEPARTMENTS } from '../src/storefrontDepartments';

// Every storefront department has fashion-specific SEO text in the three languages (no camping/household leftovers).
for (const d of STORE_DEPARTMENTS) {
  const m = CATEGORY_META[d.id];
  assert.ok(m, 'SEO text for department ' + d.id);
  for (const l of ['fr', 'ar', 'en'] as const) assert.ok(m.description[l].length > 40 && m.name[l]);
}
const all = JSON.stringify(CATEGORY_META) + JSON.stringify(buildPageMeta({ language: 'fr' }));
assert.ok(!/camping|tente|randonn|réchaud|chasse|pêche|bivouac|maison/i.test(all), 'no outdated catalogue wording');

const home = buildPageMeta({ language: 'ar' });
assert.equal(home.canonical, 'https://globabox.com/'); assert.match(home.title, /GLOBABOX/); assert.equal(home.jsonLd, null);

const cat = buildPageMeta({ language: 'en', category: 'sacs' });
assert.equal(cat.canonical, 'https://globabox.com/?category=sacs'); assert.equal(cat.title, 'Bags | GLOBABOX Morocco');

const product: any = {
  id: 'sac-noir', name: { fr: 'Sac cabas noir', ar: 'صاك كحل', en: 'Black tote' }, price: 299,
  description: { fr: 'Grand sac cabas en simili cuir, deux anses, fermeture zippée et poche intérieure pour le quotidien.', ar: 'صاك', en: 'Tote' },
  features: { fr: [], ar: [], en: [] }, category: 'sacs', image: 'https://cdn.example/a.jpg', images: ['https://cdn.example/a.jpg', 'https://cdn.example/v.mp4'],
  additionalImages: ['/api/product-media/0f8fad5b-d9cb-469f-a165-70867728950e'], rating: 0, reviewsCount: 0, inStock: true, stockStatus: 'limited',
};
const pm = buildPageMeta({ language: 'fr', product, categoryName: 'Sacs' });
assert.equal(pm.canonical, 'https://globabox.com/?product=sac-noir'); assert.equal(pm.type, 'product');
assert.ok(pm.title.length <= 70 && pm.description.length <= 160);
assert.ok(pm.description.includes('299 DH'));
assert.ok(!/instantan|immédiat/i.test(pm.description), 'no unverified promise');
const ld: any = pm.jsonLd;
assert.equal(ld['@type'], 'Product'); assert.equal(ld.offers.price, '299.00'); assert.equal(ld.offers.priceCurrency, 'MAD');
assert.equal(ld.offers.availability, 'https://schema.org/LimitedAvailability');
assert.deepEqual(ld.image, ['https://cdn.example/a.jpg', 'https://globabox.com/api/product-media/0f8fad5b-d9cb-469f-a165-70867728950e'], 'videos excluded, relative images made absolute');
assert.equal(ld.aggregateRating, undefined, 'no rating without real reviews');
const reviewed: any = buildPageMeta({ language: 'fr', product: { ...product, rating: 4.6, reviewsCount: 3, inStock: false, stockStatus: 'out_of_stock' } }).jsonLd;
assert.deepEqual(reviewed.aggregateRating, { '@type': 'AggregateRating', ratingValue: '4.6', reviewCount: 3 });
assert.equal(reviewed.offers.availability, 'https://schema.org/OutOfStock');
assert.equal(buildPageMeta({ language: 'fr', product: { ...product, seoTitle: 'Titre SEO perso' } }).title, 'Titre SEO perso');
console.log('seo tests passed');
