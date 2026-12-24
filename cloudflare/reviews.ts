/**
 * GLOBABOX customer reviews — moderation, verification and homepage testimonials.
 *
 * Rules (never fake anything):
 * - Every new review starts as "pending" and is public only after an admin approves it.
 * - "verified" is set by the server only: the order reference + phone must match a real order
 *   that contains the product and has status "delivered". Nothing the browser sends can set it.
 * - Product ratings (rating / reviewsCount) are computed from approved reviews only.
 * - The homepage shows approved reviews the admin marked as featured (max 20), and only when
 *   at least MIN_FEATURED_TO_SHOW exist.
 * - Public output shows the first name and city only (no phone, address or order reference).
 */

export const MAX_FEATURED = 20;
export const MIN_FEATURED_TO_SHOW = 3;
export const MAX_PHOTO_BYTES = 750_000;
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

type Json = (data: unknown, status?: number) => Response;

let schemaReady: Promise<void> | null = null;

/** Creates / upgrades the table. Existing reviews (published before moderation existed) stay approved. */
export function ensureReviewSchema(db: D1Database): Promise<void> {
  return schemaReady ??= (async () => {
    await db.prepare(`CREATE TABLE IF NOT EXISTS product_reviews (
      id TEXT PRIMARY KEY, product_id TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', rating INTEGER NOT NULL,
      comment TEXT NOT NULL, verified INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
    const cols = new Set((await db.prepare('PRAGMA table_info(product_reviews)').all<{ name: string }>()).results.map(c => c.name));
    const add: Array<[string, string]> = [
      ['status', "TEXT NOT NULL DEFAULT 'approved'"], ['featured', 'INTEGER NOT NULL DEFAULT 0'], ['featured_at', 'TEXT'],
      ['city', "TEXT NOT NULL DEFAULT ''"], ['photo_url', "TEXT NOT NULL DEFAULT ''"], ['order_reference', "TEXT NOT NULL DEFAULT ''"],
      ['product_name', "TEXT NOT NULL DEFAULT ''"], ['moderated_at', 'TEXT'], ['photo_token', 'TEXT'], ['source', "TEXT NOT NULL DEFAULT 'product'"],
    ];
    const missing = add.filter(([c]) => !cols.has(c));
    if (missing.length) {
      // Backup before changing the live table (additive change only, but kept for safety).
      const count = await db.prepare('SELECT COUNT(*) AS n FROM product_reviews').first<{ n: number }>();
      if (Number(count?.n) > 0) await db.prepare('CREATE TABLE IF NOT EXISTS product_reviews_backup_20261220 AS SELECT * FROM product_reviews').run();
      for (const [c, def] of missing) {
        try { await db.prepare(`ALTER TABLE product_reviews ADD COLUMN ${c} ${def}`).run(); }
        catch (e) { if (!/duplicate column/i.test(String(e))) throw e; }
      }
    }
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_reviews_product_status ON product_reviews(product_id, status)').run();
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_reviews_featured ON product_reviews(status, featured)').run();
  })().catch(err => { schemaReady = null; throw err; });
}

export const normalisePhone = (value: string) => {
  const digits = String(value || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('00212')) return digits.slice(5);
  if (digits.startsWith('212')) return digits.slice(3);
  return digits.startsWith('0') ? digits.slice(1) : digits;
};
const REF_RE = /^GB-[A-Z0-9-]{6,36}$/;
/** First name only, for privacy (e.g. "Sara B." → "Sara"). */
export const firstName = (name: string) => String(name || '').trim().split(/\s+/)[0]?.replace(/[^\p{L}\p{M}'-]/gu, '').slice(0, 30) || '';
const cleanText = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '';

async function sha256(text: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Finds the order and tells whether it proves a delivered purchase of this product. */
async function matchOrder(db: D1Database, reference: string, rawPhone: string, productId: string) {
  const ref = String(reference || '').trim().toUpperCase();
  const phone = normalisePhone(rawPhone);
  if (!REF_RE.test(ref) || !/^[5-7][0-9]{8}$/.test(phone)) return null;
  const row = await db.prepare("SELECT data_json FROM orders WHERE UPPER(json_extract(data_json, '$.reference')) = ? LIMIT 1").bind(ref).first<{ data_json: string }>();
  if (!row) return null;
  const order = JSON.parse(row.data_json);
  if (normalisePhone(String(order.phoneNumber || '')) !== phone) return null;
  const item = Array.isArray(order.items) ? order.items.find((i: any) => String(i.productId || '') === productId) : null;
  return { order, ref, item, delivered: order.status === 'delivered' && !!item };
}

/** Product rating from approved reviews only. */
export async function recomputeProductRating(db: D1Database, productId: string) {
  const agg = await db.prepare("SELECT AVG(rating) AS average, COUNT(*) AS count FROM product_reviews WHERE product_id=? AND status='approved'").bind(productId).first<{ average: number; count: number }>();
  const row = await db.prepare('SELECT data_json FROM products WHERE id=?').bind(productId).first<{ data_json: string }>();
  if (!row) return;
  const p = JSON.parse(row.data_json);
  const rating = Math.round(Number(agg?.average || 0) * 10) / 10, reviewsCount = Number(agg?.count || 0);
  if (p.rating === rating && p.reviewsCount === reviewsCount) return;
  await db.prepare('UPDATE products SET data_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(JSON.stringify({ ...p, rating, reviewsCount }), productId).run();
}

const publicReview = (r: any) => ({
  id: String(r.id), name: firstName(r.name), city: String(r.city || '').slice(0, 40), rating: Number(r.rating),
  comment: String(r.comment), verified: Number(r.verified) === 1, createdAt: String(r.created_at),
  ...(r.photo_url ? { photo: String(r.photo_url) } : {}), ...(r.product_name ? { productName: String(r.product_name) } : {}),
  ...(r.product_id ? { productId: String(r.product_id) } : {}),
});

async function activeProduct(db: D1Database, productId: string) {
  const row = await db.prepare('SELECT data_json,active FROM products WHERE id=? LIMIT 1').bind(productId).first<{ data_json: string; active: number }>();
  if (!row || row.active !== 1) return null;
  try { return JSON.parse(row.data_json); } catch { return null; }
}

/* ------------------------------------------------------------------ public */

export async function listProductReviews(db: D1Database, productId: string, json: Json) {
  if (!await activeProduct(db, productId)) return json({ reviews: [] });
  await ensureReviewSchema(db);
  const rows = await db.prepare("SELECT * FROM product_reviews WHERE product_id=? AND status='approved' ORDER BY verified DESC, created_at DESC LIMIT 50").bind(productId).all<any>();
  return json({ reviews: rows.results.map(publicReview) });
}

export async function featuredReviews(db: D1Database, json: Json) {
  await ensureReviewSchema(db);
  const rows = await db.prepare(`SELECT r.* FROM product_reviews r JOIN products p ON p.id = r.product_id
    WHERE r.status='approved' AND r.featured=1 AND p.active=1 ORDER BY COALESCE(r.featured_at, r.created_at) DESC LIMIT ?`).bind(MAX_FEATURED).all<any>();
  const reviews = rows.results.map(publicReview);
  return new Response(JSON.stringify({ show: reviews.length >= MIN_FEATURED_TO_SHOW, minimum: MIN_FEATURED_TO_SHOW, reviews: reviews.length >= MIN_FEATURED_TO_SHOW ? reviews : [] }),
    { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } });
}

/**
 * Creates a review (always pending). `requireDelivered` = review from a delivered order (tracking page):
 * the order must match, otherwise it is refused. From the product page the order is optional and only
 * decides the verified badge.
 */
export async function submitReview(db: D1Database, body: any, productId: string, json: Json, requireDelivered: boolean) {
  const product = await activeProduct(db, productId);
  if (!product) return json({ error: 'Product not found' }, 404);
  await ensureReviewSchema(db);
  const rating = Number(body?.rating);
  const comment = cleanText(body?.comment, 1000);
  let name = cleanText(body?.name, 80);
  const reference = cleanText(body?.orderReference ?? body?.reference, 50).toUpperCase();
  const phone = cleanText(body?.phone, 32);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 3) return json({ error: 'Invalid review' }, 400);
  let verified = 0, city = '', ref = '';
  if (reference || phone || requireDelivered) {
    const m = await matchOrder(db, reference, phone, productId);
    if (requireDelivered && !m?.delivered) return json({ error: 'review_not_eligible' }, 403);
    if (m?.delivered) {
      verified = 1; ref = m.ref;
      city = cleanText(m.order.city, 40);
      if (!name) name = firstName(String(m.order.fullName || ''));
      const dup = await db.prepare("SELECT id FROM product_reviews WHERE order_reference=? AND product_id=? AND status<>'rejected' LIMIT 1").bind(ref, productId).first();
      if (dup) return json({ error: 'review_already_submitted' }, 409);
    }
  }
  const id = `rev_${crypto.randomUUID()}`;
  const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
  const productName = cleanText(product.name?.fr || '', 160);
  const ok = await db.prepare(`INSERT INTO product_reviews (id,product_id,name,rating,comment,verified,status,featured,city,photo_url,order_reference,product_name,photo_token,source)
    VALUES (?,?,?,?,?,?,'pending',0,?,'',?,?,?,?)`).bind(id, productId, firstName(name), rating, comment, verified, city, ref, productName, await sha256(token), requireDelivered ? 'order' : 'product').run();
  if (!ok.success) return json({ error: 'Review was not saved' }, 503);
  return json({ success: true, id, status: 'pending', verified: verified === 1, photoToken: token }, 201);
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
function imageSignatureOk(mime: string, b: Uint8Array) {
  if (mime === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (mime === 'image/png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (mime === 'image/webp') return String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP';
  return false;
}

/** One optional photo per review, uploaded right after submission with the one-time token. */
export async function uploadReviewPhoto(request: Request, db: D1Database, reviewId: string, json: Json) {
  await ensureReviewSchema(db);
  const token = request.headers.get('x-review-token') || '';
  const mime = (request.headers.get('content-type') || '').split(';')[0].trim();
  if (!IMAGE_TYPES.includes(mime)) return json({ error: 'JPG, PNG or WebP required' }, 415);
  if (Number(request.headers.get('content-length') || 0) > MAX_PHOTO_BYTES) return json({ error: 'Image too large' }, 413);
  const row = await db.prepare('SELECT status,photo_url,photo_token FROM product_reviews WHERE id=?').bind(reviewId).first<any>();
  if (!row || !token || row.status !== 'pending' || row.photo_url || !row.photo_token || row.photo_token !== await sha256(token)) return json({ error: 'Not allowed' }, 403);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) return json({ error: 'Image too large' }, 413);
  if (!imageSignatureOk(mime, bytes)) return json({ error: 'Invalid image' }, 400);
  await db.prepare('CREATE TABLE IF NOT EXISTS product_media (id TEXT PRIMARY KEY, content_type TEXT NOT NULL, body BLOB NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
  const mediaId = crypto.randomUUID();
  await db.prepare('INSERT INTO product_media (id,content_type,body) VALUES (?,?,?)').bind(mediaId, mime, bytes).run();
  await db.prepare('UPDATE product_reviews SET photo_url=?, photo_token=NULL WHERE id=?').bind('/api/product-media/' + mediaId, reviewId).run();
  return json({ success: true }, 201);
}

/** Products of a delivered order that can still be reviewed (shown on the tracking page). */
export async function reviewableItems(db: D1Database, order: any): Promise<Array<{ productId: string; name: string }>> {
  if (order?.status !== 'delivered' || !Array.isArray(order.items)) return [];
  try {
    await ensureReviewSchema(db);
    const ref = String(order.reference || '').toUpperCase();
    const done = new Set((await db.prepare("SELECT product_id FROM product_reviews WHERE order_reference=? AND status<>'rejected'").bind(ref).all<{ product_id: string }>()).results.map(r => r.product_id));
    const seen = new Set<string>();
    return order.items.filter((i: any) => i?.productId && !done.has(String(i.productId)) && !seen.has(String(i.productId)) && seen.add(String(i.productId)))
      .slice(0, 20).map((i: any) => ({ productId: String(i.productId), name: cleanText(i.productName || i.name || '', 160) }));
  } catch { return []; }
}

/* ------------------------------------------------------------------ admin */

export async function adminListReviews(db: D1Database, url: URL, json: Json) {
  await ensureReviewSchema(db);
  const status = url.searchParams.get('status') || 'all';
  const featured = url.searchParams.get('featured') === '1';
  const where: string[] = []; const binds: unknown[] = [];
  if (['pending', 'approved', 'rejected'].includes(status)) { where.push('status=?'); binds.push(status); }
  if (featured) where.push('featured=1');
  const rows = await db.prepare(`SELECT id,product_id,product_name,name,city,rating,comment,verified,status,featured,photo_url,order_reference,source,created_at,moderated_at
    FROM product_reviews ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT 500`).bind(...binds).all<any>();
  const counts = await db.prepare("SELECT status, COUNT(*) AS n, SUM(featured) AS f FROM product_reviews GROUP BY status").all<{ status: string; n: number; f: number }>();
  const c: Record<string, number> = { pending: 0, approved: 0, rejected: 0, featured: 0 };
  for (const r of counts.results) { c[r.status] = Number(r.n); if (r.status === 'approved') c.featured = Number(r.f || 0); }
  return json({
    counts: c, maxFeatured: MAX_FEATURED, minToShow: MIN_FEATURED_TO_SHOW,
    reviews: rows.results.map(r => ({
      id: r.id, productId: r.product_id, productName: r.product_name, name: r.name, city: r.city, rating: Number(r.rating), comment: r.comment,
      verified: Number(r.verified) === 1, status: r.status, featured: Number(r.featured) === 1, photo: r.photo_url || undefined,
      orderReference: r.order_reference || undefined, source: r.source, createdAt: r.created_at, moderatedAt: r.moderated_at || undefined,
    })),
  });
}

export async function adminUpdateReview(db: D1Database, id: string, body: any, json: Json) {
  await ensureReviewSchema(db);
  const row = await db.prepare('SELECT product_id,status,featured FROM product_reviews WHERE id=?').bind(id).first<any>();
  if (!row) return json({ error: 'Review not found' }, 404);
  let status: string = row.status, featured = Number(row.featured) === 1;
  if (body?.status !== undefined) {
    if (!['pending', 'approved', 'rejected'].includes(body.status)) return json({ error: 'Invalid status' }, 400);
    status = body.status;
  }
  if (body?.featured !== undefined) {
    if (typeof body.featured !== 'boolean') return json({ error: 'Invalid featured flag' }, 400);
    featured = body.featured;
  }
  if (status !== 'approved') featured = false; // only approved reviews can appear on the homepage
  if (featured && Number(row.featured) !== 1) {
    const n = await db.prepare("SELECT COUNT(*) AS n FROM product_reviews WHERE featured=1 AND status='approved'").first<{ n: number }>();
    if (Number(n?.n) >= MAX_FEATURED) return json({ error: 'featured_limit', max: MAX_FEATURED }, 409);
  }
  await db.prepare(`UPDATE product_reviews SET status=?, featured=?, featured_at=CASE WHEN ?=1 AND featured=0 THEN CURRENT_TIMESTAMP WHEN ?=0 THEN NULL ELSE featured_at END,
    moderated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(status, featured ? 1 : 0, featured ? 1 : 0, featured ? 1 : 0, id).run();
  if (status !== row.status) await recomputeProductRating(db, row.product_id);
  return json({ success: true, status, featured });
}

export async function adminDeleteReview(db: D1Database, id: string, json: Json) {
  await ensureReviewSchema(db);
  const row = await db.prepare('SELECT product_id FROM product_reviews WHERE id=?').bind(id).first<any>();
  if (!row) return json({ error: 'Review not found' }, 404);
  await db.prepare('DELETE FROM product_reviews WHERE id=?').bind(id).run();
  await recomputeProductRating(db, row.product_id);
  return json({ success: true });
}
