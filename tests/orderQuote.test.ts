import assert from 'node:assert/strict';
import { quoteOrder } from '../cloudflare/orderQuote';

const product = {
  id: 'p1', name: {fr:'Produit test'}, price: 465, image: 'https://example.com/p.jpg',
  inStock: true, isActive: true
};
const order = {
  fullName: 'Client Test', phoneNumber: '0612345678', city: 'Agadir',
  deliveryAddress: 'Rue 10 Quartier Test', notes: '',
  items: [{productId:'p1', productName:'fake name', price:1, quantity:1}],
  subtotal:465, shippingCost:35, total:500
};
const ok = quoteOrder(order,[product]);
assert.equal(ok.ok,true);
if (ok.ok) {
  assert.equal(ok.order.items[0].price,465);
  assert.equal(ok.order.items[0].productName,'Produit test');
  assert.equal(ok.order.total,500);
  assert.equal(ok.order.shippingCost,35);
}
const free = quoteOrder({...order,items:[{...order.items[0],quantity:2}],subtotal:930,shippingCost:0,total:930},[product]);
assert.equal(free.ok,true);
if (free.ok) assert.equal(free.order.freeShipping,true);
assert.equal(quoteOrder({...order,total:1},[product]).ok,false);
assert.equal(quoteOrder({...order,items:[{...order.items[0],quantity:0}]},[product]).ok,false);
assert.equal(quoteOrder({...order,items:[{...order.items[0],productId:'missing'}]},[product]).ok,false);
assert.equal(quoteOrder({...order,phoneNumber:'1234'},[product]).ok,false);
assert.equal(quoteOrder(order,[{...product,isActive:false}]).ok,false);
assert.equal(quoteOrder(order,[{...product,inStock:false}]).ok,false);
// Boundary of free delivery: exactly 500 MAD must have zero shipping.
const thresholdProduct = {...product, id:'p500', price:500};
const exactThreshold = quoteOrder({
  ...order,
  items:[{productId:'p500', quantity:1}],
  subtotal:500, shippingCost:0, total:500
}, [thresholdProduct]);
assert.equal(exactThreshold.ok, true);
if (exactThreshold.ok) assert.equal(exactThreshold.order.shippingCost, 0);

// A browser cannot force a 35 MAD delivery fee when delivery should be free.
assert.equal(quoteOrder({
  ...order,
  items:[{productId:'p500', quantity:1}],
  subtotal:500, shippingCost:35, total:535
}, [thresholdProduct]).ok, false);

// Server must not accept a product marked out of stock, even if active.
assert.equal(quoteOrder(order,[{...product,stockStatus:'out_of_stock'}]).ok,false);
console.log('COD quote validation: 11 cases passed');

// Owner-confirmed delivery policy: < 500 DH -> 35 DH, >= 500 DH -> free.
import { shippingFeeFor, FREE_SHIPPING_THRESHOLD_MAD, SHIPPING_FEE_MAD } from '../src/shared/shipping';
assert.equal(FREE_SHIPPING_THRESHOLD_MAD, 500);
assert.equal(SHIPPING_FEE_MAD, 35);
assert.equal(shippingFeeFor(499), 35, '499 DH pays delivery');
assert.equal(shippingFeeFor(499.99), 35, '499.99 DH pays delivery');
assert.equal(shippingFeeFor(500), 0, '500 DH is free');
assert.equal(shippingFeeFor(1200), 0, 'Above 500 DH is free');
assert.equal(shippingFeeFor(1), 35, 'Small orders pay delivery');
const p499 = {...product, id:'p499', price:499};
const q499 = quoteOrder({...order, items:[{productId:'p499',quantity:1}], subtotal:499, shippingCost:35, total:534},[p499]);
assert.equal(q499.ok, true);
if (q499.ok) { assert.equal(q499.order.shippingCost, 35); assert.equal(q499.order.total, 534); }
assert.equal(quoteOrder({...order, items:[{productId:'p499',quantity:1}], subtotal:499, shippingCost:0, total:499},[p499]).ok, false,
  'Browser cannot claim free delivery under 500 DH');
// City list enforcement (when the Worker passes the list).
import { canonicalCity } from '../cloudflare/orderQuote';
assert.equal(canonicalCity('  MEKNES ', ['Meknès','Agadir']), 'Meknès');
assert.equal(canonicalCity('Paris', ['Meknès','Agadir']), null);
assert.equal(quoteOrder({...order, city:'Paris'},[product],{allowedCities:['Agadir']}).ok, false);
console.log('Delivery policy and city validation: boundaries 499 / 499.99 / 500 passed');
