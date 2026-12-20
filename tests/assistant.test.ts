import assert from 'node:assert/strict';
import { detectLanguage, normalize } from '../cloudflare/assistant/text';
import { parseMessage } from '../cloudflare/assistant/intent';
import { handleAssistant, parseAssistantRequest, type AssistantDeps } from '../cloudflare/assistant/handler';
import { cleanTranscript, transcribeRequest, isPromptEcho, STT_PROMPTS } from '../cloudflare/assistant/stt';
import { normalizeForSpeech, darijaLatinToArabic } from '../src/globaSpeech';
import { synthesize, buildSsml, cleanForSpeech } from '../cloudflare/assistant/tts';
import { parseAiReply, AiProviderError, type AiProvider, type ChatMessage } from '../cloudflare/assistant/provider';
import worker from '../cloudflare/worker';

const P = (id: string, category: string, price: number, extra: Record<string, unknown> = {}) => ({
  id, category, price, isActive: true, inStock: true, image: `https://img.example/${id}.jpg`, images: [],
  name: { fr: id.replace(/-/g, ' '), ar: id, en: id.replace(/-/g, ' ') },
  description: { fr: '', ar: '', en: '' }, features: { fr: [], ar: [], en: [] }, rating: 4, reviewsCount: 0,
  supplier: 'SECRET-SUPPLIER', sourceUrl: 'https://supplier.example/x', ...extra,
});

const catalog = [
  P('sac-cabas-noir', 'sacs', 280, { colors: ['Noir'], name: { fr: 'Sac cabas noir', ar: 'ساك كاباس', en: 'Black tote bag' } }),
  P('sac-bandouliere-noir', 'sacs', 199, { colors: ['Noir', 'Marron'], originalPrice: 259 }),
  P('sac-mini-noir', 'sacs', 120, { colors: ['Noir'] }),
  P('sac-luxe-marron', 'sacs', 450, { colors: ['Marron'] }),
  P('sac-beige', 'sacs', 350, { colors: ['Beige'], bestSeller: true }),
  P('sac-noir-rupture', 'sacs', 150, { colors: ['Noir'], inStock: false, stockStatus: 'out_of_stock' }),
  P('sandale-cuir', 'sandales', 220, { sizes: ['38', '39', '40', '41', '42'], colors: ['Camel'] }),
  P('sandale-femme', 'sandales', 180, { sizes: ['36', '37', '38'] }),
  P('parfum-homme-bois', 'parfums', 390, { name: { fr: 'Parfum homme boisé', ar: 'عطر رجالي', en: 'Woody men perfume' } }),
  P('parfum-femme-rose', 'parfums', 360, { name: { fr: 'Parfum femme rose', ar: 'عطر نسائي', en: 'Rose women perfume' } }),
  P('montre-acier', 'montres', 520, { name: { fr: 'Montre homme acier', ar: 'ساعة', en: 'Steel men watch' } }),
  P('collier-dore', 'bijoux', 149, { colors: ['Doré'] }),
  P('brouillon', 'sacs', 100, { isActive: false }),
];

class FakeProvider implements AiProvider {
  readonly name = 'fake'; readonly model = 'fake';
  calls: ChatMessage[][] = [];
  constructor(private readonly answer: (msgs: ChatMessage[]) => unknown) {}
  async generate(messages: ChatMessage[]) { this.calls.push(messages); return parseAiReply(this.answer(messages)); }
}

const quota = (n = 100) => {
  let left = n, exhausted = false;
  return { async consume() { if (exhausted || left <= 0) return false; left--; return true; }, async exhaust() { exhausted = true; }, async remaining() { return exhausted ? 0 : left; }, get exhausted() { return exhausted; } };
};
const deps = (provider: AiProvider | null = null, q = quota()): AssistantDeps => ({
  products: async () => catalog.filter(p => p.isActive),
  categories: async () => [
    { id: 'sacs', name: { fr: 'Sacs', ar: 'الحقائب', en: 'Bags' } },
    { id: 'sandales', name: { fr: 'Sandales', ar: 'الصنادل', en: 'Sandals' } },
    { id: 'parfums', name: { fr: 'Parfums', ar: 'العطور', en: 'Fragrances' } },
    { id: 'montres', name: { fr: 'Montres', ar: 'الساعات', en: 'Watches' } },
    { id: 'bijoux', name: { fr: 'Bijoux', ar: 'المجوهرات', en: 'Jewelry' } },
    { id: 'ceintures-luxe', name: { fr: 'Ceintures de luxe', ar: 'أحزمة فاخرة', en: 'Luxury belts' } },
  ],
  provider, quota: q,
});
const ask = (message: string, extra: Record<string, unknown> = {}) => {
  const req = parseAssistantRequest({ message, uiLanguage: 'fr', history: [], state: { productIds: [] }, context: { cart: [] }, ...extra });
  assert.ok(req, 'request parses: ' + message);
  return req!;
};

// ---- Language detection ----
assert.equal(detectLanguage('بغيت ساك كحل بأقل من 300 درهم', 'fr'), 'ar');
assert.equal(detectLanguage('Bghit chi sac noir b 250dh', 'fr'), 'darija_latin');
assert.equal(detectLanguage('Je cherche un parfum pour homme.', 'en'), 'fr');
assert.equal(detectLanguage('Show me your best handbags under 400 MAD.', 'fr'), 'en');
assert.equal(normalize('صندالة مقاس ٤٢'), 'صنداله مقاس 42');

// ---- Intent parsing (examples from the specification) ----
{
  const p = parseMessage('بغيت ساك كحل بأقل من 300 درهم');
  assert.deepEqual(p.filters.categories, ['sacs']); assert.deepEqual(p.filters.colors, ['noir']); assert.equal(p.filters.maxPrice, 300);
}
{
  const p = parseMessage('Bghit chi sac noir b 250dh');
  assert.deepEqual(p.filters.categories, ['sacs']); assert.deepEqual(p.filters.colors, ['noir']); assert.equal(p.filters.maxPrice, 250);
}
{
  const p = parseMessage('عندكم شي صندالة مقاس 42؟');
  assert.deepEqual(p.filters.categories, ['sandales']); assert.equal(p.filters.size, '42'); assert.equal(p.filters.maxPrice, undefined);
}
{
  const p = parseMessage('Je cherche un parfum pour homme.');
  assert.deepEqual(p.filters.categories, ['parfums']); assert.equal(p.filters.gender, 'men');
}
{
  const p = parseMessage('Show me your best handbags under 400 MAD.');
  assert.deepEqual(p.filters.categories, ['sacs']); assert.equal(p.filters.maxPrice, 400); assert.equal(p.best, true);
}
{
  const p = parseMessage('شنو عندكم مناسب كهدية لمراتي؟');
  assert.equal(p.filters.gift, true); assert.equal(p.filters.gender, 'women'); assert.equal(p.topic, 'search');
}
assert.equal(parseMessage('بغيت نشوف شي حاجة بحال هاد الموديل').topic, 'similar');
assert.equal(parseMessage('Something cheaper').refinement, true);
assert.equal(parseMessage('Infos sur cet article').topic, 'product_question');
assert.equal(parseMessage('wach had sac kayn b lon kahwi?').topic, 'search');
assert.deepEqual(parseMessage('Do you have it in brown?').filters.colors, ['marron']);
assert.equal(parseMessage('black or white bag').filters.colors?.includes('dore'), false);
assert.equal(parseMessage('Quels sont les frais de livraison ?').topic, 'delivery');
assert.deepEqual(parseMessage('ceintures de luxe', [{ id: 'ceintures-luxe', names: ['ceintures de luxe'] }]).filters.categories?.includes('ceintures-luxe'), true);

// ---- Navigation & cart commands (examples from the specification) ----
{
  const p = parseMessage('وريني الصاكوات ديال العيالات');
  assert.deepEqual(p.filters.categories, ['sacs']); assert.equal(p.filters.gender, 'women'); assert.equal(p.open, true);
}
{ const p = parseMessage('قلب ليا على شي صباط فيه 42'); assert.deepEqual(p.filters.categories, ['chaussures']); assert.equal(p.filters.size, '42'); }
{ const p = parseMessage('وريني جميع المنتجات أقل من 200 درهم'); assert.equal(p.filters.maxPrice, 200); assert.equal(p.allProducts, true); assert.equal(p.filters.categories, undefined); }
assert.equal(parseMessage('زيد ليا هاد المنتج فالسلة').topic, 'cart_add');
assert.equal(parseMessage('حل ليا السلة').topic, 'cart');
assert.equal(parseMessage('بغيت نكمل الكوموند').topic, 'checkout');
assert.equal(parseMessage('فين وصلات الطلبية ديالي؟').topic, 'tracking');
assert.equal(parseMessage('رجعني للصفحة الرئيسية').topic, 'home');
{ const p = parseMessage('Montre-moi les nouveautés.'); assert.equal(p.filters.newOnly, true); assert.equal(p.filters.categories, undefined); assert.equal(p.open, true); }
assert.equal(parseMessage('Compare ces deux produits.').topic, 'compare');
assert.equal(parseMessage('حيد هاد المنتج من السلة').topic, 'cart_remove');
{ const p = parseMessage('mets la quantité à 2 dans le panier'); assert.equal(p.topic, 'cart_update'); assert.equal(p.quantity, 2); }
assert.equal(parseMessage('kifach nkhalas?').topic, 'payment');
assert.deepEqual(parseMessage('je cherche une montre').filters.categories, ['montres']);
assert.equal(parseMessage('avec quoi porter ce sac ?').topic, 'outfit');

(async () => {
  // ---- Catalog fallback (no AI provider) ----
  {
    const r = await handleAssistant(ask('بغيت ساك كحل بأقل من 300 درهم'), deps(null));
    assert.equal(r.mode, 'catalog'); assert.equal(r.aiAvailable, false); assert.equal(r.language, 'ar');
    assert.deepEqual(r.products.map(p => p.id).sort(), ['sac-bandouliere-noir', 'sac-cabas-noir', 'sac-mini-noir']);
    assert.ok(r.products.every(p => p.stockStatus !== 'out_of_stock'), 'out-of-stock never recommended');
    const any = r.products[0] as any;
    assert.equal(any.supplier, undefined); assert.equal(any.sourceUrl, undefined);
    assert.equal(r.products.find(p => p.id === 'sac-bandouliere-noir')!.discountPercent, 23);
  }
  {
    const r = await handleAssistant(ask('عندكم شي صندالة مقاس 42؟'), deps(null));
    assert.deepEqual(r.products.map(p => p.id), ['sandale-cuir']);
  }
  {
    const r = await handleAssistant(ask('sandales taille 45'), deps(null));
    assert.ok(r.products.length > 0, 'alternatives when size unavailable');
    assert.match(r.reply, /taille/);
  }
  {
    const r = await handleAssistant(ask('Je cherche un parfum pour homme.'), deps(null));
    assert.deepEqual(r.products.map(p => p.id), ['parfum-homme-bois']);
  }
  {
    // Conversation context: black bags → cheaper → in brown
    const first = await handleAssistant(ask('Show me black bags'), deps(null));
    assert.ok(first.products.length >= 2);
    const shownState = { filters: first.state.filters, productIds: ['sac-cabas-noir'] };
    const cheaper = await handleAssistant(ask('Something cheaper', { state: shownState }), deps(null));
    const minPrice = 280;
    const none = await handleAssistant(ask('moins cher', { state: { filters: first.state.filters, productIds: ['sac-mini-noir'] } }), deps(null));
    assert.ok(none.products.every(p => p.price < 120), 'never suggests pricier items for a cheaper request');
    assert.ok(cheaper.products.length > 0 && cheaper.products.every(p => p.price < minPrice && p.category === 'sacs'), 'cheaper keeps category');
    const brown = await handleAssistant(ask('Do you have it in brown?', { state: first.state }), deps(null));
    assert.ok(brown.products.length > 0 && brown.products.every(p => p.category === 'sacs' && (p.colors || []).includes('Marron')));
  }
  {
    const r = await handleAssistant(ask('bghit nchouf chi haja b7al hada', { context: { productId: 'sac-cabas-noir', cart: [] } }), deps(null));
    assert.ok(r.products.length && r.products.every(p => p.category === 'sacs' && p.id !== 'sac-cabas-noir'));
  }
  {
    const r = await handleAssistant(ask('mon panier', { context: { cart: [{ productId: 'sac-beige', quantity: 1, price: 300 }, { productId: 'sac-noir-rupture', quantity: 1 }] } }), deps(null));
    assert.match(r.reply, /350 MAD/); assert.match(r.reply, /Livraison : 35 DH/); assert.match(r.reply, /sac noir rupture|plus disponible/);
  }
  {
    const r = await handleAssistant(ask('comparer', { state: { productIds: ['sac-cabas-noir', 'sac-beige'] } }), deps(null));
    assert.match(r.reply, /280 MAD/); assert.match(r.reply, /350 MAD/);
  }
  {
    const r = await handleAssistant(ask('livraison ?'), deps(null));
    assert.match(r.reply, /35 DH/); assert.equal(r.products.length, 0);
  }

  // ---- AI path: ids are validated against live candidates ----
  {
    const provider = new FakeProvider(() => ({ response: JSON.stringify({ reply: 'Voici deux sacs noirs : sac-cabas-noir.', productIds: ['sac-cabas-noir', 'invented-id', 'brouillon'], quickReplies: ['Moins cher'] }) }));
    const r = await handleAssistant(ask('sac noir'), deps(provider));
    assert.equal(r.mode, 'ai'); assert.equal(r.reply, 'Voici deux sacs noirs : Sac cabas noir.', 'leaked ids replaced by names');
    assert.equal(r.products[0].id, 'sac-cabas-noir');
    assert.ok(!r.products.some(p => p.id === 'invented-id' || p.id === 'brouillon'), 'invented / draft ids dropped');
    const prompt = provider.calls[0].map(m => m.content).join('\n');
    assert.ok(!prompt.includes('montre-acier'), 'only candidates are sent, not the whole catalog');
    assert.ok(!prompt.includes('SECRET-SUPPLIER'));
  }
  {
    const provider = new FakeProvider(() => ({ reply: 'Hahoma sac noir بـ 280 DH', productIds: ['sac-cabas-noir'] }));
    const r = await handleAssistant(ask('Bghit chi sac noir'), deps(provider));
    assert.equal(r.reply, 'Hahoma sac noir b 280 DH');
  }
  {
    const q = quota();
    const provider: AiProvider = { name: 'x', model: 'x', async generate() { throw new AiProviderError('429 neurons exhausted', 'quota'); } };
    const r = await handleAssistant(ask('sac noir'), deps(provider, q));
    assert.equal(r.mode, 'catalog'); assert.equal(q.exhausted, true); assert.ok(r.products.length > 0);
  }
  {
    const provider = new FakeProvider(() => 'not json at all');
    const r = await handleAssistant(ask('sac noir'), deps(provider));
    assert.equal(r.mode, 'catalog', 'invalid model output falls back');
  }
  {
    const provider = new FakeProvider(() => ({ reply: 'x', productIds: [] }));
    const r = await handleAssistant(ask('sac noir'), deps(provider, quota(0)));
    assert.equal(r.mode, 'catalog'); assert.equal(provider.calls.length, 0, 'daily budget respected');
  }
  // Commands produce allowlisted actions and never call the AI model.
  {
    const provider = new FakeProvider(() => ({ reply: 'x', productIds: [] }));
    const d = deps(provider);
    const nav = await handleAssistant(ask('وريني الصاكوات ديال العيالات'), d);
    assert.deepEqual(nav.actions[0], { type: 'navigate', target: 'category', categoryId: 'sacs', minPrice: undefined, maxPrice: undefined, auto: true });
    const price = await handleAssistant(ask('وريني جميع المنتجات أقل من 200 درهم'), deps(null));
    assert.equal((price.actions[0] as any).target, 'catalog'); assert.equal((price.actions[0] as any).maxPrice, 200);
    assert.ok(price.products.every(p => p.price <= 200));
    const add = await handleAssistant(ask('زيد ليا هاد المنتج فالسلة', { context: { productId: 'sandale-cuir', cart: [] } }), d);
    assert.equal(add.mode, 'store'); assert.equal(add.actions[0].type, 'cart_add'); assert.equal((add.actions[0] as any).product.id, 'sandale-cuir');
    const addOut = await handleAssistant(ask('ajoute ce produit au panier', { context: { productId: 'sac-noir-rupture', cart: [] } }), d);
    assert.equal(addOut.actions.length, 0); assert.ok(addOut.products.length > 0, 'alternatives for an unavailable product');
    const cart = [{ productId: 'sac-beige', quantity: 1, price: 350 }];
    const rm = await handleAssistant(ask('حيد هاد المنتج من السلة', { context: { cart } }), d);
    assert.equal(rm.actions[0].type, 'cart_remove');
    const up = await handleAssistant(ask('mets la quantité à 3 dans le panier', { context: { cart } }), d);
    assert.deepEqual([(up.actions[0] as any).quantity, (up.actions[0] as any).previousQuantity], [3, 1]);
    const co = await handleAssistant(ask('بغيت نكمل الكوموند', { context: { cart } }), d);
    assert.equal((co.actions[0] as any).target, 'checkout');
    const coEmpty = await handleAssistant(ask('bghit nkemel commande'), d);
    assert.equal(coEmpty.actions.length, 0);
    const tr = await handleAssistant(ask('فين وصلات الطلبية ديالي؟'), d);
    assert.equal((tr.actions[0] as any).target, 'tracking'); assert.ok(!/GB-[A-Z0-9]{6}/.test(tr.reply));
    const home = await handleAssistant(ask('رجعني للصفحة الرئيسية'), d);
    assert.equal((home.actions[0] as any).target, 'home');
    assert.equal(provider.calls.length, 1, 'only the product search used the AI; commands never spend AI quota');
  }
  assert.equal(parseAssistantRequest({ message: '' }), null);
  assert.equal(parseAssistantRequest({ message: 'x'.repeat(501) }), null);

  // ---- Worker route (mock D1, no AI binding) ----
  const products = catalog.filter(p => p.isActive);
  const db: any = { prepare(sql: string) { return { bind() { return this; },
    async all() { if (sql.includes('FROM category_overrides')) return { results: [] }; if (sql.includes('FROM products')) return { results: products.map(p => ({ id: p.id, data_json: JSON.stringify(p) })) }; return { results: [] }; },
    async run() { return { success: true, meta: { changes: 0 } }; }, async first() { return null; } }; } };
  const env: any = { DB: db, CHECKOUT_RATE_LIMITER: { limit: async () => ({ success: true }) }, ADMIN_RATE_LIMITER: { limit: async () => ({ success: true }) } };
  const res = await worker.fetch(new Request('https://x.test/api/assistant', { method: 'POST', body: JSON.stringify({ message: 'Bghit chi sac noir b 250dh', uiLanguage: 'fr' }) }), env);
  assert.equal(res.status, 200);
  const data: any = await res.json();
  assert.equal(data.mode, 'catalog'); assert.equal(data.language, 'darija_latin');
  assert.deepEqual(data.products.map((p: any) => p.id).sort(), ['sac-bandouliere-noir', 'sac-mini-noir']);
  const status: any = await (await worker.fetch(new Request('https://x.test/api/assistant/status'), env)).json();
  assert.deepEqual(status, { ai: false, mode: 'catalog', provider: null, stt: false, tts: false });
  const limited = await worker.fetch(new Request('https://x.test/api/assistant', { method: 'POST', body: '{"message":"hi"}' }),
    { ...env, CHECKOUT_RATE_LIMITER: { limit: async () => ({ success: false }) } });
  assert.equal(limited.status, 429);

  // ---- Speech-to-text route ----
  assert.equal(cleanTranscript('Thank you.'), '');
  assert.equal(cleanTranscript('ترجمة نانسي قنقر'), '');
  assert.equal(cleanTranscript('Sous-titres réalisés par la communauté d\'Amara.org'), '');
  assert.equal(cleanTranscript('بغيت بغيت بغيت بغيت بغيت بغيت'), '');
  assert.equal(cleanTranscript(' بغيت شي ساك كحل '), 'بغيت شي ساك كحل');
  const audio = new Uint8Array(4000).fill(7);
  const noAi = await worker.fetch(new Request('https://x.test/api/assistant/transcribe', { method: 'POST', headers: { 'content-type': 'audio/webm' }, body: audio }), env);
  assert.equal(noAi.status, 503);
  const sttCounter = { n: 0 };
  const quotaDb: any = { prepare(sql: string) { return { bind() { return this; },
    async run() { if (sql.startsWith('INSERT INTO assistant_usage (day, ai_calls) VALUES (?, 1)')) { sttCounter.n++; return { meta: { changes: sttCounter.n <= 2 ? 1 : 0 } }; } return { success: true, meta: { changes: 0 } }; },
    async first() { return { ai_calls: sttCounter.n }; }, async all() { return { results: [] }; } }; } };
  const seen: any[] = [];
  const sttEnv: any = { ...env, DB: quotaDb, ASSISTANT_STT_DAILY_LIMIT: '2', AI: { async run(model: string, input: any) { seen.push({ model, input }); return { text: ' Bghit chi sac  ', transcription_info: { language: 'ar', duration: 2.4, duration_after_vad: 1.9 } }; } } };
  const post = (body: Uint8Array, type = 'audio/webm;codecs=opus', q = '?lang=ar') => worker.fetch(new Request('https://x.test/api/assistant/transcribe' + q, { method: 'POST', headers: { 'content-type': type }, body }), sttEnv);
  const ok1: any = await (await post(audio)).json();
  assert.deepEqual(ok1, { text: 'Bghit chi sac', empty: false, language: 'ar', duration: 2.4 });
  assert.equal(seen[0].model, '@cf/openai/whisper-large-v3-turbo'); assert.equal(seen[0].input.language, 'ar'); assert.equal(typeof seen[0].input.audio, 'string');
  assert.equal((await post(audio, 'text/plain')).status, 415);
  assert.equal((await post(new Uint8Array(1_600_000))).status, 413);
  await post(audio, 'audio/mp4', '?lang=xx'); assert.equal(seen[1].input.language, undefined, 'unknown language hints are dropped');
  assert.equal((await post(audio)).status, 429, 'daily STT cap enforced');

  // ---- Server text-to-speech (Azure neural voices) ----
  const noKey = await worker.fetch(new Request('https://x.test/api/assistant/tts', { method: 'POST', body: JSON.stringify({ text: 'سلام', lang: 'ar' }) }), env);
  assert.equal(noKey.status, 503, 'no provider without server secrets');
  assert.ok(buildSsml('a < b & "c"', { name: 'ar-MA-MounaNeural', locale: 'ar-MA' }, 'ar').includes('a &lt; b &amp; &quot;c&quot;'));
  assert.equal(cleanForSpeech('Sac à 330 MAD 👜 https://x.y/z **top**'), 'Sac à 330 dirhams top');
  let used = 0; const calls: any[] = [];
  const ttsDb: any = { prepare(sql: string) { return { args: [] as any[], bind(...a: any[]) { this.args = a; return this; },
    async run() { if (sql.startsWith('INSERT INTO assistant_usage')) { const add = this.args[1], lim = this.args[2]; if (used + add <= lim) { used += add; return { meta: { changes: 1 } }; } return { meta: { changes: 0 } }; } return { meta: { changes: 0 } }; },
    async first() { return { ai_calls: used }; } }; } };
  const ttsEnv: any = { DB: ttsDb, AZURE_SPEECH_KEY: 'k-secret', AZURE_SPEECH_REGION: 'westeurope', ASSISTANT_TTS_DAILY_CHARS: '40' };
  const fakeAzure = async (url: string, init: any) => { calls.push({ url, init }); return new Response(new Uint8Array([0xff, 0xf3, 1, 2]), { status: 200, headers: { 'content-type': 'audio/mpeg' } }); };
  const r1 = await synthesize(ttsEnv, { text: 'واخا، هاهو الساك', lang: 'ar' }, fakeAzure as any);
  assert.equal(r1.status, 200); assert.equal(r1.headers.get('content-type'), 'audio/mpeg'); assert.equal(r1.headers.get('x-globa-voice'), 'ar-MA-MounaNeural');
  assert.equal(calls[0].url, 'https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1');
  assert.ok(String(calls[0].init.body).includes('ar-MA-MounaNeural') && String(calls[0].init.body).includes('xml:lang="ar-MA"'));
  assert.equal(calls[0].init.headers['Ocp-Apim-Subscription-Key'], 'k-secret');
  const r2 = await synthesize(ttsEnv, { text: 'Bonjour', lang: 'fr' }, fakeAzure as any);
  assert.equal(r2.status, 200); assert.ok(String(calls[1].init.body).includes('fr-FR-DeniseNeural'));
  assert.equal((await synthesize(ttsEnv, { text: 'x'.repeat(30), lang: 'en' }, fakeAzure as any)).status, 429, 'daily character cap');
  const bad = await synthesize({ ...ttsEnv, ASSISTANT_TTS_DAILY_CHARS: '1000' }, { text: 'hi', lang: 'en' }, (async () => new Response('no', { status: 401 })) as any);
  assert.equal(bad.status, 502); assert.ok(!JSON.stringify(await bad.json()).includes('k-secret'), 'key never echoed');
  const st: any = await (await worker.fetch(new Request('https://x.test/api/assistant/status'), { ...env, AZURE_SPEECH_KEY: 'k', AZURE_SPEECH_REGION: 'westeurope', DB: { prepare() { return { bind() { return this; }, async run() { return {}; }, async first() { return { ai_calls: 0 }; } }; } } })).json();
  assert.equal(st.tts, true); assert.equal(st.ttsVoice, 'ar-MA-MounaNeural');

  // ---- Multilingual voice: language detection, Darija speech, pronunciation ----
  assert.equal(detectLanguage('bghit un sac noir pour ma femme', 'fr'), 'darija_latin', 'Darija with French words stays Darija');
  assert.equal(detectLanguage('wach kayn had sac f lkahwi', 'ar'), 'darija_latin', 'Darija in Latin letters independent of UI');
  assert.equal(detectLanguage('Je voudrais un parfum pour homme', 'ar'), 'fr', 'French detected on the Arabic interface');
  assert.equal(detectLanguage('واش عندكم شي صاك كحل؟ prix ?', 'fr'), 'ar', 'Arabic script on the French interface');
  assert.equal(detectLanguage('oui', 'fr', 'ar'), 'ar', 'a one-word reply keeps the conversation language');
  assert.equal(detectLanguage('42', 'fr', 'darija_latin'), 'darija_latin');
  assert.equal(detectLanguage('Je cherche plutôt une montre en acier', 'ar', 'ar'), 'fr', 'a real switch is followed');
  assert.equal(parseAssistantRequest({ message: 'ok', uiLanguage: 'fr', conversationLanguage: 'darija_latin' })!.conversationLanguage, 'darija_latin');
  assert.equal(parseAssistantRequest({ message: 'ok', uiLanguage: 'fr', conversationLanguage: 'klingon' })!.conversationLanguage, undefined);

  const dl = await handleAssistant(ask('bghit chi sac k7el ta7t 300dh'), deps());
  assert.equal(dl.language, 'darija_latin'); assert.equal(dl.speechLang, 'ar', 'Darija in Latin letters uses the Moroccan voice');
  assert.ok(dl.speech && /[\u0600-\u06FF]/.test(dl.speech), 'catalog reply has an Arabic-script speech text');
  const dlAi = await handleAssistant(ask('bghit chi sac k7el'), deps(new FakeProvider(() => ({ reply: 'Hahoma 2 sacs k7lin.', productIds: [], speech: 'هاهوما جوج صاكات كحلين.' }))));
  assert.equal(dlAi.speech, 'هاهوما جوج صاكات كحلين.');
  const dlAiNoSpeech = await handleAssistant(ask('bghit chi sac k7el'), deps(new FakeProvider(() => ({ reply: 'Bghiti chi lon m3ayen?', productIds: [] }))));
  assert.ok(/[\u0600-\u06FF]/.test(dlAiNoSpeech.speech || ''), 'transliteration fallback when the model gives no speech');
  const frAns = await handleAssistant(ask('Je cherche un sac noir'), deps());
  assert.equal(frAns.speechLang, 'fr'); assert.equal(frAns.speech, undefined);
  const prov = new FakeProvider(() => ({ reply: 'Bien sûr.', productIds: [] }));
  await handleAssistant(ask('Je cherche un sac noir'), deps(prov));
  const sys = prov.calls[0][0].content;
  assert.ok(sys.includes('گلوبا') && sys.includes('female') && sys.includes('Never write URLs'), 'persona and name rules in the system prompt');
  const greet = await handleAssistant(ask('السلام'), deps());
  if (greet.reply.includes('گلوبا')) assert.ok(greet.reply.startsWith('السلام عليكم، مرحبا بيك فگلوبا بوكس.'));

  assert.equal(normalizeForSpeech('مرحبا بيك فـ GLOBABOX 🤎 أنا GLOBA. globabox.com', 'ar'), 'مرحبا بيك فـ گلوبا بوكس أنا گلوبا. گلوبا بوكس');
  assert.equal(normalizeForSpeech('Je suis GLOBA AI de GLOBABOX : https://globabox.com/p/1 www.globabox.com', 'fr'), 'Je suis Globa de Globabox :');
  assert.equal(normalizeForSpeech('Sac — 1 299,00 MAD (-20%)\n• Tailles: S, M', 'fr'), 'Sac, 1299 dirhams (moins 20 pour cent). Tailles: S, M');
  assert.equal(normalizeForSpeech('صاك بـ280 DH، المقاسات: S, XL', 'ar'), 'صاك بـ280 درهم، المقاسات: إس, إكس إل');
  assert.ok(!/globabox\.com|https?:/i.test(normalizeForSpeech('Commandez sur globabox.com ou https://wa.me/212', 'fr')), 'no URL is ever spoken');
  assert.equal(normalizeForSpeech('Globabox', 'en'), 'Globabox');
  assert.ok(darijaLatinToArabic('Bghiti chi lon m3ayen?').startsWith('بغيتي شي لون معين'));
  assert.ok(cleanForSpeech('Bienvenue chez GLOBABOX', 'fr').includes('Globabox'));
  const ssml = buildSsml('Bonjour. Je suis Globa.', { name: 'fr-FR-DeniseNeural', locale: 'fr-FR' }, 'fr');
  assert.ok(ssml.includes('<break time="220ms"/>'), 'natural pause between sentences');

  // ---- Whisper: vocabulary prompt, prompt echo, Darija mis-detection retry ----
  assert.ok(isPromptEcho(STT_PROMPTS.auto.slice(0, Math.ceil(STT_PROMPTS.auto.length * 0.7)), STT_PROMPTS.auto));
  assert.ok(!isPromptEcho('بغيت شي صاك كحل', STT_PROMPTS.ar), 'a real short request is kept'); assert.ok(!isPromptEcho('بغيت عطر رجالي', STT_PROMPTS.auto));
  const sttCalls: any[] = [];
  const freeDb: any = { prepare() { return { bind() { return this; }, async run() { return { meta: { changes: 1 } }; }, async first() { return { ai_calls: 0 }; } }; } };
  const fakeWhisper = (answers: any[]) => ({ DB: freeDb, AI: { async run(_m: string, input: any) { sttCalls.push(input); return answers.shift(); } } });
  const clip = () => new Request('https://x.test/t', { method: 'POST', headers: { 'content-type': 'audio/webm' }, body: new Uint8Array(4000) });
  const mis: any = await transcribeRequest(clip(), fakeWhisper([
    { text: 'بقیت شی ساک', transcription_info: { language: 'fa', duration: 2 } },
    { text: 'بغيت شي صاك', transcription_info: { language: 'ar', duration: 2 } },
  ]) as any, null);
  assert.equal(mis.data.text, 'بغيت شي صاك'); assert.equal(mis.data.language, 'ar');
  assert.equal(sttCalls[0].language, undefined, 'auto detection first, not forced by the UI');
  assert.ok(sttCalls[0].initial_prompt.includes('Globabox')); assert.equal(sttCalls[1].language, 'ar');
  const mixed: any = await transcribeRequest(clip(), fakeWhisper([{ text: 'Bonjour, je cherche un sac noir', transcription_info: { language: 'fr', duration: 2 } }]) as any, null);
  assert.equal(mixed.data.language, 'fr'); assert.equal(sttCalls.length, 3, 'no retry when the language is supported');
  const echo: any = await transcribeRequest(clip(), fakeWhisper([{ text: STT_PROMPTS.ar, transcription_info: { language: 'ar', duration: 2 } }]) as any, 'ar');
  assert.equal(echo.data.text, '', 'prompt echoed on silence is dropped');
  let firstCall = true;
  const noPrompt: any = await transcribeRequest(clip(), { DB: freeDb, AI: { async run(_m: string, input: any) {
    if (firstCall) { firstCall = false; throw new Error('AiError: 5006: Error: additional properties: initial_prompt'); }
    assert.equal(input.initial_prompt, undefined); return { text: 'salam', transcription_info: { language: 'ar' } };
  } } } as any, 'ar');
  assert.equal(noPrompt.data.text, 'salam', 'works on a model without prompt support');
  console.log('assistant tests passed');
})().catch(err => { console.error(err); process.exit(1); });
