import assert from 'node:assert/strict';

// Product variants against Wrangler dev + LOCAL D1. Never point at production.
const base = process.env.GB_TEST_BASE_URL;
if (!base || !/^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(base)) throw new Error('GB_TEST_BASE_URL must be localhost');
let ip = 20;
const f = (path: string, init: RequestInit = {}) => fetch(base + path, { ...init, headers: { 'cf-connecting-ip': `198.51.${100 + Math.floor(ip / 250)}.${ip++ % 250}`, ...(init.headers || {}) } });
const login = async (username: string, password: string) => {
  const r = await f('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify({ username, password }) });
  return { cookie: r.headers.get('set-cookie')?.split(';')[0] || '', body: await r.json() as any };
};
const as = (cookie: string) => ({
  get: (p: string) => f(p, { headers: { Cookie: cookie } }),
  json: async (p: string) => { const r = await f(p, { headers: { Cookie: cookie } }); assert.equal(r.status, 200, `GET ${p} -> ${r.status}`); return r.json() as Promise<any>; },
  send: (p: string, method: string, body?: unknown) => f(p, { method, headers: { Cookie: cookie, 'Content-Type': 'application/json', Origin: base }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
  cookie,
});
const O = as((await login('ci_test_admin', 'CI_Only_Not_A_Real_Password_2026')).cookie);
const staff = async (username: string, role: string) => {
  const c: any = await (await O.send('/api/admin/staff', 'POST', { username, name: username, role })).json();
  const l = await login(username, c.temporaryPassword);
  await as(l.cookie).send('/api/admin/me/password', 'POST', { currentPassword: c.temporaryPassword, newPassword: `${username}-Strong-2026` });
  return as(l.cookie);
};
const PM = await staff('produits.one', 'product_manager'), CONF = await staff('conf.one', 'confirmation_agent'), WH = await staff('stock.one', 'warehouse_manager');
const l = (fr: string, ar = fr, en = fr) => ({ fr, ar, en });
const status = async (p: Promise<Response>, want: number, msg = '') => { const r = await p, t = await r.text(); assert.equal(r.status, want, `${msg} ${t}`); return t ? JSON.parse(t) : null; };

// ================= Bibliothèques =================
{
  assert.equal((await f('/api/admin/library/color')).status, 401);
  const lib = await PM.json('/api/admin/library/color');
  assert.ok(lib.items.length >= 300 && lib.families.length >= 12);
  await status(CONF.send('/api/admin/library/color', 'POST', { name: l('X'), hex: ['#123456'] }), 403, 'agent cannot edit');
  const made = await status(PM.send('/api/admin/library/color', 'POST', { name: l('Bleu GLOBABOX', 'أزرق غلوبا', 'Globabox blue'), hex: ['#123A5C'], family: 'bleu' }), 201);
  assert.equal(made.item.id, 'bleu-globabox');
  assert.equal((await status(PM.send('/api/admin/library/color', 'POST', { name: l('bleu  globabox'), hex: ['#222222'] }), 409)).error, 'duplicate_name', 'accents, case and spaces ignored');
  assert.equal((await status(PM.send('/api/admin/library/color', 'POST', { name: l('Autre bleu'), hex: ['#123a5c'] }), 409)).error, 'duplicate_hex');
  await status(PM.send('/api/admin/library/color', 'POST', { name: l('Autre bleu'), hex: ['#123a5c'], force: true }), 201, 'same shade allowed when confirmed');
  await status(PM.send('/api/admin/library/color', 'POST', { name: l('Faux'), hex: ['red;}'] }), 400);
  await status(PM.send('/api/admin/library/color/camel', 'PUT', { favorite: true }), 200);
  await status(PM.send('/api/admin/library/color/camel', 'PUT', { active: false }), 200);
  await status(PM.send('/api/admin/library/color/used', 'POST', { ids: ['noir', 'inconnu'] }), 200);
  const again = (await PM.json('/api/admin/library/color')).items, camel = again.find((c: any) => c.id === 'camel');
  assert.ok(camel.favorite && !camel.active && camel.builtin && camel.hex[0] === '#C19A6B'); assert.ok(again.find((c: any) => c.id === 'noir').usedAt);
  await status(PM.send('/api/admin/library/color/camel', 'PUT', { active: true }), 200);
  assert.equal((await status(PM.send('/api/admin/library/color/camel', 'DELETE'), 409)).error, 'builtin');
  await status(PM.send('/api/admin/library/color/autre-bleu', 'DELETE'), 200);
  const csv = await (await PM.get('/api/admin/library/color/export')).text(); assert.ok(csv.includes('Rose poudré') && csv.split('\n').length > 300);
  assert.deepEqual((({ created, updated, errors }) => ({ created, updated, errors: errors.length }))(await status(PM.send('/api/admin/library/color/import', 'POST', { csv }), 200)), { created: 0, updated: 0, errors: 0 }, 'export → import round trip');
  const imp = await status(PM.send('/api/admin/library/color/import', 'POST', { csv: 'fr;ar;en;hex;famille\nSable rose;رملي وردي;Pink sand;#E3C1B0;beige\nNoir;;;#000000;noir\nMauvais;;;xyz;noir' }), 200);
  assert.equal(imp.created, 1); assert.deepEqual(imp.errors.map((e: any) => e.error), ['duplicate_name', 'invalid_hex']);
  // Tailles : série automatique
  assert.equal((await status(PM.send('/api/admin/library/size/generate', 'POST', { group: 'volume', min: 5, max: 45, step: 10, preview: true }), 200)).sizes.length, 5);
  assert.equal((await status(PM.send('/api/admin/library/size/generate', 'POST', { group: 'belts', min: 80, max: 90, step: 2.5 }), 200)).created, 2, 'only new sizes are created');
  await status(PM.send('/api/admin/library/size/generate', 'POST', { group: 'belts', min: 80, max: 10, step: 1 }), 400);
  // Attribut créé sans code + guide des tailles
  const attr = await status(PM.send('/api/admin/library/attribute', 'POST', { name: l('Type de cuir', 'نوع الجلد', 'Leather type'), type: 'buttons', usage: 'variant', options: [{ label: l('Lisse') }, { label: l('Grainé') }], categories: ['sacs'] }), 201);
  assert.deepEqual(attr.item.options.map((o: any) => o.id), ['lisse', 'graine']);
  assert.equal((await status(PM.send('/api/admin/library/size_guide', 'POST', { name: l('Guide marque A'), brand: 'A', columns: ['EU', 'CM'], rows: [['39', '25'], ['', '']] }), 201)).item.rows.length, 1);
  console.log('libraries: ok');
}

// ================= Produit test : 6 couleurs, 24 photos =================
const COLORS = [['bordeaux', 'Bordeaux', '#5E1224'], ['cognac', 'Cognac', '#9A4B22'], ['beige', 'Beige', '#D9C3A0'], ['ivoire', 'Ivoire', '#F6F0DC'], ['rose-poudre', 'Rose poudré', '#E8C4C0'], ['noir', 'Noir', '#000000']] as const;
const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
const upload = async () => { const r = await f('/api/admin/media', { method: 'POST', headers: { Cookie: O.cookie, 'Content-Type': 'image/png', Origin: base }, body: png }); assert.equal(r.status, 201); return ((await r.json()) as any).url as string; };
const photos = new Map<string, string[]>();
for (const [id] of COLORS) photos.set(id, await Promise.all([1, 2, 3, 4].map(upload)));
assert.equal([...photos.values()].flat().length, 24);
const axisColor = { attr: 'couleur', name: l('Couleur', 'اللون', 'Colour'), type: 'color', values: COLORS.map(([id, fr, hex]) => ({ id, label: l(fr), hex: [hex], kind: 'solid', family: id })) };
const gallery = COLORS.map(([id]) => ({ id, images: photos.get(id)!.map((url, i) => ({ url, alt: { fr: `${id} ${i + 1}` } })), videos: [] }));
const product = (id: string, extra: any = {}) => ({ id, name: l(id), price: 300, category: 'sacs', gender: 'women', description: l('x'), features: { fr: [], ar: [], en: [] }, image: '', images: [], additionalImages: [], rating: 0, reviewsCount: 0, inStock: true, stockStatus: 'in_stock', ...extra });
const load = (id: string) => O.json(`/api/admin/products/${id}/variants`);
/** What the editor sends back: every stock with the value read when the form was opened. */
const resend = (d: any) => ({ config: d.config, variants: d.variants.map((v: any) => ({ ...v, stockBefore: v.stock })) });
const pub = async (id: string) => ((await (await f('/api/products')).json()) as any[]).find(p => p.id === id);
const config = { mode: 'variants', cardMode: 'single', axes: [axisColor], colors: gallery, specs: [{ attr: 'genre', name: l('Genre'), value: l('Femme') }], shipping: { weightG: 700 } };
const bagVariants = COLORS.map(([id], i) => ({ options: { couleur: id }, stock: i === 5 ? 0 : 3, price: i === 1 ? 350 : null, cost: 8713.25 + i, isDefault: i === 0 }));
{
  // Brouillon sans prix : rien n'est inventé, rien n'est publiable.
  await status(O.send('/api/products', 'POST', { ...product('sac-test'), price: 0 }), 400, 'price still required by default');
  await status(O.send('/api/products', 'POST', { ...product('sac-test'), price: 0, priceMissing: true, variantConfig: { config, variants: bagVariants.map(v => ({ ...v, price: null, stock: 0 })) } }), 200);
  let d = await load('sac-test'); assert.equal(d.variants.length, 6); assert.equal(new Set(d.variants.map((v: any) => v.sku)).size, 6, 'unique automatic SKUs');
  assert.equal(await pub('sac-test'), undefined, 'draft is private');
  const blocked = await status(O.send('/api/products/sac-test', 'PUT', { ...product('sac-test'), price: 0, priceMissing: true, isActive: true, visibilityChanged: true }), 422);
  assert.equal(blocked.problems[0].code, 'missing_price');
  const ids = d.variants.map((v: any) => v.id);
  const save = (variants: any[], extra: any = {}, cfg: any = config, who = O) => who.send('/api/products/sac-test', 'PUT', { ...product('sac-test'), ...extra, variantConfig: { config: cfg, variants } });
  // Photo manquante : publication refusée
  const noPhoto = { ...config, colors: gallery.map((g, i) => i === 3 ? { ...g, images: [] } : g) };
  assert.deepEqual((await status(save(bagVariants, { isActive: true, visibilityChanged: true }, noPhoto), 422)).problems, [{ code: 'missing_photo', detail: 'Ivoire' }]);
  assert.equal((await load('sac-test')).config.colors[3].images.length, 4, 'a refused save writes nothing');
  await status(save(bagVariants.map((v, i) => ({ ...v, stockBefore: 0, sku: 'SAC-' + i, barcode: i ? '' : '6111234567890' })), { isActive: true, visibilityChanged: true }), 200);
  d = await load('sac-test');
  assert.deepEqual(d.variants.map((v: any) => v.id), ids, 'variant ids are stable'); assert.equal(d.variants[1].stock, 3); assert.equal(d.variants[1].cost, 8714.25);
  // SKU : unicité globale et échange entre deux variantes
  assert.equal((await status(save(bagVariants.map((v, i) => ({ ...v, stock: 3, stockBefore: 3, sku: i < 2 ? 'dup' : 'SAC-' + i }))), 409)).error, 'duplicate_sku');
  let r = resend(await load('sac-test')); [r.variants[0].sku, r.variants[1].sku] = [r.variants[1].sku, r.variants[0].sku];
  await status(save(r.variants), 200, 'two variants can swap their SKU'); r = resend(await load('sac-test')); assert.equal(r.variants[0].sku, 'SAC-1');
  [r.variants[0].sku, r.variants[1].sku] = ['SAC-0', 'SAC-1']; await status(save(r.variants), 200);
  assert.equal((await status(O.send('/api/products', 'POST', { ...product('autre'), variantConfig: { config, variants: [{ options: { couleur: 'noir' }, sku: 'sac-3' }] } }), 409)).error, 'duplicate_sku', 'across products, case-insensitive');
  for (const [bad, code] of [[{ promoPrice: 400 }, 'promo_not_lower'], [{ promoPrice: 200, promoStart: '2026-12-31', promoEnd: '2026-12-01' }, 'invalid_promo_dates'], [{ price: -4 }, 'invalid_price'], [{ stock: -1 }, 'invalid_stock'], [{ options: { couleur: 'camel' } }, 'invalid_combination']] as const) {
    const x = resend(await load('sac-test')).variants; Object.assign(x[0], bad); assert.equal((await status(save(x), 400)).error, code);
  }
  // Permissions : coût et stock
  const pm = await PM.json('/api/admin/products/sac-test/variants'); const canCost = JSON.stringify(pm).includes('"cost"');
  const conf = await CONF.json('/api/admin/products/sac-test/variants'); assert.ok(!canCost && !JSON.stringify(conf).includes('"cost"'), 'purchase prices hidden without product_costs.view');
  await status(save(resend(pm).variants, {}, config, PM), 200); assert.equal((await load('sac-test')).variants[1].cost, 8714.25, 'a save by staff without cost access keeps the cost');
  const x = resend(pm).variants; x[0].stock = 50; assert.equal((await status(save(x, {}, config, PM), 403)).error, 'stock_forbidden');
  await status(save(resend(pm).variants, {}, config, CONF), 403);
  console.log('variant editor API: ok');
}
{
  // ================= Vitrine =================
  const p = await pub('sac-test'), pv = p.variants, raw = JSON.stringify(p);
  assert.equal(pv.items.length, 6); assert.equal(pv.axes[0].values.length, 6);
  assert.ok(!raw.includes('cost') && !raw.includes('purchasePrice') && !/871\d\.25/.test(raw), 'no purchase price in the public catalogue');
  for (const [id] of COLORS) assert.deepEqual(pv.colors.find((c: any) => c.id === id).images.map((i: any) => i.url), photos.get(id)!.map(u => new URL(u).pathname), 'each colour keeps exactly its own 4 photos');
  assert.equal(pv.items[1].price, 350); assert.equal(pv.items[0].price, 300); assert.equal(pv.items[5].available, false);
  assert.equal(p.image, new URL(photos.get('bordeaux')![0]).pathname); assert.deepEqual(p.colors, COLORS.map(c => c[1])); assert.equal(p.specs[0].value.fr, 'Femme');
  const first = await f('/api/products'), etag = first.headers.get('etag')!; assert.ok(etag);
  assert.equal((await f('/api/products', { headers: { 'If-None-Match': etag } })).status, 304);
  assert.match((await f(p.image)).headers.get('cache-control')!, /immutable/);
  const feed = await (await f('/api/feeds/google-merchant.xml')).text();
  assert.equal(feed.split('<item>').length - 1, 6); assert.ok(feed.includes('<g:item_group_id>sac-test</g:item_group_id>') && feed.includes('<g:color>Rose poudré</g:color>') && feed.includes(`variant=${pv.items[2].id}`) && !feed.includes('cost'));
  // Une couleur renommée dans la bibliothèque est mise à jour sur le produit
  await status(PM.send('/api/admin/library/color/cognac', 'PUT', { name: l('Cognac doré', 'كونياك', 'Golden cognac'), hex: ['#9A4B23'] }), 200);
  assert.equal((await pub('sac-test')).variants.axes[0].values[1].label.fr, 'Cognac doré');
  await status(PM.send('/api/admin/library/color/cognac', 'PUT', { name: l('Cognac', 'كونياك', 'Cognac'), hex: ['#9A4B22'] }), 200);
  console.log('storefront data: ok');
}
// ================= Commandes et stock =================
let phone = 611000000;
const buy = (items: any[], subtotal: number) => f('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullName: 'Client Variante', phoneNumber: '0' + phone++, city: 'Agadir', deliveryAddress: 'Rue Test 1, Agadir', items, total: subtotal + (subtotal >= 500 ? 0 : 35) }) });
const setStatus = (id: string, s: string, extra: any = {}) => O.send('/api/orders/' + id, 'PUT', { status: s, ...extra });
{
  const V = (await load('sac-test')).variants, vid = (i: number) => V[i].id;
  const stock = async (i: number) => { const v = (await load('sac-test')).variants[i]; return [v.stock, v.reserved]; };
  assert.equal((await status(buy([{ productId: 'sac-test', quantity: 1 }], 300), 409)).code, 'variant_unavailable', 'the parent alone cannot be ordered');
  assert.equal((await status(buy([{ productId: 'sac-test', variantId: vid(5), quantity: 1 }], 300), 409)).code, 'insufficient_stock', 'sold-out colour');
  await status(buy([{ productId: 'sac-test', variantId: vid(1), quantity: 1 }], 300), 409, 'price is read on the server');
  const { order } = await status(buy([{ productId: 'sac-test', variantId: vid(1), quantity: 2, price: 1 }, { productId: 'sac-test', selectedColor: 'Beige', quantity: 1 }], 1000), 201);
  const [a, b] = order.items;
  assert.deepEqual([a.selectedColor, a.sku, a.price, a.quantity, a.variantId, a.options[0].hex], ['Cognac', 'SAC-1', 350, 2, vid(1), '#9A4B22']);
  assert.equal(a.image, new URL(photos.get('cognac')![0]).pathname, 'photo of the ordered colour'); assert.equal(b.selectedColor, 'Beige', 'older cart resolved by its label');
  assert.deepEqual(await stock(1), [3, 2], 'reserved at checkout');
  assert.equal((await status(buy([{ productId: 'sac-test', variantId: vid(1), quantity: 2 }], 700), 409)).available, 1);
  // Survente : 6 commandes simultanées pour 3 unités
  const race = await Promise.all(Array.from({ length: 6 }, () => buy([{ productId: 'sac-test', variantId: vid(3), quantity: 1 }], 300)));
  assert.equal(race.filter(r => r.status === 201).length, 3, 'never oversold: ' + race.map(r => r.status)); assert.ok(race.every(r => [201, 409].includes(r.status)));
  assert.deepEqual(await stock(3), [3, 3]); assert.equal((await pub('sac-test')).variants.items[3].available, false);
  // Le cycle complet ne déduit qu'une fois
  const step = async (s: string, want: number[], extra: any = {}) => { await status(setStatus(order.id, s, extra), 200); assert.deepEqual(await stock(1), want, s); };
  await status(O.send(`/api/admin/orders/${order.reference}/call`, 'POST', { outcome: 'no_answer' }), 200); assert.deepEqual(await stock(1), [3, 2], 'kept during confirmation');
  await step('confirmed', [3, 2]); await Promise.all([1, 2, 3].map(() => setStatus(order.id, 'shipped'))); assert.deepEqual(await stock(1), [1, 0], 'one deduction for simultaneous updates');
  await step('delivered', [1, 0]); await step('returned', [3, 0]); await step('returned', [3, 0]);
  // Annulation, puis réouverture seulement si le stock existe encore
  const c = (await status(buy([{ productId: 'sac-test', variantId: vid(1), quantity: 3 }], 1050), 201)).order;
  await status(setStatus(c.id, 'cancelled', { cancelReason: 'customer_cancelled' }), 200); assert.deepEqual(await stock(1), [3, 0]);
  const c2 = (await status(buy([{ productId: 'sac-test', variantId: vid(1), quantity: 1 }], 350), 201)).order;
  assert.equal((await status(setStatus(c.id, 'confirmed'), 409)).error, 'insufficient_stock');
  assert.deepEqual(await stock(1), [3, 1]); await status(O.send('/api/orders/' + c2.id, 'DELETE'), 200); assert.deepEqual(await stock(1), [3, 0], 'archived order releases its hold');
  await status(setStatus(c.id, 'confirmed'), 200); assert.deepEqual(await stock(1), [3, 3]);
  // Une variante réservée ne peut pas être supprimée ; une vente pendant l'édition n'est pas écrasée
  const d = resend(await load('sac-test'));
  assert.equal((await status(O.send('/api/products/sac-test', 'PUT', { ...product('sac-test'), variantConfig: { config: d.config, variants: d.variants.filter((_: any, i: number) => i !== 1) } }), 409)).error, 'variant_reserved');
  await status(WH.send(`/api/admin/inventory/${vid(2)}/adjust`, 'POST', { mode: 'add', quantity: 5, reason: 'count' }), 200, 'the stock module knows variants');
  d.variants[2].stock += 1; await status(O.send('/api/products/sac-test', 'PUT', { ...product('sac-test'), variantConfig: d }), 200); assert.deepEqual(await stock(2), [9, 0], 'stock is edited as a difference');
  // Les anciennes commandes sont figées
  d.config.axes[0].values[1].label = l('Autre nom'); const e = resend(await load('sac-test')); e.variants[1].price = 999; e.variants[1].sku = 'NEW-SKU';
  await status(O.send('/api/products/sac-test', 'PUT', { ...product('sac-test'), name: l('Renommé'), variantConfig: { config: d.config, variants: e.variants } }), 200);
  const old = (await O.json('/api/orders')).find((o: any) => o.id === order.id).items[0];
  assert.deepEqual([old.price, old.sku, old.selectedColor, old.productName], [350, 'SAC-1', 'Cognac', 'sac-test'], 'order snapshot unchanged');
  assert.equal(old.unitCost, 8714.25, 'cost snapshot uses the variant cost');
  // Inventaire, mouvements, rapports
  const inv = await WH.json('/api/admin/inventory'); assert.equal(inv.items.filter((i: any) => i.parentId === 'sac-test').length, 6); assert.ok(inv.items.some((i: any) => i.name === 'Renommé — Beige'));
  assert.ok((await WH.json('/api/admin/inventory/movements')).movements.every((m: any) => m.name));
  const today = new Date().toISOString().slice(0, 10), rep = await O.json(`/api/admin/reports/overview?from=${today}&to=${today}`);
  assert.ok(rep.byVariant.some((v: any) => v.key === 'SAC-1') && rep.byColor.some((v: any) => v.key === 'Ivoire'));
  console.log('orders & stock: ok');
}
{
  // ================= Couleur × pointure, produits simples, compatibilité =================
  const shoe = { mode: 'variants', cardMode: 'per_color', colors: [gallery[5], gallery[2]], specs: [], shipping: {}, axes: [{ ...axisColor, values: [axisColor.values[5], axisColor.values[2]] }, { attr: 'pointure', name: l('Pointure'), type: 'buttons', values: ['39', '40'].map(x => ({ id: 'shoes-eu-' + x, label: l(x) })) }] };
  const combos = [['noir', '39', 0], ['noir', '40', 4], ['beige', '39', 2]] as const;
  await status(O.send('/api/products', 'POST', { ...product('chaussure', { category: 'chaussures' }), variantConfig: { config: shoe, variants: combos.map(([c, s, n]) => ({ options: { couleur: c, pointure: 'shoes-eu-' + s }, stock: n })) } }), 200);
  // Publication depuis la liste : le formulaire n'envoie pas les variantes
  const listed = (await O.json('/api/admin/products')).find((p: any) => p.id === 'chaussure'); assert.equal(listed.variantSummary.count, 3); assert.equal(listed.variantSummary.stock, 6);
  await status(O.send('/api/products/chaussure', 'PUT', { ...listed, isActive: true, visibilityChanged: true }), 200);
  const p = await pub('chaussure'); assert.equal(p.variants.items.length, 3); assert.deepEqual(p.sizes, ['39', '40']); assert.equal(p.variantSummary, undefined);
  assert.equal((await status(buy([{ productId: 'chaussure', selectedColor: 'Noir', selectedSize: '39', quantity: 1 }], 300), 409)).code, 'insufficient_stock');
  assert.equal((await status(buy([{ productId: 'chaussure', selectedColor: 'Noir', selectedSize: '40', quantity: 1 }], 300), 201)).order.items[0].selectedSize, '40');
  // Ancien client de l'API : aucune perte de variantes ; retour en produit simple possible, puis restauration
  await status(O.send('/api/products/chaussure', 'PUT', product('chaussure', { category: 'chaussures', colors: ['piraté'] })), 200); assert.equal((await load('chaussure')).variants.length, 3); assert.deepEqual((await pub('chaussure')).colors, ['Noir', 'Beige']);
  await status(O.send('/api/products/chaussure', 'PUT', { ...product('chaussure', { category: 'chaussures' }), variantConfig: { config: { ...shoe, mode: 'simple' } } }), 200);
  assert.equal((await pub('chaussure')).variants, undefined);
  // Produit simple existant : fonctionnement inchangé, SKU figé dans la commande
  const plain = product('simple', { sku: 'SIMPLE-1', image: 'https://images.example/a.jpg', colors: ['Rouge'], sizes: ['M'] });
  await status(O.send('/api/products', 'POST', plain), 200); await status(O.send('/api/products/simple', 'PUT', { ...plain, isActive: true, visibilityChanged: true }), 200);
  const o = (await status(buy([{ productId: 'simple', quantity: 7, selectedColor: 'Rouge', selectedSize: 'M' }], 2100), 201)).order;
  assert.deepEqual([o.items[0].selectedColor, o.items[0].sku, o.items[0].variantId], ['Rouge', 'SIMPLE-1', undefined]);
  // Produit simple suivi en stock
  await status(O.send('/api/products/simple', 'PUT', { ...plain, variantConfig: { config: { mode: 'simple' }, stock: { tracked: true, onHand: 2, before: 0, lowStock: 1 } } }), 200);
  await status(buy([{ productId: 'simple', quantity: 2 }], 600), 201); assert.notEqual((await buy([{ productId: 'simple', quantity: 1 }], 300)).status, 201, 'tracked simple product is not oversold');
  // Suppression d'un attribut utilisé
  assert.equal((await status(O.send('/api/admin/library/color/bleu-globabox', 'DELETE'), 200)).ok, true);
  const logs = JSON.stringify(await O.json('/api/admin/audit?limit=300')); for (const a of ['library.created', 'product.variants_saved', 'library.imported']) assert.ok(logs.includes(a), a);
  console.log('compatibility: ok');
}
console.log('Local variants integration passed: libraries, 24 photos / 6 colours, permissions, price, atomic stock, order snapshots, feed, compatibility');
