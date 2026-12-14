/**
 * Product variants shared by the storefront, the admin editor and the Worker.
 *
 * A product may declare between 1 and 6 attributes (colour, size, weight,
 * length, width, dimensions, pack size or any other real attribute). Each
 * attribute lists the values the merchant actually sells. A value may carry an
 * optional price adjustment (MAD, added to the base price) and may be marked
 * unavailable. Nothing here invents options: products without attributes stay
 * simple products.
 *
 * Older products used `sizes` / `colors` string arrays. They are read as two
 * attributes ("size", "color") without any price adjustment, so historical
 * catalogue data keeps working unchanged.
 */

export type Localized = { fr: string; ar: string; en: string };

export const VARIANT_KINDS = ['color', 'size', 'weight', 'length', 'width', 'dimensions', 'pack', 'shape', 'other'] as const;
export type VariantKind = typeof VARIANT_KINDS[number];

export interface VariantValue {
  id: string;
  label: Localized;
  /** Optional MAD amount added to the product base price (may be 0 or negative). */
  priceDelta?: number;
  /** Explicitly false when this value is temporarily unavailable. */
  available?: boolean;
  /** Optional CSS colour (#rrggbb) used for colour swatches. */
  swatch?: string;
}

export interface VariantAttribute {
  id: string;
  kind: VariantKind;
  name: Localized;
  values: VariantValue[];
}

/** Selected value id per attribute id. */
export type VariantSelection = Record<string, string>;

export const MAX_VARIANT_ATTRIBUTES = 6;
export const MAX_VARIANT_VALUES = 30;
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const SWATCH_RE = /^#[0-9a-fA-F]{6}$/;

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/[<>\r\n\t]/g, ' ').trim().slice(0, max) : '';

export function slugifyVariantId(value: string): string {
  const slug = value
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 40);
  if (slug && ID_RE.test(slug)) return slug;
  // Arabic-only or symbol-only labels: deterministic short hash.
  let hash = 0;
  for (const ch of value) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return 'v' + hash.toString(36);
}

function localized(raw: unknown, max: number): Localized | null {
  if (typeof raw === 'string') {
    const t = text(raw, max);
    return t ? { fr: t, ar: t, en: t } : null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const fr = text(r.fr, max), ar = text(r.ar, max), en = text(r.en, max);
  const base = fr || en || ar;
  if (!base) return null;
  return { fr: fr || base, ar: ar || base, en: en || base };
}

export type VariantValidation =
  | { ok: true; attributes: VariantAttribute[] }
  | { ok: false; error: string };

/**
 * Validates merchant-supplied variant attributes. Returns a normalised copy.
 * An empty or missing list is valid (simple product).
 */
export function validateVariantAttributes(raw: unknown): VariantValidation {
  if (raw === undefined || raw === null) return { ok: true, attributes: [] };
  if (!Array.isArray(raw)) return { ok: false, error: 'variantOptions must be a list' };
  if (raw.length > MAX_VARIANT_ATTRIBUTES) return { ok: false, error: `At most ${MAX_VARIANT_ATTRIBUTES} variant attributes` };
  const attributes: VariantAttribute[] = [];
  const attrIds = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return { ok: false, error: 'Invalid variant attribute' };
    const a = item as Record<string, unknown>;
    const name = localized(a.name, 60);
    if (!name) return { ok: false, error: 'Each variant attribute needs a name' };
    const id = typeof a.id === 'string' && ID_RE.test(a.id) ? a.id : slugifyVariantId(name.fr);
    if (attrIds.has(id)) return { ok: false, error: `Duplicate variant attribute: ${id}` };
    attrIds.add(id);
    const kind = (VARIANT_KINDS as readonly string[]).includes(a.kind as string) ? a.kind as VariantKind : 'other';
    if (!Array.isArray(a.values) || a.values.length < 1 || a.values.length > MAX_VARIANT_VALUES)
      return { ok: false, error: `Attribute "${name.fr}" needs 1-${MAX_VARIANT_VALUES} values` };
    const values: VariantValue[] = [];
    const valueIds = new Set<string>();
    for (const v of a.values) {
      const vr: Record<string, unknown> = (v && typeof v === 'object' && !Array.isArray(v)) ? v as Record<string, unknown> : { label: v };
      const label = localized(vr.label, 60);
      if (!label) return { ok: false, error: `Attribute "${name.fr}" has an empty value` };
      const vid = typeof vr.id === 'string' && ID_RE.test(vr.id) ? vr.id : slugifyVariantId(label.fr);
      if (valueIds.has(vid)) return { ok: false, error: `Duplicate value "${label.fr}" in "${name.fr}"` };
      valueIds.add(vid);
      const value: VariantValue = { id: vid, label };
      if (vr.priceDelta !== undefined && vr.priceDelta !== null && vr.priceDelta !== '') {
        const delta = Number(vr.priceDelta);
        if (!Number.isFinite(delta) || Math.abs(delta) > 50000) return { ok: false, error: `Invalid price adjustment for "${label.fr}"` };
        if (delta !== 0) value.priceDelta = Math.round(delta * 100) / 100;
      }
      if (vr.available === false) value.available = false;
      if (typeof vr.swatch === 'string' && SWATCH_RE.test(vr.swatch)) value.swatch = vr.swatch.toLowerCase();
      values.push(value);
    }
    attributes.push({ id, kind, name, values });
  }
  return { ok: true, attributes };
}

type VariantSource = {
  variantOptions?: unknown;
  sizes?: unknown;
  colors?: unknown;
};

const LEGACY_SIZE: Localized = { fr: 'Taille', ar: 'المقاس', en: 'Size' };
const LEGACY_COLOR: Localized = { fr: 'Couleur', ar: 'اللون', en: 'Colour' };

function legacyAttribute(id: string, kind: VariantKind, name: Localized, list: unknown): VariantAttribute | null {
  if (!Array.isArray(list)) return null;
  const labels = [...new Set(list.map(v => text(v, 60)).filter(Boolean))].slice(0, MAX_VARIANT_VALUES);
  if (!labels.length) return null;
  const seen = new Set<string>();
  const values: VariantValue[] = [];
  for (const label of labels) {
    let vid = slugifyVariantId(label);
    while (seen.has(vid)) vid = vid + 'x';
    seen.add(vid);
    values.push({ id: vid, label: { fr: label, ar: label, en: label } });
  }
  return { id, kind, name, values };
}

/** Attributes for a product: explicit `variantOptions`, else legacy sizes/colors. */
export function getVariantAttributes(product: VariantSource | null | undefined): VariantAttribute[] {
  if (!product) return [];
  if (Array.isArray(product.variantOptions) && product.variantOptions.length) {
    const checked = validateVariantAttributes(product.variantOptions);
    return 'attributes' in checked ? checked.attributes : [];
  }
  return [
    legacyAttribute('size', 'size', LEGACY_SIZE, product.sizes),
    legacyAttribute('color', 'color', LEGACY_COLOR, product.colors)
  ].filter((a): a is VariantAttribute => !!a);
}

export type ResolvedVariant =
  | { ok: true; selection: VariantSelection; unitPrice: number; key: string; labelFr: string; parts: Array<{ attributeId: string; valueId: string; name: Localized; value: Localized }> }
  | { ok: false; error: string };

/**
 * Resolves a customer's selection against the product's attributes.
 * Every attribute must be chosen; unknown or unavailable values are rejected.
 * Legacy carts that send `selectedSize` / `selectedColor` labels are accepted.
 */
export function resolveVariant(
  product: VariantSource & { price: number },
  selection: unknown,
  legacy?: { selectedSize?: unknown; selectedColor?: unknown }
): ResolvedVariant {
  const attributes = getVariantAttributes(product);
  const raw: Record<string, unknown> =
    selection && typeof selection === 'object' && !Array.isArray(selection) ? { ...(selection as Record<string, unknown>) } : {};
  if (selection !== undefined && selection !== null && (typeof selection !== 'object' || Array.isArray(selection)))
    return { ok: false, error: 'Invalid option selection' };
  if (Object.keys(raw).length > MAX_VARIANT_ATTRIBUTES) return { ok: false, error: 'Invalid option selection' };
  // Map legacy label fields onto the legacy attributes when no explicit choice.
  const byLabel = (attrId: string, label: unknown) => {
    const attr = attributes.find(a => a.id === attrId);
    const wanted = text(label, 60).toLowerCase();
    if (!attr || !wanted || raw[attrId] !== undefined) return;
    const found = attr.values.find(v => [v.label.fr, v.label.ar, v.label.en, v.id].some(x => x.toLowerCase() === wanted));
    raw[attrId] = found ? found.id : '__unknown__';
  };
  if (legacy) {
    byLabel('size', legacy.selectedSize);
    byLabel('color', legacy.selectedColor);
  }
  for (const key of Object.keys(raw)) {
    if (!attributes.some(a => a.id === key)) return { ok: false, error: 'Unknown product option' };
  }
  let unitCents = Math.round(product.price * 100);
  const normalized: VariantSelection = {};
  const parts: Array<{ attributeId: string; valueId: string; name: Localized; value: Localized }> = [];
  for (const attr of attributes) {
    const chosen = raw[attr.id];
    if (typeof chosen !== 'string' || !chosen) return { ok: false, error: `Please choose: ${attr.name.fr}` };
    const value = attr.values.find(v => v.id === chosen);
    if (!value) return { ok: false, error: `Unavailable option for ${attr.name.fr}` };
    if (value.available === false) return { ok: false, error: `${attr.name.fr} ${value.label.fr} is unavailable` };
    unitCents += Math.round((value.priceDelta || 0) * 100);
    normalized[attr.id] = value.id;
    parts.push({ attributeId: attr.id, valueId: value.id, name: attr.name, value: value.label });
  }
  if (!Number.isSafeInteger(unitCents) || unitCents <= 0) return { ok: false, error: 'Invalid variant price' };
  return {
    ok: true,
    selection: normalized,
    unitPrice: unitCents / 100,
    key: variantKey(normalized),
    labelFr: parts.map(p => `${p.name.fr}: ${p.value.fr}`).join(', '),
    parts
  };
}

/** Stable key for a selection, used to keep different variants on separate cart lines. */
export function variantKey(selection: VariantSelection | undefined | null): string {
  if (!selection) return '';
  return Object.keys(selection).sort().map(k => `${k}=${selection[k]}`).join('&');
}

/** Human readable selection in the requested language. */
export function describeSelection(
  product: VariantSource,
  selection: VariantSelection | undefined | null,
  language: 'fr' | 'ar' | 'en' = 'fr'
): string {
  if (!selection) return '';
  const attributes = getVariantAttributes(product);
  return attributes
    .filter(a => selection[a.id])
    .map(a => {
      const v = a.values.find(x => x.id === selection[a.id]);
      return v ? `${a.name[language]}: ${v.label[language]}` : '';
    })
    .filter(Boolean)
    .join(' · ');
}

/** Lowest available unit price (base price + smallest adjustment). */
export function startingPrice(product: VariantSource & { price: number }): number {
  const attributes = getVariantAttributes(product);
  let cents = Math.round(product.price * 100);
  for (const a of attributes) {
    const deltas = a.values.filter(v => v.available !== false).map(v => Math.round((v.priceDelta || 0) * 100));
    if (deltas.length) cents += Math.min(...deltas);
  }
  return cents / 100;
}

/**
 * Default selection: only attributes with exactly one available value are
 * pre-selected. Real choices are left to the customer and validated before
 * add-to-cart / checkout.
 */
export function defaultSelection(product: VariantSource): VariantSelection {
  const out: VariantSelection = {};
  for (const a of getVariantAttributes(product)) {
    const available = a.values.filter(v => v.available !== false);
    if (available.length === 1) out[a.id] = available[0].id;
  }
  return out;
}

/** Attributes still missing from a selection (in display order). */
export function missingAttributes(product: VariantSource, selection: VariantSelection | undefined | null): VariantAttribute[] {
  return getVariantAttributes(product).filter(a => !selection || !selection[a.id]);
}

/**
 * Compact text form used by the Excel import/export:
 *   "Couleur=Noir|Blanc;Taille=S|M|XL(+20)"
 * Attribute names and values are French labels; "(+20)" / "(-10)" is an
 * optional price adjustment in MAD. Arabic/English labels are edited in admin.
 */
export function variantsToText(product: VariantSource): string {
  return getVariantAttributes(product).map(a =>
    `${a.name.fr}=${a.values.map(v => v.label.fr + (v.priceDelta ? `(${v.priceDelta > 0 ? '+' : ''}${v.priceDelta})` : '')).join('|')}`
  ).join(';');
}

const KIND_HINTS: Array<[RegExp, VariantKind]> = [
  [/couleur|color|colour|لون/i, 'color'],
  [/taille|size|pointure|مقاس/i, 'size'],
  [/poids|weight|وزن/i, 'weight'],
  [/longueur|length|طول/i, 'length'],
  [/largeur|width|عرض/i, 'width'],
  [/dimension|format|قياس/i, 'dimensions'],
  [/pack|lot|quantit|عبوة/i, 'pack'],
  [/forme|shape|شكل/i, 'shape']
];

export function variantsFromText(raw: string): VariantValidation {
  const source = (raw || '').trim();
  if (!source) return { ok: true, attributes: [] };
  const attrs = source.split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const eq = part.indexOf('=');
    const name = (eq > 0 ? part.slice(0, eq) : '').trim();
    const values = (eq > 0 ? part.slice(eq + 1) : '').split('|').map(v => v.trim()).filter(Boolean).map(v => {
      const m = v.match(/^(.*?)\s*\(([+-]?\d+(?:[.,]\d+)?)\)$/);
      return m ? { label: m[1].trim(), priceDelta: Number(m[2].replace(',', '.')) } : { label: v };
    });
    const kind = KIND_HINTS.find(([re]) => re.test(name))?.[1] || 'other';
    return { name, kind, values };
  });
  return validateVariantAttributes(attrs);
}
