import type { AxisValue, SwatchKind } from './types';

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (v: unknown): v is string => typeof v === 'string' && HEX.test(v);
/** Luminance relative (WCAG) pour décider d'une bordure visible sur les teintes claires. */
export function luminance(hex: string) {
  if (!isHex(hex)) return 0.5;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const isLight = (hexes?: string[]) => (hexes || []).some(h => luminance(h) > 0.7);

const safeUrl = (u?: string) => u && /^(https:\/\/|\/)[^"'()\\\s]+$/.test(u) ? u : '';

/** Style CSS d'une pastille : couleur réelle, plusieurs couleurs, motif, effet métallisé ou miniature photo. */
export function swatchStyle(v: Pick<AxisValue, 'hex' | 'kind' | 'image'>): { background: string; backgroundSize?: string; backgroundPosition?: string } {
  const img = safeUrl(v.image);
  if (img) return { background: `url("${img}") center / cover no-repeat`, };
  const h = (v.hex || []).filter(isHex);
  const a = h[0] || '#CCCCCC', b = h[1] || '#FFFFFF', c = h[2] || b;
  switch (v.kind as SwatchKind) {
    case 'split': { const n = h.length || 1; return { background: `conic-gradient(from 0deg, ${h.map((x, i) => `${x} ${(i * 360) / n}deg ${((i + 1) * 360) / n}deg`).join(', ')})` }; }
    case 'gradient': return { background: `linear-gradient(135deg, ${(h.length > 1 ? h : [a, b]).join(', ')})` };
    case 'metal': return { background: `linear-gradient(135deg, ${a} 0%, color-mix(in srgb, ${a} 45%, #fff) 38%, ${a} 55%, color-mix(in srgb, ${a} 70%, #000) 100%)` };
    case 'leopard': return { background: `radial-gradient(circle at 25% 30%, ${b} 0 12%, transparent 13%), radial-gradient(circle at 70% 22%, ${b} 0 9%, transparent 10%), radial-gradient(circle at 55% 62%, ${b} 0 14%, transparent 15%), radial-gradient(circle at 20% 78%, ${b} 0 9%, transparent 10%), radial-gradient(circle at 86% 74%, ${b} 0 10%, transparent 11%), ${a}` };
    case 'floral': return { background: `radial-gradient(circle at 30% 32%, ${b} 0 17%, transparent 18%), radial-gradient(circle at 72% 58%, ${b} 0 19%, transparent 20%), radial-gradient(circle at 48% 82%, ${c} 0 11%, transparent 12%), radial-gradient(circle at 74% 20%, ${c} 0 10%, transparent 11%), ${a}` };
    case 'zebra': return { background: `repeating-linear-gradient(115deg, ${a} 0 4px, ${b} 4px 7px)` };
    case 'python': return { background: `repeating-linear-gradient(45deg, transparent 0 4px, ${b} 4px 5.5px), repeating-linear-gradient(-45deg, transparent 0 4px, ${b} 4px 5.5px), ${a}` };
    case 'checks': return { background: `repeating-conic-gradient(${b} 0 25%, ${a} 0 50%) 0 0 / 12px 12px` };
    case 'stripes': return { background: `repeating-linear-gradient(90deg, ${a} 0 4px, ${b} 4px 8px)` };
    case 'monogram': return { background: `radial-gradient(circle, ${b} 0 1.6px, transparent 2px) 0 0 / 9px 9px, linear-gradient(45deg, transparent 47%, ${b} 47% 53%, transparent 53%) 0 0 / 9px 9px, ${a}` };
    case 'dots': return { background: `radial-gradient(circle, ${b} 0 2px, transparent 2.5px) 0 0 / 9px 9px, ${a}` };
    default: return { background: a };
  }
}
