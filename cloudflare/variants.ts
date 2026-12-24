/**
 * Variantes de produits (voir docs/PRODUCT_VARIANTS.md).
 *
 * - product_variant_config : axes choisis, galeries par couleur, caractéristiques, livraison (un document par produit).
 * - product_variants       : une ligne par combinaison réellement vendue (SKU, prix, promo, coût, médias).
 * - inventory_items        : stock de chaque variante, avec product_id = identifiant de la variante (module Stock existant).
 * Les suppressions sont logiques (deleted_at) : les anciennes commandes gardent leurs références.
 */
import { sanitizeProductVideos } from '../src/productVideos';
import { COLOR_ATTR, SIZE_ATTRS, type AdminVariant, type Axis, type L10n, type MediaImage, type ShippingInfo, type SizeGuide, type VariantConfig } from '../src/variants/types';
import { buildPublicVariants, colorAxis, comboKey, defaultVariant, emptyConfig, makeSku, MAX_AXES, MAX_VARIANTS, mediaFor, publishProblems, skuBase } from '../src/variants/model';
import { isHex } from '../src/variants/swatch';
import { clean, once } from './erp/common';
import { ensureInventorySchema } from './erp/inventory';
import type { Principal } from './staff';

export const ensureVariantSchema = once([
  'CREATE TABLE IF NOT EXISTS product_variant_config (product_id TEXT PRIMARY KEY, data_json TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  `CREATE TABLE IF NOT EXISTS product_variants (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, combo_key TEXT NOT NULL, options_json TEXT NOT NULL, sku TEXT NOT NULL DEFAULT '', barcode TEXT NOT NULL DEFAULT '',
    price REAL, compare_at REAL, promo_price REAL, promo_start TEXT, promo_end TEXT, cost REAL, dims_json TEXT NOT NULL DEFAULT '{}', media_json TEXT NOT NULL DEFAULT '{}',
    force_out INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, is_default INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at TEXT)`,
  'CREATE UNIQUE INDEX IF NOT EXISTS idx_variants_combo ON product_variants(product_id, combo_key)',
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_variants_sku ON product_variants(sku COLLATE NOCASE) WHERE deleted_at IS NULL AND sku <> ''",
  'CREATE TABLE IF NOT EXISTS catalog_library (kind TEXT NOT NULL, id TEXT NOT NULL, data_json TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (kind, id))',
  'CREATE TABLE IF NOT EXISTS catalog_library_usage (kind TEXT NOT NULL, id TEXT NOT NULL, favorite INTEGER NOT NULL DEFAULT 0, used_at TEXT, PRIMARY KEY (kind, id))',
]);

/** Champs calculés à la lecture : ils ne sont jamais enregistrés dans la fiche produit. */
export const COMPUTED_FIELDS = ['variants', 'variantSummary', 'specs', 'shippingInfo', 'sizeGuide', 'variantConfig', 'cardColor', 'variantId', 'variantOptions', 'variantMaxQty'];
const parse = <T,>(s: string | null | undefined, fallback: T): T => { try { return s ? JSON.parse(s) as T : fallback; } catch { return fallback; } };

type Row = { id: string; product_id: string; combo_key: string; options_json: string; sku: string; barcode: string; price: number | null; compare_at: number | null; promo_price: number | null; promo_start: string | null; promo_end: string | null; cost: number | null; dims_json: string; media_json: string; force_out: number; active: number; is_default: number; position: number; deleted_at: string | null; on_hand: number | null; reserved: number | null; reorder_level: number | null };
const toVariant = (r: Row): AdminVariant => {
  const media = parse<{ images?: MediaImage[]; videos?: any[] }>(r.media_json, {});
  return { id: r.id, sku: r.sku, ...(r.barcode ? { barcode: r.barcode } : {}), options: parse(r.options_json, {}), price: r.price, compareAt: r.compare_at, promoPrice: r.promo_price, promoStart: r.promo_start, promoEnd: r.promo_end,
    cost: r.cost, stock: r.on_hand ?? 0, reserved: r.reserved ?? 0, lowStock: r.reorder_level ?? 2, dims: parse<ShippingInfo>(r.dims_json, {}), images: media.images || [], videos: media.videos || [],
    forceOut: !!r.force_out, active: !!r.active, isDefault: !!r.is_default, position: r.position };
};
const SELECT = 'SELECT v.*, i.on_hand, i.reserved, i.reorder_level FROM product_variants v LEFT JOIN inventory_items i ON i.product_id = v.id';

export interface VariantData { config: VariantConfig; variants: AdminVariant[] }
export async function loadVariantData(db: D1Database, productId?: string): Promise<Map<string, VariantData>> {
  await ensureVariantSchema(db); await ensureInventorySchema(db);
  const [configs, rows, library] = await Promise.all([
    productId ? db.prepare('SELECT product_id, data_json FROM product_variant_config WHERE product_id = ?').bind(productId).all<any>() : db.prepare('SELECT product_id, data_json FROM product_variant_config').all<any>(),
    productId ? db.prepare(`${SELECT} WHERE v.product_id = ? AND v.deleted_at IS NULL ORDER BY v.position`).bind(productId).all<Row>() : db.prepare(`${SELECT} WHERE v.deleted_at IS NULL ORDER BY v.position`).all<Row>(),
    db.prepare("SELECT kind, id, data_json FROM catalog_library WHERE kind IN ('color','size','attribute')").all<any>(),
  ]);
  // Une couleur ou une taille renommée dans la bibliothèque est mise à jour sur tous les produits (jamais dans les commandes).
  const lib = new Map(library.results.map((r: any) => [`${r.kind}:${r.id}`, parse<any>(r.data_json, null)]));
  const out = new Map<string, VariantData>();
  for (const c of configs.results) {
    const config: VariantConfig = { ...emptyConfig(), ...parse<Partial<VariantConfig>>(c.data_json, {}) };
    config.axes = config.axes.map(a => {
      const attr = lib.get('attribute:' + a.attr);
      return { ...a, ...(attr?.name ? { name: attr.name } : {}), values: a.values.map(v => {
        const o = a.attr === COLOR_ATTR ? lib.get('color:' + v.id) : SIZE_ATTRS.includes(a.attr) ? lib.get('size:' + v.id) : attr?.options?.find((x: any) => x.id === v.id);
        if (!o) return v;
        return a.attr === COLOR_ATTR ? { ...v, label: o.name, hex: o.hex, kind: o.kind, family: o.family, ...(o.image && !v.image ? { image: o.image } : {}) } : { ...v, label: o.label };
      }) };
    });
    out.set(c.product_id, { config, variants: [] });
  }
  for (const r of rows.results) out.get(r.product_id)?.variants.push(toVariant(r));
  return out;
}

/** Ajoute les variantes à la vue publique du catalogue ; le prix d'achat et le stock exact n'en font jamais partie. */
export async function withPublicVariants(db: D1Database, products: any[], productId?: string, unsaved?: Map<string, VariantData>): Promise<any[]> {
  if (!products.some(p => p?.variantMode)) return products;
  // `unsaved` : aperçu d'une révision pas encore enregistrée (voir cloudflare/mcp/products.ts).
  const data = unsaved || await loadVariantData(db, productId);
  const guides = new Map<string, SizeGuide>();
  if ([...data.values()].some(d => d.config.sizeGuideId))
    for (const r of (await db.prepare("SELECT id, data_json, active FROM catalog_library WHERE kind = 'size_guide'").all<any>()).results) guides.set(r.id, { ...parse<any>(r.data_json, {}), id: r.id, active: r.active === 1 });
  const now = Date.now();
  return products.map(p => {
    const d = p?.variantMode ? data.get(p.id) : undefined;
    if (!d) return p?.variantMode === 'variants' ? { ...p, inStock: false, stockStatus: 'out_of_stock' } : p;
    const { config } = d, guide = config.sizeGuideId ? guides.get(config.sizeGuideId) : undefined;
    const base = { ...p, ...(config.specs.length ? { specs: config.specs } : {}), ...(Object.keys(config.shipping).length ? { shippingInfo: config.shipping } : {}), ...(guide?.active ? { sizeGuide: guide } : {}) };
    if (config.mode !== 'variants') return base;
    // La pastille photo choisie pour une couleur est propre au produit.
    const cfg: VariantConfig = { ...config, axes: config.axes.map(a => a.attr !== COLOR_ATTR ? a : { ...a, values: a.values.map(v => { const s = config.colors.find(c => c.id === v.id)?.swatchImage; return s ? { ...v, image: s } : v; }) }) };
    const pv = buildPublicVariants(cfg, d.variants, p, now, guide);
    if (!pv) return { ...base, inStock: false, stockStatus: 'out_of_stock' };
    const first = defaultVariant(pv), color = first.options[COLOR_ATTR], media = mediaFor(pv, color, first);
    const images = media.images.map(i => i.url), open = pv.items.filter(i => i.available);
    const { originalPrice: _o, ...rest } = base;
    const own = media.colorScoped || images.length > 0;
    return { ...rest, price: first.price, ...(first.originalPrice ? { originalPrice: first.originalPrice } : {}), ...(own ? { image: images[0] || p.image, images: images.length ? images : [p.image].filter(Boolean), additionalImages: images.slice(1), videos: media.videos } : {}),
      inStock: open.length > 0, stockStatus: !open.length ? 'out_of_stock' : open.every(i => i.low) ? 'limited' : 'in_stock',
      colors: colorAxis(pv)?.values.map(v => v.label.fr) || [], sizes: pv.axes.filter(a => SIZE_ATTRS.includes(a.attr)).flatMap(a => a.values.map(v => v.label.fr)), variants: pv };
  });
}

/** Résumé pour la liste de l'administration (aucun coût). */
export async function withVariantSummary(db: D1Database, products: any[]): Promise<any[]> {
  if (!products.some(p => p?.variantMode === 'variants')) return products;
  const data = await loadVariantData(db);
  return products.map(p => {
    const d = p?.variantMode === 'variants' ? data.get(p.id) : undefined;
    if (!d) return p;
    const stock = d.variants.reduce((s, v) => s + Math.max(0, v.stock - (v.reserved || 0)), 0);
    const open = d.variants.filter(v => v.active && !v.forceOut && v.stock - (v.reserved || 0) > 0), few = open.length > 0 && open.every(v => v.stock - (v.reserved || 0) <= v.lowStock);
    return { ...p, inStock: open.length > 0, stockStatus: !open.length ? 'out_of_stock' : few ? 'limited' : 'in_stock', variantSummary: { count: d.variants.length, active: d.variants.filter(v => v.active).length, stock, low: d.variants.filter(v => v.active && v.stock - (v.reserved || 0) <= v.lowStock).length,
      colors: (d.config.axes.find(a => a.attr === COLOR_ATTR)?.values || []).map(v => ({ hex: v.hex, kind: v.kind, image: v.image, label: v.label })) } };
  });
}

// ---------- Validation et enregistrement ----------
const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const l10nIn = (v: any, max = 120): L10n | null => { const fr = clean(v?.fr, max) || clean(v?.en, max) || clean(v?.ar, max); return fr ? { fr, ar: clean(v?.ar, max) || fr, en: clean(v?.en, max) || fr } : null; };
const OWN_MEDIA = /^\/api\/product-media\/[a-f0-9-]{36}$/;
/** Photo acceptée : médiathèque GLOBABOX (chemin relatif, valable sur tous les domaines) ou lien HTTPS. */
export function imageUrl(v: unknown): string | null {
  if (typeof v !== 'string' || !v || v.length > 1500) return null;
  if (OWN_MEDIA.test(v)) return v;
  try { const u = new URL(v); if (OWN_MEDIA.test(u.pathname)) return u.pathname; return u.protocol === 'https:' && !u.username && !u.password && !/["'()\\\s]/.test(v) ? v : null; } catch { return /^\/[a-zA-Z0-9/_.-]+$/.test(v) && !v.startsWith('//') ? v : null; }
}
const imagesIn = (v: unknown, max = 40): MediaImage[] => {
  const seen = new Set<string>();
  return (Array.isArray(v) ? v : []).slice(0, max).flatMap((x: any) => {
    const url = imageUrl(typeof x === 'string' ? x : x?.url); if (!url || seen.has(url)) return [];
    seen.add(url);
    const alt = Object.fromEntries((['fr', 'ar', 'en'] as const).map(k => [k, clean(x?.alt?.[k], 200)]).filter(([, t]) => t));
    return [{ url, ...(Object.keys(alt).length ? { alt } : {}) }];
  });
};
const shippingIn = (v: any): ShippingInfo => {
  const out: any = {};
  for (const [k, max] of [['weightG', 100000], ['lengthCm', 1000], ['widthCm', 1000], ['heightCm', 1000], ['depthCm', 1000], ['strapCm', 1000], ['leadDays', 60]] as const) { const n = Number(v?.[k]); if (v?.[k] !== '' && v?.[k] != null && Number.isFinite(n) && n > 0 && n <= max) out[k] = Math.round(n * 100) / 100; }
  const note = l10nIn(v?.note, 400); if (note) out.note = note;
  return out;
};
const FIELD_TYPES = ['text', 'number', 'select', 'buttons', 'color', 'thumbs', 'checkbox', 'boolean'];
export function parseConfig(raw: any, host: string): VariantConfig | string {
  if (!raw || typeof raw !== 'object') return 'invalid_config';
  const axes: Axis[] = [];
  for (const a of (Array.isArray(raw.axes) ? raw.axes : []).slice(0, MAX_AXES + 1)) {
    const name = l10nIn(a?.name); if (!name || !ID.test(a?.attr || '') || axes.some(x => x.attr === a.attr)) return 'invalid_axis';
    const values: Axis['values'] = [];
    for (const v of Array.isArray(a.values) ? a.values : []) {
      const label = l10nIn(v?.label); if (!label || !ID.test(v?.id || '')) return 'invalid_axis_value';
      if (values.some(x => x.id === v.id)) continue;
      const hex = (Array.isArray(v.hex) ? v.hex : []).filter(isHex).slice(0, 6), image = imageUrl(v.image);
      values.push({ id: v.id, label, ...(hex.length ? { hex } : {}), ...(ID.test(v.kind || '') ? { kind: v.kind } : {}), ...(image ? { image } : {}), ...(ID.test(v.family || '') ? { family: v.family } : {}) });
    }
    if (values.length > 200) return 'too_many_values';
    axes.push({ attr: a.attr, name, type: FIELD_TYPES.includes(a.type) ? a.type : 'buttons', values });
  }
  if (axes.length > MAX_AXES) return 'too_many_axes';
  const colorIds = new Set(axes.find(a => a.attr === COLOR_ATTR)?.values.map(v => v.id));
  const colors = (Array.isArray(raw.colors) ? raw.colors : []).filter((c: any) => colorIds.has(c?.id)).map((c: any) => { const s = imageUrl(c.swatchImage); return { id: c.id, images: imagesIn(c.images), videos: sanitizeProductVideos(c.videos, host), ...(s ? { swatchImage: s } : {}) }; });
  const specs = (Array.isArray(raw.specs) ? raw.specs : []).slice(0, 60).flatMap((s: any) => { const name = l10nIn(s?.name), value = l10nIn(s?.value, 400); return name && value && ID.test(s?.attr || '') ? [{ attr: s.attr, name, value, ...(s.filterable ? { filterable: true } : {}) }] : []; });
  return { mode: raw.mode === 'variants' ? 'variants' : 'simple', cardMode: raw.cardMode === 'per_color' ? 'per_color' : 'single', axes, colors, specs, shipping: shippingIn(raw.shipping), ...(ID.test(raw.sizeGuideId || '') ? { sizeGuideId: raw.sizeGuideId } : {}) };
}

const amount = (v: unknown, max = 50_000): number | null | undefined => { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n * 100) / 100 : undefined; };
const dateIn = (v: unknown): string | null | undefined => { if (!v) return null; const t = Date.parse(String(v)); return Number.isFinite(t) ? new Date(t).toISOString() : undefined; };
const whole = (v: unknown, max = 1_000_000) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= max ? n : undefined; };

export interface SavePlan { ok: true; statements: D1PreparedStatement[]; patch: Record<string, unknown>; summary: Record<string, unknown> }
export interface SaveError { ok: false; status: number; body: Record<string, unknown> }
const fail = (status: number, error: string, extra: Record<string, unknown> = {}): SaveError => ({ ok: false, status, body: { error, ...extra } });

/**
 * Valide la partie « variantes » d'une fiche produit et prépare les requêtes, exécutées dans le même lot atomique
 * que le produit. Les stocks sont des écarts (nouveau − lu à l'ouverture) : une vente pendant l'édition n'est pas écrasée.
 */
export async function planVariantSave(db: D1Database, product: any, active: boolean, input: any, principal: Principal, host: string): Promise<SavePlan | SaveError> {
  await ensureVariantSchema(db); await ensureInventorySchema(db);
  const config = parseConfig(input?.config, host);
  if (typeof config === 'string') return fail(400, config);
  const id = product.id as string, statements: D1PreparedStatement[] = [];
  const saveConfig = db.prepare('INSERT INTO product_variant_config (product_id, data_json) VALUES (?,?) ON CONFLICT(product_id) DO UPDATE SET data_json = excluded.data_json, updated_at = CURRENT_TIMESTAMP').bind(id, JSON.stringify(config));
  const canStock = principal.permissions.has('inventory.adjust'), canLevel = canStock || principal.permissions.has('inventory.edit'), canCost = principal.permissions.has('product_costs.edit');

  if (config.mode === 'simple') {
    const s = input?.stock;
    if (s && s.tracked) {
      const row = await db.prepare('SELECT on_hand, reorder_level FROM inventory_items WHERE product_id = ?').bind(id).first<any>();
      const stock = whole(s.onHand ?? 0), before = whole(s.before ?? 0), level = whole(s.lowStock ?? 2, 100_000);
      if (stock === undefined || before === undefined || level === undefined) return fail(400, 'invalid_stock');
      const delta = stock - (row ? before : 0);
      if ((delta && !canStock) || (!row && !canLevel)) return fail(403, 'stock_forbidden');
      if (row && row.on_hand + delta < 0) return fail(409, 'stock_changed');
      statements.push(...stockStatements(db, [{ id, delta, level: canLevel ? level : row?.reorder_level ?? 2, sync: 1 }], principal.username, id));
    }
    return { ok: true, statements: [saveConfig, ...statements], patch: { variantMode: 'simple' }, summary: { mode: 'simple' } };
  }

  // ---- Produit avec variantes ----
  const raw = Array.isArray(input?.variants) ? input.variants : [];
  if (raw.length > MAX_VARIANTS) return fail(400, 'too_many_variants', { max: MAX_VARIANTS });
  const existing = (await db.prepare(`${SELECT} WHERE v.product_id = ?`).bind(id).all<Row>()).results;
  const byCombo = new Map(existing.map(r => [r.combo_key, r])), seen = new Set<string>(), rows: any[] = [], stocks: Array<{ id: string; delta: number; level: number; sync: number }> = [];
  const taken = new Set<string>(); let hasDefault = false;
  for (const v of raw) if (clean(v?.sku, 60)) { const k = clean(v.sku, 60).toUpperCase(); if (taken.has(k)) return fail(409, 'duplicate_sku', { sku: clean(v.sku, 60) }); taken.add(k); }
  const base = skuBase(product);
  for (const [index, v] of raw.entries()) {
    const options: Record<string, string> = {};
    for (const a of config.axes) { const x = v?.options?.[a.attr]; if (!a.values.some(o => o.id === x)) return fail(400, 'invalid_combination', { index, axis: a.attr }); options[a.attr] = x; }
    if (!config.axes.length) return fail(400, 'no_axis');
    const combo = comboKey(options);
    if (seen.has(combo)) return fail(400, 'duplicate_combination', { index });
    seen.add(combo);
    const prev = byCombo.get(combo);
    const sku = clean(v.sku, 60) || makeSku(base, config.axes, options, taken);
    if (!/^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,59}$/.test(sku)) return fail(400, 'invalid_sku', { sku });
    const barcode = clean(v.barcode, 20); if (barcode && !/^\d{8,14}$/.test(barcode)) return fail(400, 'invalid_barcode', { sku });
    const price = amount(v.price), compareAt = amount(v.compareAt), promoPrice = amount(v.promoPrice), promoStart = dateIn(v.promoStart), promoEnd = dateIn(v.promoEnd), cost = amount(v.cost, 1_000_000);
    if (price === undefined || price === 0 || compareAt === undefined || promoPrice === undefined || promoPrice === 0 || cost === undefined) return fail(400, 'invalid_price', { sku });
    if (promoStart === undefined || promoEnd === undefined || (promoStart && promoEnd && promoStart >= promoEnd)) return fail(400, 'invalid_promo_dates', { sku });
    const regular = price ?? (product.price > 0 ? product.price : null);
    if (promoPrice !== null && regular !== null && promoPrice >= regular) return fail(400, 'promo_not_lower', { sku });
    const stock = whole(v.stock ?? 0), before = whole(v.stockBefore ?? 0), level = whole(v.lowStock ?? 2, 100_000);
    if (stock === undefined || before === undefined || level === undefined) return fail(400, 'invalid_stock', { sku });
    const vid = prev?.id || 'v' + crypto.randomUUID().replace(/-/g, '').slice(0, 14);
    // Une combinaison supprimée puis recréée retrouve son identifiant ; son stock repart alors du stock réel.
    const delta = stock - (prev && !prev.deleted_at ? before : prev?.on_hand ?? 0);
    if (delta && !canStock) return fail(403, 'stock_forbidden', { sku });
    if ((prev?.on_hand ?? 0) + delta < 0) return fail(409, 'stock_changed', { sku, stock: prev?.on_hand ?? 0 });
    stocks.push({ id: vid, delta, level: canLevel ? level : prev?.reorder_level ?? 2, sync: 0 });
    const isDefault = !!v.isDefault && !hasDefault; hasDefault ||= isDefault;
    rows.push({ id: vid, combo, options, sku, barcode, price, compareAt, promoPrice, promoStart, promoEnd, cost: canCost ? cost : prev?.cost ?? null, dims: shippingIn(v.dims), media: { images: imagesIn(v.images), videos: sanitizeProductVideos(v.videos, host) }, forceOut: v.forceOut ? 1 : 0, active: v.active === false ? 0 : 1, isDefault: isDefault ? 1 : 0, position: index });
  }
  if (rows.length && !hasDefault) (rows.find(r => r.active) || rows[0]).isDefault = 1;
  const removed = existing.filter(r => !r.deleted_at && !seen.has(r.combo_key));
  const held = removed.filter(r => (r.reserved || 0) > 0);
  if (held.length) return fail(409, 'variant_reserved', { sku: held[0].sku });
  if (rows.length) {
    const clash = await db.prepare(`SELECT sku FROM product_variants WHERE deleted_at IS NULL AND product_id <> ?1 AND UPPER(sku) IN (SELECT UPPER(value) FROM json_each(?2))
      UNION SELECT json_extract(data_json,'$.sku') FROM products WHERE id <> ?1 AND COALESCE(json_extract(data_json,'$.adminDeletedAt'),'') = '' AND UPPER(COALESCE(json_extract(data_json,'$.sku'),'')) IN (SELECT UPPER(value) FROM json_each(?2)) LIMIT 1`).bind(id, JSON.stringify(rows.map(r => r.sku))).first<{ sku: string }>();
    if (clash) return fail(409, 'duplicate_sku', { sku: clash.sku });
  }
  const view: AdminVariant[] = rows.map((r, i) => ({ ...r, stock: 0, lowStock: 0, forceOut: !!r.forceOut, active: !!r.active, isDefault: !!r.isDefault, images: r.media.images, videos: r.media.videos, position: i }));
  if (active) { const problems = publishProblems(config, view, { price: product.price }); if (problems.length) return fail(422, 'publish_blocked', { problems }); }

  statements.push(saveConfig);
  statements.push(db.prepare('UPDATE product_variants SET deleted_at = CURRENT_TIMESTAMP, is_default = 0 WHERE product_id = ?1 AND deleted_at IS NULL AND combo_key NOT IN (SELECT value FROM json_each(?2))').bind(id, JSON.stringify([...seen])));
  // Libère les SKU de ce produit avant réécriture : deux variantes peuvent ainsi échanger leur SKU.
  statements.push(db.prepare("UPDATE product_variants SET sku = '' WHERE product_id = ? AND deleted_at IS NULL").bind(id));
  if (rows.length) {
    const g = (k: string) => `json_extract(value,'$.${k}')`;
    statements.push(db.prepare(`INSERT INTO product_variants (id, product_id, combo_key, options_json, sku, barcode, price, compare_at, promo_price, promo_start, promo_end, cost, dims_json, media_json, force_out, active, is_default, position)
      SELECT ${g('id')}, ?1, ${g('combo')}, ${g('options')}, ${g('sku')}, ${g('barcode')}, ${g('price')}, ${g('compareAt')}, ${g('promoPrice')}, ${g('promoStart')}, ${g('promoEnd')}, ${g('cost')}, ${g('dims')}, ${g('media')}, ${g('forceOut')}, ${g('active')}, ${g('isDefault')}, ${g('position')} FROM json_each(?2) WHERE true
      ON CONFLICT(product_id, combo_key) DO UPDATE SET options_json=excluded.options_json, sku=excluded.sku, barcode=excluded.barcode, price=excluded.price, compare_at=excluded.compare_at, promo_price=excluded.promo_price, promo_start=excluded.promo_start,
        promo_end=excluded.promo_end, cost=excluded.cost, dims_json=excluded.dims_json, media_json=excluded.media_json, force_out=excluded.force_out, active=excluded.active, is_default=excluded.is_default, position=excluded.position, updated_at=CURRENT_TIMESTAMP, deleted_at=NULL`).bind(id, JSON.stringify(rows)));
    statements.push(...stockStatements(db, stocks, principal.username, id));
  }
  // Champs dénormalisés de la fiche : utilisés par les écrans qui ne connaissent pas les variantes.
  const first = rows.find(r => r.isDefault), colorId = first?.options[COLOR_ATTR];
  const photo = first?.media.images[0]?.url || config.colors.find(c => c.id === colorId)?.images[0]?.url || config.colors.find(c => c.images.length)?.images[0]?.url;
  const gallery = config.colors.find(c => c.id === colorId)?.images.map(i => i.url) || [];
  const labels = (attrs: string[]) => config.axes.filter(a => attrs.includes(a.attr)).flatMap(a => a.values.filter(v => rows.some(r => r.options[a.attr] === v.id)).map(v => v.label.fr));
  return { ok: true, statements, patch: { variantMode: 'variants', colors: labels([COLOR_ATTR]), sizes: labels(SIZE_ATTRS), ...(photo ? { image: photo, images: gallery.length ? gallery : [photo], additionalImages: gallery.slice(1) } : {}) },
    summary: { mode: 'variants', variants: rows.length, removed: removed.map(r => r.sku), stockChanges: stocks.filter(s => s.delta).length, prices: rows.filter(r => r.price !== null).length } };
}

function stockStatements(db: D1Database, lines: Array<{ id: string; delta: number; level: number; sync: number }>, actor: string, reference: string): D1PreparedStatement[] {
  const data = JSON.stringify(lines);
  return [
    db.prepare(`INSERT INTO inventory_items (product_id, on_hand, reorder_level, sync_storefront) SELECT json_extract(value,'$.id'), MAX(0, json_extract(value,'$.delta')), json_extract(value,'$.level'), json_extract(value,'$.sync') FROM json_each(?1) WHERE true
      ON CONFLICT(product_id) DO UPDATE SET on_hand = MAX(0, on_hand + (SELECT json_extract(value,'$.delta') FROM json_each(?1) WHERE json_extract(value,'$.id') = inventory_items.product_id)), reorder_level = excluded.reorder_level, updated_at = CURRENT_TIMESTAMP`).bind(data),
    db.prepare(`INSERT INTO stock_movements (id, product_id, type, quantity, on_hand_after, reserved_after, reason, reference, actor)
      SELECT 'mv_' || lower(hex(randomblob(16))), i.product_id, 'adjustment', json_extract(j.value,'$.delta'), i.on_hand, i.reserved, 'count', ?2, ?3 FROM json_each(?1) j JOIN inventory_items i ON i.product_id = json_extract(j.value,'$.id') WHERE json_extract(j.value,'$.delta') <> 0`).bind(data, reference, actor),
  ];
}

/** Fiche complète pour l'éditeur. Le prix d'achat n'est joint qu'avec la permission product_costs.view. */
export async function adminVariantPayload(db: D1Database, productId: string, showCosts: boolean) {
  const d = (await loadVariantData(db, productId)).get(productId);
  const item = await db.prepare('SELECT on_hand, reserved, reorder_level FROM inventory_items WHERE product_id = ?').bind(productId).first<any>();
  return { config: d?.config || emptyConfig(), variants: (d?.variants || []).map(v => { if (showCosts) return v; const { cost: _c, ...rest } = v; return rest; }), stock: item ? { tracked: true, onHand: item.on_hand, reserved: item.reserved, lowStock: item.reorder_level } : { tracked: false } };
}
