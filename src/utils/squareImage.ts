/**
 * Product media standard: every photo is stored as an 800×800 square.
 * The whole product stays visible (contain) on a white background, then the
 * result is encoded as WebP (JPEG fallback) so it always fits the 750 KB upload limit.
 */
export const PRODUCT_MEDIA_SIZE = 800;
const MAX_UPLOAD_BYTES = 750_000;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible : ' + file.name)); };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

export async function toSquareProductImage(file: File, size = PRODUCT_MEDIA_SIZE): Promise<File> {
  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Navigateur incompatible avec le recadrage des images.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  ctx.drawImage(img, Math.round((size - w) / 2), Math.round((size - h) / 2), w, h);

  for (const [type, ext] of [['image/webp', 'webp'], ['image/jpeg', 'jpg']] as const) {
    for (const quality of [0.9, 0.82, 0.72, 0.6]) {
      const blob = await toBlob(canvas, type, quality);
      if (blob && blob.type === type && blob.size <= MAX_UPLOAD_BYTES) {
        const base = file.name.replace(/\.[a-z0-9]+$/i, '') || 'produit';
        return new File([blob], `${base}-${size}x${size}.${ext}`, { type });
      }
    }
  }
  throw new Error('Impossible de réduire cette image sous 750 Ko.');
}
