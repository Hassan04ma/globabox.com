/** Les neuf outils proposés à ChatGPT : schémas publiés, droits nécessaires et exécution. */
import { SIZE_GROUPS } from '../../src/variants/sizeLibrary';
import { audit, type Principal } from '../staff';
import { ToolError } from './common';
import { importImage } from './images';
import { attributes, categories, create, duplicates, isApproved, load, newPreview, publish, search, update, versionOf, view, type Ctx } from './products';
import type { Schema } from './schema';

const str = (description: string, maxLength: number, o: Partial<Schema> = {}): Schema => ({ type: 'string', description, maxLength, ...o });
const orNull = (s: Schema): Schema => ({ ...s, type: [...[s.type].flat(), 'null'], ...(s.enum ? { enum: [...s.enum, null] } : {}) });
const bool = (description: string): Schema => ({ type: 'boolean', description });
const obj = (properties: Record<string, Schema>, required: string[] = [], description?: string): Schema => ({ type: 'object', ...(description ? { description } : {}), properties, ...(required.length ? { required } : {}), additionalProperties: false });
const arr = (items: Schema, maxItems: number, description: string, minItems?: number): Schema => ({ type: 'array', description, items, maxItems, ...(minItems ? { minItems } : {}) });
const text3 = (what: string, max: number, required = false) => obj({ fr: str(`${what} in French (the store's main language).`, max, required ? { minLength: 1 } : {}), ar: str(`${what} in Arabic (natural Moroccan retail Arabic, written in Arabic script).`, max), en: str(`${what} in English.`, max) }, required ? ['fr'] : [], `${what}, in the three store languages. Always fill fr, ar and en.`);

const PRODUCT_ID = str('Product identifier returned by search_products or create_product.', 120, { minLength: 1 });
const price = (d: string): Schema => ({ type: 'number', description: d, minimum: 0.01, maximum: 1_000_000 });
const stock = (d: string): Schema => ({ type: 'integer', description: d, minimum: 0, maximum: 100_000 });
const DATE = '^\\d{4}-\\d{2}-\\d{2}([T ]\\d{2}:\\d{2}(:\\d{2}(\\.\\d+)?)?(Z|[+-]\\d{2}:\\d{2})?)?$';
const GROUPS = SIZE_GROUPS.map(g => g.id);
const IMAGE = obj({ url: str('Image URL exactly as returned by upload_product_images.', 500, { minLength: 1 }), alt: text3('ALT text describing what is visible in the photo', 200) }, ['url']);
const SIZE_GROUP: Schema = { type: 'string', enum: GROUPS, description: 'Size family. Defaults from the category (shoes-eu for shoes, alpha for clothing). Needed only when a size is ambiguous.' };

const VARIANT = obj({
  color: str('Color id or name (see list_attributes kind=colors). For a color not in the library, also describe it in "colors" with a hex code.', 80, { minLength: 1 }),
  size: str('Size id or label, e.g. "39", "M", "Taille unique" (see list_attributes kind=sizes).', 80, { minLength: 1 }),
  size_group: SIZE_GROUP,
  options: arr(obj({ attribute: str('Attribute id usable as a variant.', 80, { minLength: 1 }), value: str('Value.', 80, { minLength: 1 }) }, ['attribute', 'value']), 2, 'Other variant options (material, volume...), only when color and size are not enough.'),
  sku: str('Unique SKU. Omit to generate one automatically.', 64, { minLength: 1 }), barcode: orNull(str('EAN/UPC barcode, digits only.', 14)),
  price: orNull(price('Price in MAD for this variant only. Omit (or null) to use the product price.')), compare_at_price: orNull(price('Crossed-out price in MAD for this variant.')),
  promo_price: orNull(price('Promotional price in MAD; must be lower than the price. null removes the promotion.')),
  promo_start: orNull(str('Promotion start, ISO 8601.', 40, { pattern: DATE })), promo_end: orNull(str('Promotion end, ISO 8601.', 40, { pattern: DATE })),
  stock: stock('Units in stock. Ask the owner; never guess. Omitted on a new variant = 0 (out of stock).'), low_stock_alert: stock('Low-stock alert threshold.'),
  active: bool('false hides this variant without deleting it.'), default: bool('true for the variant selected first.'),
});

const FIELDS: Record<string, Schema> = {
  name: text3('Product name', 160, true),
  description: text3('Sales description, plain text (no HTML). Describe only what is visible or confirmed by the owner', 5000),
  features: obj({ fr: arr(str('Feature.', 200), 20, 'Key features in French.'), ar: arr(str('Feature.', 200), 20, 'Key features in Arabic.'), en: arr(str('Feature.', 200), 20, 'Key features in English.') }, [], 'Short bullet points.'),
  category: str('Category id from list_categories.', 60, { minLength: 1 }), subcategory: orNull(str('Subcategory id from list_categories.', 60)),
  brand: orNull(str('Brand name. Only when the owner confirms it or it is legible on the product.', 80)),
  gender: orNull({ type: 'string', enum: ['Femme', 'Homme', 'Mixte', 'Enfant'], description: 'Target gender. Homme or Femme is required to publish: it places the product in the Homme / Femme menus. Ask the owner when it is not obvious from the product name; never infer it from the colour.' }),
  price: orNull(price('Selling price in Moroccan dirhams (MAD). Ask the owner; never invent it. A draft may be saved without a price.')),
  compare_at_price: orNull(price('Original crossed-out price in MAD, higher than price. null removes the promotion.')),
  sku: orNull(str('Product reference. With variants, each variant SKU is derived from it.', 64)), barcode: orNull(str('EAN/UPC barcode, digits only.', 14)),
  stock: stock('Units in stock for a product WITHOUT variants. Ask the owner; never guess.'), low_stock_alert: stock('Low-stock alert threshold for a product without variants.'),
  images: arr(IMAGE, 20, 'Complete ordered gallery; the first image is the main one. Replaces the current gallery. With color variants, prefer "colors[].images".'),
  colors: arr(obj({ color: str('Same color value as in "variants".', 80, { minLength: 1 }), name: text3('Color name, only for a color absent from the library', 60), hex: str('Hex code such as #7A4B2A, only for a color absent from the library.', 7, { pattern: '^#[0-9A-Fa-f]{6}$' }), images: arr(IMAGE, 12, 'Complete ordered gallery of this color.') }, ['color']), 60, 'Photos (and definition if new) of each color used by the variants. Every active color needs at least one photo to be published.'),
  variants: arr(VARIANT, 400, 'One entry per real color/size combination. All entries must use the same options.', 1),
  size_group: SIZE_GROUP, one_card_per_color: bool('true shows one card per color in the catalogue.'),
  specs: arr(obj({ attribute: str('Attribute id from list_attributes kind=attributes, e.g. "matiere".', 80, { minLength: 1 }), value: orNull(text3('Value', 200)) }, ['attribute', 'value']), 30, 'Product specifications (material, style...). value null removes one.'),
  shipping: obj(Object.fromEntries([['weight_g', 'Weight in grams.'], ['length_cm', 'Length in cm.'], ['width_cm', 'Width in cm.'], ['height_cm', 'Height in cm.'], ['depth_cm', 'Depth in cm.']].map(([k, d]) => [k, orNull({ type: 'number', description: d, minimum: 0, maximum: 100_000 })])), [], 'Weight and dimensions.'),
  tags: arr(str('Tag.', 40), 20, 'Search keywords.'),
  seo: obj({ slug: str('URL slug: lowercase letters, digits and hyphens. Set at creation only; it can never change afterwards.', 80, { pattern: '^[a-z0-9]+(-[a-z0-9]+)*$' }), title: orNull(str('SEO title in French, about 60 characters.', 120)), description: orNull(str('Meta description in French, about 155 characters.', 320)) }, [], 'Search-engine metadata.'),
  best_seller: bool('Best-seller badge.'), new_arrival: bool('New-arrival badge.'), featured: bool('Featured on the home page.'),
};

type Scope = 'products.read' | 'products.write' | 'products.publish';
interface Tool { name: string; title: string; description: string; scope: Scope; inputSchema: Schema; annotations: Record<string, boolean>; meta?: Record<string, unknown>; run: (ctx: Ctx, a: any) => Promise<Record<string, unknown>> }
const READ = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const saved = async (ctx: Ctx, id: string) => { const s = await load(ctx, id); return { ...view(ctx, s), preview_url: (await newPreview(ctx, id)).url }; };
export const TOOLS: Tool[] = [
  { name: 'list_categories', title: 'Lister les catégories', scope: 'products.read', annotations: READ,
    description: 'Use this when you need valid category and subcategory ids before creating or updating a GLOBABOX product.',
    inputSchema: obj({}), run: async ctx => ({ categories: await categories(ctx) }) },
  { name: 'list_attributes', title: 'Lister couleurs, tailles, marques et attributs', scope: 'products.read', annotations: READ,
    description: 'Use this when you need valid colors, sizes, brands or product attributes. Search with "query" (French, Arabic or English) instead of listing everything.',
    inputSchema: obj({ kind: { type: 'string', enum: ['colors', 'sizes', 'brands', 'attributes'], description: 'What to list.' }, query: str('Filter by name or id.', 80), category: str('Category id, to list only suitable sizes or attributes.', 60), size_group: SIZE_GROUP, limit: { type: 'integer', description: 'Maximum number of results (default 100).', minimum: 1, maximum: 400 } }, ['kind']),
    run: (ctx, a) => attributes(ctx, a) },
  { name: 'search_products', title: 'Chercher des produits', scope: 'products.read', annotations: READ,
    description: 'Use this when looking for existing products (drafts included) by name, SKU, barcode or category. Always search before creating a product, to avoid duplicates.',
    inputSchema: obj({ query: str('Name words, SKU, barcode or product id.', 120), status: { type: 'string', enum: ['draft', 'published', 'any'], description: 'Default: any.' }, category: str('Category id.', 60), limit: { type: 'integer', description: 'Default 20.', minimum: 1, maximum: 50 }, offset: { type: 'integer', description: 'For pagination.', minimum: 0, maximum: 100_000 } }),
    run: (ctx, a) => search(ctx, a) },
  { name: 'get_product', title: 'Lire une fiche produit', scope: 'products.read', annotations: READ,
    description: 'Use this when you need the full sheet of one product: texts, photos, variants, SKUs, prices, stock, SEO and what is missing before publication.',
    inputSchema: obj({ product_id: PRODUCT_ID }, ['product_id']), run: async (ctx, a) => view(ctx, await load(ctx, a.product_id)) },
  { name: 'upload_product_images', title: 'Envoyer des photos', scope: 'products.write', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    description: 'Use this when the owner attached product photos to the conversation: pass the attached files in "images". Each photo is optimised (white square, WebP) and stored; the returned urls are then used in create_product or update_product. Results keep the order of the files. The same photo is never stored twice.',
    meta: { 'openai/fileParams': ['images'] },
    inputSchema: obj({ images: arr({ type: 'object', description: 'File attached to the conversation.', properties: { download_url: str('Temporary download URL supplied by ChatGPT.', 4000, { minLength: 1 }), file_id: str('ChatGPT file id.', 200), mime_type: str('MIME type.', 100), file_name: str('File name.', 300) }, required: ['download_url', 'file_id'] }, 10, 'Photos attached by the owner (JPG, PNG, WebP, AVIF or HEIC, 15 MB each, 10 per call).', 1) }, ['images']),
    run: async (ctx, a) => {
      const images: any[] = []; let failed: ToolError | null = null;
      // Une photo à la fois : la mémoire du Worker est limitée.
      for (const [index, f] of a.images.entries()) {
        const ref = { index, file_id: f.file_id, ...(f.file_name ? { file_name: f.file_name } : {}) };
        try { const { url, ...rest } = await importImage(ctx.env, f.download_url); images.push({ ...ref, ok: true, url: ctx.url.origin + url, ...rest }); }
        catch (e) { failed = e instanceof ToolError ? e : new ToolError('image_failed', 'Cette photo n’a pas pu être traitée. Réessayez.'); if (!(e instanceof ToolError)) console.error('[GLOBABOX] MCP image failed', e); images.push({ ...ref, ok: false, error: failed.code, message: failed.message }); }
      }
      if (failed && !images.some(i => i.ok)) throw new ToolError(failed.code, failed.message, { images });
      return { images, uploaded: images.filter(i => i.ok).length, failed: images.filter(i => !i.ok).length };
    } },
  { name: 'create_product', title: 'Créer un brouillon', scope: 'products.write', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    description: 'Use this when the owner wants a new product. It is always created as a hidden draft. First call list_categories and search_products, and upload the photos. Write name, description, SEO and ALT texts yourself in French, Arabic and English from the photos, but ask the owner for price, stock, sizes and brand when unknown: never invent them. A likely duplicate is refused.',
    inputSchema: obj({ ...FIELDS, allow_duplicate: bool('Only after the owner confirmed that a similar existing product is really a different one.') }, ['name', 'category']),
    run: async (ctx, a) => saved(ctx, await create(ctx, a)) },
  { name: 'update_product', title: 'Modifier un produit', scope: 'products.write', annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    description: 'Use this when changing an existing product: texts, photos, prices, promotions, stock, variants or SEO. Send only the fields to change; null clears an optional field. Variants are matched by color/size: existing ones are updated, new ones added. A draft is saved immediately; on a published product the changes stay pending and invisible until the owner approves them and publish_product is called.',
    inputSchema: { ...obj({ product_id: PRODUCT_ID, ...FIELDS, name: text3('Product name', 160), replace_variants: bool('true: "variants" becomes the complete list; combinations not listed are removed.'), remove_variant_skus: arr(str('Variant SKU.', 64, { minLength: 1 }), 400, 'Variants to remove.') }, ['product_id']), minProperties: 2 },
    run: async (ctx, a) => ({ result: await update(ctx, a.product_id, a), ...await saved(ctx, a.product_id) }) },
  { name: 'preview_product', title: 'Prévisualiser une fiche', scope: 'products.read', annotations: READ,
    description: 'Use this when the owner wants to see a draft or pending changes, or before publishing. Returns a private link (24 h) showing the sheet on mobile and desktop, where the owner approves the publication. Give this link to the owner.',
    inputSchema: obj({ product_id: PRODUCT_ID }, ['product_id']),
    run: async (ctx, a) => {
      const s = await load(ctx, a.product_id), p = await newPreview(ctx, s.id), d = await duplicates(ctx, s.payload, s.id);
      return { preview_url: p.url, expires_at: p.expires_at, approved_by_owner: await isApproved(ctx, s.id, await versionOf(s.payload)), possible_duplicates: [...d.hard, ...d.soft], ...view(ctx, s) };
    } },
  { name: 'publish_product', title: 'Publier après accord du propriétaire', scope: 'products.publish', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    description: 'Use this only when the owner explicitly asked to publish AND approved this exact version on the globabox.com preview page. Without that approval it is refused and returns the link to give to the owner. Any change after the approval requires a new one.',
    inputSchema: obj({ product_id: PRODUCT_ID }, ['product_id']),
    run: async (ctx, a) => { const result = await publish(ctx, a.product_id); return { result, ...view(ctx, await load(ctx, a.product_id)) }; } },
];

/** Description publiée par tools/list : ordre fixe, droits OAuth de chaque outil. */
export const toolList = TOOLS.map(t => {
  const securitySchemes = [{ type: 'oauth2', scopes: [t.scope] }];
  return { name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: { title: t.title, ...t.annotations }, securitySchemes, _meta: { securitySchemes, ...t.meta } };
});

/** Droits de ChatGPT dans l'administration : produits et stocks seulement, selon les autorisations accordées. */
export function chatgptPrincipal(grantId: string, scopes: Set<string>): Principal {
  const permissions = new Set<string>();
  if (scopes.has('products.read')) for (const p of ['products.view', 'categories.view', 'inventory.view']) permissions.add(p);
  if (scopes.has('products.write')) for (const p of ['products.create', 'products.edit', 'inventory.edit', 'inventory.adjust']) permissions.add(p);
  if (scopes.has('products.publish')) for (const p of ['products.approve', 'products.edit', 'inventory.edit', 'inventory.adjust']) permissions.add(p);
  return { id: 'mcp:' + grantId, username: 'chatgpt', name: 'ChatGPT', role: 'mcp', isOwner: false, permissions };
}

export const INSTRUCTIONS = `GLOBABOX product sheets (Moroccan online store, prices in MAD). Workflow for new photos: 1) search_products to avoid duplicates; 2) upload_product_images; 3) list_categories and list_attributes; 4) ask the owner in one message for missing price, stock, sizes, brand and gender (Homme or Femme, required to publish), never invent them; 5) create_product (draft) with French, Arabic and English texts, SEO and ALT texts; 6) preview_product and give the link to the owner; 7) the owner can publish directly on that page; call publish_product only if the owner asks for it after approving there, and never say a product is published unless a tool result shows status "published". Reply in the owner's language. Orders, customers, payments and purchase costs are not accessible.`;

/** Ce qui est journalisé : jamais le contenu complet ni les liens de téléchargement. */
export async function logCall(ctx: Ctx, tool: Tool, args: any, outcome: string, id = '') {
  if (tool.annotations.readOnlyHint) return;
  await audit(ctx.env.DB, ctx.request, ctx.principal, 'mcp.' + tool.name, 'product', id || String(args?.product_id || ''), undefined, { outcome, fields: Object.keys(args || {}).filter(k => k !== 'product_id'), ...(tool.name === 'upload_product_images' ? { count: args?.images?.length } : {}) });
}
