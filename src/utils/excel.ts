/**
 * Admin-only Excel helpers.
 *
 * Replaces the unmaintained npm `xlsx` (SheetJS 0.18.5, known prototype
 * pollution / ReDoS advisories, no npm fix). The libraries are imported on
 * demand so they never load for storefront customers.
 */
type CellText = string | number | boolean;

export async function downloadXlsx(
  headers: string[],
  rows: Array<Record<string, CellText | null | undefined>>,
  sheetName: string,
  fileName: string
): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const data = [
    headers.map(h => ({ value: h, fontWeight: 'bold' as const })),
    ...rows.map(row => headers.map(h => {
      const v = row[h];
      if (v === null || v === undefined || v === '') return null;
      if (typeof v === 'number') return { value: v, type: Number };
      if (typeof v === 'boolean') return { value: v ? 'TRUE' : 'FALSE', type: String };
      return { value: String(v), type: String };
    }))
  ];
  await writeXlsxFile(data as any, {
    sheet: sheetName.slice(0, 31),
    columns: headers.map(h => ({ width: Math.min(38, Math.max(14, h.length + 3)) }))
  } as any).toFile(fileName);
}

/**
 * Reads the first sheet of an .xlsx file as objects keyed by the header row.
 * Every value is returned as trimmed text, like the previous importer.
 */
export async function readXlsxObjects(file: File, maxRows = 500): Promise<Array<Record<string, string>>> {
  const { readSheet } = await import('read-excel-file/browser');
  const sheet = await readSheet(file) as unknown as unknown[][];
  if (!Array.isArray(sheet) || !sheet.length) return [];
  const headers = (sheet[0] || []).map(cell => String(cell ?? '').trim());
  const out: Array<Record<string, string>> = [];
  for (const row of sheet.slice(1, maxRows + 2)) {
    if (!Array.isArray(row) || row.every(cell => cell === null || String(cell).trim() === '')) continue;
    const record: Record<string, string> = Object.create(null);
    headers.forEach((header, i) => {
      // Ignore empty or prototype-polluting header names.
      if (!header || header === '__proto__' || header === 'constructor' || header === 'prototype') return;
      const cell = row[i];
      record[header] = cell === null || cell === undefined
        ? ''
        : cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell).trim();
    });
    out.push(record);
  }
  return out;
}
