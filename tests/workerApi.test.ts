import assert from 'node:assert/strict';
import worker from '../cloudflare/worker';
import {validateTrackingConfig,DEFAULT_TRACKING_CONFIG} from '../src/trackingConfig';
import {validateStorefrontSettings,DEFAULT_STOREFRONT_SETTINGS} from '../src/storefrontSettings';
import {matchesStoreDepartment,isPublicStoreCategory,HOME_CATEGORY_IDS,departmentLabel} from '../src/storefrontDepartments';
import {getStoreSubcategories} from '../src/storefrontSubcategories';

const savedOrders: any[] = [];
const savedProducts: any[] = [];
let savedTrackingConfig:string|null=null;
const db = {
  prepare(sql: string) {
    const execute = (...params: unknown[]) => ({
      async first() {
        if(sql.includes('FROM store_settings'))return savedTrackingConfig?{data_json:savedTrackingConfig}:null;
        if (sql.includes("UPPER(json_extract(data_json, '$.reference'))")) {
          const matched=savedOrders.find(o=>o.reference?.toUpperCase()===params[0]);
          return matched ? {data_json:JSON.stringify(matched)} : null;
        }
        if (sql.includes('FROM orders WHERE id=?')) {
          const matched=savedOrders.find(o=>o.id===params[0]);
          return matched ? {data_json:JSON.stringify(matched)} : null;
        }
        if (sql.includes('FROM products WHERE id=?')) {
          const matched=savedProducts.find(p=>p.id===params[0]);
          return matched ? {id:matched.id,data_json:JSON.stringify(matched),active:matched.isActive===true?1:0} : null;
        }
        return null;
      },
      async all() {
        if (sql.includes('FROM category_overrides') || sql.includes('FROM inventory_items')) return { results: [] };
        if (sql.includes('FROM products')) return { results: savedProducts.map(product => ({id:product.id,active:product.isActive===true?1:0,data_json:JSON.stringify(product)})) };
        if (sql.includes('FROM orders')) return { results: savedOrders.filter(order => !order.adminDeletedAt).map(order => ({data_json: JSON.stringify(order)})) };
        throw new Error('Unexpected all(): ' + sql);
      },
      async run() {
        if (/^CREATE (TABLE|INDEX|UNIQUE INDEX) IF NOT EXISTS (?!store_settings|category_overrides)/.test(sql)) return {success:true,meta:{changes:0}};
        if(sql.startsWith('CREATE TABLE IF NOT EXISTS store_settings'))return {success:true,meta:{changes:0}};
        if(sql.startsWith('INSERT INTO store_settings')){savedTrackingConfig=String(params[0]);return {success:true,meta:{changes:1}};}
        if (sql.startsWith('CREATE TABLE IF NOT EXISTS category_overrides')) return {success:true,meta:{changes:0}};
        if (sql.startsWith('DELETE FROM orders')) {
          const i=savedOrders.findIndex(o=>o.id===params[0]);
          if(i>=0)savedOrders.splice(i,1);
          return {success:true,meta:{changes:i>=0?1:0}};
        }
        if (sql.startsWith('UPDATE orders SET data_json=')) {
          const i=savedOrders.findIndex(o=>o.id===params[1]);
          if(i>=0)savedOrders[i]=JSON.parse(params[0] as string);
          return {success:true,meta:{changes:i>=0?1:0}};
        }
        if(sql.startsWith('UPDATE orders SET status=')){
          const i=savedOrders.findIndex(o=>o.id===params[2]);
          if(i>=0)savedOrders[i]=JSON.parse(params[1] as string);
          return {success:true,meta:{changes:i>=0?1:0}};
        }
        if (sql.startsWith('UPDATE products SET active=0,data_json=?')) {
          const i=savedProducts.findIndex(p=>p.id===params[1]);
          if(i>=0)savedProducts[i]=JSON.parse(params[0] as string);
          return {success:true,meta:{changes:i>=0?1:0}};
        }
        if (sql.startsWith('INSERT INTO products')) {
          const product=JSON.parse(params[8] as string);
          const i=savedProducts.findIndex(p=>p.id===product.id);
          if(i>=0)savedProducts[i]=product; else savedProducts.push(product);
          return {success:true,meta:{changes:1}};
        }
        if (sql.startsWith('INSERT INTO orders')) {
          savedOrders.push(JSON.parse(params[3] as string));
          return { success: true, meta: { changes: 1 } };
        }
        throw new Error('Unexpected run(): ' + sql);
      }
    });
    return { ...execute(), bind: (...params: unknown[]) => execute(...params) };
  },
  async batch(statements: any[]) { const out = []; for (const s of statements) out.push(await s.run()); return out; }
} as any;
const env = {
  ADMIN_RATE_LIMITER: {limit: async () => ({success:true})},
  CHECKOUT_RATE_LIMITER: {limit: async () => ({success:true})},
  STORE_DEMO_CATALOG: 'true',
  DB: db,
  STORE_ACCEPTING_ORDERS: 'true',
  ASSETS: { fetch: async () => new Response('assets') },
} as any;

const request = (path: string, init?: RequestInit) =>
  worker.fetch(new Request('https://preview.example.test' + path, init), env);

const publishedCatalogWhenUnconfigured = await worker.fetch(
  new Request('https://preview.example.test/api/products'),
  {...env, STORE_DEMO_CATALOG: undefined}
);
assert.equal(publishedCatalogWhenUnconfigured.status,200);
assert.deepEqual(await publishedCatalogWhenUnconfigured.json(), [],
  'Unverified bundled samples must never appear in the real store');

const forbiddenOrders = await request('/api/orders');
assert.equal(forbiddenOrders.status, 401, 'Unidentified customers cannot list orders');
assert.equal((await request('/api/admin/products')).status, 401, 'Admin catalog is private');
assert.equal((await request('/api/admin/categories')).status, 401, 'Category editing is private');
assert.equal((await request('/api/admin/categories', {
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({id:'unsafe-change',name:{fr:'Unauthorized'},image:'https://example.test/image.jpg'})
})).status, 401, 'Public visitors cannot create a category');
const publicCategories=await request('/api/categories');
assert.equal(publicCategories.status,200,'Public category list is readable');
const publicCategoryItems=await publicCategories.json() as any[];
assert.equal(publicCategoryItems.length,13,'Fashion storefront shows thirteen active main departments');
assert.deepEqual(publicCategoryItems.map(c=>c.id),['women','men','sacs','chaussures','sandales','echarpes','lunettes','montres','bracelets','portefeuilles','bijoux','parfums','accessoires-mode']);
assert.equal(publicCategoryItems.some(c=>c.id==='cuisine'),false,'Unrelated legacy departments stay out of the fashion storefront');
assert.equal(publicCategoryItems.some(c=>c.id==='camping'),false,'Legacy camping categories remain private in admin');
assert.equal((await request('/api/products/demo', {method:'DELETE'})).status, 401,
  'Public visitors cannot remove products');

// Tracking configuration never publishes private keys or allows untrusted writes.
const trackingGet=await request('/api/tracking-config');
assert.equal(trackingGet.status,200,'Visitor can read only public tracking IDs');
assert.deepEqual((await trackingGet.json() as any).config,DEFAULT_TRACKING_CONFIG);
assert.equal((await request('/api/admin/tracking-config')).status,401,'Tracking admin private');
assert.equal((await request('/api/admin/tracking-config',{
 method:'PUT',headers:{'Content-Type':'application/json'},
 body:JSON.stringify({...DEFAULT_TRACKING_CONFIG,metaPixelId:'123456789123456'})
})).status,401,'Anonymous users cannot update pixels');
assert.equal((await request('/api/tracking-config',{
 method:'PUT',headers:{'Content-Type':'application/json'},
 body:JSON.stringify(DEFAULT_TRACKING_CONFIG)
})).status,404,'Public tracking setting changes forbidden');
assert.equal(validateTrackingConfig({...DEFAULT_TRACKING_CONFIG,metaPixelId:'123456789123456'})?.metaPixelId,
 '123456789123456','Valid Meta ID accepted');
assert.equal(validateTrackingConfig({...DEFAULT_TRACKING_CONFIG,metaPixelId:'https://malicious.example.test'}),null,
 'Script URL rejected in place of Meta pixel ID');
assert.equal(validateTrackingConfig({...DEFAULT_TRACKING_CONFIG,webhookUrl:'https://example.com/collect'}),null,
 'Private webhook URL cannot be stored with tracking IDs');
assert.equal(savedTrackingConfig,null,'Unauthorized tracking changes never write D1');
// Storefront slider and social links: public read, admin-only write, strict validation.
const storefrontGet=await request('/api/storefront-settings');
assert.equal(storefrontGet.status,200,'Visitors can read storefront slides');
assert.ok(((await storefrontGet.json() as any).settings.slides as any[]).length>=1,'Default slides served before the owner saves');
assert.equal((await request('/api/admin/storefront-settings')).status,401,'Storefront admin read private');
assert.equal((await request('/api/admin/storefront-settings',{method:'PUT',headers:{'Content-Type':'application/json'},
 body:JSON.stringify(DEFAULT_STOREFRONT_SETTINGS)})).status,401,'Anonymous users cannot change slides');
assert.equal((await request('/api/storefront-settings',{method:'PUT',headers:{'Content-Type':'application/json'},
 body:JSON.stringify(DEFAULT_STOREFRONT_SETTINGS)})).status,404,'Public storefront write route does not exist');
assert.ok(validateStorefrontSettings(DEFAULT_STOREFRONT_SETTINGS),'Default storefront settings are valid');
assert.equal(validateStorefrontSettings({...DEFAULT_STOREFRONT_SETTINGS,social:{instagram:'https://evil.example.com/x'}}),null,'Social links must use the official network domain');
assert.equal(validateStorefrontSettings({...DEFAULT_STOREFRONT_SETTINGS,social:{facebook:'javascript:alert(1)'}}),null,'Script URLs rejected');
assert.equal(validateStorefrontSettings({slides:[{...DEFAULT_STOREFRONT_SETTINGS.slides[0],image:'http://insecure.example.com/a.jpg'}],social:{}}),null,'Slide images must be HTTPS or local');
assert.equal(validateStorefrontSettings({slides:[{...DEFAULT_STOREFRONT_SETTINGS.slides[0],image:'/../secret.png'}],social:{}}),null,'Path traversal rejected');
assert.equal(validateStorefrontSettings({...DEFAULT_STOREFRONT_SETTINGS,social:{instagram:'https://www.instagram.com/globabox'}})?.social.instagram,'https://www.instagram.com/globabox','Official Instagram link accepted');

// Department catalog: new departments, legacy accessories stay discoverable, perfumes have exactly two subcategories.
assert.deepEqual([...HOME_CATEGORY_IDS],['sacs','chaussures','sandales','echarpes','lunettes','montres','portefeuilles','bijoux','parfums']);
for(const id of HOME_CATEGORY_IDS) assert.ok(isPublicStoreCategory(id),id+' is public');
assert.deepEqual(getStoreSubcategories('parfums').map(s=>s.id),['parfums-homme','parfums-femme'],'Parfums Homme/Femme only');
const legacyGlasses={id:'x1',category:'accessoires-mode',subcategory:'lunettes',name:{fr:'Lunettes de soleil',ar:'',en:''}} as any;
const legacyWatch={id:'x2',category:'accessoires-mode',subcategory:'bijoux',name:{fr:'Montre classique',ar:'',en:''}} as any;
const legacyNecklace={id:'x3',category:'accessoires-mode',subcategory:'bijoux',name:{fr:'Collier doré',ar:'',en:''}} as any;
assert.ok(matchesStoreDepartment(legacyGlasses,'lunettes')&&matchesStoreDepartment(legacyGlasses,'accessoires-mode'),'Legacy eyewear in both departments');
assert.ok(matchesStoreDepartment(legacyWatch,'montres')&&!matchesStoreDepartment(legacyWatch,'bijoux'),'Legacy watch shown under Montres');
assert.ok(matchesStoreDepartment(legacyNecklace,'bijoux')&&!matchesStoreDepartment(legacyNecklace,'montres'),'Legacy jewelry shown under Bijoux');
assert.equal(departmentLabel('echarpes',{fr:'Écharpes & Foulards'},'fr'),'Foulards','Legacy default name replaced by the new short label');
assert.equal(departmentLabel('sacs',{fr:'Sacs cuir'},'fr'),'Sacs cuir','Owner-customised names are kept');
assert.equal(matchesStoreDepartment({id:'x4',category:'camping',name:{fr:'Tente'}} as any,'sacs'),false,'Unrelated products never relabelled');


// Any unconfigured public launch must fail closed, even if the request is otherwise valid.
const gatePayload = {
  fullName:'Client Exemple',phoneNumber:'0612345678',city:'Agadir',
  deliveryAddress:'Rue Test 10 Agadir',
  items:[{productId:'tente-dome-camping-2-3-personnes',quantity:1}],
  subtotal:400,shippingCost:35,total:435
};
const launchClosed = await worker.fetch(new Request('https://preview.example.test/api/orders', {
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(gatePayload)
}), {...env, STORE_ACCEPTING_ORDERS:undefined});
assert.equal(launchClosed.status,503,'Checkout is off until explicitly enabled');
assert.equal(savedOrders.length,0,'Closed checkout never saves an order');

const item = { productId: 'tente-dome-camping-2-3-personnes', quantity: 1, price: 1, productName: 'FAKE' };
const makePayload = (extra: Record<string, unknown> = {}) => ({
  fullName: 'Client Exemple',
  phoneNumber: '0612345678',
  city: 'Agadir',
  deliveryAddress: 'Rue Test 10 Agadir',
  items: [item],
  subtotal: 400,
  shippingCost: 35,
  total: 435,
  ...extra
});
const checkout = async (body: unknown) => request('/api/orders', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
});

const badTotal = await checkout(makePayload({total: 1}));
assert.equal(badTotal.status, 409, 'Tampered price must not be saved');
assert.equal(savedOrders.length, 0);

const badProduct = await checkout(makePayload({items: [{ productId:'does-not-exist',quantity:1 }]}));
assert.equal(badProduct.status, 409);
assert.equal(savedOrders.length, 0);

// Fake writes must not be accepted if D1 fails to confirm success.
const failedWritesDb={
  prepare:(sql:string)=>({
    bind:(...params:unknown[])=>({
      run:async()=>({success:false,meta:{changes:0}}),
      all:async()=>({results:[]}),
      first:async()=>null
    }),
    all:async()=>({results:[]}),first:async()=>null
  }),
  batch:async()=>[]
};
const unverified=await worker.fetch(new Request('https://preview.example.test/api/orders',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(makePayload())
}),{...env,DB:failedWritesDb});
assert.notEqual(unverified.status,201,'Do not claim checkout success for failed D1 writes');

const response = await checkout(makePayload());
assert.equal(response.status, 201, 'Valid COD order is accepted');
const data = await response.json() as any;
assert.equal(data.success, true);
assert.equal(data.order.id.length > 0, true);
assert.equal(data.order.total, 435);
assert.equal(data.order.shippingCost, 35);
assert.equal(data.order.items[0].price, 400, 'Server price overrides spoofed browser price');
assert.equal(data.order.items[0].productName, 'Tente Dôme Camping 2-3 Personnes - Montage Rapide');
assert.equal(savedOrders.length, 1);
assert.equal(savedOrders[0].id, data.order.id, 'Persisted order ID matches response');

// Same checkout attempt sent twice (lost response, double tap): one order, same reference.
{
  const attempt = '3f2b8c1e-5a74-4d09-9b6e-0c1d2e3f4a5b', withSecret = {...env, ADMIN_SESSION_SECRET: 'unit-test-secret-not-for-production-0123456789'};
  const send = (checkoutId: string) => worker.fetch(new Request('https://preview.example.test/api/orders', {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(makePayload({checkoutId})) }), withSecret);
  const before = savedOrders.length;
  const one = await send(attempt), first = await one.json() as any;
  assert.equal(one.status, 201);
  savedOrders.at(-1).internalNote = 'staff only';
  const two = await send(attempt), again = await two.json() as any;
  assert.equal(two.status, 200); assert.equal(again.duplicate, true);
  assert.equal(again.order.reference, first.order.reference); assert.equal(again.order.total, first.order.total);
  assert.ok(!('internalNote' in again.order), 'staff data never reaches the customer');
  assert.notEqual(first.order.id, attempt, 'the order id cannot be chosen by the browser');
  assert.equal(savedOrders.length, before + 1, 'a retry never creates a second order');
  assert.equal((await send('3f2b8c1e-5a74-4d09-9b6e-0c1d2e3f4a5c')).status, 201, 'a new purchase stays possible');
  assert.equal(savedOrders.length, before + 2);
  savedOrders.splice(before);
}

const freeResponse = await checkout(makePayload({
  items: [{productId:'tente-dome-camping-2-3-personnes',quantity:2}],
  subtotal:800, shippingCost:0, total:800
}));
assert.equal(freeResponse.status, 201);
assert.equal((await freeResponse.json() as any).order.freeShipping,true);
assert.equal(savedOrders.length,2);

// Public tracking must require a reference and matching telephone, without exposing customer PII.
const track=async (body:unknown, customEnv=env) =>
  worker.fetch(new Request('https://preview.example.test/api/track-order',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  }),customEnv);
const savedRef=data.order.reference;
const validTracking=await track({reference:savedRef.toLowerCase(),phone:'+212612345678'});
assert.equal(validTracking.status,200,'Valid order reference + same telephone can track');
const tracked=await validTracking.json() as any;
assert.equal(tracked.tracking.status,'pending');
assert.equal(tracked.tracking.total,435);
assert.equal(tracked.tracking.itemCount,1);
assert.equal(tracked.tracking.reference,savedRef);
assert.equal(JSON.stringify(tracked).includes('Client Exemple'),false,'No customer name in tracking response');
assert.equal(JSON.stringify(tracked).includes('Rue Test'),false,'No address in tracking response');
assert.equal(JSON.stringify(tracked).includes('0612345678'),false,'No telephone in tracking response');
assert.equal((await track({reference:savedRef,phone:'0699999999'})).status,404,'Mismatched phone cannot track');
assert.equal((await track({reference:'GB-UNKNOWN1',phone:'0612345678'})).status,404,'Unknown reference cannot track');
assert.equal((await track({reference:'GB-123',phone:'0612345678'})).status,400,'Invalid reference rejected');
assert.equal((await track({reference:savedRef,phone:'not-phone'})).status,400,'Invalid telephone rejected');
assert.equal((await track({reference:savedRef,phone:'0612345678'}, {...env,CHECKOUT_RATE_LIMITER:undefined})).status,503,
  'Without rate limiting binding, public tracking fails closed');
const reviewRateLimited = await worker.fetch(new Request('https://preview.example.test/api/products/test-product/reviews',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rating:5,comment:'Test'})
}),{...env,CHECKOUT_RATE_LIMITER:{limit:async()=>({success:false})}});
assert.equal(reviewRateLimited.status,429,'Public review submissions are rate limited');
assert.equal((await request('/api/track-order')).status,404,'GET tracking endpoint is not exposed');

// A trusted admin creating a product cannot make it public in a single POST.
const adminEnv = {...env, ADMIN_API_KEY:'ci_dummy_admin_api_key_very_long_not_a_secret_00001'};
// Manual courier details are protected, persisted and private notes never leave admin APIs.
const adminHeaders={'Content-Type':'application/json','x-admin-api-key':'ci_dummy_admin_api_key_very_long_not_a_secret_00001'};
const changeShipping=async (shipping:unknown)=>worker.fetch(new Request(
  'https://preview.example.test/api/orders/'+encodeURIComponent(data.order.id),{
    method:'PUT',headers:adminHeaders,body:JSON.stringify({shipping})
  }),adminEnv);
assert.equal((await request('/api/orders/'+data.order.id,{
  method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({shipping:{carrier:'Private'}})
})).status,401,'Anonymous users cannot change courier');
assert.equal((await changeShipping({carrier:'<script>',trackingNumber:'GB-123'})).status,400,'HTML disallowed in courier fields');
assert.equal((await changeShipping({carrier:'AMEEX',trackingNumber:'GB TEST 123',token:'private'})).status,400,'Unexpected carrier secrets rejected');
const preserved=await worker.fetch(new Request(
 'https://preview.example.test/api/orders/'+encodeURIComponent(data.order.id),{
 method:'DELETE',headers:{'x-admin-api-key':'ci_dummy_admin_api_key_very_long_not_a_secret_00001'}
}),adminEnv);
assert.equal(preserved.status,200,'Authorized admin can archive an order from the Admin view');
assert.deepEqual(await preserved.json(),{success:true,archived:true,orderId:data.order.id});
assert.equal(savedOrders.some(o=>o.id===data.order.id),true,'Archived order must remain stored in D1');
assert.equal(savedOrders.find(o=>o.id===data.order.id)?.adminDeleted,true,'Archive marker is persisted');
assert.equal(savedOrders.filter(o=>!o.adminDeletedAt).some(o=>o.id===data.order.id),false,'Archived order is hidden from the normal Admin list');
const savedShipping=await changeShipping({carrier:'Livraison interne',trackingNumber:'GB-TRACK-0001',internalNote:'Internal call note'});
assert.equal(savedShipping.status,200,'Authorized admin can save manual shipment metadata');
assert.equal(savedOrders.find(o=>o.id===data.order.id)?.shipping?.trackingNumber,'GB-TRACK-0001');
// The operational dashboard lifecycle statuses must be accepted and persisted by the authenticated API.
// Historical statuses and the new ones are all accepted; a cancellation must give its reason.
for (const status of ['no_answer','confirmed','processing','picked_up','shipped','out_for_delivery','delivered','returned','assigned','callback_scheduled','ready_for_pickup','in_transit','delivery_failed','refused','exchanged','cancelled']) {
  const statusResponse=await worker.fetch(new Request(
    'https://preview.example.test/api/orders/'+encodeURIComponent(data.order.id),{
      method:'PUT',headers:adminHeaders,body:JSON.stringify(status==='cancelled'?{status,cancelReason:'customer_cancelled'}:{status})
    }),adminEnv);
  assert.equal(statusResponse.status,200,'Admin can save lifecycle status '+status);
  assert.equal(savedOrders.find(o=>o.id===data.order.id)?.status,status,'Lifecycle status persisted: '+status);
  const customerStatus=await track({reference:savedRef,phone:'0612345678'});
  assert.equal(customerStatus.status,200,'Customer can retrieve lifecycle status '+status);
  const customerStatusPayload=await customerStatus.json() as any;
  // Internal call-centre steps are shown to the customer as "pending"; similar logistics steps are grouped.
  const publicStatus=({assigned:'pending',callback_scheduled:'pending',ready_for_pickup:'processing',in_transit:'shipped'} as Record<string,string>)[status]||status;
  assert.equal(customerStatusPayload.tracking.status,publicStatus,'Customer tracking reflects Admin status '+status);
  assert.equal(JSON.stringify(customerStatusPayload).includes('Internal call note'),false,
    'Internal shipping notes remain private for '+status);
}
const afterShipping=await track({reference:savedRef,phone:'0612345678'});
assert.equal(afterShipping.status,200);
const customerShipping=await afterShipping.json() as any;
assert.equal(customerShipping.tracking.carrier,'Livraison interne');
assert.equal(customerShipping.tracking.trackingNumber,'GB-TRACK-0001');
assert.equal(customerShipping.tracking.courierTrackingAvailable,true);
assert.equal(JSON.stringify(customerShipping).includes('Internal call note'),false,'Never show private shipping note in customer tracking');

const draft = await worker.fetch(new Request('https://preview.example.test/api/products', {
  method:'POST',headers:{'Content-Type':'application/json','x-admin-api-key':'ci_dummy_admin_api_key_very_long_not_a_secret_00001'},
  body:JSON.stringify({id:'safe-demo-draft',name:{fr:'Draft Test'},price:99,
    image:'https://example.test/draft.jpg',isActive:true})
}),adminEnv);
assert.equal(draft.status,200);
const draftPayload = await draft.json() as any;
assert.equal(draftPayload.product.isActive,false,'New admin products cannot auto-publish');
const adminCatalogResponse = await worker.fetch(new Request('https://preview.example.test/api/admin/products',{headers:adminHeaders}),adminEnv);
assert.equal(adminCatalogResponse.status,200,'Authenticated admin can load the product catalogue');
const adminCatalog = await adminCatalogResponse.json() as any[];
assert.equal(adminCatalog.some(product=>product.id==='safe-demo-draft' && product.isActive===false),true,
  'Admin catalogue includes unpublished drafts saved in D1');
const publicCatalog = await request('/api/products');
const publicProducts = await publicCatalog.json() as any[];
assert.equal(publicProducts.some(product=>product.id==='safe-demo-draft'),false,
  'Unpublished drafts never appear in the public catalogue');
// Deleting a product must remove it from the Admin list for good (it used to come back as a draft).
const removed = await worker.fetch(new Request('https://preview.example.test/api/products/safe-demo-draft',{method:'DELETE',headers:adminHeaders}),adminEnv);
assert.equal(removed.status,200,'Admin can delete a product');
const afterDelete = await (await worker.fetch(new Request('https://preview.example.test/api/admin/products',{headers:adminHeaders}),adminEnv)).json() as any[];
assert.equal(afterDelete.some(product=>product.id==='safe-demo-draft'),false,'Deleted product no longer appears in the Admin catalogue');
const revive = await worker.fetch(new Request('https://preview.example.test/api/products/safe-demo-draft',{
  method:'PUT',headers:{...adminHeaders,'Content-Type':'application/json'},body:JSON.stringify({id:'safe-demo-draft',name:{fr:'Stale'},price:99})}),adminEnv);
assert.equal(revive.status,404,'A stale Admin form cannot revive a deleted product');
const recreate = await worker.fetch(new Request('https://preview.example.test/api/products',{
  method:'POST',headers:{...adminHeaders,'Content-Type':'application/json'},body:JSON.stringify({id:'safe-demo-draft',name:{fr:'Recréé'},price:120,image:'https://example.test/x.jpg'})}),adminEnv);
assert.equal(recreate.status,200,'The same product ID can be created again after deletion');
console.log('Product deletion: removed from Admin, not revivable by a stale form, ID reusable');
console.log('Worker API smoke tests passed: admin protection, draft visibility, public draft isolation, tampering, persisted checkout, free delivery and privacy-safe customer tracking');
