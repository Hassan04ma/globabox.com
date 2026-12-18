/**
 * High-resolution delivery for remote photos.
 * Pexels and Unsplash resize on the fly, so one URL becomes a srcset up to 4K (3840px).
 */
const PEXELS = /^https:\/\/images\.pexels\.com\/photos\/(\d+)\//;
const UNSPLASH = /^https:\/\/images\.unsplash\.com\//;

function withWidth(url: string, width: number, height?: number): string {
  try {
    const u = new URL(url);
    u.searchParams.set('w', String(width));
    if (height) { u.searchParams.set('h', String(height)); u.searchParams.set('fit', 'crop'); }
    else { u.searchParams.delete('h'); }
    if (UNSPLASH.test(url)) u.searchParams.set('q', '90');
    return u.toString();
  } catch { return url; }
}

/** srcset for a full-width banner: 1280 → 3840 (4K). Local files get none. */
export function bannerSrcSet(url: string): string | undefined {
  if (!PEXELS.test(url) && !UNSPLASH.test(url)) return undefined;
  return [1280, 1920, 2560, 3840].map(w => `${withWidth(url, w)} ${w}w`).join(', ');
}

/** srcset for a square tile, sharp on retina and 4K screens (1x → 4x). */
export function squareSrcSet(url: string, base = 320): string | undefined {
  if (!PEXELS.test(url) && !UNSPLASH.test(url)) return undefined;
  return [1, 2, 3, 4].map(x => `${withWidth(url, base * x, base * x)} ${x}x`).join(', ');
}

export function squareSrc(url: string, base = 320): string {
  return PEXELS.test(url) || UNSPLASH.test(url) ? withWidth(url, base * 2, base * 2) : url;
}
