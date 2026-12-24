/**
 * Bibliothèques Produits › Attributs : couleurs, tailles, attributs et guides des tailles.
 * Les valeurs préinstallées vivent dans le code ; D1 ne garde que les ajouts et les modifications (catalog_library).
 */
import { BUILTIN_COLORS, COLOR_FAMILIES } from '../src/variants/colorLibrary';
import { BUILTIN_SIZES, seriesSizes, SIZE_GROUPS, sizeId } from '../src/variants/sizeLibrary';
import { BUILTIN_ATTRIBUTES } from '../src/variants/attributeLibrary';
import { normName, slugify, type AttributeOption, type FieldType, type L10n } from '../src/variants/types';
import { isHex } from '../src/variants/swatch';
import { audit, requirePermission, type StaffEnv } from './staff';
import { clean, csvResponse, json, parseCsv } from './erp/common';
import { ensureVariantSchema, imageUrl } from './variants';

const KINDS = ['color', 'size', 'attribute', 'size_guide'] as const;
type Kind = typeof KINDS[number];
const BUILTIN: Record<Kind, any[]> = { color: BUILTIN_COLORS, size: BUILTIN_SIZES, attribute: BUILTIN_ATTRIBUTES, size_guide: [] };
const SWATCHES = ['solid', 'metal', 'split', 'gradient', 'leopard', 'floral', 'zebra', 'python', 'checks', 'stripes', 'monogram', 'dots', 'image'];
const TYPES: FieldType[] = ['text', 'number', 'select', 'buttons', 'color', 'thumbs', 'checkbox', 'boolean'];
const labelOf = (kind: Kind, x: any): L10n => (kind === 'size' ? x.label : x.name);
const text3 = (v: any, max = 80): L10n | null => { const fr = clean(v?.fr, max); return fr ? { fr, ar: clean(v?.ar, max) || fr, en: clean(v?.en, max) || fr } : null; };

export async function libraryList(db: D1Database, kind: Kind): Promise<any[]> {
  await ensureVariantSchema(db);
  const [rows, usage] = await Promise.all([
    db.prepare('SELECT id, data_json, active FROM catalog_library WHERE kind = ?').bind(kind).all<{ id: string; data_json: string; active: number }>(),
    db.prepare('SELECT id, favorite, used_at FROM catalog_library_usage WHERE kind = ?').bind(kind).all<{ id: string; favorite: number; used_at: string | null }>(),
  ]);
  const over = new Map(rows.results.map(r => [r.id, { ...JSON.parse(r.data_json), id: r.id, active: r.active === 1 }])), use = new Map(usage.results.map(u => [u.id, u]));
  const known = new Set(BUILTIN[kind].map(b => b.id));
  const all = [...BUILTIN[kind].map(b => over.has(b.id) ? { ...b, ...over.get(b.id), builtin: true } : b), ...[...over.values()].filter(o => !known.has(o.id)).map(o => ({ ...o, builtin: false }))];
  return all.map(x => { const u = use.get(x.id); return u ? { ...x, favorite: !!u.favorite, usedAt: u.used_at } : x; });
}

function validate(kind: Kind, b: any, prev?: any): any | string {
  if (!b || typeof b !== 'object') return 'invalid_body';
  if (kind === 'color') {
    const name = text3(b.name ?? prev?.name); if (!name) return 'name_required';
    const hex = (Array.isArray(b.hex) ? b.hex : prev?.hex || []).map((h: unknown) => typeof h === 'string' ? h.toUpperCase() : '').slice(0, 6);
    if (!hex.length || !hex.every(isHex)) return 'invalid_hex';
    const kindOf = SWATCHES.includes(b.kind) ? b.kind : prev?.kind || 'solid', image = b.image === undefined ? prev?.image : imageUrl(b.image);
    if (kindOf === 'image' && !image) return 'image_required';
    const family = COLOR_FAMILIES.some(f => f.id === b.family) ? b.family : prev?.family || 'motif';
    return { name, hex, kind: kindOf, family, ...(image ? { image } : {}) };
  }
  if (kind === 'size') {
    const label = text3(b.label ?? prev?.label, 60); if (!label) return 'name_required';
    const group = SIZE_GROUPS.some(g => g.id === (b.group ?? prev?.group)) ? b.group ?? prev?.group : 'custom', order = Number(b.order ?? prev?.order ?? 999);
    return { label, group, order: Number.isFinite(order) ? order : 999, ...(clean(b.note ?? prev?.note, 200) ? { note: clean(b.note ?? prev?.note, 200) } : {}) };
  }
  if (kind === 'attribute') {
    const name = text3(b.name ?? prev?.name); if (!name) return 'name_required';
    const options: AttributeOption[] = [];
    for (const o of (Array.isArray(b.options) ? b.options : prev?.options || []).slice(0, 200)) {
      const label = text3(o?.label); if (!label) return 'invalid_option';
      const id = /^[a-z0-9][a-z0-9-]{0,79}$/.test(o.id || '') ? o.id : slugify(label.fr) || 'o' + options.length + Date.now().toString(36);
      if (options.some(x => x.id === id || normName(x.label.fr) === normName(label.fr))) return 'duplicate_option';
      const image = imageUrl(o.image);
      options.push({ id, label, ...(isHex(o.hex) ? { hex: o.hex } : {}), ...(image ? { image } : {}) });
    }
    return { name, options, type: TYPES.includes(b.type) ? b.type : prev?.type || 'text', usage: ['variant', 'spec', 'both'].includes(b.usage) ? b.usage : prev?.usage || 'both', unit: clean(b.unit ?? prev?.unit, 12), filterable: !!(b.filterable ?? prev?.filterable), order: Number(b.order ?? prev?.order ?? 999) || 0,
      categories: (Array.isArray(b.categories) ? b.categories : prev?.categories || ['*']).filter((c: unknown) => typeof c === 'string' && /^[a-z0-9_*-]{1,64}$/.test(c)).slice(0, 40) };
  }
  const name = text3(b.name ?? prev?.name); if (!name) return 'name_required';
  const columns = (Array.isArray(b.columns) ? b.columns : prev?.columns || []).map((c: unknown) => clean(c, 40)).filter(Boolean).slice(0, 10);
  const rows = (Array.isArray(b.rows) ? b.rows : prev?.rows || []).slice(0, 80).map((r: any) => columns.map((_: string, i: number) => clean(r?.[i], 40))).filter((r: string[]) => r.some(Boolean));
  if (!columns.length || !rows.length) return 'guide_empty';
  return { name, brand: clean(b.brand ?? prev?.brand, 80), columns, rows, note: clean(b.note ?? prev?.note, 500) };
}

const findDuplicate = (kind: Kind, all: any[], item: any, selfId?: string) => {
  const names = new Set([item.name || item.label].flatMap((n: L10n) => [n.fr, n.en, n.ar]).map(normName).filter(Boolean));
  const others = all.filter(x => x.id !== selfId && (kind !== 'size' || x.group === item.group));
  const byName = others.find(x => { const l = labelOf(kind, x); return [l.fr, l.en, l.ar].some(n => names.has(normName(n))); });
  if (byName) return { error: 'duplicate_name', match: { id: byName.id, name: labelOf(kind, byName) } };
  const byHex = kind === 'color' && others.find(x => x.kind === item.kind && x.kind !== 'image' && x.hex.join().toUpperCase() === item.hex.join().toUpperCase());
  return byHex ? { error: 'duplicate_hex', match: { id: byHex.id, name: byHex.name } } : null;
};
const put = (db: D1Database, kind: Kind, id: string, data: any, active: boolean) => db.prepare('INSERT INTO catalog_library (kind, id, data_json, active) VALUES (?,?,?,?) ON CONFLICT(kind, id) DO UPDATE SET data_json = excluded.data_json, active = excluded.active, updated_at = CURRENT_TIMESTAMP').bind(kind, id, JSON.stringify(data), active ? 1 : 0);
const newKey = (base: string, all: any[]) => { const root = base || 'x' + Date.now().toString(36); let id = root, n = 2; while (all.some(x => x.id === id)) id = `${root}-${n++}`; return id; };
/** Produits (non supprimés) dont un axe utilise cette valeur, cet attribut ou ce guide. */
async function usedBy(db: D1Database, kind: Kind, id: string): Promise<number> {
  const live = "JOIN products p ON p.id = c.product_id AND COALESCE(json_extract(p.data_json,'$.adminDeletedAt'),'') = ''";
  const where = kind === 'size_guide' ? "json_extract(c.data_json,'$.sizeGuideId') = ?1"
    : kind === 'attribute' ? "EXISTS (SELECT 1 FROM json_each(c.data_json,'$.axes') a WHERE json_extract(a.value,'$.attr') = ?1) OR EXISTS (SELECT 1 FROM json_each(c.data_json,'$.specs') s WHERE json_extract(s.value,'$.attr') = ?1)"
    : `EXISTS (SELECT 1 FROM json_each(c.data_json,'$.axes') a, json_each(a.value,'$.values') v WHERE json_extract(a.value,'$.attr') ${kind === 'color' ? "= 'couleur'" : "IN ('taille','pointure')"} AND json_extract(v.value,'$.id') = ?1)`;
  return (await db.prepare(`SELECT COUNT(*) AS n FROM product_variant_config c ${live} WHERE ${where}`).bind(id).first<{ n: number }>())?.n || 0;
}

export async function handleLibrary(request: Request, env: StaffEnv, url: URL, body: () => Promise<any>): Promise<Response | null> {
  const m = url.pathname.match(/^\/api\/admin\/library\/([a-z_]+)(?:\/([a-z0-9-]{1,80}))?$/);
  if (!m) return null;
  const kind = m[1] as Kind, seg = m[2], db = env.DB, method = request.method;
  if (!KINDS.includes(kind)) return json({ error: 'not_found' }, 404);
  const perms = method === 'GET' ? ['products.view'] : method === 'DELETE' ? ['products.delete'] : ['products.create', 'products.edit'];
  const g = await requirePermission(request, env, ...perms); if (!g.ok) return g.response;
  const log = (action: string, id: string, before?: unknown, after?: unknown) => audit(db, request, g.principal, `library.${action}`, kind, id, before, after);
  const all = await libraryList(db, kind);

  if (method === 'GET' && !seg) return json({ items: all, ...(kind === 'color' ? { families: COLOR_FAMILIES } : kind === 'size' ? { groups: SIZE_GROUPS } : {}) });
  if (method === 'GET' && seg === 'export') {
    await log('exported', 'all');
    if (kind === 'color') return csvResponse('globabox-couleurs.csv', [['id', 'fr', 'ar', 'en', 'hex', 'rendu', 'famille', 'actif'], ...all.map(c => [c.id, c.name.fr, c.name.ar, c.name.en, c.hex.join(' '), c.kind, c.family, c.active ? 'oui' : 'non'])]);
    if (kind === 'size') return csvResponse('globabox-tailles.csv', [['id', 'fr', 'ar', 'en', 'famille', 'ordre', 'actif'], ...all.map(s => [s.id, s.label.fr, s.label.ar, s.label.en, s.group, s.order, s.active ? 'oui' : 'non'])]);
    return json({ error: 'not_found' }, 404);
  }
  if (method === 'POST' && seg === 'import' && (kind === 'color' || kind === 'size')) {
    const rows = parseCsv((await body())?.csv, 2000); if (!rows.length) return json({ error: 'empty_csv' }, 400);
    const created: string[] = [], updated: string[] = [], errors: Array<{ line: number; error: string; name?: string }> = [], ops: Array<{ id: string; data: any; active: boolean }> = [];
    const pool = [...all];
    rows.forEach((r, i) => {
      const cell = (v: string) => (v || '').replace(/^'(?=[=+\-@])/, ''), name = { fr: cell(r.fr || r.nom || r.francais), ar: cell(r.ar || r.arabe), en: cell(r.en || r.anglais) }, prev = r.id ? pool.find(x => x.id === r.id) : undefined;
      const input = kind === 'color' ? { name, hex: (r.hex || '').split(/[\s,|]+/).filter(Boolean).map(h => h.startsWith('#') ? h : '#' + h), kind: r.rendu || r.type, family: r.famille } : { label: name, group: r.famille || r.groupe, order: r.ordre === '' || r.ordre === undefined ? undefined : Number(r.ordre) };
      const data = validate(kind, input, prev);
      if (typeof data === 'string') return void errors.push({ line: i + 2, error: data, name: name.fr });
      const dup = findDuplicate(kind, pool, data, prev?.id);
      if (dup?.error === 'duplicate_name') return void errors.push({ line: i + 2, error: 'duplicate_name', name: name.fr });
      const id = prev?.id || newKey(kind === 'size' ? sizeId(data.group, data.label.fr) : slugify(data.name.fr), pool), active = !/^(non|no|0|false)$/i.test(r.actif || '');
      if (prev && JSON.stringify(validate(kind, {}, prev)) === JSON.stringify(data) && prev.active === active) return; // inchangée
      ops.push({ id, data, active }); (prev ? updated : created).push(id);
      if (prev) pool.splice(pool.indexOf(prev), 1, { ...data, id, active }); else pool.push({ ...data, id, active });
    });
    if (ops.length) await db.prepare(`INSERT INTO catalog_library (kind, id, data_json, active) SELECT ?1, json_extract(value,'$.id'), json_extract(value,'$.data'), json_extract(value,'$.active') FROM json_each(?2) WHERE true
      ON CONFLICT(kind, id) DO UPDATE SET data_json = excluded.data_json, active = excluded.active, updated_at = CURRENT_TIMESTAMP`).bind(kind, JSON.stringify(ops)).run();
    await log('imported', 'csv', undefined, { created: created.length, updated: updated.length, errors: errors.length });
    return json({ ok: true, created: created.length, updated: updated.length, unchanged: rows.length - created.length - updated.length - errors.length, errors: errors.slice(0, 50) });
  }
  if (method === 'POST' && seg === 'used') {
    const ids = ((await body())?.ids || []).filter((x: unknown) => all.some(a => a.id === x)).slice(0, 200);
    if (ids.length) await db.prepare("INSERT INTO catalog_library_usage (kind, id, used_at) SELECT ?1, value, strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM json_each(?2) WHERE true ON CONFLICT(kind, id) DO UPDATE SET used_at = excluded.used_at").bind(kind, JSON.stringify(ids)).run();
    return json({ ok: true });
  }
  if (method === 'POST' && seg === 'reorder') {
    const ids: string[] = ((await body())?.ids || []).filter((x: unknown) => all.some(a => a.id === x));
    if (!ids.length || (kind !== 'size' && kind !== 'attribute')) return json({ error: 'invalid_body' }, 400);
    await db.batch(ids.map((id, i) => { const x = all.find(a => a.id === id); return put(db, kind, id, validate(kind, { order: i }, x), x.active); }).slice(0, 200));
    await log('reordered', kind);
    return json({ ok: true });
  }
  if (method === 'POST' && seg === 'generate' && kind === 'size') {
    const b = await body(), made = seriesSizes(String(b?.group || ''), Number(b?.min), Number(b?.max), Number(b?.step));
    if (!made.length) return json({ error: 'invalid_series' }, 400);
    const fresh = made.filter(s => !all.some(a => a.id === s.id));
    if (b?.preview !== true && fresh.length) { await db.batch(fresh.map(s => put(db, 'size', s.id, { label: s.label, group: s.group, order: s.order }, true))); await log('generated', s3(b), undefined, { created: fresh.length }); }
    return json({ ok: true, sizes: made, created: b?.preview === true ? 0 : fresh.length, existing: made.length - fresh.length });
  }
  if (method === 'POST' && !seg) {
    const b = await body(), data = validate(kind, b);
    if (typeof data === 'string') return json({ error: data }, 400);
    const dup = findDuplicate(kind, all, data);
    if (dup && !(dup.error === 'duplicate_hex' && b.force === true)) return json(dup, 409);
    const id = newKey(kind === 'size' ? sizeId(data.group, data.label.fr) : slugify((data.name as L10n).fr) || slugify((data.name as L10n).en), all);
    await put(db, kind, id, data, b.active !== false).run();
    await log('created', id, undefined, data);
    return json({ ok: true, item: { ...data, id, active: b.active !== false, builtin: false } }, 201);
  }
  const cur = seg ? all.find(x => x.id === seg) : null;
  if (!cur) return json({ error: 'not_found' }, 404);
  if (method === 'PUT') {
    const b = await body();
    if (typeof b?.favorite === 'boolean' && Object.keys(b).length === 1) {
      await db.prepare('INSERT INTO catalog_library_usage (kind, id, favorite) VALUES (?,?,?) ON CONFLICT(kind, id) DO UPDATE SET favorite = excluded.favorite').bind(kind, cur.id, b.favorite ? 1 : 0).run();
      return json({ ok: true, item: { ...cur, favorite: b.favorite } });
    }
    const data = validate(kind, b, cur); if (typeof data === 'string') return json({ error: data }, 400);
    const active = typeof b.active === 'boolean' ? b.active : cur.active;
    const dup = b.name || b.label || b.hex ? findDuplicate(kind, all, data, cur.id) : null;
    if (dup && !(dup.error === 'duplicate_hex' && b.force === true)) return json(dup, 409);
    await put(db, kind, cur.id, data, active).run();
    await log('updated', cur.id, validate(kind, {}, cur), { ...data, active });
    return json({ ok: true, item: { ...cur, ...data, active } });
  }
  if (method === 'DELETE') {
    if (cur.builtin) return json({ error: 'builtin' }, 409);
    const n = await usedBy(db, kind, cur.id); if (n) return json({ error: 'in_use', products: n }, 409);
    await db.batch([db.prepare('DELETE FROM catalog_library WHERE kind = ? AND id = ?').bind(kind, cur.id), db.prepare('DELETE FROM catalog_library_usage WHERE kind = ? AND id = ?').bind(kind, cur.id)]);
    await log('deleted', cur.id, cur);
    return json({ ok: true });
  }
  return json({ error: 'not_found' }, 404);
}
const s3 = (b: any) => `${b.group}:${b.min}-${b.max}/${b.step}`;
