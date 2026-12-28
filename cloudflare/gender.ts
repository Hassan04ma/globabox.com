/** Genre Homme / Femme côté serveur : lecture, classement en masse et sauvegarde de l'état précédent (docs/GENRE_ET_CATEGORIES.md). */
import { GENDER_ATTR, parseGender, resolveGender, syncGenderSpec, type Gender } from '../src/gender';
import { alignSubcategory } from '../src/storefrontSubcategories';
import type { SpecValue } from '../src/variants/types';
import { once } from './erp/common';
import { audit, type Principal } from './staff';

const ensureSchema = once([
  'CREATE TABLE IF NOT EXISTS product_gender_backup (id INTEGER PRIMARY KEY AUTOINCREMENT, batch TEXT NOT NULL, product_id TEXT NOT NULL, gender TEXT, subcategory TEXT, category TEXT, spec TEXT, changed_to TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE INDEX IF NOT EXISTS idx_gender_backup_product ON product_gender_backup(product_id, id)',
]);
const specsOf = (json: string): SpecValue[] => { try { const s = JSON.parse(json)?.specs; return Array.isArray(s) ? s : []; } catch { return []; } };

/** Ajoute le genre certain à chaque produit ; un produit non classé n'en reçoit pas. */
export async function withGender(db: D1Database, products: any[]): Promise<any[]> {
  const missing = products.filter(p => p?.variantMode && !p.specs && !parseGender(p.gender));
  const specs = new Map<string, SpecValue[]>();
  if (missing.length) for (const r of (await db.prepare('SELECT product_id, data_json FROM product_variant_config').all<{ product_id: string; data_json: string }>()).results) specs.set(r.product_id, specsOf(r.data_json));
  return products.map(p => { const { gender: _g, ...rest } = p, gender = resolveGender({ ...p, specs: p.specs || specs.get(p.id) }); return gender ? { ...rest, gender } : rest; });
}

/** Rayon et sous-catégorie compatibles avec le genre choisi (Mode Homme ↔ Mode Femme, parfums-homme ↔ parfums-femme). */
export function placeFor(p: { category?: string; subcategory?: string }, gender: Gender) {
  const category = p.category === 'men' || p.category === 'women' ? gender : p.category || '';
  const moved = category !== p.category ? p.subcategory?.replace(/-(homme|femme)$/, gender === 'men' ? '-homme' : '-femme') : p.subcategory;
  return { category, subcategory: alignSubcategory(category, moved, gender) };
}

/** Enregistre un genre sur des produits existants. Ni identifiant, ni prix, ni stock, ni visibilité ne changent. */
export async function assignGender(db: D1Database, request: Request, principal: Principal, wanted: Map<string, Gender>) {
  await ensureSchema(db);
  const batch = crypto.randomUUID(), updated: string[] = [], missing: string[] = [];
  for (const [id, gender] of wanted) {
    const row = await db.prepare('SELECT data_json FROM products WHERE id = ?').bind(id).first<{ data_json: string }>();
    const p = row && JSON.parse(row.data_json);
    if (!p || p.adminDeletedAt) { missing.push(id); continue; }
    const config = p.variantMode ? await db.prepare('SELECT data_json FROM product_variant_config WHERE product_id = ?').bind(id).first<{ data_json: string }>() : null;
    const specs = config ? specsOf(config.data_json) : [], spec = specs.find(s => s.attr === GENDER_ATTR)?.value.fr, place = placeFor(p, gender);
    const next = { ...p, gender, category: place.category, subcategory: place.subcategory };
    const statements = [
      db.prepare('INSERT INTO product_gender_backup (batch, product_id, gender, subcategory, category, spec, changed_to) VALUES (?,?,?,?,?,?,?)').bind(batch, id, p.gender ?? null, p.subcategory ?? null, p.category ?? null, spec ?? null, gender),
      // json_set : seuls ces champs sont écrits, une vente ou une modification simultanée n'est pas écrasée.
      place.subcategory === undefined
        ? db.prepare("UPDATE products SET category = ?, data_json = json_remove(json_set(data_json, '$.gender', ?, '$.category', ?), '$.subcategory'), updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(next.category, gender, next.category, id)
        : db.prepare("UPDATE products SET category = ?, data_json = json_set(data_json, '$.gender', ?, '$.category', ?, '$.subcategory', ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(next.category, gender, next.category, place.subcategory, id),
    ];
    if (config && parseGender(spec) !== gender) statements.push(db.prepare("UPDATE product_variant_config SET data_json = json_set(data_json, '$.specs', json(?)), updated_at = CURRENT_TIMESTAMP WHERE product_id = ?").bind(JSON.stringify(syncGenderSpec(specs, gender)), id));
    await db.batch(statements);
    updated.push(id);
  }
  await audit(db, request, principal, 'product.gender_changed', 'product', updated.length === 1 ? updated[0] : '', undefined, { batch, updated: Object.fromEntries(updated.map(id => [id, wanted.get(id)])) });
  return { success: true, batch, updated, missing };
}
