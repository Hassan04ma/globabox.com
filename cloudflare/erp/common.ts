/** Shared helpers for the ERP modules (shipping, finance, inventory, CRM). */
import type { Principal } from '../staff';

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export const clean = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '';
export const money = (v: unknown, max = 10_000_000): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n * 100) / 100 : NaN;
};
export const isoDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
export const readJson = async (r: Request): Promise<any> => { try { return await r.json(); } catch { return null; } };
export const newId = (prefix: string) => `${prefix}_${crypto.randomUUID()}`;
export const nowIso = () => new Date().toISOString();
export const csv = (rows: Array<Array<unknown>>) => '\uFEFF' + rows.map(r => r.map(c => {
  const s = c === null || c === undefined ? '' : String(c);
  // Neutralise spreadsheet formulas (CSV injection) and quote every cell.
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return '"' + safe.replace(/"/g, '""') + '"';
}).join(';')).join('\r\n');
export const csvResponse = (name: string, rows: Array<Array<unknown>>) => new Response(csv(rows), {
  headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' },
});

/** Runs CREATE TABLE / INDEX statements once per isolate, in a single D1 round trip. */
export function once(statements: string[]) {
  let ready: Promise<void> | null = null;
  return (db: D1Database) => ready ??= (async () => { await db.batch(statements.map(s => db.prepare(s))); })().catch(e => { ready = null; throw e; });
}

/** Parses a semicolon/comma CSV (first line = headers) into objects with lower-case keys. */
export function parseCsv(text: string, maxRows = 5000): Array<Record<string, string>> {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
  const split = (line: string) => {
    const out: string[] = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === sep) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur); return out.map(x => x.trim());
  };
  const head = split(lines[0]).map(h => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  return lines.slice(1, maxRows + 1).map(l => { const cells = split(l); return Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ''])); });
}

export type Who = Pick<Principal, 'id' | 'username'>;
