/** Genre Homme / Femme de bout en bout sur le vrai Worker et une base D1 locale (scripts/test-local-gender.sh). */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const base = process.env.GB_TEST_BASE_URL!; let cookie = '';
const call = (path: string, method = 'GET', body?: unknown) => fetch(base + path, { method, headers: { Origin: base, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
const ok = async (r: Response | Promise<Response>, status = 200) => { const x = await r, text = await x.text(); assert.equal(x.status, status, `${x.url} → ${x.status} ${text.slice(0, 300)}`); try { return JSON.parse(text); } catch { return text; } };
const sql = (q: string) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--config', 'wrangler.staging.jsonc', '--local', '--persist-to', process.env.GB_TEST_PERSIST!, '--json', '--command', q], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))[0].results as any[];
const login = await call('/api/admin/login', 'POST', { username: 'ci_test_admin', password: 'CI_Only_Not_A_Real_Password_2026' });
assert.equal(login.status, 200); cookie = login.headers.get('set-cookie')!.split(';')[0];

const product = (id: string, o: any = {}) => ({ id, name: { fr: o.nom || id, ar: '', en: '' }, price: 150, originalPrice: 180, category: 'portefeuilles', subcategory: 'portefeuilles', description: { fr: 'Pour homme', ar: '', en: '' }, features: { fr: [], ar: [], en: [] }, image: 'https://example.test/a.jpg', images: ['https://example.test/a.jpg'], additionalImages: [], inStock: true, stockStatus: 'in_stock', isActive: false, ...o });
const put = (p: any) => call('/api/products/' + p.id, 'PUT', { ...p, visibilityChanged: true });
const shop = async () => await ok(call('/api/products')) as any[], find = async (id: string) => (await shop()).find(p => p.id === id);

// ----- Publication : le genre est obligatoire -----
const flou = product('flou'); await ok(call('/api/products', 'POST', flou));
assert.deepEqual((await ok(put({ ...flou, isActive: true }), 422)).problems, [{ code: 'missing_gender' }], 'une description ne suffit pas');
await ok(put({ ...flou, gender: 'men', isActive: true }));
assert.equal((await find('flou')).gender, 'men');
// Un ancien client qui n'envoie pas le genre ne l'efface pas.
await ok(put({ ...flou, isActive: true })); assert.equal((await find('flou')).gender, 'men');

// ----- Produits d'avant la migration : écrits sans genre, déjà en ligne -----
const old = (id: string, o: any) => { const p = product(id, { ...o, isActive: true }); sql(`INSERT INTO products (id,data_json,category,name_fr,price_mad,image_url,active) VALUES ('${id}','${JSON.stringify(p).replace(/'/g, "''")}','${p.category}','${p.name.fr.replace(/'/g, "''")}',150,'',1)`); };
old('ancien-femme', { nom: 'Portefeuille femme beige' }); old('ancien-flou', { nom: 'Portefeuille rose' }); old('ancien-parfum', { nom: 'Eau de parfum', category: 'parfums', subcategory: 'parfums-femme' });
assert.equal((await find('ancien-femme')).gender, 'women'); assert.equal((await find('ancien-flou')).gender, undefined, 'jamais classé par la couleur');
// Toujours modifiable sans être dépublié.
await ok(put({ ...product('ancien-flou', { nom: 'Portefeuille rose' }), price: 140, isActive: true })); assert.equal((await find('ancien-flou')).price, 140);

const preview = await ok(call('/api/admin/products/gender', 'POST', { auto: true, dryRun: true }));
assert.deepEqual(preview.wouldUpdate, { 'ancien-femme': 'women', 'ancien-parfum': 'women' }); assert.deepEqual(preview.toVerify, ['ancien-flou']);
const before = sql("SELECT id, active, price_mad FROM products ORDER BY id");
const auto = await ok(call('/api/admin/products/gender', 'POST', { auto: true })); assert.deepEqual(auto.updated.sort(), ['ancien-femme', 'ancien-parfum']);
assert.deepEqual(sql("SELECT id, active, price_mad FROM products ORDER BY id"), before, 'ni identifiant, ni visibilité, ni prix modifiés');
assert.equal(sql('SELECT COUNT(*) AS n FROM product_gender_backup')[0].n, 2);
await ok(call('/api/admin/products/gender', 'POST', { ids: ['ancien-parfum'], gender: 'men' }));
const parfum = await find('ancien-parfum'); assert.deepEqual([parfum.gender, parfum.subcategory], ['men', 'parfums-homme'], 'sous-catégorie du même genre');
for (const bad of [{ ids: ['flou'], gender: 'unisexe' }, { ids: [], gender: 'men' }, { ids: ["x' OR 1=1"], gender: 'men' }]) await ok(call('/api/admin/products/gender', 'POST', bad), 400);
{ const c = cookie; cookie = ''; await ok(call('/api/admin/products/gender', 'POST', { ids: ['flou'], gender: 'women' }), 401); cookie = c; }

// ----- Produit à variantes : la caractéristique « Genre » et les variantes suivent -----
const l = (fr: string) => ({ fr, ar: fr, en: fr });
const config = { mode: 'variants', cardMode: 'single', axes: [{ attr: 'couleur', name: l('Couleur'), type: 'color', values: [{ id: 'noir', label: l('Noir'), hex: ['#000000'], kind: 'solid', family: 'noir' }, { id: 'rouge', label: l('Rouge'), hex: ['#cc0000'], kind: 'solid', family: 'rouge' }] }], colors: ['noir', 'rouge'].map(id => ({ id, images: [{ url: `https://example.test/${id}.jpg`, alt: { fr: id } }], videos: [] })), specs: [{ attr: 'genre', name: l('Genre'), value: { fr: 'Femme', ar: 'نساء', en: 'Women' }, filterable: true }] };
const saved = await call('/api/products', 'POST', { ...product('sac', { category: 'sacs', subcategory: 'sacs-main' }), variantConfig: { config, variants: [{ options: { couleur: 'noir' }, sku: 'S-N', stock: 3, active: true, position: 0 }, { options: { couleur: 'rouge' }, sku: 'S-R', stock: 0, active: true, position: 1, price: 170 }] } });
await ok(saved); await ok(put({ ...product('sac', { category: 'sacs', subcategory: 'sacs-main' }), isActive: true }));
const sac = await find('sac'); assert.equal(sac.gender, 'women', 'déduit de la caractéristique'); const variants = JSON.stringify(sac.variants);
await ok(call('/api/admin/products/gender', 'POST', { ids: ['sac'], gender: 'men' }));
const sacH = await find('sac'); assert.equal(sacH.gender, 'men'); assert.equal(sacH.specs.find((s: any) => s.attr === 'genre').value.fr, 'Homme'); assert.equal(JSON.stringify(sacH.variants), variants, 'couleurs, stocks et prix inchangés');

// ----- Adresses propres et référencement -----
const page = async (path: string, status = 200) => await ok(call(path), status) as string;
const hp = await page('/fr/homme/portefeuilles'); assert.match(hp, /<title>Portefeuilles Homme \| /); assert.match(hp, /rel="canonical" href="https:\/\/globabox\.com\/fr\/homme\/portefeuilles"/); assert.match(hp, /content="index, follow"/); assert.match(hp, /<div id="root">/);
assert.match(await page('/ar/femme/portefeuilles'), /<html lang="ar" dir="rtl">/); assert.match(await page('/en/homme/parfums'), /<title>Men’s/);
assert.match(await page('/fr/homme/montres'), /content="noindex, follow"/, 'page vide non indexée'); await page('/fr/homme/inconnu', 404); await page('/fr'); await page('/?category=sacs'); await page('/?product=sac');
const map = await page('/sitemap.xml'); for (const u of ['/fr/homme/portefeuilles', '/ar/femme/portefeuilles', '/en/homme/sacs', '?category=sacs', '?product=sac']) assert.ok(map.includes(u), u); assert.ok(!map.includes('/homme/montres') && !map.includes('category=women'));

// ----- Catégories du marchand -----
const cat = { id: 'casquettes', name: { fr: 'Casquettes' }, image: 'https://example.test/c.jpg', isActive: true, subcategories: [{ id: 'casquettes-homme', name: { fr: 'Casquettes Homme' }, gender: 'men' }] };
await ok(call('/api/admin/categories', 'POST', cat), 201).catch(async () => ok(call('/api/admin/categories', 'PUT', cat)));
assert.ok(!(await ok(call('/api/categories'))).some((c: any) => c.id === 'casquettes'), 'masquée par défaut');
await ok(call('/api/admin/categories/casquettes', 'PUT', { ...cat, storefront: true })); assert.deepEqual((await ok(call('/api/categories'))).find((c: any) => c.id === 'casquettes').subcategories[0].gender, 'men');
await ok(call('/api/products', 'POST', product('casq', { category: 'casquettes', gender: 'men' }))); await ok(put(product('casq', { category: 'casquettes', gender: 'men', isActive: true })));
assert.match(await page('/fr/homme/casquettes'), /<title>Casquettes Homme/);
console.log('local gender tests passed');
