/** Logique de l'éditeur de variantes (sans interface) : axes, combinaisons, duplication, CSV. Testée dans tests/variantsEditor.test.ts. */
import { combinations, comboKey, makeSku } from './model';
import { COLOR_ATTR, normName, type AdminVariant, type Axis, type AxisValue, type L10n, type FieldType, type VariantConfig } from './types';

/** Ligne en cours d'édition. `stockBefore` = stock lu à l'ouverture : seul l'écart est envoyé au serveur. */
export type Row = AdminVariant & { stockBefore: number };
export const keyOf = (r: { options: Record<string, string> }) => comboKey(r.options);
export const blankRow = (options: Record<string, string>, position: number): Row => ({ id: '', sku: '', options, price: null, compareAt: null, promoPrice: null, promoStart: null, promoEnd: null, cost: null, stock: 0, stockBefore: 0, lowStock: 2, images: [], videos: [], forceOut: false, active: true, isDefault: false, position });
export const labelOf = (cfg: VariantConfig, options: Record<string, string>, lang: keyof L10n = 'fr') => cfg.axes.flatMap(a => { const v = a.values.find(x => x.id === options[a.attr]); return v ? [v.label[lang] || v.label.fr] : []; }).join(' / ');
export interface State { cfg: VariantConfig; rows: Row[] }

const dedupe = (rows: Row[]) => { const seen = new Set<string>(); return rows.filter(r => { const k = keyOf(r); return seen.has(k) ? false : (seen.add(k), true); }); };
/** Ajoute des valeurs à un axe. Un nouvel axe s'applique aux variantes existantes avec sa première valeur. */
export function addValues({ cfg, rows }: State, attr: string, name: L10n, type: FieldType, values: AxisValue[]): State {
  const axis = cfg.axes.find(a => a.attr === attr), fresh = values.filter((v, i) => !axis?.values.some(x => x.id === v.id) && values.findIndex(x => x.id === v.id) === i);
  if (!fresh.length) return { cfg, rows };
  const axes: Axis[] = axis ? cfg.axes.map(a => a === axis ? { ...a, values: [...a.values, ...fresh] } : a) : attr === COLOR_ATTR ? [{ attr, name, type, values: fresh }, ...cfg.axes] : [...cfg.axes, { attr, name, type, values: fresh }];
  const colors = attr === COLOR_ATTR ? [...cfg.colors, ...fresh.filter(v => !cfg.colors.some(c => c.id === v.id)).map(v => ({ id: v.id, images: [], videos: [] }))] : cfg.colors;
  return { cfg: { ...cfg, axes, colors }, rows: axis ? rows : rows.map(r => ({ ...r, options: { ...r.options, [attr]: fresh[0].id } })) };
}
/** Retire une valeur et les variantes qui l'utilisent. Le dernier élément retire l'axe : les autres options sont gardées. */
export function removeValue({ cfg, rows }: State, attr: string, id: string): State {
  const axis = cfg.axes.find(a => a.attr === attr); if (!axis) return { cfg, rows };
  const colors = attr === COLOR_ATTR ? cfg.colors.filter(c => c.id !== id) : cfg.colors;
  if (axis.values.length > 1) return { cfg: { ...cfg, colors, axes: cfg.axes.map(a => a === axis ? { ...a, values: a.values.filter(v => v.id !== id) } : a) }, rows: rows.filter(r => r.options[attr] !== id) };
  const left = cfg.axes.filter(a => a !== axis);
  return { cfg: { ...cfg, colors, axes: left }, rows: left.length ? dedupe(rows.map(r => { const { [attr]: _x, ...options } = r.options; return { ...r, options }; })) : [] };
}
export const moveItem = <T,>(list: T[], from: number, to: number): T[] => { if (to < 0 || to >= list.length || from === to) return list; const n = [...list], [x] = n.splice(from, 1); n.splice(to, 0, x); return n; };
/** Combinaisons possibles qui n'existent pas encore : l'administrateur coche celles qui sont réellement vendues. */
export const pending = ({ cfg, rows }: State) => { const have = new Set(rows.map(keyOf)); return combinations(cfg.axes).filter(o => !have.has(comboKey(o))); };
/** Nombre de combinaisons, calculé sans les construire (évite de bloquer le navigateur sur un très grand choix). */
export const comboCount = (cfg: VariantConfig) => cfg.axes.length ? cfg.axes.reduce((n, a) => n * a.values.length, 1) : 0;
export const addRows = (rows: Row[], options: Record<string, string>[]): Row[] => { const next = dedupe([...rows, ...options.map((o, i) => blankRow(o, rows.length + i))]); return next.length && !next.some(r => r.isDefault) ? next.map((r, i) => i ? r : { ...r, isDefault: true }) : next; };

export function fillSkus(cfg: VariantConfig, rows: Row[], keys: Set<string>, base: string, replace: boolean): Row[] {
  const taken = new Set(rows.filter(r => r.sku && !(replace && keys.has(keyOf(r)))).map(r => r.sku.toUpperCase()));
  return rows.map(r => keys.has(keyOf(r)) && (replace || !r.sku) ? { ...r, sku: makeSku(base, cfg.axes, r.options, taken) } : r);
}
/** Copie prix, promotion, dimensions et photos propres vers une autre combinaison. Stock, SKU et code-barres restent uniques. */
export function duplicateRow(state: State, from: Row, options: Record<string, string>): State | null {
  if (state.rows.some(r => keyOf(r) === comboKey(options))) return null;
  return { cfg: state.cfg, rows: [...state.rows, { ...from, id: '', sku: '', barcode: undefined, options, stock: 0, stockBefore: 0, reserved: 0, isDefault: false, position: state.rows.length }] };
}

const COLS = ['sku', 'code_barres', 'prix', 'ancien_prix', 'prix_promo', 'debut_promo', 'fin_promo', 'prix_achat', 'stock', 'seuil_alerte', 'active', 'principale'] as const;
const quote = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return `"${(/^[=+\-@\t]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
export function rowsToCsv(cfg: VariantConfig, rows: Row[], withCost: boolean): string {
  const cols = COLS.filter(c => withCost || c !== 'prix_achat');
  const cell = (r: Row, c: string) => ({ sku: r.sku, code_barres: r.barcode, prix: r.price, ancien_prix: r.compareAt, prix_promo: r.promoPrice, debut_promo: r.promoStart, fin_promo: r.promoEnd, prix_achat: r.cost, stock: r.stock, seuil_alerte: r.lowStock, active: r.active ? 'oui' : 'non', principale: r.isDefault ? 'oui' : 'non' } as Record<string, unknown>)[c];
  return '\uFEFF' + [[...cfg.axes.map(a => a.name.fr), ...cols].map(quote).join(';'), ...rows.map(r => [...cfg.axes.map(a => a.values.find(v => v.id === r.options[a.attr])?.label.fr), ...cols.map(c => cell(r, c))].map(quote).join(';'))].join('\r\n');
}
function parse(text: string): string[][] {
  const s = text.replace(/^\uFEFF/, ''), first = s.split(/\r?\n/, 1)[0], sep = first.split(';').length >= first.split(',').length ? ';' : ',', out: string[][] = [[]]; let cur = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === sep) { out[out.length - 1].push(cur); cur = ''; } else if (c === '\n') { out[out.length - 1].push(cur); cur = ''; out.push([]); } else if (c !== '\r') cur += c;
  }
  out[out.length - 1].push(cur);
  return out.filter(r => r.some(x => x.trim()));
}
export interface CsvResult { rows: Row[]; updated: number; created: number; errors: Array<{ line: number; code: 'unknown_value' | 'invalid_number' | 'invalid_date' | 'duplicate_line'; detail: string }> }
/** Une ligne correspond à une combinaison. Colonne absente ou cellule vide de stock : valeur conservée. Aucune valeur inconnue n'est créée. */
export function csvToRows(cfg: VariantConfig, rows: Row[], text: string, allow: { stock: boolean; cost: boolean }): CsvResult {
  const table = parse(text), head = (table.shift() || []).map(h => normName(h).replace(/ /g, '_')), out: CsvResult = { rows: [...rows], updated: 0, created: 0, errors: [] }, seen = new Set<string>();
  table.forEach((cells, n) => {
    const line = n + 2, has = (c: string) => head.includes(c), get = (c: string) => { const i = head.indexOf(c); return i < 0 ? undefined : (cells[i] || '').trim().replace(/^'(?=[=+\-@])/, ''); };
    const options: Record<string, string> = {};
    for (const a of cfg.axes) { const t = get(normName(a.name.fr).replace(/ /g, '_')) ?? '', v = a.values.find(x => [x.label.fr, x.label.ar, x.label.en].some(l => normName(l) === normName(t))); if (!v) { out.errors.push({ line, code: 'unknown_value', detail: `${a.name.fr} : ${t || '—'}` }); return; } options[a.attr] = v.id; }
    const key = comboKey(options); if (seen.has(key)) { out.errors.push({ line, code: 'duplicate_line', detail: labelOf(cfg, options) }); return; }
    const patch: Partial<Row> = {}; let bad = '';
    const num = (c: string, set: (v: number | null) => void, whole = false) => { if (!has(c)) return; const t = get(c)!.replace(/\s/g, '').replace(',', '.'); if (!t) return set(null); const v = Number(t); if (!Number.isFinite(v) || v < 0 || (whole && !Number.isInteger(v))) bad = `${c} : ${t}`; else set(v); };
    num('prix', v => { patch.price = v || null; }); num('ancien_prix', v => { patch.compareAt = v; }); num('prix_promo', v => { patch.promoPrice = v || null; });
    if (allow.cost) num('prix_achat', v => { patch.cost = v; });
    if (allow.stock) num('stock', v => { if (v !== null) patch.stock = v; }, true);
    num('seuil_alerte', v => { if (v !== null) patch.lowStock = v; }, true);
    if (bad) { out.errors.push({ line, code: 'invalid_number', detail: bad }); return; }
    for (const [c, k] of [['debut_promo', 'promoStart'], ['fin_promo', 'promoEnd']] as const) if (has(c)) { const t = get(c)!, d = Date.parse(t); if (t && !Number.isFinite(d)) { out.errors.push({ line, code: 'invalid_date', detail: `${c} : ${t}` }); return; } patch[k] = t ? new Date(d).toISOString() : null; }
    if (has('sku')) patch.sku = get('sku'); if (has('code_barres')) patch.barcode = get('code_barres') || undefined;
    if (has('active')) patch.active = !/^(non|no|0|false)$/i.test(get('active')!);
    seen.add(key);
    const i = out.rows.findIndex(r => keyOf(r) === key);
    if (i >= 0) { out.rows[i] = { ...out.rows[i], ...patch }; out.updated++; } else { out.rows.push({ ...blankRow(options, out.rows.length), ...patch }); out.created++; }
    if (/^(oui|yes|1|true)$/i.test(get('principale') || '')) out.rows = out.rows.map(r => ({ ...r, isDefault: keyOf(r) === key }));
  });
  if (out.rows.length && !out.rows.some(r => r.isDefault)) out.rows[0] = { ...out.rows[0], isDefault: true };
  return out;
}
/** Une vente a eu lieu pendant l'édition : l'écart voulu est reporté sur le stock actuel. */
export const rebaseStock = (rows: Row[], fresh: AdminVariant[]): Row[] => rows.map(r => { const f = fresh.find(x => x.id === r.id); return f ? { ...r, stockBefore: f.stock, stock: Math.max(0, f.stock + r.stock - r.stockBefore), reserved: f.reserved } : r; });
