/** Types partagés (serveur, administration, vitrine) du système de variantes. */
export type L10n = { fr: string; ar: string; en: string };
export type SwatchKind = 'solid' | 'metal' | 'split' | 'gradient' | 'leopard' | 'floral' | 'zebra' | 'python' | 'checks' | 'stripes' | 'monogram' | 'dots' | 'image';
export interface LibraryColor { id: string; name: L10n; hex: string[]; kind: SwatchKind; family: string; image?: string; active: boolean; builtin?: boolean; favorite?: boolean; usedAt?: string | null }
export interface LibrarySize { id: string; label: L10n; group: string; order: number; note?: string; active: boolean; builtin?: boolean; favorite?: boolean; usedAt?: string | null }
export type FieldType = 'text' | 'number' | 'select' | 'buttons' | 'color' | 'thumbs' | 'checkbox' | 'boolean';
export interface AttributeOption { id: string; label: L10n; hex?: string; image?: string }
export interface LibraryAttribute { id: string; name: L10n; type: FieldType; usage: 'variant' | 'spec' | 'both'; unit?: string; options: AttributeOption[]; categories: string[]; filterable?: boolean; order: number; active: boolean; builtin?: boolean }
export interface SizeGuide { id: string; name: L10n; brand?: string; columns: string[]; rows: string[][]; note?: string; active: boolean }

export type MediaImage = { url: string; alt?: Partial<L10n> };
export type MediaVideo = Record<string, any> & { url: string };

/** Valeur proposée sur un axe (couleur, taille ou attribut) d'un produit. */
export interface AxisValue { id: string; label: L10n; hex?: string[]; kind?: SwatchKind; image?: string; family?: string }
export interface Axis { attr: string; name: L10n; type: FieldType; values: AxisValue[] }
export interface ColorMedia { id: string; images: MediaImage[]; videos: MediaVideo[]; swatchImage?: string }
export interface SpecValue { attr: string; name: L10n; value: L10n; filterable?: boolean }
export interface ShippingInfo { weightG?: number; lengthCm?: number; widthCm?: number; heightCm?: number; depthCm?: number; strapCm?: number; leadDays?: number; note?: L10n }
export interface VariantConfig { mode: 'simple' | 'variants'; cardMode: 'single' | 'per_color'; axes: Axis[]; colors: ColorMedia[]; sizeGuideId?: string; specs: SpecValue[]; shipping: ShippingInfo }

/** Variante complète (administration uniquement : contient le prix d'achat). */
export interface AdminVariant {
  id: string; sku: string; barcode?: string;
  options: Record<string, string>;
  price: number | null; compareAt: number | null; promoPrice: number | null; promoStart: string | null; promoEnd: string | null;
  cost?: number | null; stock: number; reserved?: number; lowStock: number;
  dims?: ShippingInfo; images: MediaImage[]; videos: MediaVideo[];
  forceOut: boolean; active: boolean; isDefault: boolean; position: number;
}

/** Vue publique d'une variante : jamais de prix d'achat, stock exact plafonné. */
export interface PublicVariant {
  id: string; sku: string; barcode?: string; options: Record<string, string>;
  price: number; originalPrice?: number; promoUntil?: string; available: boolean; low?: boolean; maxQty: number;
  images?: MediaImage[]; videos?: MediaVideo[]; isDefault?: boolean; dims?: ShippingInfo;
}
export interface PublicVariants { cardMode: 'single' | 'per_color'; axes: Axis[]; colors: ColorMedia[]; items: PublicVariant[]; priceMin: number; priceMax: number; sizeGuide?: SizeGuide }

/** Une ligne de commande garde sa propre copie de ces informations. */
export interface OrderOption { attr: string; name: L10n; value: L10n; hex?: string }

export const slugify = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
export const normName = (s: string) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
export const COLOR_ATTR = 'couleur';
/** Axes de taille (affichage « Taille », guide des tailles, filtres). */
export const SIZE_ATTRS = ['taille', 'pointure'];
export const l10n = (fr: string, ar = '', en = ''): L10n => ({ fr, ar: ar || fr, en: en || fr });
