import assert from 'node:assert/strict';
import { cityLabel, isListedCity, latinDigits, moroccanPhone } from '../src/checkoutForm';
import { discountOf, formatMoney } from '../src/components/Price';
import { MOROCCAN_CITIES } from '../src/data';

for (const ok of ['0612345678', '06 12 34 56 78', '06.12.34.56.78', '+212612345678', '+212 (0)6 12 34 56 78', '00212612345678', '212612345678', '612345678', '٠٦١٢٣٤٥٦٧٨'])
  assert.equal(moroccanPhone(ok), '0612345678', ok);
for (const bad of ['', '061234567', '06123456789', '0412345678', 'abc', '+33612345678']) assert.equal(moroccanPhone(bad), null, bad);
assert.equal(latinDigits('۰۶'), '06');
for (const city of MOROCCAN_CITIES) assert.notEqual(cityLabel(city, 'ar'), city, `${city} has an Arabic label`);
assert.ok(isListedCity('Agadir') && !isListedCity('Tiznit'));

// A previous price or a discount only exists for a real promotion.
assert.equal(discountOf(299, 399), 25);
for (const none of [undefined, null, 0, 299, 250]) assert.equal(discountOf(299, none), 0);
assert.equal(formatMoney(1299, 'fr'), '1\u00a0299\u00a0DH');
assert.equal(formatMoney(35, 'ar'), '35\u00a0درهم');
console.log('Checkout form and price rules: ok');
