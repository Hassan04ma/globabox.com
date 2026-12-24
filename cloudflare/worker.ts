import { PRODUCTS, CATEGORIES } from '../src/data';
import { adminDeleteReview, adminListReviews, adminUpdateReview, featuredReviews, listProductReviews, reviewableItems, submitReview, uploadReviewPhoto, MAX_PHOTO_BYTES } from './reviews';
import { MAX_VIDEO_BYTES, sanitizeProductVideos, sniffVideo, uploadedVideoKey, VIDEO_MIME_TYPES } from '../src/productVideos';
import { STORE_DEPARTMENTS, isPublicStoreCategory, HIDDEN_LEGACY_CATEGORIES } from '../src/storefrontDepartments';
import { DEFAULT_STOREFRONT_SETTINGS, validateStorefrontSettings } from '../src/storefrontSettings';
import { DEFAULT_TRACKING_CONFIG, validateTrackingConfig } from '../src/trackingConfig';
import { requirePermission, handleAuthRoutes, handleStaffRoutes, audit, type Principal } from './staff';
import { handleShipping, publicShipment } from './erp/shipping';
import { handleFinance } from './erp/finance';
import { checkoutLines, handleInventory, holdStatements, isShortage, releaseHold, reserveAgain, syncLines } from './erp/inventory';
import { adminVariantPayload, COMPUTED_FIELDS, planVariantSave, withPublicVariants, withVariantSummary } from './variants';
import { handleLibrary } from './library';
import { merchantFeed } from './merchantFeed';
import { handleCrm } from './erp/crm';
import { handleReports } from './erp/reports';
import { handleOrderWorkflow, filterOrdersFor, canSeeOrder, checkStatusChange, logOrderEvent } from './orderWorkflow';
import { quoteOrder } from './orderQuote';
import { assistantResponse, assistantStatus } from './assistant';
import { transcribeRequest, MAX_AUDIO_BYTES } from './assistant/stt';
import { synthesize } from './assistant/tts';

interface Env { ADMIN_RATE_LIMITER?: {limit: (options:{key:string}) => Promise<{success:boolean}>}; CHECKOUT_RATE_LIMITER?: {limit: (options:{key:string}) => Promise<{success:boolean}>}; DB: D1Database; ASSETS: Fetcher; ADMIN_USERNAME?: string; ADMIN_PASSWORD?: string; ADMIN_SESSION_SECRET?: string; ADMIN_API_KEY?: string; STORE_ACCEPTING_ORDERS?: string; STORE_DEMO_CATALOG?: string; AMEEX_API_ID?: string; AMEEX_API_KEY_TEST?: string; AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> }; ASSISTANT_AI_ENABLED?: string; ASSISTANT_AI_MODEL?: string; ASSISTANT_AI_DAILY_LIMIT?: string; ASSISTANT_STT_ENABLED?: string; ASSISTANT_STT_MODEL?: string; ASSISTANT_STT_DAILY_LIMIT?: string; AZURE_SPEECH_KEY?: string; AZURE_SPEECH_REGION?: string; ASSISTANT_TTS_ENABLED?: string; ASSISTANT_TTS_DAILY_CHARS?: string; ASSISTANT_TTS_VOICE_AR?: string; ASSISTANT_TTS_VOICE_FR?: string; ASSISTANT_TTS_VOICE_EN?: string; MEDIA_BUCKET?: R2Bucket }
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const MAX_JSON_BYTES = 64 * 1024;
/** A product with hundreds of variants and one gallery per colour is larger than any other JSON request. */
const MAX_PRODUCT_JSON_BYTES = 1024 * 1024;
const isProductWrite = (path: string) => /^\/api\/products(\/[a-zA-Z0-9_-]+)?$/.test(path) || path.startsWith('/api/admin/library/');
const readBody = async (request: Request, max = MAX_JSON_BYTES) => {
  try {
    if (Number(request.headers.get('content-length') || 0) > max) return null;
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > max) return null;
    return JSON.parse(raw) as any;
  } catch { return null; }
};
const publicProduct = (p: any) => p && p.isActive !== false;
/** Internal sourcing and cost data never leave the admin API. */
const INTERNAL_PRODUCT_FIELDS = ['supplier','sourceUrl','purchasePrice','needsSupplierVerification','imageRightsConfirmed','readyToPublish','adminDeletedAt','internalNotes','visibilityChanged','priceMissing'];
const publicProductView = (p: any) => { const out = {...p}; for (const k of INTERNAL_PRODUCT_FIELDS) delete out[k]; return out; };
const withoutCosts = (p: any) => { const { purchasePrice: _c, ...rest } = p || {}; return rest; };
// AMEEX /Delivery/Cities returns {type:"success",cities:{"63":{id:63,name:"Agadir"},...}}.
// Verify every entry before using its ID. No raw response or credentials are exposed.
function ameexCities(raw: unknown): Array<{id:number;name:string}> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const response=raw as Record<string,unknown>;
  if (response.type !== 'success') return null;
  const cities=response.cities;
  if (!cities || typeof cities !== 'object' || Array.isArray(cities)) return null;
  const entries=Object.entries(cities as Record<string,unknown>);
  if (!entries.length) return null;
  const normalized:Array<{id:number;name:string}>=[];
  for (const [key,val] of entries) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return null;
    const item=val as Record<string,unknown>;
    const id=Number(item.id);
    if (!/^[1-9][0-9]*$/.test(key) || !Number.isSafeInteger(id) || id<=0 ||
        id!==Number(key) || typeof item.name!=='string' || !item.name.trim()) return null;
    normalized.push({id,name:item.name.trim()});
  }
  return normalized;
}


type CategoryRecord = {
  id: string;
  name: {fr:string;ar:string;en:string};
  image: string;
  description: {fr:string;ar:string;en:string};
  isActive: boolean;
};
const CATEGORY_ID_RE = /^[a-z0-9][a-z0-9_-]{1,63}$/;
const MAX_CATEGORY_TEXT = 200;
const categoryText = (value: unknown, max = MAX_CATEGORY_TEXT) =>
  typeof value === 'string' ? value.trim().slice(0,max) : '';
const safeCategoryImage = (value: unknown) => {
  if (typeof value !== 'string' || value.length > 1500) return false;
  if (/^\/api\/product-media\/[a-f0-9-]{36}$/.test(value)) return true;
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password; }
  catch { return false; }
};
function parseCategoryPayload(payload:any, fallback?:CategoryRecord):CategoryRecord|null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const id = categoryText(payload.id,64);
  const fr=categoryText(payload.name?.fr);
  const ar=categoryText(payload.name?.ar);
  const en=categoryText(payload.name?.en);
  const image=typeof payload.image==='string'?payload.image.trim():'';
  if (!CATEGORY_ID_RE.test(id) || !fr || !image || !safeCategoryImage(image)) return null;
  const description = {
    fr:categoryText(payload.description?.fr,500),
    ar:categoryText(payload.description?.ar,500),
    en:categoryText(payload.description?.en,500)
  };
  return {id,name:{fr,ar:ar||fr,en:en||fr},image,description,
    isActive:typeof payload.isActive==='boolean'?payload.isActive:(fallback?.isActive??true)};
}
async function categoryList(db:D1Database, includeInactive=false):Promise<CategoryRecord[]> {
  // Overrides allow editing builtin categories without deleting their defaults.
  await db.prepare('CREATE TABLE IF NOT EXISTS category_overrides (id TEXT PRIMARY KEY, data_json TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
  const rows=await db.prepare('SELECT id,data_json,active FROM category_overrides').all<{id:string;data_json:string;active:number}>();
  const overrides=new Map<string,CategoryRecord>();
  for(const row of rows.results) {
    try { const parsed=JSON.parse(row.data_json) as CategoryRecord;
      overrides.set(row.id,{...parsed,isActive:row.active===1}); }
    catch { console.error('Invalid category override',row.id); }
  }
  const fromDefault=[...STORE_DEPARTMENTS, ...CATEGORIES.filter(cat=>!STORE_DEPARTMENTS.some(dept=>dept.id===cat.id))].map(cat=>({
    id:cat.id,name:cat.name,image:cat.image,
    description:cat.description||{fr:'',ar:'',en:''},isActive:true
  }));
  const all=fromDefault.map(cat=>overrides.get(cat.id)||cat);
  const ids=new Set(fromDefault.map(cat=>cat.id));
  for(const [id,cat] of overrides) if(!ids.has(id)) all.push(cat);
  // Historic camping departments remain available in the admin for data safety,
  // but are never accidentally made public by the new storefront.
  const mainIds=new Set(STORE_DEPARTMENTS.map(dept=>dept.id));
  return includeInactive?all:all.filter(cat=>cat.isActive && mainIds.has(cat.id));
}

async function importAuthorized(request: Request, env: Env): Promise<boolean> {
  const g = await requirePermission(request, env as any, 'products.create');
  if (g.ok) return true;
  const key = request.headers.get('x-admin-api-key');
  if (!key || !env.ADMIN_API_KEY || env.ADMIN_API_KEY.length < 32 || key.length !== env.ADMIN_API_KEY.length) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(key)),
    crypto.subtle.digest('SHA-256', encoder.encode(env.ADMIN_API_KEY)),
  ]);
  const left = new Uint8Array(a), right = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}
async function listProducts(db: D1Database, includeDrafts: boolean, allowDemoCatalog = false) {
  const rows = await db.prepare(includeDrafts ? 'SELECT data_json FROM products ORDER BY created_at DESC' : 'SELECT data_json FROM products WHERE active = 1 ORDER BY created_at DESC').all<{ data_json: string }>();
  // Products deleted from the Admin keep a tombstone row (history, order references)
  // but never appear again, neither in the Admin nor in the storefront.
  const databaseProducts = rows.results.map(x => JSON.parse(x.data_json)).filter(p => !p?.adminDeletedAt);
  // Never sell bundled sample products in production just because D1 has no
  // inventory yet. Opt-in remains available solely for isolated smoke tests.
  if (!allowDemoCatalog) return databaseProducts.filter(p => includeDrafts || publicProduct(p));
  const ids = await db.prepare('SELECT id FROM products').all<{id:string}>();
  const storedIds = new Set(ids.results.map(p => p.id));
  return [...databaseProducts.filter(p => includeDrafts || publicProduct(p)),
    ...PRODUCTS.filter(p => (includeDrafts || publicProduct(p)) && !storedIds.has(p.id))];
}
// Used by both public COD checkout and the admin's isolated diagnostic.
// Never acknowledge a customer order until D1 confirms the write and readback.
async function persistValidatedOrder(db: D1Database, priced: Extract<ReturnType<typeof quoteOrder>,{ok:true}>, diagnostic = false) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const record = {
    ...priced.order,
    id, reference: 'GB-' + id.slice(0,8).toUpperCase(),
    date:now, createdAt:now, status:'pending',
    paymentMethod:'Cash on delivery', source:diagnostic ? 'admin-checkout-diagnostic' : 'website',
    syncStatus:'synced', ...(diagnostic ? {diagnostic:true} : {})
  };
  // Stock is reserved in the same atomic batch: if one line is short, neither the order nor any reservation is written.
  const lines = diagnostic ? [] : await checkoutLines(db, record.items);
  const insert = db.prepare('INSERT INTO orders (id,status,total_mad,data_json) VALUES (?,?,?,?)')
    .bind(id,'pending',record.total,JSON.stringify(record));
  const written = lines.length ? (await db.batch([...holdStatements(db, id, lines), insert])).at(-1)! : await insert.run();
  if (lines.length) await syncLines(db, lines).catch(e => console.error('[GLOBABOX] storefront stock sync failed', e));
  if (!written.success || written.meta?.changes !== 1)
    throw new Error('D1 did not confirm checkout write');
  const row = await db.prepare('SELECT data_json FROM orders WHERE id=?')
    .bind(id).first<{data_json:string}>();
  if (!row) throw new Error('D1 checkout readback missing');
  const saved = JSON.parse(row.data_json);
  if (saved.id !== id || saved.total !== record.total || saved.items?.length !== record.items.length)
    throw new Error('D1 checkout readback mismatch');
  return record;
}

/** sitemap.xml built from the live catalogue: home, departments and every published product. */
async function sitemapResponse(env: Env, origin: string): Promise<Response> {
  const site = /^https:\/\/(www\.)?globabox\.com$/.test(origin) ? 'https://globabox.com' : origin;
  const esc = (v: string) => v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const today = new Date().toISOString().slice(0,10);
  const urls: Array<{loc:string;lastmod?:string;priority:string;image?:string}> = [{loc: site + '/', lastmod: today, priority: '1.0'}];
  for (const d of STORE_DEPARTMENTS) urls.push({loc: `${site}/?category=${encodeURIComponent(d.id)}`, lastmod: today, priority: '0.8'});
  try {
    if (env.DB) {
      const rows = await env.DB.prepare('SELECT data_json, updated_at FROM products WHERE active = 1').all<{data_json:string;updated_at:string}>();
      for (const r of rows.results) {
        let p: any; try { p = JSON.parse(r.data_json); } catch { continue; }
        if (!p?.id || p.adminDeletedAt || p.isActive === false || p.isDemo || !isPublicStoreCategory(p.category)) continue;
        const image = typeof p.image === 'string' && /^(https:\/\/|\/api\/)/.test(p.image) ? (p.image.startsWith('/') ? site + p.image : p.image) : undefined;
        urls.push({loc: `${site}/?product=${encodeURIComponent(p.id)}`, lastmod: String(r.updated_at || '').slice(0,10) || today, priority: '0.7', image});
      }
    }
  } catch (err) { console.error('[GLOBABOX] sitemap products failed', err); }
  const body = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    urls.map(u => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority>${u.image ? `<image:image><image:loc>${esc(u.image)}</image:loc></image:image>` : ''}</url>`).join('\n') +
    '\n</urlset>\n';
  return new Response(body, {headers: {'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=3600'}});
}

/** Registry of files stored in R2 (audit, cleanup). Created on first use: no manual migration needed. */
let mediaTableReady: Promise<unknown> | null = null;
function ensureMediaTable(db: D1Database) {
  return mediaTableReady ??= db.prepare('CREATE TABLE IF NOT EXISTS media_objects (key TEXT PRIMARY KEY, kind TEXT NOT NULL, content_type TEXT NOT NULL, size INTEGER NOT NULL DEFAULT 0, product_id TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at TEXT)').run()
    .catch(err => { mediaTableReady = null; throw err; });
}

/** Streams a video from R2 with HTTP Range support (required for seeking and for iOS Safari). */
async function serveVideo(request: Request, bucket: R2Bucket, key: string): Promise<Response> {
  const rangeHeader = request.headers.get('range');
  let range: R2Range | undefined;
  if (rangeHeader) {
    const m = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
    if (!m || (!m[1] && !m[2])) return new Response(null, {status:416});
    if (m[1]) { const offset = Number(m[1]); range = m[2] ? {offset, length: Number(m[2]) - offset + 1} : {offset}; }
    else range = {suffix: Number(m[2])};
    if ('length' in range && range.length !== undefined && range.length <= 0) return new Response(null, {status:416});
  }
  const head = await bucket.head(key);
  if (!head) return json({error:'Video not found'},404);
  const total = head.size;
  if (range && 'offset' in range && range.offset !== undefined && range.offset >= total)
    return new Response(null, {status:416, headers:{'Content-Range':`bytes */${total}`}});
  const headers = new Headers({
    'Content-Type': head.httpMetadata?.contentType || 'video/mp4', 'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', ETag: head.httpEtag,
  });
  if (request.method === 'HEAD') { headers.set('Content-Length', String(total)); return new Response(null, {headers}); }
  const obj = await bucket.get(key, range ? {range} : undefined);
  if (!obj || !('body' in obj)) return json({error:'Video not found'},404);
  if (!range) { headers.set('Content-Length', String(total)); return new Response(obj.body, {headers}); }
  let start: number, end: number;
  if ('suffix' in range && range.suffix !== undefined) { start = Math.max(0, total - range.suffix); end = total - 1; }
  else { start = (range as {offset:number}).offset; end = (range as {length?:number}).length !== undefined ? Math.min(total - 1, start + (range as {length:number}).length - 1) : total - 1; }
  headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(obj.body, {status:206, headers});
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url), path = url.pathname, method = request.method;
    if (path === '/sitemap.xml' && (method === 'GET' || method === 'HEAD')) return sitemapResponse(env, url.origin);
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
    const reviewSubmission = method === 'POST' && ((path.startsWith('/api/products/') && path.endsWith('/reviews') && path.split('/').length === 5)
      || path === '/api/reviews' || /^\/api\/reviews\/rev_[a-f0-9-]{36}\/photo$/.test(path));
    if (method === 'POST' && (path === '/api/admin/login' || path === '/api/orders' || path === '/api/track-order' || path === '/api/assistant' || path === '/api/assistant/transcribe' || path === '/api/assistant/tts' || reviewSubmission)) {
      const limiter = path === '/api/admin/login' ? env.ADMIN_RATE_LIMITER : env.CHECKOUT_RATE_LIMITER;
      // Fail closed for public write endpoints when the anti-abuse binding is missing.
      // The read-only assistant stays available (its AI usage is capped per day in D1).
      if (!limiter && !path.startsWith('/api/assistant')) return json({error:'Service temporarily unavailable'},503);
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      const key = path === '/api/track-order' ? 'tracking:' + ip : reviewSubmission ? 'review:' + ip : path === '/api/assistant' ? 'assistant:' + ip : path === '/api/assistant/transcribe' ? 'stt:' + ip : path === '/api/assistant/tts' ? 'tts:' + ip : ip;
      const result = limiter ? await limiter.limit({key}) : {success:true};
      if (!result.success) return json({error:'Too many requests. Try again later.'},429);
    }
    // Image uploads use a separate 750 KB limit and never go through JSON parsing.
    if (path === '/api/admin/media' && method === 'POST' &&
        Number(request.headers.get('content-length') || 0) > 750_000)
      return json({error:'Image too large (max 750 KB)'},413);
    // Voice clips for transcription have their own cap and are never parsed as JSON.
    if (path === '/api/assistant/transcribe' && method === 'POST' &&
        Number(request.headers.get('content-length') || 0) > MAX_AUDIO_BYTES)
      return json({error:'audio_too_long'},413);
    // Product videos (R2) have their own 50 MB limit and are streamed, never parsed as JSON.
    if (path === '/api/admin/videos' && method === 'POST' &&
        Number(request.headers.get('content-length') || 0) > MAX_VIDEO_BYTES)
      return json({error:'video_too_large',maxBytes:MAX_VIDEO_BYTES},413);
    const reviewPhotoPath = /^\/api\/reviews\/rev_[a-f0-9-]{36}\/photo$/.test(path);
    if (reviewPhotoPath && method === 'POST' && Number(request.headers.get('content-length') || 0) > MAX_PHOTO_BYTES)
      return json({error:'Image too large'},413);
    if (['POST','PUT','PATCH'].includes(method) && path !== '/api/admin/media' && !reviewPhotoPath && path !== '/api/assistant/transcribe' && path !== '/api/admin/videos' &&
        Number(request.headers.get('content-length') || 0) > (isProductWrite(path) ? MAX_PRODUCT_JSON_BYTES : MAX_JSON_BYTES))
      return json({error:'Request body too large'},413);
    if (path === '/api/launch-readiness' && method === 'GET') {
      // Safe public preflight: no tokens, credentials, order data or table contents.
      const adminConfigured = !!(env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length >= 12 &&
        env.ADMIN_SESSION_SECRET && env.ADMIN_SESSION_SECRET.length >= 32);
      let databaseReady = false;
      try {
        if (env.DB) {
          await env.DB.prepare('SELECT id FROM orders LIMIT 0').all();
          await env.DB.prepare('SELECT id FROM products LIMIT 0').all();
          databaseReady = true;
        }
      } catch (err) {
        console.error('[GLOBABOX] Launch readiness database check failed', err);
      }
      return json({
        status: adminConfigured && databaseReady
          ? (env.STORE_ACCEPTING_ORDERS === 'true' ? 'checkout_enabled_unverified' : 'backend_ready_checkout_closed')
          : 'not_ready',
        databaseReady, adminConfigured,
        checkoutEnabled: env.STORE_ACCEPTING_ORDERS === 'true',
        demoCatalogEnabled: env.STORE_DEMO_CATALOG === 'true',
        checkoutVerified: false,
        note: 'A working D1 connection is not proof that a real checkout order was persisted. Do not cut over until verified.'
      }, databaseReady && adminConfigured ? 200 : 503);
    }
    // Every admin endpoint checks a specific permission on the server (cloudflare/staff.ts).
    let principal: Principal | null = null;
    const guard = async (...perms: string[]) => { const g = await requirePermission(request, env as any, ...perms); if (g.ok) principal = g.principal; return g; };
    const authResponse = await handleAuthRoutes(request, env as any);
    if (authResponse) return authResponse;
    if (!env.DB) return json({ error: 'Database binding missing' }, 503);
    {
      const staffRes = await handleStaffRoutes(request, env as any, url);
      if (staffRes) return staffRes;
      const wfRes = await handleOrderWorkflow(request, env as any, url);
      if (wfRes) return wfRes;
      const shipRes = await handleShipping(request, env as any, url);
      if (shipRes) return shipRes;
      const finRes = await handleFinance(request, env as any, url);
      if (finRes) return finRes;
      const invRes = await handleInventory(request, env as any, url);
      if (invRes) return invRes;
      const crmRes = await handleCrm(request, env as any, url);
      if (crmRes) return crmRes;
      const repRes = await handleReports(request, env as any, url);
      if (repRes) return repRes;
    }
    try {
      // Serve uploaded product imagery from a small D1-backed media store.
      // Large-scale catalogs should migrate media to Cloudflare R2.
      const mediaMatch = path.match(/^\/api\/product-media\/([a-f0-9-]{36})$/);
      if (mediaMatch && method === 'GET') {
        const row = await env.DB.prepare('SELECT content_type,body FROM product_media WHERE id=?')
          .bind(mediaMatch[1]).first<{content_type:string;body:number[]}>();
        if (!row || !Array.isArray(row.body)) return json({error:'Image not found'},404);
        return new Response(Uint8Array.from(row.body), {
          headers: {'Content-Type':row.content_type,'X-Content-Type-Options':'nosniff',
            'Cache-Control':'public, max-age=31536000, immutable'}
        });
      }
      // ---- Product videos: files in R2, metadata in the product record (D1) ----
      const videoMatch = path.match(/^\/api\/product-video\/([a-f0-9-]{36}\.(?:mp4|webm))$/);
      if (videoMatch && (method === 'GET' || method === 'HEAD')) {
        if (!env.MEDIA_BUCKET) return json({error:'Video not found'},404);
        return serveVideo(request, env.MEDIA_BUCKET, 'products/videos/' + videoMatch[1]);
      }
      if (path === '/api/admin/video-storage' && method === 'GET') {
        { const g = await guard('products.view'); if (!g.ok) return g.response; }
        return json({uploads: !!env.MEDIA_BUCKET, maxBytes: MAX_VIDEO_BYTES, types: VIDEO_MIME_TYPES, maxVideos: 5});
      }
      if (path === '/api/admin/videos' && method === 'POST') {
        { const g = await guard('products.create','products.edit'); if (!g.ok) return g.response; }
        if (!env.MEDIA_BUCKET) return json({error:'video_storage_not_configured'},503);
        const mime = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (!(VIDEO_MIME_TYPES as readonly string[]).includes(mime)) return json({error:'video_type',allowed:VIDEO_MIME_TYPES},415);
        const bytes = new Uint8Array(await request.arrayBuffer());
        if (!bytes.length) return json({error:'video_empty'},400);
        if (bytes.length > MAX_VIDEO_BYTES) return json({error:'video_too_large',maxBytes:MAX_VIDEO_BYTES},413);
        const sniffed = sniffVideo(bytes);
        if (!sniffed || sniffed !== mime) return json({error:'video_signature'},400);
        const name = crypto.randomUUID() + (mime === 'video/webm' ? '.webm' : '.mp4');
        const key = 'products/videos/' + name;
        await env.MEDIA_BUCKET.put(key, bytes, { httpMetadata: { contentType: mime, cacheControl: 'public, max-age=31536000, immutable' } });
        await ensureMediaTable(env.DB);
        await env.DB.prepare('INSERT INTO media_objects (key,kind,content_type,size) VALUES (?,?,?,?)').bind(key,'video',mime,bytes.length).run();
        return json({url:'/api/product-video/'+name,absoluteUrl:new URL('/api/product-video/'+name,request.url).href,id:name.split('.')[0],mimeType:mime,size:bytes.length},201);
      }
      if (path === '/api/admin/media' && method === 'POST') {
        { const g = await guard('products.create','products.edit','categories.create','categories.edit','storefront.edit'); if (!g.ok) return g.response; }
        const mime = request.headers.get('content-type') || '';
        if (!['image/webp','image/jpeg','image/png'].includes(mime))
          return json({error:'JPG, PNG or WebP required'},415);
        const bytes = new Uint8Array(await request.arrayBuffer());
        if (!bytes.length || bytes.length > 750_000) return json({error:'Image too large (max 750 KB)'},413);
        const jpeg = mime==='image/jpeg' && bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
        const png = mime==='image/png' && bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71;
        const webp = mime==='image/webp' && String.fromCharCode(...bytes.slice(0,4))==='RIFF' &&
          String.fromCharCode(...bytes.slice(8,12))==='WEBP';
        if (!(jpeg||png||webp)) return json({error:'Invalid image signature'},400);
        await env.DB.prepare(
          'CREATE TABLE IF NOT EXISTS product_media (id TEXT PRIMARY KEY, content_type TEXT NOT NULL, body BLOB NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)'
        ).run();
        const id = crypto.randomUUID();
        const written = await env.DB.prepare(
          'INSERT INTO product_media (id,content_type,body) VALUES (?,?,?)'
        ).bind(id,mime,bytes).run();
        if (!written.success) return json({error:'Media was not saved'},503);
        return json({url:new URL('/api/product-media/'+id,request.url).href,id},201);
      }
      if (path === '/api/admin/ameex-sandbox-status' && method === 'GET') {
        { const g = await guard('settings.edit'); if (!g.ok) return g.response; }
        // Read-only integration probe. Never create parcels or contact production APIs.
        const configured = !!(env.AMEEX_API_ID && env.AMEEX_API_KEY_TEST?.startsWith('test_'));
        return json({
          configured,
          environment:'sandbox',
          apiBase:'https://api.ameex.app/customer',
          mode:'read-only',
          outboundParcelsEnabled:false,
          note: configured ? 'Test credentials configured. Use the read-only cities probe.' : 'Add AMEEX_API_ID and the sandbox AMEEX_API_KEY_TEST as Cloudflare Production secrets.',
        });
      }
      if (path === '/api/admin/ameex-sandbox-cities' && method === 'GET') {
        { const g = await guard('settings.edit'); if (!g.ok) return g.response; }
        if (!env.AMEEX_API_ID || !env.AMEEX_API_KEY_TEST?.startsWith('test_'))
          return json({error:'AMEEX sandbox test credentials not configured'},503);
        try {
          const upstream = await fetch('https://api.ameex.app/customer/Delivery/Cities',{
            method:'GET',
            headers:{'C-Api-Id':env.AMEEX_API_ID,'C-Api-Key':env.AMEEX_API_KEY_TEST,'Accept':'application/json'},
            signal:AbortSignal.timeout(10000)
          });
          if (!upstream.ok) return json({success:false,upstreamStatus:upstream.status,error:'AMEEX cities request failed'},502);
          const data:unknown = await upstream.json();
          if (data && typeof data==='object' && !Array.isArray(data) &&
             ('login' in data || 'api' in data) && !('cities' in data)) {
            // AMEEX may return an HTTP 200 response containing an auth/error envelope.
            // Do not expose values: they could contain sensitive implementation data.
            return json({success:false,reachable:true,authenticationUnverified:true,
              error:'AMEEX returned login/api envelope instead of cities. Verify sandbox API credentials and business selection; no parcel created.'},502);
          }
          const list=ameexCities(data);
          const count=list?.length ?? null;
          return json({success:count!==null,reachable:true,environment:'sandbox',citiesCount:count,
            error:count===null?'AMEEX cities response not recognized. No parcel created.':undefined,
            responseShape:count===null?{rootType:Array.isArray(data)?'array':typeof data,rootKeys:data&&typeof data==='object'&&!Array.isArray(data)?Object.keys(data as Record<string,unknown>).slice(0,12):[],citiesType:data&&typeof data==='object'&&!Array.isArray(data)?(Array.isArray((data as Record<string,unknown>).cities)?'array':typeof (data as Record<string,unknown>).cities):'absent',citiesCount:data&&typeof data==='object'&&!Array.isArray(data)&&(data as Record<string,unknown>).cities&&typeof (data as Record<string,unknown>).cities==='object'?Object.keys((data as Record<string,unknown>).cities as Record<string,unknown>).length:null}:undefined,
            note:count===null?'AMEEX returned a response but city IDs are not validated.':'Validated AMEEX city IDs; no parcel created.'},count===null?502:200);
        } catch (err) {
          console.error('AMEEX sandbox cities read failed',err);
          return json({success:false,error:'AMEEX sandbox connectivity failed'},502);
        }
      }
      if (path === '/api/admin/ameex-sandbox-parcel' && method === 'POST') {
        { const g = await guard('settings.edit'); if (!g.ok) return g.response; }
        if (!env.AMEEX_API_ID || !env.AMEEX_API_KEY_TEST?.startsWith('test_'))
          return json({error:'Test credentials missing'},503);
        // Never consume customer orders or create a production shipment.
        // A test_ key is essential; the caller cannot supply arbitrary credentials.
        const headers={'C-Api-Id':env.AMEEX_API_ID,'C-Api-Key':env.AMEEX_API_KEY_TEST,'Accept':'application/json'};
        try {
          const c=await fetch('https://api.ameex.app/customer/Delivery/Cities',{headers,signal:AbortSignal.timeout(10000)});
          if(!c.ok) return json({error:'Cities unavailable; no parcel created',upstreamStatus:c.status},502);
          const raw:unknown=await c.json();
          if(raw && typeof raw==='object' && !Array.isArray(raw) &&
             ('login' in raw || 'api' in raw) && !('cities' in raw))
            return json({error:'AMEEX did not return authorized cities; no parcel created'},409);
          const cities=ameexCities(raw);
          if(!cities?.length) return json({error:'City list not validated; no parcel created'},409);
          const agadir=cities.find(c=>c.name.toLowerCase()==='agadir');
          if(!agadir) return json({error:'Agadir not found in AMEEX city list; no parcel created'},409);
          const cityId=agadir.id;
          // Reserve the one permitted outbound attempt ONLY once local validation
          // succeeded. A read-only discovery error must not consume the allowance.
          await env.DB.prepare('CREATE TABLE IF NOT EXISTS integration_diagnostics (id TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
          const diagnosticId='ameex-sandbox-parcel-v1';
          const guard=await env.DB.prepare('INSERT OR IGNORE INTO integration_diagnostics (id) VALUES (?)').bind(diagnosticId).run();
          if(guard.meta?.changes!==1) return json({error:'Sandbox parcel was already attempted; no duplicate submission allowed.'},409);
          const form=new URLSearchParams({
            type:'SIMPLE',receiver:'TEST GLOBABOX SANDBOX NE PAS LIVRER',
            phone:'0600000000',city:String(cityId),cod:'1',
            address:'ADRESSE FICTIVE TEST SANDBOX - NE PAS EXPEDIER',
            product:'TEST TECHNIQUE SANDBOX - AUCUN PRODUIT',
            comment:'SANDBOX UNIQUEMENT - NE PAS LIVRER',order_num:'GB-SBX-DIAGNOSTIC-01'
          });
          const resp=await fetch('https://api.ameex.app/customer/Delivery/Parcels/Action/Type/Add',{
            method:'POST',headers:{...headers,'Content-Type':'application/x-www-form-urlencoded'},
            body:form,signal:AbortSignal.timeout(15000)
          });
          const result:any=await resp.json().catch(()=>null);
          // Avoid leaking third-party response, identifiers, or unexpected PII.
          return json({sandbox:true,attempted:true,httpStatus:resp.status,
            accepted:resp.ok && (result?.success===true || result?.Success===true || result?.status===true),
            note:'Synthetic sandbox submission only. No customer order processed. Further attempts disabled.'},resp.ok?200:502);
        }catch(err){
          console.error('AMEEX sandbox parcel probe failed',err);
          return json({error:'Sandbox probe failed or timed out; it may have been submitted. No automatic retry.',attempted:true},502);
        }
      }
      if (path === '/api/admin/checkout-diagnostic' && method === 'POST') {
        { const g = await guard('settings.edit'); if (!g.ok) return g.response; }
        // Read real production product and shipping rules, without ever making
        // the Draft product public or enabling customer orders.
        const result = await env.DB.prepare('SELECT data_json FROM products WHERE id=?')
          .bind('camel-electron-40').first<{data_json:string}>();
        if (!result) return json({error:'CAMEL ELECTRON 40 missing from D1'},409);
        const product = JSON.parse(result.data_json);
        if (!product?.name?.fr || !Number.isFinite(product.price) || product.price <= 0 ||
            product.inStock !== true || product.stockStatus === 'out_of_stock')
          return json({error:'Product price or stock not yet ready'},409);
        const subtotal = product.price;
        const shippingCost = subtotal >= 500 ? 0 : 35;
        const data = {
          fullName:'GLOBABOX DIAGNOSTIC NE PAS LIVRER',
          phoneNumber:'0600000000',city:'Diagnostic',
          deliveryAddress:'Commande technique fictive, ne jamais expedier',
          items:[{productId:'camel-electron-40',quantity:1}],
          subtotal,shippingCost,total:subtotal+shippingCost
        };
        const quote = quoteOrder(data,[{...product,isActive:true}]);
        if ('error' in quote) return json({error:'COD quote failed',reason:quote.error},409);
        // Verify an altered customer total would be rejected.
        const tampered = quoteOrder({...data,total:1},[{...product,isActive:true}]);
        if (!('error' in tampered) || tampered.status !== 409)
          return json({error:'Tampered checkout was not rejected'},503);
        let orderId:string|undefined;
        let cleaned=false;
        try {
          const record = await persistValidatedOrder(env.DB,quote,true);
          orderId=record.id;
          const removed=await env.DB.prepare('DELETE FROM orders WHERE id=?').bind(orderId).run();
          const leftovers=await env.DB.prepare('SELECT id FROM orders WHERE id=?')
            .bind(orderId).first();
          cleaned=removed.success && !leftovers;
          if (!cleaned) return json({error:'Diagnostic cleanup not confirmed; check orders immediately'},503);
          return json({
            success:true,quoteVerified:true,priceTamperingRejected:true,
            orderWrittenAndReadBack:true,cleanupVerified:true,
            productId:'camel-electron-40',unitPrice:record.subtotal,
            shippingCost:record.shippingCost,total:record.total,
            publicCheckoutEnabled:env.STORE_ACCEPTING_ORDERS === 'true',
            note:'Admin-only synthetic checkout checked actual product pricing and D1. Does not test the public browser flow.'
          });
        } finally {
          // Best-effort cleanup even if readback or another step failed.
          // If this fails, diagnostic rows are visibly tagged.
          if (orderId && !cleaned)
            await env.DB.prepare('DELETE FROM orders WHERE id=?').bind(orderId).run().catch(
              err=>console.error('Diagnostic cleanup failed',err)
            );
        }
      }
      if (path === '/api/admin/verify-d1-write' && method === 'POST') {
        { const g = await guard('settings.edit'); if (!g.ok) return g.response; }
        // A disposable synthetic record tests the real remote orders table,
        // without collecting customer details or enabling public checkout.
        const id = 'd1_probe_' + crypto.randomUUID();
        const probe = JSON.stringify({id,diagnostic:true,createdAt:new Date().toISOString()});
        let writeVerified = false;
        let cleanupVerified = false;
        try {
          const inserted = await env.DB.prepare(
            'INSERT INTO orders (id,status,total_mad,data_json) VALUES (?,?,?,?)'
          ).bind(id,'diagnostic',0,probe).run();
          if (!inserted.success) throw new Error('D1 diagnostic insert failed');
          const saved = await env.DB.prepare('SELECT data_json FROM orders WHERE id=?')
            .bind(id).first<{data_json:string}>();
          writeVerified = saved?.data_json === probe;
        } finally {
          const removed = await env.DB.prepare('DELETE FROM orders WHERE id=?').bind(id).run();
          const remaining = await env.DB.prepare('SELECT id FROM orders WHERE id=?')
            .bind(id).first();
          cleanupVerified = removed.success && !remaining;
        }
        return json({
          databaseWriteVerified:writeVerified && cleanupVerified,
          cleanupVerified,
          checkoutVerified:false,
          note:'Remote D1 insert/read/delete check only. This is not an end-to-end customer checkout test.'
        },writeVerified && cleanupVerified ? 200 : 503);
      }

      // Storefront content (homepage slider + verified social links) managed from the admin.
      // Stored as one JSON document in store_settings; defaults apply until the owner saves.
      if ((path === '/api/storefront-settings' && method === 'GET') ||
          (path === '/api/admin/storefront-settings' && (method === 'GET' || method === 'PUT'))) {
        if (path.startsWith('/api/admin/')) { const g = await guard(method === 'PUT' ? 'storefront.edit' : 'storefront.view'); if (!g.ok) return g.response; }

        await env.DB.prepare('CREATE TABLE IF NOT EXISTS store_settings (key TEXT PRIMARY KEY, data_json TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
        if (method === 'GET') {
          const found=await env.DB.prepare("SELECT data_json FROM store_settings WHERE key='storefront' LIMIT 1")
            .first<{data_json:string}>();
          let settings=DEFAULT_STOREFRONT_SETTINGS, stored=false;
          if (found?.data_json) {
            try { const parsed=validateStorefrontSettings(JSON.parse(found.data_json)); if(parsed){settings=parsed;stored=true;} }
            catch { console.error('Invalid storefront settings data in D1'); }
          }
          return json({settings,stored});
        }
        const submitted=validateStorefrontSettings(await readBody(request));
        if (!submitted) return json({error:'Données invalides : vérifiez les images (HTTPS), titres et liens des réseaux sociaux.'},400);
        const saved=await env.DB.prepare("INSERT INTO store_settings (key,data_json) VALUES ('storefront',?) ON CONFLICT(key) DO UPDATE SET data_json=excluded.data_json,updated_at=CURRENT_TIMESTAMP")
          .bind(JSON.stringify(submitted)).run();
        return saved.success?json({success:true,settings:submitted}):json({error:'D1 did not confirm settings update'},503);
      }

      // Store tracking settings are public IDs (not passwords, tokens or webhooks).
      // They are persisted in D1 and served to all storefront clients, so the
      // admin's browser is never used as the source of truth.
      if ((path === '/api/tracking-config' || path === '/api/admin/tracking-config') &&
          (method === 'GET' || method === 'PUT')) {
        if (method === 'PUT' && path !== '/api/admin/tracking-config')
          return json({error:'Not found'},404);
        if (path.startsWith('/api/admin/')) { const g = await guard(method === 'PUT' ? 'marketing.edit' : 'marketing.view'); if (!g.ok) return g.response; }

        await env.DB.prepare('CREATE TABLE IF NOT EXISTS store_settings (key TEXT PRIMARY KEY, data_json TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
        if (method === 'GET') {
          const found=await env.DB.prepare("SELECT data_json FROM store_settings WHERE key='tracking-config' LIMIT 1")
            .first<{data_json:string}>();
          let config={...DEFAULT_TRACKING_CONFIG};
          if (found?.data_json) {
            try {config=validateTrackingConfig(JSON.parse(found.data_json)) || config;}
            catch {console.error('Invalid tracking settings data in D1');}
          }
          return json({config});
        }
        const submitted=validateTrackingConfig(await readBody(request));
        if (!submitted) return json({error:'Invalid tracking IDs. Only public vendor identifiers are accepted.'},400);
        const stored=await env.DB.prepare("INSERT INTO store_settings (key,data_json) VALUES ('tracking-config',?) ON CONFLICT(key) DO UPDATE SET data_json=excluded.data_json,updated_at=CURRENT_TIMESTAMP")
          .bind(JSON.stringify(submitted)).run();
        return stored.success?json({success:true,config:submitted}):json({error:'D1 did not confirm settings update'},503);
      }
      // Public, non-sensitive: tells the storefront whether orders are stored server-side.
      if (path === '/api/config' && method === 'GET') return json({isConfigured: true, acceptingOrders: env.STORE_ACCEPTING_ORDERS === 'true'});
      if (path === '/api/categories' && method === 'GET') {
        const categories=await categoryList(env.DB);
        return json(categories);
      }
      if (path === '/api/admin/categories' && method === 'GET') {
        { const g = await guard('categories.view'); if (!g.ok) return g.response; }
        return json(await categoryList(env.DB,true));
      }
      if (path === '/api/admin/categories' && method === 'POST') {
        { const g = await guard('categories.create'); if (!g.ok) return g.response; }
        const payload=await readBody(request);
        const category=parseCategoryPayload(payload);
        if(!category) return json({error:'Catégorie invalide: nom, ID et image HTTPS requis'},400);
        const all=await categoryList(env.DB,true);
        if(all.some(cat=>cat.id===category.id)) return json({error:'Identifiant de catégorie déjà utilisé'},409);
        const saved=await env.DB.prepare('INSERT INTO category_overrides (id,data_json,active) VALUES (?,?,?)')
          .bind(category.id,JSON.stringify(category),category.isActive?1:0).run();
        return saved.success ? json({success:true,category},201) : json({error:'Enregistrement non confirmé'},503);
      }
      const categoryMatch=path.match(/^\/api\/admin\/categories\/([a-z0-9_-]+)$/);
      if (categoryMatch && method === 'PUT') {
        { const g = await guard('categories.edit'); if (!g.ok) return g.response; }
        const id=categoryMatch[1];
        const all=await categoryList(env.DB,true);
        const existing=all.find(cat=>cat.id===id);
        if(!existing) return json({error:'Catégorie introuvable'},404);
        const payload=await readBody(request);
        if (payload?.id!==id) return json({error:'Identifiant de catégorie immuable'},400);
        const category=parseCategoryPayload(payload,existing);
        if(!category) return json({error:'Données de catégorie invalides'},400);
        // Do not hide an existing category with published products.
        if(!category.isActive && existing.isActive) {
          const activeProducts=await listProducts(env.DB,false,env.STORE_DEMO_CATALOG==='true');
          if(activeProducts.some((p:any)=>p.category===id))
            return json({error:'Cette catégorie contient des produits publiés. Déplacez-les avant de la désactiver.'},409);
        }
        const saved=await env.DB.prepare('INSERT INTO category_overrides (id,data_json,active) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET data_json=excluded.data_json,active=excluded.active,updated_at=CURRENT_TIMESTAMP')
          .bind(id,JSON.stringify(category),category.isActive?1:0).run();
        return saved.success ? json({success:true,category}) : json({error:'Mise à jour non confirmée'},503);
      }
      if (path === '/api/products' && method === 'GET') {
        // Always revalidated (price, stock), but an unchanged catalogue answers 304 without a body.
        const body = JSON.stringify((await withPublicVariants(env.DB, await listProducts(env.DB, false, env.STORE_DEMO_CATALOG === 'true'))).map(publicProductView));
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body)));
        const etag = 'W/"' + Array.from(digest.slice(0, 12), b => b.toString(16).padStart(2, '0')).join('') + '"';
        const headers = { ETag: etag, 'Cache-Control': 'private, no-cache', 'Content-Type': 'application/json' };
        return request.headers.get('if-none-match') === etag ? new Response(null, { status: 304, headers }) : new Response(body, { headers });
      }
      if (path === '/api/feeds/google-merchant.xml' && method === 'GET')
        return merchantFeed((await withPublicVariants(env.DB, await listProducts(env.DB, false, false))).filter((p: any) => !p.isDemo && isPublicStoreCategory(p.category)), url.origin);
      {
        const res = await handleLibrary(request, env as any, url, () => readBody(request, MAX_PRODUCT_JSON_BYTES));
        if (res) return res;
      }
      const variantsMatch = path.match(/^\/api\/admin\/products\/([a-zA-Z0-9_-]+)\/variants$/);
      if (variantsMatch && method === 'GET') {
        const g = await guard('products.view'); if (!g.ok) return g.response;
        return json(await adminVariantPayload(env.DB, variantsMatch[1], g.principal.permissions.has('product_costs.view')));
      }
      // GLOBA AI shopping assistant: reads the same live, published catalog as GET /api/products.
      if (path === '/api/assistant/status' && method === 'GET') return json(await assistantStatus(env));
      // GLOBA's spoken voice (server TTS; the provider key never leaves the Worker).
      if (path === '/api/assistant/tts' && method === 'POST') return synthesize(env, await readBody(request));
      // Speech-to-text fallback for GLOBA voice (audio processed in memory only, never stored).
      if (path === '/api/assistant/transcribe' && method === 'POST') {
        const r = await transcribeRequest(request, env, url.searchParams.get('lang'));
        return json(r.data, r.status);
      }
      if (path === '/api/assistant' && method === 'POST') {
        // Public storefront departments + any active category created later in the admin.
        const liveCategories = (await categoryList(env.DB, true))
          .filter(c => c.isActive && !HIDDEN_LEGACY_CATEGORIES.has(c.id));
        const visible = (id: string) => isPublicStoreCategory(id) || liveCategories.some(c => c.id === id);
        const result = await assistantResponse(await readBody(request), env, {
          products: async () => (await withPublicVariants(env.DB, await listProducts(env.DB, false, env.STORE_DEMO_CATALOG === 'true')))
            .filter((p: any) => p && p.isActive !== false && p.isActive !== 'FALSE' && visible(String(p.category || ''))),
          categories: async () => liveCategories.map(c => ({ id: c.id, name: c.name })),
        });
        return json(result.data, result.status);
      }
      if (path === '/api/admin/products' && method === 'GET') {
        const g = await guard('products.view'); if (!g.ok) return g.response;
        // The authenticated admin catalogue must include unpublished drafts.
        // Never mix bundled demo products into the real merchant inventory.
        const list = await withVariantSummary(env.DB, await listProducts(env.DB, true, false));
        // Purchase prices are hidden from staff without the product_costs.view permission.
        return json(g.principal.permissions.has('product_costs.view') ? list : list.map(withoutCosts));
      }
      // Public self-service tracking requires two independent order identifiers.
      // Never expose raw order JSON, address, telephone, name or full order listings.
      // Requests are rate-limited (at the top of fetch) using an IP-scoped Worker limiter.
      if (path === '/api/track-order' && method === 'POST') {
        const body = await readBody(request);
        const reference = typeof body?.reference === 'string' ? body.reference.trim().toUpperCase() : '';
        const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
        if (!/^GB-[A-Z0-9-]{6,36}$/.test(reference) || rawPhone.length > 32)
          return json({error:'Invalid order reference or phone number'},400);
        const normalisePhone = (value:string) => {
          const digits=value.replace(/[^0-9]/g,'');
          if(digits.startsWith('00212')) return digits.slice(5);
          if(digits.startsWith('212')) return digits.slice(3);
          return digits.startsWith('0') ? digits.slice(1) : digits;
        };
        const phone = normalisePhone(rawPhone);
        if(!/^[5-7][0-9]{8}$/.test(phone)) return json({error:'Invalid order reference or phone number'},400);
        const row=await env.DB.prepare("SELECT id, data_json FROM orders WHERE UPPER(json_extract(data_json, '$.reference')) = ? LIMIT 1")
          .bind(reference).first<{id:string;data_json:string}>();
        const order = row ? JSON.parse(row.data_json) : null;
        // The same response is used for both an unknown reference and a phone mismatch.
        if(!order || normalisePhone(String(order.phoneNumber || ''))!==phone)
          return json({error:'Order not found. Verify your reference and telephone.'},404);
        // Customer-facing status: internal call-centre steps (assignment, callbacks…) are shown as "pending".
        const PUBLIC_STATUS: Record<string,string> = {pending:'pending',assigned:'pending',awaiting_confirmation:'pending',callback_scheduled:'pending',no_answer:'no_answer',
          confirmed:'confirmed',processing:'processing',ready_for_pickup:'processing',picked_up:'picked_up',shipped:'shipped',in_transit:'shipped',
          out_for_delivery:'out_for_delivery',delivered:'delivered',delivery_failed:'delivery_failed',returned:'returned',refused:'refused',exchanged:'exchanged',cancelled:'cancelled'};
        const status = PUBLIC_STATUS[order.status] || 'pending';
        return json({success:true,tracking:{
          reference, status,
          date:typeof order.date==='string' ? order.date : null,
          total:Number.isFinite(order.total) ? order.total : null,
          itemCount:Array.isArray(order.items)
            ? order.items.reduce((sum:number,item:any)=>sum+(Number.isFinite(item.quantity)?item.quantity:0),0)
            : 0,
          source:'store',
          ...(status === 'delivered' ? {reviewableItems: await reviewableItems(env.DB, {...order, reference})} : {}),
          ...(await (async () => { const sh = await publicShipment(env.DB, row.id); return sh ? {shipment: sh} : {}; })()),
          courierTrackingAvailable: Boolean(order.shipping?.carrier && order.shipping?.trackingNumber),
          ...(order.shipping?.carrier && order.shipping?.trackingNumber
            ? {carrier:String(order.shipping.carrier).slice(0,100),trackingNumber:String(order.shipping.trackingNumber).slice(0,100)}
            : {})
        }});
      }
      if (path === '/api/orders' && method === 'GET') {
        const g = await guard('orders.view'); if (!g.ok) return g.response;
        const rows = await env.DB.prepare("SELECT data_json FROM orders WHERE COALESCE(json_extract(data_json, '$.adminDeletedAt'), '') = '' ORDER BY created_at DESC").all<{ data_json: string }>();
        // Agents without "see all orders" only receive the new-orders queue and their own orders.
        return json(filterOrdersFor(g.principal, rows.results.map(row => JSON.parse(row.data_json))));
      }
      if (path === '/api/orders' && method === 'POST') {
        // Fail closed until the operator verifies real products, fulfillment
        // and the administrative account. A successful build is not a launch.
        if (env.STORE_ACCEPTING_ORDERS !== 'true')
          return json({error:'La boutique n’accepte pas encore de commandes. Veuillez revenir bientôt.'},503);
        const requestBody = await readBody(request);
        const catalog = await withPublicVariants(env.DB, await listProducts(env.DB, false, env.STORE_DEMO_CATALOG === 'true'));
        const quote = quoteOrder(requestBody, catalog);
        if ('error' in quote) { const { ok: _ok, status, ...detail } = quote; return json(detail, status); }
        let record: Awaited<ReturnType<typeof persistValidatedOrder>>;
        try { record = await persistValidatedOrder(env.DB,quote); }
        catch (e) { if (isShortage(e)) return json({ error: 'Not enough stock for this option.', code: 'insufficient_stock' }, 409); throw e; }
        return json({ success: true, order: record }, 201);
      }
      const orderMatch = path.match(/^\/api\/orders\/([^/]+)$/);
      if (orderMatch && ['PUT','DELETE'].includes(method)) {
        { const g = await guard(...(method === 'DELETE' ? ['orders.delete'] : ['orders.edit'])); if (!g.ok) return g.response; }
        const id = decodeURIComponent(orderMatch[1]);
        let resolvedId = id;
        let existing = await env.DB.prepare('SELECT data_json FROM orders WHERE id=?').bind(id).first<{data_json:string}>();
        if (!existing) {
          const all = await env.DB.prepare('SELECT id, data_json FROM orders').all<{id:string,data_json:string}>();
          const match = all.results.find(entry => {
            const order = JSON.parse(entry.data_json);
            return order.reference === id || order.orderId === id;
          });
          if (match) { resolvedId = match.id; existing = {data_json:match.data_json}; }
        }
        if (!existing) return json({error:'Order not found'},404);
        if (method === 'DELETE') {
          // Soft-delete from the Admin UI only. The order remains in D1 for history,
          // reporting and recovery, but the normal Admin list will not return it after refresh.
          const oldOrder = JSON.parse(existing.data_json);
          const hiddenOrder = {
            ...oldOrder,
            adminDeletedAt: new Date().toISOString(),
            adminDeleted: true,
            updatedAt: new Date().toISOString()
          };
          const write = await env.DB.prepare(
            'UPDATE orders SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'
          ).bind(JSON.stringify(hiddenOrder), resolvedId).run();
          if (!write.success || write.meta?.changes !== 1)
            return json({error:'D1 did not confirm order archive'},503);
          await releaseHold(env.DB, resolvedId, principal!.username);
          await audit(env.DB, request, principal!, 'order.archived', 'order', oldOrder.reference || resolvedId);
          return json({success:true, archived:true, orderId:resolvedId});
        }
        const update = await readBody(request);
        if (!update || typeof update!=='object' || Array.isArray(update)) return json({error:'Invalid order update'},400);
        if (update.status===undefined && update.shipping===undefined) return json({error:'Nothing to update'},400);
        const oldOrder=JSON.parse(existing.data_json);
        // Staff only change orders they are allowed to see (their own or the unassigned queue).
        if (!canSeeOrder(principal!, oldOrder)) return json({error:'Forbidden'},403);
        let statusCheck: ReturnType<typeof checkStatusChange> | null = null;
        if (update.status!==undefined) {
          statusCheck = checkStatusChange(oldOrder, update.status, update);
          if (!statusCheck.ok) return json({error:(statusCheck as any).error},400);
        }
        const status=update.status===undefined ? oldOrder.status : update.status;
        // Re-opening a cancelled or returned order takes its units back from stock first; refused when they were sold meanwhile.
        if (status!==oldOrder.status && ['cancelled','returned','refused'].includes(oldOrder.status) && !['cancelled','returned','refused'].includes(status) &&
            !await reserveAgain(env.DB, resolvedId, principal!.username)) return json({error:'insufficient_stock'},409);
        const nextShipping={...oldOrder.shipping};
        if(update.shipping!==undefined){
          if(!update.shipping || typeof update.shipping!=='object' || Array.isArray(update.shipping))
            return json({error:'Invalid shipping data'},400);
          const shipping=update.shipping as Record<string,unknown>;
          const allowedKeys=new Set(['carrier','trackingNumber','internalNote']);
          if(Object.keys(shipping).some(key=>!allowedKeys.has(key)))return json({error:'Unexpected shipping field'},400);
          const allowedText=(value:unknown,max:number)=>typeof value==='string' && value.trim().length<=max && !/[<>\r\n]/.test(value);
          if(!Object.entries(shipping).every(([key,value])=>allowedText(value,key==='internalNote'?500:100)))
            return json({error:'Invalid shipping text'},400);
          if(shipping.trackingNumber!==undefined && shipping.trackingNumber && !/^[A-Za-z0-9][A-Za-z0-9 ._\/-]{0,99}$/.test(String(shipping.trackingNumber)))
            return json({error:'Invalid tracking reference'},400);
          for(const [key,value] of Object.entries(shipping))nextShipping[key]=String(value).trim();
          nextShipping.updatedAt=new Date().toISOString();
        }
        const order:any={...oldOrder,status,
          ...(update.shipping===undefined?{}:{shipping:nextShipping}),
          ...((statusCheck as any)?.cancelReason ? {cancelReason:(statusCheck as any).cancelReason, cancelledAt:new Date().toISOString()} : {}),
          ...(status!==oldOrder.status ? {statusChangedAt:new Date().toISOString()} : {}),
          ...(status==='confirmed' && oldOrder.status!=='confirmed' ? {confirmedAt:new Date().toISOString(), confirmedBy:principal!.username} : {}),
          updatedAt:new Date().toISOString()};
        if (status!=='callback_scheduled') delete order.callbackAt;
        const write=await env.DB.prepare('UPDATE orders SET status=?,data_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=?')
          .bind(status,JSON.stringify(order),resolvedId).run();
        if(!write.success || write.meta?.changes!==1)return json({error:'D1 did not confirm update'},503);
        if (status!==oldOrder.status) {
          await logOrderEvent(env.DB, resolvedId, principal!, 'status', {from:oldOrder.status, to:status, note:(statusCheck as any)?.note, data:(statusCheck as any)?.cancelReason ? {cancelReason:(statusCheck as any).cancelReason} : undefined});
          await audit(env.DB, request, principal!, 'order.status', 'order', oldOrder.reference || resolvedId, {status:oldOrder.status}, {status, ...((statusCheck as any)?.cancelReason ? {cancelReason:(statusCheck as any).cancelReason} : {})});
        }
        if (update.shipping!==undefined) await logOrderEvent(env.DB, resolvedId, principal!, 'shipping', {data:{carrier:nextShipping.carrier, trackingNumber:nextShipping.trackingNumber}});
        return json({success:true,order});
      }
      if (path === '/api/orders-clear' && method === 'DELETE') {
        { const g = await guard('orders.delete'); if (!g.ok) return g.response; }
        return json({error:'Bulk deletion disabled for safety'},403);
      }
      if (path === '/api/import-products' && method === 'POST') {
        if (!await importAuthorized(request,env)) return json({error:'Unauthorized'},401);
        const body = await readBody(request);
        if (!Array.isArray(body?.products) || !body.products.length || body.products.length>50)
          return json({error:'Expected 1-50 products'},400);
        const created:string[]=[],skipped:string[]=[],rejected:number[]=[];
        for (const [index,p] of body.products.entries()) {
          let source:URL,img:URL;
          try { source=new URL(p.sourceUrl); img=new URL(p.image); } catch { rejected.push(index);continue; }
          if (source.protocol!=='https:' || !['atwache.ma','www.atwache.ma'].includes(source.hostname) ||
              img.protocol!=='https:' || typeof p.name?.fr!=='string' || !p.name.fr.trim() ||
              typeof p.price!=='number' || !Number.isFinite(p.price) || p.price<=0) { rejected.push(index);continue; }
          const id='atwache_'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source.href))))
            .slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('');
          const row={id,sourceUrl:source.href,supplier:'Atwache',name:{fr:p.name.fr,ar:p.name.ar||p.name.fr,en:p.name.en||p.name.fr},
            description:{fr:p.description?.fr||'',ar:p.description?.ar||'',en:p.description?.en||''},
            price:p.price,image:img.href,images:[img.href],category:String(p.category||'camping'),
            features:{fr:[],ar:[],en:[]},inStock:true,isActive:false,rating:0,reviewsCount:0};
          const result=await env.DB.prepare('INSERT OR IGNORE INTO products (id,source_url,supplier,category,name_fr,price_mad,image_url,active,data_json) VALUES (?,?,?,?,?,?,?,?,?)')
            .bind(id,source.href,'Atwache',row.category,p.name.fr,p.price,img.href,0,JSON.stringify(row)).run();
          if (result.meta.changes) created.push(id); else skipped.push(id);
        }
        await env.DB.prepare('INSERT INTO import_log (source,imported_count,skipped_count) VALUES (?,?,?)')
          .bind('Atwache',created.length,skipped.length).run();
        return json({status:'draft',created,skipped,rejected});
      }
      // ---- Customer reviews: moderated, verified only against delivered orders (cloudflare/reviews.ts) ----
      const reviewMatch = path.match(/^\/api\/products\/([^/]+)\/reviews$/);
      if (reviewMatch && method === 'GET') return listProductReviews(env.DB, decodeURIComponent(reviewMatch[1]), json);
      if (reviewMatch && method === 'POST') return submitReview(env.DB, await readBody(request), decodeURIComponent(reviewMatch[1]), json, false);
      if (path === "/api/reviews/featured" && method === "GET") return featuredReviews(env.DB, json);
      if (path === '/api/reviews' && method === 'POST') {
        const body = await readBody(request);
        const productId = typeof body?.productId === 'string' ? body.productId.slice(0,100) : '';
        if (!productId) return json({error:'Invalid review'},400);
        return submitReview(env.DB, body, productId, json, true);
      }
      const photoMatch = path.match(/^\/api\/reviews\/(rev_[a-f0-9-]{36})\/photo$/);
      if (photoMatch && method === 'POST') return uploadReviewPhoto(request, env.DB, photoMatch[1], json);
      const adminReviewMatch = path.match(/^\/api\/admin\/reviews(?:\/(rev_[A-Za-z0-9-]{1,60}))?$/);
      if (adminReviewMatch) {
        { const g = await guard(...(method === 'GET' ? ['reviews.view'] : method === 'DELETE' ? ['reviews.delete'] : ['reviews.approve'])); if (!g.ok) return g.response; }
        if (!adminReviewMatch[1] && method === 'GET') return adminListReviews(env.DB, url, json);
        if (adminReviewMatch[1] && method === 'PATCH') {
          const body = await readBody(request);
          const res = await adminUpdateReview(env.DB, adminReviewMatch[1], body, json);
          if (res.ok) await audit(env.DB, request, principal!, 'review.moderated', 'review', adminReviewMatch[1], undefined, {status: body?.status, featured: body?.featured});
          return res;
        }
        if (adminReviewMatch[1] && method === 'DELETE') {
          const res = await adminDeleteReview(env.DB, adminReviewMatch[1], json);
          if (res.ok) await audit(env.DB, request, principal!, 'review.deleted', 'review', adminReviewMatch[1]);
          return res;
        }
        return json({error:'Not found'},404);
      }
      const productMatch = path.match(/^\/api\/products\/([^/]+)$/);
      if ((path === '/api/products' && method === 'POST') || (productMatch && ['PUT','DELETE'].includes(method))) {
        { const g = await guard(...(method === 'POST' ? ['products.create'] : method === 'DELETE' ? ['products.delete'] : ['products.edit'])); if (!g.ok) return g.response; }
        const payload = method === 'DELETE' ? null : await readBody(request, MAX_PRODUCT_JSON_BYTES);
        const id = productMatch?.[1] || (typeof payload?.id === 'string' ? payload.id.trim() : '');
        if (!id || id.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(id)) return json({error:'Invalid product ID'},400);
        if (method === 'DELETE') {
          // Keep a disabled row rather than deleting it: a hard delete would
          // reveal a bundled fallback product with the same ID again.
          const stored = await env.DB.prepare('SELECT data_json FROM products WHERE id=?')
            .bind(id).first<{data_json:string}>();
          const oldProduct = stored ? JSON.parse(stored.data_json) : PRODUCTS.find(p => p.id === id);
          if (!oldProduct) return json({error:'Product not found'},404);
          const hidden = {...oldProduct,id,isActive:false,adminDeletedAt:new Date().toISOString()};
          if (stored) {
            await env.DB.prepare('UPDATE products SET active=0,data_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=?')
              .bind(JSON.stringify(hidden),id).run();
          } else {
            await env.DB.prepare('INSERT INTO products (id,source_url,supplier,category,name_fr,price_mad,image_url,active,data_json) VALUES (?,?,?,?,?,?,?,?,?)')
              .bind(id,null,null,oldProduct.category || '',oldProduct.name?.fr || id,
                oldProduct.price,oldProduct.image || '',0,JSON.stringify(hidden)).run();
          }
          await audit(env.DB, request, principal!, 'product.deleted', 'product', id);
          return json({success:true,product:withoutCosts(hidden)});
        }
        const p = payload;
        // A draft may be saved before its price is known (never invented); it cannot be published until a price exists.
        const priceMissing = p?.priceMissing === true && !(p.price > 0);
        if (!p || typeof p.name?.fr !== 'string' || !p.name.fr.trim() || (!priceMissing && (!Number.isFinite(p.price) || p.price <= 0))) return json({error:'Invalid product'},400);
        if (method === 'POST') {
          const already = await env.DB.prepare('SELECT data_json FROM products WHERE id=?').bind(id).first<{data_json:string}>();
          if (already && !JSON.parse(already.data_json)?.adminDeletedAt) return json({error:'Product ID already exists'},409);
        }
        // Preserve the stored visibility on edits, unless the caller explicitly supplies a boolean.
        const previous = method === 'PUT'
          ? await env.DB.prepare('SELECT active,data_json FROM products WHERE id=?').bind(id).first<{active:number,data_json:string}>()
          : null;
        // A deleted product cannot be revived by a stale Admin form.
        if (previous && JSON.parse(previous.data_json)?.adminDeletedAt) return json({error:'Product not found'},404);
        // On updates, changing visibility requires an explicit opt-in, not merely
        // an isActive field in a stale product form. Prevent accidental publishing.
        // New products always enter Draft, even if a stale or forged admin form
        // submits isActive=true. Publishing is a deliberate separate PUT action.
        const active = method === 'PUT' && previous
          ? (p.visibilityChanged === true && typeof p.isActive === 'boolean'
            ? p.isActive : previous.active === 1)
          : false;
        // Provisional sourced products must not be offered for sale unless their
        // media and supply checks have been explicitly completed by the merchant.
        // Existing ordinary products and historical orders are unaffected.
        if(active && id.startsWith('gb_source_')) {
          const gallery=[p.image,...(Array.isArray(p.images)?p.images:[]),...(Array.isArray(p.additionalImages)?p.additionalImages:[])]
            .filter((value:unknown)=>typeof value==='string' && /^https:\/\//.test(value as string));
          if(p.needsSupplierVerification===true || p.imageRightsConfirmed!==true ||
             p.readyToPublish!==true || new Set(gallery).size<6 || p.inStock!==true) {
            return json({error:'Publish blocked: verify stock, supplier, image rights and six distinct product photos.'},422);
          }
        }
        const { adminDeletedAt: _ignored, variantConfig: variantInput, ...cleanPayload } = p;
        for (const k of COMPUTED_FIELDS) delete cleanPayload[k];
        delete cleanPayload.variantMode; delete cleanPayload.priceMissing;
        // Only validated video metadata is stored; the files stay in R2 or at their HTTPS source.
        const videos = sanitizeProductVideos(p.videos, url.host);
        const row: any = { ...cleanPayload, id, isActive: active };
        // Purchase price: only staff with product_costs.edit can set it; otherwise the stored value is kept.
        const storedBefore = previous ? JSON.parse(previous.data_json) : null;
        if (principal!.permissions.has('product_costs.edit')) {
          const cost = Number(p.purchasePrice);
          if (p.purchasePrice === undefined || p.purchasePrice === null || p.purchasePrice === '') delete row.purchasePrice;
          else if (!Number.isFinite(cost) || cost < 0 || cost > 1_000_000) return json({error:'Invalid purchase price'},400);
          else row.purchasePrice = Math.round(cost * 100) / 100;
        } else {
          delete row.purchasePrice;
          if (storedBefore?.purchasePrice !== undefined) row.purchasePrice = storedBefore.purchasePrice;
        }
        if (videos.length) row.videos = videos; else delete row.videos;
        if (priceMissing) { row.price = 0; row.priceMissing = true; }
        // Variants: validated here, then written in the same atomic batch as the product.
        // Older clients that do not send variantConfig leave the stored variants untouched.
        if (storedBefore?.variantMode) row.variantMode = storedBefore.variantMode;
        const input = variantInput && typeof variantInput === 'object' ? variantInput
          : active && previous?.active !== 1 && row.variantMode === 'variants' ? await adminVariantPayload(env.DB, id, true).then(d => ({ config: d.config, variants: d.variants.map((v: any) => ({ ...v, stockBefore: v.stock })) })) : null;
        const plan = input ? await planVariantSave(env.DB, row, active, input, principal!, url.host) : null;
        if (plan && !plan.ok) return json((plan as any).body, (plan as any).status);
        if (plan?.ok) Object.assign(row, plan.patch);
        else if (row.variantMode === 'variants' && storedBefore) for (const k of ['image','images','additionalImages','colors','sizes']) row[k] = storedBefore[k];
        if (active && row.price <= 0 && row.variantMode !== 'variants') return json({error:'publish_blocked',problems:[{code:'missing_price'}]},422);
        const saveProduct = env.DB.prepare('INSERT INTO products (id,source_url,supplier,category,name_fr,price_mad,image_url,active,data_json) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET category=excluded.category,name_fr=excluded.name_fr,price_mad=excluded.price_mad,image_url=excluded.image_url,active=excluded.active,data_json=excluded.data_json,updated_at=CURRENT_TIMESTAMP')
          .bind(id,p.sourceUrl || null,p.supplier || null,p.category || '',p.name.fr,row.price > 0 ? row.price : 0.01,row.image || '',row.isActive ? 1 : 0,JSON.stringify(row));
        if (plan?.ok) {
          try { await env.DB.batch([saveProduct, ...plan.statements]); }
          catch (e) { if (/UNIQUE constraint failed/i.test(String((e as any)?.message))) return json({error:'duplicate_sku'},409); throw e; }
          await audit(env.DB, request, principal!, 'product.variants_saved', 'product', id, undefined, plan.summary);
        } else await saveProduct.run();
        // Uploaded videos removed or replaced in this edit are deleted from R2 (after the product is saved).
        if (previous && env.MEDIA_BUCKET) {
          const before = sanitizeProductVideos(JSON.parse(previous.data_json)?.videos, url.host).map(v => uploadedVideoKey(v.url)).filter(Boolean) as string[];
          const kept = new Set(videos.map(v => uploadedVideoKey(v.url)).filter(Boolean));
          // A video moved into a colour gallery or a variant is still in use.
          const inVariants = input ? JSON.stringify(input) : row.variantMode ? JSON.stringify(await adminVariantPayload(env.DB, id, false)) : '';
          const removed = before.filter(k => !kept.has(k) && !inVariants.includes(k)).map(k => 'products/videos/' + k);
          if (removed.length) {
            try {
              await env.MEDIA_BUCKET.delete(removed);
              await ensureMediaTable(env.DB);
              for (const k of removed) await env.DB.prepare('UPDATE media_objects SET deleted_at=CURRENT_TIMESTAMP WHERE key=?').bind(k).run();
            } catch (e) { console.error('[GLOBABOX] video cleanup failed', e); }
          }
        }
        if (videos.length) {
          try {
            await ensureMediaTable(env.DB);
            for (const v of videos) { const k = uploadedVideoKey(v.url); if (k) await env.DB.prepare('UPDATE media_objects SET product_id=? WHERE key=?').bind(id,'products/videos/'+k).run(); }
          } catch (e) { console.error('[GLOBABOX] video link failed', e); }
        }
        await audit(env.DB, request, principal!, method === 'POST' ? 'product.created' : 'product.updated', 'product', id,
          storedBefore ? {price:storedBefore.price, isActive:storedBefore.isActive, stockStatus:storedBefore.stockStatus} : undefined,
          {price:row.price, isActive:row.isActive, stockStatus:row.stockStatus});
        return json({success:true,product:principal!.permissions.has('product_costs.view') ? row : withoutCosts(row)});
      }
      return json({error:'Not found'},404);
    } catch (err) {
      console.error('GLOBABOX Worker API error', err);
      return json({error:'Internal server error'},500);
    }
  }
} satisfies ExportedHandler<Env>;
