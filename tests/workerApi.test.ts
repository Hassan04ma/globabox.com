import assert from 'node:assert/strict';
import worker from '../cloudflare/worker';
import {validateTrackingConfig,DEFAULT_TRACKING_CONFIG} from '../src/trackingConfig';

const savedOrders: any[] = [];
const savedProducts: any[] = [];
const savedReviews: any[] = [];
const sessions = new Map<string,{expires_at:number;revoked_at:string|null}>();
let savedTrackingConfig:string|null=null;
const db = {
  prepare(sql: string) {
    const execute = (...params: unknown[]) => ({
      async first() {
        if(sql.includes('FROM store_settings'))return savedTrackingConfig?{data_json:savedTrackingConfig}:null;
        if(sql.includes('FROM admin_sessions')){const row=sessions.get(params[0] as string);return row?{...row}:null;}
        if(sql.includes('AVG(rating)')){
          const approved=savedReviews.filter(r=>r.product_id===params[0]&&r.status==='approved');
          return {average:approved.length?approved.reduce((a,r)=>a+r.rating,0)/approved.length:null,count:approved.length};
        }
        if(sql.includes('SELECT product_id FROM product_reviews')){const r=savedReviews.find(x=>x.id===params[0]);return r?{product_id:r.product_id}:null;}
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
        if (sql.includes('FROM category_overrides')) return { results: [] };
        if (sql.includes('FROM product_reviews')) {
          let rows=[...savedReviews];
          if(sql.includes('WHERE product_id=?')) rows=rows.filter(r=>r.product_id===params[0]);
          if(sql.includes("status='approved'")) rows=rows.filter(r=>r.status==='approved');
          else if(sql.includes('WHERE status=?')) rows=rows.filter(r=>r.status===params[0]);
          return {results:rows};
        }
        if (sql.includes('FROM products')) return { results: savedProducts.map(product => ({id:product.id,active:product.isActive===true?1:0,data_json:JSON.stringify(product)})) };
        if (sql.includes('FROM orders')) return { results: savedOrders.filter(order => !order.adminDeletedAt).map(order => ({data_json: JSON.stringify(order)})) };
        throw new Error('Unexpected all(): ' + sql);
      },
      async run() {
        if(sql.startsWith('CREATE TABLE IF NOT EXISTS store_settings'))return {success:true,meta:{changes:0}};
        if(sql.startsWith('CREATE TABLE IF NOT EXISTS admin_sessions'))return {success:true,meta:{changes:0}};
        if(sql.startsWith('INSERT INTO admin_sessions')){sessions.set(params[0] as string,{expires_at:params[1] as number,revoked_at:null});return {success:true,meta:{changes:1}};}
        if(sql.startsWith('UPDATE admin_sessions SET revoked_at')){const row=sessions.get(params[0] as string);if(row)row.revoked_at=new Date().toISOString();return {success:true,meta:{changes:row?1:0}};}
        if(sql.startsWith('INSERT INTO product_reviews')){
          savedReviews.push({id:params[0],product_id:params[1],name:params[2],rating:params[3],comment:params[4],verified:params[5],status:'pending',created_at:new Date().toISOString()});
          return {success:true,meta:{changes:1}};
        }
        if(sql.startsWith('UPDATE product_reviews SET status')){
          const r=savedReviews.find(x=>x.id===params[1]);if(r)r.status=params[0];return {success:true,meta:{changes:r?1:0}};
        }
        if(sql.startsWith('UPDATE products SET data_json=')){
          const i=savedProducts.findIndex(p=>p.id===params[1]);
          if(i>=0)savedProducts[i]=JSON.parse(params[0] as string);
          return {success:true,meta:{changes:i>=0?1:0}};
        }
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
        if (sql.startsWith('INSERT INTO products')) {
          const product=JSON.parse(params[8] as string);
          const existing=savedProducts.findIndex(p=>p.id===product.id);
          if(existing>=0)savedProducts[existing]=product; else savedProducts.push(product);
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
  }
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
assert.equal(publicCategoryItems.length,13,'Public catalog shows thirteen active main store departments');
assert.equal(publicCategoryItems.some(c=>c.id==='cuisine'),true);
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

const tentOptions = {size:'2-3-personnes',color:'vert-militaire'};
const item = { productId: 'tente-dome-camping-2-3-personnes', quantity: 1, price: 1, productName: 'FAKE', selectedOptions: tentOptions };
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
  })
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

const freeResponse = await checkout(makePayload({
  items: [{productId:'tente-dome-camping-2-3-personnes',quantity:2,selectedOptions:tentOptions}],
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
for (const status of ['no_answer','confirmed','processing','picked_up','shipped','out_for_delivery','delivered','returned','cancelled']) {
  const statusResponse=await worker.fetch(new Request(
    'https://preview.example.test/api/orders/'+encodeURIComponent(data.order.id),{
      method:'PUT',headers:adminHeaders,body:JSON.stringify({status})
    }),adminEnv);
  assert.equal(statusResponse.status,200,'Admin can save lifecycle status '+status);
  assert.equal(savedOrders.find(o=>o.id===data.order.id)?.status,status,'Lifecycle status persisted: '+status);
  const customerStatus=await track({reference:savedRef,phone:'0612345678'});
  assert.equal(customerStatus.status,200,'Customer can retrieve lifecycle status '+status);
  const customerStatusPayload=await customerStatus.json() as any;
  assert.equal(customerStatusPayload.tracking.status,status,'Customer tracking reflects Admin status '+status);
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

// ---------------------------------------------------------------------------
// Variants: required, validated server-side, separate lines per variant.
const tentId='tente-dome-camping-2-3-personnes';
const noOption=await checkout(makePayload({items:[{productId:tentId,quantity:1}]}));
assert.equal(noOption.status,409,'A product with options requires a selection');
const badOption=await checkout(makePayload({items:[{productId:tentId,quantity:1,selectedOptions:{size:'2-3-personnes',color:'rose-fluo'}}]}));
assert.equal(badOption.status,409,'Unknown option values are rejected');
const extraOption=await checkout(makePayload({items:[{productId:tentId,quantity:1,selectedOptions:{...tentOptions,material:'gold'}}]}));
assert.equal(extraOption.status,409,'Unknown option attributes are rejected');
const twoVariants=await checkout(makePayload({
  items:[{productId:tentId,quantity:1,selectedOptions:tentOptions},{productId:tentId,quantity:1,selectedOptions:{...tentOptions,color:'bleu-cobalt'}}],
  subtotal:800,shippingCost:0,total:800
}));
assert.equal(twoVariants.status,201,'Two variants of one product can be ordered together');
const twoVariantOrder=(await twoVariants.json() as any).order;
assert.equal(twoVariantOrder.items.length,2,'Two variants never collapse into one line');
assert.notEqual(twoVariantOrder.items[0].variantKey,twoVariantOrder.items[1].variantKey);
assert.equal(twoVariantOrder.items[1].selectedColor,'Bleu Cobalt','Variant label stored with the order');
const legacyCart=await checkout(makePayload({items:[{productId:tentId,quantity:1,selectedSize:'2-3 personnes',selectedColor:'Vert militaire'}]}));
assert.equal(legacyCart.status,201,'Carts saved before this release (size/colour labels) still check out');

// Delivery city must come from the list; Casablanca is never assumed.
assert.equal((await checkout(makePayload({city:'Atlantis'}))).status,400,'Unknown city rejected');
assert.equal((await checkout(makePayload({city:''}))).status,400,'Empty city rejected');
const accentCity=await checkout(makePayload({city:'fes'}));
assert.equal(accentCity.status,201,'City matching is accent/case insensitive');
assert.equal((await accentCity.json() as any).order.city,'Fès','Canonical city spelling stored');

// Tracking exposes the status timeline (status + date only).
const historyTracking=await (await track({reference:savedRef,phone:'0612345678'})).json() as any;
assert.equal(Array.isArray(historyTracking.tracking.history),true);
assert.equal(historyTracking.tracking.history.at(-1).status,'cancelled','Latest status recorded in history');
assert.equal(Object.keys(historyTracking.tracking.history[0]).sort().join(','),'at,status');

// ---------------------------------------------------------------------------
// Admin sessions are server-side and revoked on logout.
const secretEnv={...env,ADMIN_PASSWORD:'CI_Only_Password_123',ADMIN_SESSION_SECRET:'ci_only_session_secret_0123456789abcdef'};
const origin='https://preview.example.test';
const login=(body:unknown,headers:Record<string,string>={Origin:origin})=>worker.fetch(new Request(origin+'/api/admin/login',{
  method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)}),secretEnv);
assert.equal((await login({username:'admin',password:'wrong-password-123'})).status,401,'Wrong password rejected');
assert.equal((await login({username:'admin',password:'CI_Only_Password_123'},{Origin:'https://evil.example'})).status,403,'Cross-origin login rejected');
const good=await login({username:'admin',password:'CI_Only_Password_123'});
assert.equal(good.status,200);
const cookie=(good.headers.get('set-cookie')||'').split(';')[0];
assert.match(cookie,/^gb_admin=[a-f0-9]{64}\.[a-f0-9]{64}$/,'Cookie holds only a random id and HMAC');
assert.match(good.headers.get('set-cookie')||'',/HttpOnly; Secure; SameSite=Strict/);
const sessionCheck=async()=>(await (await worker.fetch(new Request(origin+'/api/admin/session',{headers:{cookie}}),secretEnv)).json() as any).authenticated;
assert.equal(await sessionCheck(),true,'Fresh session is valid');
assert.equal((await worker.fetch(new Request(origin+'/api/admin/products',{headers:{cookie}}),secretEnv)).status,200,'Session reads admin catalogue');
assert.equal((await worker.fetch(new Request(origin+'/api/products/x',{method:'DELETE',headers:{cookie,Origin:'https://evil.example'}}),secretEnv)).status,401,'CSRF: foreign origin cannot write with the admin cookie');
const forged=cookie.replace(/.$/,c=>c==='0'?'1':'0');
assert.equal((await worker.fetch(new Request(origin+'/api/admin/session',{headers:{cookie:forged}}),secretEnv).then(r=>r.json()) as any).authenticated,false,'Tampered cookie rejected');
const logout=await worker.fetch(new Request(origin+'/api/admin/logout',{method:'POST',headers:{cookie,Origin:origin}}),secretEnv);
assert.equal(logout.status,200);
assert.equal(await sessionCheck(),false,'Logged-out cookie cannot be replayed');
assert.equal((await worker.fetch(new Request(origin+'/api/admin/products',{headers:{cookie}}),secretEnv)).status,401,'Revoked session has no admin access');

// ---------------------------------------------------------------------------
// Product payload validation and private fields.
const createProduct=(body:unknown)=>worker.fetch(new Request(origin+'/api/products',{method:'POST',headers:adminHeaders,body:JSON.stringify(body)}),adminEnv);
assert.equal((await createProduct({id:'bad-img',name:{fr:'X'},price:10,image:'javascript:alert(1)'})).status,400,'Unsafe image URL rejected');
assert.equal((await worker.fetch(new Request(origin+'/api/products',{method:'POST',headers:adminHeaders,body:'{"id":"bad-key","name":{"fr":"X"},"price":10,"__proto__":{"x":1}}'}),adminEnv)).status,400,'Unsafe field name rejected');
assert.equal((await createProduct({id:'too-many',name:{fr:'X'},price:10,variantOptions:Array.from({length:7},(_,n)=>({name:'A'+n,values:['v']}))})).status,400,'More than 6 attributes rejected');
const variantProduct=await createProduct({id:'variant-demo',name:{fr:'Étagère'},price:200,image:'https://example.test/e.jpg',inStock:true,
  supplier:'Secret Supplier',sourceUrl:'https://supplier.example/item',
  variantOptions:[{name:{fr:'Largeur',ar:'العرض',en:'Width'},kind:'width',values:[{label:'60 cm'},{label:'80 cm',priceDelta:50}]},
                  {name:'Couleur',kind:'color',values:[{label:'Noir',swatch:'#111111'},{label:'Blanc',available:false}]}]});
assert.equal(variantProduct.status,200);
const storedVariant=(await variantProduct.json() as any).product;
assert.equal(storedVariant.variantOptions.length,2);
assert.equal(storedVariant.variantOptions[0].values[1].id,'80-cm','Value ids are generated');
// Publish it explicitly, then check public catalogue privacy and variant pricing.
const publish=await worker.fetch(new Request(origin+'/api/products/variant-demo',{method:'PUT',headers:adminHeaders,
  body:JSON.stringify({...storedVariant,isActive:true,visibilityChanged:true})}),adminEnv);
assert.equal(publish.status,200);
const publicList=await (await request('/api/products')).json() as any[];
const publicVariant=publicList.find(p=>p.id==='variant-demo');
assert.ok(publicVariant,'Published product visible');
assert.equal('supplier' in publicVariant || 'sourceUrl' in publicVariant,false,'Supplier details never public');
const priced=await checkout(makePayload({items:[{productId:'variant-demo',quantity:2,selectedOptions:{largeur:'80-cm',couleur:'noir'}}],subtotal:500,shippingCost:0,total:500}));
assert.equal(priced.status,201,'Variant price adjustment computed on the server (2 x 250 = 500, free delivery)');
assert.equal((await priced.json() as any).order.items[0].price,250);
const unavailable=await checkout(makePayload({items:[{productId:'variant-demo',quantity:1,selectedOptions:{largeur:'60-cm',couleur:'blanc'}}],subtotal:200,shippingCost:35,total:235}));
assert.equal(unavailable.status,409,'Unavailable value cannot be ordered');

// ---------------------------------------------------------------------------
// Reviews are moderated: nothing is public before approval.
const reviewUrl=origin+'/api/products/variant-demo/reviews';
const submitted=await worker.fetch(new Request(reviewUrl,{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({rating:5,name:'Client',comment:'Très bon produit'})}),env);
assert.equal(submitted.status,201);
assert.equal((await submitted.json() as any).status,'pending');
assert.equal(((await (await request('/api/products/variant-demo/reviews')).json()) as any).reviews.length,0,'Pending review is not public');
assert.equal(savedProducts.find(p=>p.id==='variant-demo').reviewsCount,0,'Pending review does not change the rating');
assert.equal((await request('/api/admin/reviews')).status,401,'Moderation queue is private');
const queue=await (await worker.fetch(new Request(origin+'/api/admin/reviews?status=pending',{headers:adminHeaders}),adminEnv)).json() as any;
assert.equal(queue.reviews.length,1);
const approve=await worker.fetch(new Request(origin+'/api/admin/reviews/'+queue.reviews[0].id,{method:'PUT',headers:adminHeaders,body:JSON.stringify({status:'approved'})}),adminEnv);
assert.equal(approve.status,200);
assert.equal(((await (await request('/api/products/variant-demo/reviews')).json()) as any).reviews.length,1,'Approved review is public');
assert.equal(savedProducts.find(p=>p.id==='variant-demo').reviewsCount,1,'Rating counts approved reviews only');
assert.equal((await worker.fetch(new Request(origin+'/api/admin/reviews/'+queue.reviews[0].id,{method:'PUT',headers:adminHeaders,body:JSON.stringify({status:'published'})}),adminEnv)).status,400,'Unknown moderation status rejected');

// Security headers on storefront assets.
const asset=await request('/');
assert.equal(asset.headers.get('x-frame-options'),'DENY');
assert.equal(asset.headers.get('x-content-type-options'),'nosniff');
console.log('Worker API smoke tests passed: variants, cities, sessions, moderated reviews, security headers, admin protection, draft visibility, public draft isolation, tampering, persisted checkout, free delivery and privacy-safe customer tracking');
