/**
 * Product videos — shared model and validation (Admin, storefront and Worker).
 *
 * Videos are stored as metadata inside the product record (D1 `products.data_json`).
 * Uploaded files live in Cloudflare R2 (binding MEDIA_BUCKET) and are served by
 * GET /api/product-video/<uuid>.<mp4|webm>; external videos are plain HTTPS links.
 * The video bytes themselves are never stored in D1.
 */

export type VideoSource = 'upload' | 'external';
export type VideoMime = 'video/mp4' | 'video/webm';

export interface ProductVideo {
  /** Stable id (uuid for uploads, generated for links). */
  id: string;
  url: string;
  source: VideoSource;
  mimeType?: VideoMime;
  /** Bytes, uploads only. */
  size?: number;
  width?: number;
  height?: number;
  /** Seconds. */
  duration?: number;
  /** Optional cover image (HTTPS). Auto-captured from the video when possible. */
  poster?: string;
}

export const MAX_PRODUCT_VIDEOS = 5;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const VIDEO_MIME_TYPES: readonly VideoMime[] = ['video/mp4', 'video/webm'];
/** Path of uploaded videos served by the Worker from R2. */
export const UPLOADED_VIDEO_PATH = /^\/api\/product-video\/([a-f0-9-]{36}\.(?:mp4|webm))$/;

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Detects the container from the first bytes: MP4/MOV-family "ftyp" box or WebM/Matroska EBML header. */
export function sniffVideo(bytes: Uint8Array): VideoMime | null {
  if (bytes.length >= 12 && String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === 'ftyp') return 'video/mp4';
  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'video/webm';
  return null;
}

export function mimeFromUrl(url: string): VideoMime | undefined {
  const path = (() => { try { return new URL(url).pathname.toLowerCase(); } catch { return ''; } })();
  if (/\.webm$/.test(path)) return 'video/webm';
  if (/\.(mp4|m4v|mov)$/.test(path)) return 'video/mp4';
  return undefined;
}

/** Legacy galleries may contain video files among the image URLs. */
export const isVideoUrl = (url: string) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url || '');

const httpsUrl = (v: unknown, max = 2000): string | null => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) return null;
  try {
    const u = new URL(v.trim());
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    return u.href;
  } catch { return null; }
};

const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max ? Math.round(v * 100) / 100 : undefined);

/** Uploaded video (site-relative "/api/product-video/<uuid>.mp4" or the same path on a URL)? Returns the R2 object name. */
export function uploadedVideoKey(url: string): string | null {
  if (typeof url !== 'string') return null;
  if (url.startsWith('/')) { const m = url.match(UPLOADED_VIDEO_PATH); return m ? m[1] : null; }
  try { const m = new URL(url).pathname.match(UPLOADED_VIDEO_PATH); return m ? m[1] : null; } catch { return null; }
}
export const uploadedVideoPath = (key: string) => '/api/product-video/' + key;
const OWN_IMAGE_PATH = /^\/api\/product-media\/[a-f0-9-]{36}$/;
/** Cover image: HTTPS, or an image of the store's own media library (relative path, or localhost in tests). */
function posterUrl(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v.trim()) return undefined;
  const raw = v.trim();
  if (OWN_IMAGE_PATH.test(raw)) return raw;
  try {
    const u = new URL(raw);
    if (OWN_IMAGE_PATH.test(u.pathname) && (u.protocol === 'https:' || LOCAL_HOST.test(u.host))) return u.pathname;
  } catch { /* */ }
  return httpsUrl(raw) || undefined;
}
const LOCAL_HOST = /^(127\.0\.0\.1|localhost)(:\d+)?$/;

/**
 * Validates the videos submitted with a product. Invalid entries are dropped, never trusted:
 * HTTPS only, MP4/WebM only, at most 5, no duplicates. `ownHost` (the store's own host)
 * decides whether a URL is an uploaded object or an external link.
 */
export function sanitizeProductVideos(raw: unknown, ownHost?: string): ProductVideo[] {
  if (!Array.isArray(raw)) return [];
  const out: ProductVideo[] = [];
  const seen = new Set<string>();
  for (const item of raw.slice(0, 20)) {
    if (out.length >= MAX_PRODUCT_VIDEOS) break;
    if (!item || typeof item !== 'object') continue;
    const v = item as Record<string, unknown>;
    const rawUrl = typeof v.url === 'string' ? v.url.trim() : '';
    let key = uploadedVideoKey(rawUrl);
    if (key && !rawUrl.startsWith('/')) {
      // An absolute upload URL is ours only on the store's own host (https, or localhost in tests).
      const u = (() => { try { return new URL(rawUrl); } catch { return null; } })();
      const ours = !!u && (!ownHost || u.host === ownHost) && (u.protocol === 'https:' || LOCAL_HOST.test(u.host));
      if (!ours) continue;
    }
    const url = key ? uploadedVideoPath(key) : httpsUrl(rawUrl);
    if (!url || seen.has(url)) continue;
    const own = !!key;
    const mime: VideoMime | undefined = own
      ? (key!.endsWith('.webm') ? 'video/webm' : 'video/mp4')
      : (VIDEO_MIME_TYPES as readonly string[]).includes(String(v.mimeType)) ? v.mimeType as VideoMime : mimeFromUrl(url);
    if (!own && !mime) continue; // external links must point to an MP4/WebM file
    const id = typeof v.id === 'string' && ID_RE.test(v.id) ? v.id : (key ? key.split('.')[0] : 'v' + out.length + '-' + Math.abs(hash(url)).toString(36));
    const poster = posterUrl(v.poster);
    seen.add(url);
    out.push({
      id, url, source: own ? 'upload' : 'external', ...(mime ? { mimeType: mime } : {}),
      ...(own && num(v.size, MAX_VIDEO_BYTES) ? { size: Math.round(num(v.size, MAX_VIDEO_BYTES)!) } : {}),
      ...(num(v.width, 10000) ? { width: Math.round(num(v.width, 10000)!) } : {}),
      ...(num(v.height, 10000) ? { height: Math.round(num(v.height, 10000)!) } : {}),
      ...(num(v.duration, 36000) ? { duration: num(v.duration, 36000) } : {}),
      ...(poster ? { poster } : {}),
    });
  }
  return out;
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

export type VideoShape = 'vertical' | 'square' | 'horizontal';
export function videoShape(v: Pick<ProductVideo, 'width' | 'height'>): VideoShape {
  if (!v.width || !v.height) return 'square';
  const r = v.width / v.height;
  return r < 0.9 ? 'vertical' : r > 1.1 ? 'horizontal' : 'square';
}

/** Videos of a product, including legacy video URLs that were mixed into the image gallery. */
export function productVideosOf(p: { videos?: unknown; image?: string; images?: string[]; additionalImages?: string[] }): ProductVideo[] {
  const list = sanitizeProductVideos(p.videos);
  const legacy = [p.image, ...(p.images || []), ...(p.additionalImages || [])]
    .filter((u): u is string => typeof u === 'string' && isVideoUrl(u) && !list.some(v => v.url === u));
  for (const url of [...new Set(legacy)]) {
    if (list.length >= MAX_PRODUCT_VIDEOS) break;
    const clean = uploadedVideoKey(url) ? url : httpsUrl(url);
    if (clean) list.push({ id: 'legacy-' + Math.abs(hash(clean)).toString(36), url: clean, source: 'external', mimeType: mimeFromUrl(clean) });
  }
  return list;
}

export function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' Mo';
  if (n >= 1024) return Math.round(n / 1024) + ' Ko';
  return n + ' o';
}
