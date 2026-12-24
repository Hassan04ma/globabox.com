/** Générateur de séries de tailles (min, max, intervalle) et de combinaisons W/L, partagé avec l'éditeur de produit. */
import { useState } from 'react';
import { Loader2, Wand2 } from 'lucide-react';
import { btnGhost, btnPrimary, Field, input, L, Notice, type Lang } from '../erp/kit';
import { SIZE_GROUPS, seriesSizes, sizeId } from '../../variants/sizeLibrary';
import type { LibrarySize } from '../../variants/types';
import { NumInput } from './Bits';
import { call, libraryError } from './library';

/** Familles dont les valeurs sont des nombres : une série y a un sens. */
const SERIES: Record<string, [number, number, number]> = { 'cloth-eu': [34, 46, 2], waist: [28, 38, 1], length: [30, 34, 2], 'shoes-eu': [36, 41, 1], 'shoes-us': [6, 11, 0.5], 'shoes-uk': [4, 10, 0.5], 'shoes-cm': [22, 28, 0.5], belts: [80, 120, 5], rings: [48, 62, 1], bracelets: [15, 20, 0.5], watches: [28, 44, 2], 'kids-cm': [62, 140, 6], volume: [30, 100, 10], 'weight-g': [50, 200, 50], 'weight-kg': [1, 5, 1] };
export const hasSeries = (group: string) => !!SERIES[group] || group === 'wl';

export default function SizeSeries({ lang, group, all, onReady, action }: { lang: Lang; group: string; all: LibrarySize[]; onReady: (sizes: LibrarySize[]) => void; action: string; key?: string }) {
  const start = SERIES[group] || [36, 41, 1];
  const [min, setMin] = useState<number | null>(start[0]), [max, setMax] = useState<number | null>(start[1]), [step, setStep] = useState<number | null>(start[2]);
  const [lMin, setLMin] = useState<number | null>(30), [lMax, setLMax] = useState<number | null>(34), [lStep, setLStep] = useState<number | null>(2);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const wl = group === 'wl', ok = (a: number | null, b: number | null, s: number | null) => a !== null && b !== null && s !== null && s > 0 && b >= a;
  let preview: LibrarySize[] = [];
  if (ok(min, max, step) && (!wl || ok(lMin, lMax, lStep))) preview = wl
    ? seriesSizes('waist', min!, max!, step!).flatMap((w, i) => seriesSizes('length', lMin!, lMax!, lStep!).map((l, j) => { const t = `${w.label.fr} ${l.label.fr}`; return { id: sizeId('wl', t), label: { fr: t, ar: t, en: t }, group: 'wl', order: i * 100 + j, active: true }; }))
    : seriesSizes(group, min!, max!, step!);
  const run = async () => {
    setBusy(true); setError('');
    try {
      const missing = preview.filter(p => !all.some(a => a.id === p.id));
      if (missing.length) {
        if (wl) await call('/api/admin/library/size/import', 'POST', { csv: ['fr;ar;en;famille;ordre', ...missing.map(m => `${m.label.fr};${m.label.fr};${m.label.fr};wl;${m.order}`)].join('\n') });
        else await call('/api/admin/library/size/generate', 'POST', { group, min, max, step });
      }
      onReady(preview);
    } catch (e) { setError(libraryError(lang, e)); } finally { setBusy(false); }
  };
  const row = (t: string, v: Array<[number | null, (n: number | null) => void, string]>) => <div className="grid grid-cols-3 gap-2">{v.map(([x, set, l]) => <Field key={l} label={l}><NumInput label={`${t} ${l}`} value={x} onChange={set} step={0.5} /></Field>)}</div>;
  const names: [string, string, string] = [L(lang, 'Minimum', 'الأدنى', 'Minimum'), L(lang, 'Maximum', 'الأقصى', 'Maximum'), L(lang, 'Intervalle', 'الفرق', 'Step')];
  return <div className="space-y-3 rounded-xl border border-dashed border-[#d9c9ad] bg-[#fbf8f3] p-3">
    <p className="flex items-center gap-1.5 text-xs font-black text-[#59483B]"><Wand2 size={14} />{L(lang, 'Générer une série', 'صاوب سلسلة', 'Generate a series')} — {SIZE_GROUPS.find(g => g.id === group)?.name[lang]}</p>
    {wl && <p className="text-xs font-bold text-[#7f6334]">W</p>}
    {row(wl ? 'W' : '', [[min, setMin, names[0]], [max, setMax, names[1]], [step, setStep, names[2]]])}
    {wl && <><p className="text-xs font-bold text-[#7f6334]">L</p>{row('L', [[lMin, setLMin, names[0]], [lMax, setLMax, names[1]], [lStep, setLStep, names[2]]])}</>}
    <p className="text-xs leading-6 text-[#59483B]" data-series-preview>{preview.length ? <><strong>{preview.length}</strong> : {preview.slice(0, 40).map(s => s.label[lang]).join(' · ')}{preview.length > 40 ? ' …' : ''}</> : L(lang, 'Vérifiez les valeurs : le maximum doit dépasser le minimum.', 'شوف القيم.', 'Check the values: maximum must exceed minimum.')}</p>
    {error && <Notice kind="error">{error}</Notice>}
    <button type="button" className={btnPrimary} disabled={busy || !preview.length || preview.length > 200} onClick={() => void run()}>{busy && <Loader2 size={14} className="animate-spin" />}{action}</button>
  </div>;
}

/** Création d'une taille libre dans une famille. */
export function NewSize({ lang, group, onCreated }: { lang: Lang; group: string; onCreated: (s: LibrarySize) => void }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const add = async () => { const v = text.trim(); if (!v) return; setBusy(true); setError(''); try { const r = await call('/api/admin/library/size', 'POST', { label: { fr: v }, group }); setText(''); onCreated(r.item); } catch (e) { setError(libraryError(lang, e)); } finally { setBusy(false); } };
  return <div><div className="flex items-end gap-2"><Field className="flex-1" label={L(lang, 'Ajouter une taille personnalisée', 'زيد مقاس خاص', 'Add a custom size')}><input value={text} maxLength={60} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void add(); } }} className={input} placeholder={L(lang, 'Ex. 40 × 30 cm', 'مثلا 40 × 30', 'E.g. 40 × 30 cm')} /></Field><button type="button" disabled={busy || !text.trim()} onClick={() => void add()} className={btnGhost}>{L(lang, 'Ajouter', 'زيد', 'Add')}</button></div>{error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}</div>;
}
