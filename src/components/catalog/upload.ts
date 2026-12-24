/** Préparation et envoi des photos produit : cadre carré blanc, photo entière jamais rognée ni recolorée, WebP. */
import { toSquareProductImage } from '../../utils/squareImage';

export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif';
export const PHOTO_NAME = /\.(jpe?g|png|webp|avif)$/i;
const MAX_BYTES = 30_000_000;
export type UploadCode = 'photo_type' | 'photo_size' | 'photo_unreadable' | 'photo_refused' | 'network' | 'Unauthorized' | 'Forbidden';
export class UploadError extends Error { constructor(readonly code: UploadCode, readonly file: string) { super(code); } }

const naturalMax = async (file: File) => { const url = URL.createObjectURL(file); try { const i = new Image(); i.src = url; await i.decode(); return Math.max(i.naturalWidth, i.naturalHeight); } finally { URL.revokeObjectURL(url); } };
/** 1200 px quand l'original le permet (détails nets), sinon 800 px : une petite photo n'est jamais agrandie au-delà. */
export async function uploadPhoto(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type) && !PHOTO_NAME.test(file.name)) throw new UploadError('photo_type', file.name);
  if (file.size > MAX_BYTES) throw new UploadError('photo_size', file.name);
  let ready: File;
  try { ready = await toSquareProductImage(file, await naturalMax(file) >= 1200 ? 1200 : 800); } catch { throw new UploadError('photo_unreadable', file.name); }
  let r: Response;
  try { r = await fetch('/api/admin/media', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': ready.type }, body: ready }); } catch { throw new UploadError('network', file.name); }
  if (r.status === 401 || r.status === 403) throw new UploadError(r.status === 401 ? 'Unauthorized' : 'Forbidden', file.name);
  const d: any = await r.json().catch(() => null);
  if (!r.ok || typeof d?.url !== 'string') throw new UploadError('photo_refused', file.name);
  return d.url;
}

/** Envoie plusieurs photos (3 à la fois) en gardant leur ordre ; un échec n'arrête pas les autres. */
export async function uploadMany<T>(jobs: T[], file: (j: T) => File, onProgress?: (done: number) => void): Promise<{ ok: Array<{ job: T; url: string }>; failed: Array<{ job: T; error: UploadError }> }> {
  const out: Array<{ job: T; url?: string; error?: UploadError }> = jobs.map(job => ({ job })); let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, async () => {
    while (next < jobs.length) {
      const i = next++;
      try { out[i].url = await uploadPhoto(file(jobs[i])); } catch (e) { out[i].error = e instanceof UploadError ? e : new UploadError('photo_refused', file(jobs[i]).name); }
      onProgress?.(++done);
    }
  }));
  return { ok: out.flatMap(o => o.url ? [{ job: o.job, url: o.url }] : []), failed: out.flatMap(o => o.error ? [{ job: o.job, error: o.error }] : []) };
}
