/**
 * Réception des photos envoyées dans ChatGPT : téléchargement contrôlé, puis même préparation que l'éditeur
 * (cadre carré blanc, photo entière jamais rognée, WebP, 750 Ko au plus) et même stockage (product_media).
 */
import { MAX_IMAGE_BYTES, storeMedia } from '../productWrite';
import { ToolError, type McpEnv } from './common';

const MAX_SOURCE_BYTES = 15_000_000, TIMEOUT_MS = 20_000;

/** Fichiers ChatGPT uniquement. OpenAI ne publie pas de liste figée : MCP_FILE_ORIGINS permet d'en ajouter sans changer le code. */
export function fileUrlAllowed(raw: string, extra = ''): URL | null {
  let u: URL; try { u = new URL(raw); } catch { return null; }
  if (u.username || u.password) return null;
  if (extra.split(',').map(x => x.trim()).filter(Boolean).includes(u.origin)) return u;
  return u.protocol === 'https:' && !u.port && (u.hostname === 'chatgpt.com' || u.hostname === 'oaiusercontent.com' || u.hostname.endsWith('.oaiusercontent.com')) ? u : null;
}

async function download(raw: string, env: McpEnv): Promise<Uint8Array<ArrayBuffer>> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let next = raw;
  for (let hop = 0; hop < 4; hop++) {
    const u = fileUrlAllowed(next, env.MCP_FILE_ORIGINS);
    if (!u) {
      // L'hôte seul est journalisé : le lien complet donne accès au fichier.
      let host = 'invalide'; try { host = new URL(next).hostname; } catch { /* lien illisible */ }
      console.warn('[GLOBABOX] MCP image host refused', host);
      throw new ToolError('file_host_refused', `Le fichier vient d'un hébergeur non autorisé (${host}). Joignez la photo directement dans la conversation ChatGPT.`);
    }
    // Chaque redirection est revérifiée avant d'être suivie.
    const r = await fetch(u.href, { redirect: 'manual', signal });
    if (r.status >= 300 && r.status < 400) { next = new URL(r.headers.get('location') || '', u).href; continue; }
    if (!r.ok || !r.body) throw new ToolError('file_unavailable', `La photo n'est plus téléchargeable (HTTP ${r.status}). Rappelez l'outil avec la photo jointe.`);
    if (Number(r.headers.get('content-length') || 0) > MAX_SOURCE_BYTES) throw new ToolError('file_too_large', 'Photo trop lourde (15 Mo maximum).');
    const chunks: Uint8Array[] = []; let size = 0; const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > MAX_SOURCE_BYTES) { await reader.cancel(); throw new ToolError('file_too_large', 'Photo trop lourde (15 Mo maximum).'); }
      chunks.push(value);
    }
    const out = new Uint8Array(size); let at = 0; for (const c of chunks) { out.set(c, at); at += c.byteLength; }
    return out;
  }
  throw new ToolError('file_unavailable', 'Trop de redirections pour ce fichier.');
}

/** Type réel d'après les premiers octets : le nom et le type annoncés ne sont jamais crus. */
export function sniffImage(b: Uint8Array): string | null {
  const text = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return 'image/jpeg';
  if (b[0] === 137 && text(1, 4) === 'PNG') return 'image/png';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp';
  if (text(4, 8) === 'ftyp') { const brand = text(8, 12); if (/^avi[fs]$/.test(brand)) return 'image/avif'; if (/^(hei[cxms]|hev[cx]|mif1|msf1)$/.test(brand)) return 'image/heic'; }
  return null;
}
const stream = (b: Uint8Array<ArrayBuffer>) => new Response(b).body!;

export interface StoredImage { url: string; width: number; height: number; bytes: number; already_uploaded: boolean }
export async function importImage(env: McpEnv, source: string): Promise<StoredImage> {
  const bytes = await download(source, env), mime = sniffImage(bytes);
  if (!mime) throw new ToolError('not_an_image', 'Ce fichier n’est pas une photo JPG, PNG, WebP, AVIF ou HEIC.');
  const sha = await hashBytes(bytes);
  const known = await env.DB.prepare('SELECT i.* FROM mcp_images i JOIN product_media m ON m.id = i.media_id WHERE i.sha256 = ?').bind(sha).first<any>().catch(() => null);
  if (known) return { url: '/api/product-media/' + known.media_id, width: known.width, height: known.height, bytes: known.bytes, already_uploaded: true };

  if (!env.IMAGES) throw new ToolError('image_service_unavailable', 'Le service d’optimisation des photos n’est pas configuré (liaison IMAGES).');
  let info: { width: number; height: number };
  try { info = await env.IMAGES.info(stream(bytes)) as any; } catch { throw new ToolError('image_unreadable', 'Photo illisible ou endommagée.'); }
  if (!(info.width >= 200 && info.height >= 200)) throw new ToolError('image_too_small', `Photo trop petite (${info.width}×${info.height}). Il faut au moins 200×200 pixels.`);
  // Même règle que l'éditeur : 1200 px quand l'original le permet, sinon 800 px.
  const side = Math.max(info.width, info.height) >= 1200 ? 1200 : 800;
  let ready: Uint8Array<ArrayBuffer> | null = null;
  for (const quality of [88, 75, 60]) {
    let made: Uint8Array<ArrayBuffer>;
    try {
      const r = await env.IMAGES.input(stream(bytes)).transform({ width: side, height: side, fit: 'pad', background: '#FFFFFF' }).output({ format: 'image/webp', quality });
      made = new Uint8Array(await r.response().arrayBuffer());
    } catch (e) { console.error('[GLOBABOX] MCP image transform failed', e); throw new ToolError('image_optimisation_failed', 'La photo n’a pas pu être optimisée. Réessayez dans un instant.'); }
    if (made.length <= MAX_IMAGE_BYTES) { ready = made; break; }
  }
  if (!ready || sniffImage(ready) !== 'image/webp') throw new ToolError('image_optimisation_failed', 'La photo n’a pas pu être optimisée sous 750 Ko.');
  const id = await storeMedia(env.DB, 'image/webp', ready);
  await env.DB.prepare('INSERT INTO mcp_images (sha256, media_id, width, height, bytes, created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(sha256) DO UPDATE SET media_id = excluded.media_id').bind(sha, id, side, side, ready.length, Date.now()).run();
  return { url: '/api/product-media/' + id, width: side, height: side, bytes: ready.length, already_uploaded: false };
}
const hashBytes = async (b: Uint8Array<ArrayBuffer>) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), x => x.toString(16).padStart(2, '0')).join('');
