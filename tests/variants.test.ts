import assert from 'node:assert/strict';
import {
  validateVariantAttributes, getVariantAttributes, resolveVariant, variantKey,
  defaultSelection, missingAttributes, variantsFromText, variantsToText, startingPrice, describeSelection
} from '../src/shared/variants';

// 1 to 6 attributes, every kind supported.
const kinds = ['color', 'size', 'weight', 'length', 'width', 'dimensions'];
const six = kinds.map((kind, i) => ({ name: { fr: 'Attr ' + i }, kind, values: [{ label: 'A' }, { label: 'B', priceDelta: 5 }] }));
const ok6 = validateVariantAttributes(six);
assert.equal('attributes' in ok6 && ok6.attributes.length, 6, 'Six attributes accepted');
assert.equal('error' in validateVariantAttributes([...six, six[0]]), true, 'Seven attributes rejected');
assert.equal('error' in validateVariantAttributes([{ name: 'Couleur', values: [] }]), true, 'Attribute without values rejected');
assert.equal('error' in validateVariantAttributes([{ name: 'Couleur', values: ['Noir', 'noir'] }]), true, 'Duplicate values rejected');
assert.equal('error' in validateVariantAttributes([{ name: '', values: ['x'] }]), true, 'Unnamed attribute rejected');
assert.equal('error' in validateVariantAttributes([{ name: 'P', values: [{ label: 'x', priceDelta: 'abc' }] }]), true, 'Invalid price delta rejected');
const sanitized = validateVariantAttributes([{ name: 'Taille<script>', values: ['M'] }]);
assert.equal('attributes' in sanitized && sanitized.attributes[0].name.fr.includes('<'), false, 'HTML characters removed');
assert.equal('attributes' in validateVariantAttributes(undefined), true, 'Simple products are valid');

// Legacy sizes/colors still work.
const legacy = { price: 100, sizes: ['S', 'M'], colors: ['Noir'] };
assert.deepEqual(getVariantAttributes(legacy).map(a => a.id), ['size', 'color']);
assert.deepEqual(defaultSelection(legacy), { color: 'noir' }, 'Only single-value attributes are pre-selected');
assert.deepEqual(missingAttributes(legacy, defaultSelection(legacy)).map(a => a.id), ['size'], 'Customer must choose the size');

// Resolution and pricing.
const product = {
  price: 199.5,
  variantOptions: [
    { id: 'poids', kind: 'weight', name: { fr: 'Poids', ar: 'الوزن', en: 'Weight' }, values: [{ label: '1 kg' }, { label: '2 kg', priceDelta: 80 }] },
    { id: 'pack', kind: 'pack', name: 'Pack', values: [{ label: 'x1' }, { label: 'x3', priceDelta: 300.25 }, { label: 'x6', available: false }] }
  ]
};
const r = resolveVariant(product, { poids: '2-kg', pack: 'x3' });
assert.equal('unitPrice' in r && r.unitPrice, 579.75, 'Base + adjustments, computed in cents');
assert.equal('error' in resolveVariant(product, { poids: '2-kg' }), true, 'Missing attribute rejected');
assert.equal('error' in resolveVariant(product, { poids: '2-kg', pack: 'x6' }), true, 'Unavailable value rejected');
assert.equal('error' in resolveVariant(product, { poids: '2-kg', pack: 'x3', other: 'y' }), true, 'Unknown attribute rejected');
assert.equal('error' in resolveVariant(product, 'poids=2kg'), true, 'Malformed selection rejected');
assert.equal('error' in resolveVariant({ price: 10, variantOptions: [{ name: 'A', values: [{ label: 'neg', priceDelta: -20 }] }] }, { a: 'neg' }), true,
  'Final unit price must stay positive');
assert.equal(variantKey({ b: '2', a: '1' }), variantKey({ a: '1', b: '2' }), 'Variant key is order independent');
assert.equal(startingPrice(product), 199.5);
assert.equal(describeSelection(product, { poids: '2-kg', pack: 'x3' }, 'ar'), 'الوزن: 2 kg · Pack: x3');
const simple = resolveVariant({ price: 50 }, undefined);
assert.equal('unitPrice' in simple && simple.unitPrice, 50, 'Simple product resolves to its price');

// Excel text format round trip.
const parsed = variantsFromText('Couleur=Noir|Blanc;Longueur=1 m|2 m(+15,5)');
assert.equal('attributes' in parsed && parsed.attributes.length, 2);
if ('attributes' in parsed) {
  assert.equal(parsed.attributes[0].kind, 'color');
  assert.equal(parsed.attributes[1].kind, 'length');
  assert.equal(parsed.attributes[1].values[1].priceDelta, 15.5);
  assert.equal(variantsToText({ variantOptions: parsed.attributes }), 'Couleur=Noir|Blanc;Longueur=1 m|2 m(+15.5)');
}
assert.equal('error' in variantsFromText('Couleur='), true, 'Empty value list rejected');
console.log('Variant model: validation, legacy compatibility, pricing and Excel format passed');
