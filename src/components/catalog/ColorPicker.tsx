/** Recherche et choix de couleurs dans la bibliothèque : familles, favoris, récents, création rapide. */
import { useMemo, useState } from 'react';
import { Check, Plus, Search, Star } from 'lucide-react';
import { btnGhost, input, L, type Lang } from '../erp/kit';
import { Swatch } from '../variants/ColorSwatches';
import { COLOR_FAMILIES } from '../../variants/families';
import type { LibraryColor } from '../../variants/types';
import { call, matches } from './library';

export const recentFirst = (a: { usedAt?: string | null }, b: { usedAt?: string | null }) => String(b.usedAt || '').localeCompare(String(a.usedAt || ''));
export default function ColorPicker({ lang, items, selected, onToggle, onCreate, onFavorite }: { lang: Lang; items: LibraryColor[]; selected: Set<string>; onToggle: (c: LibraryColor) => void; onCreate?: (name: string) => void; onFavorite?: (c: LibraryColor) => void }) {
  const [q, setQ] = useState(''), [family, setFamily] = useState('');
  const active = useMemo(() => items.filter(c => c.active), [items]);
  const list = useMemo(() => (family === 'fav' ? active.filter(c => c.favorite) : family === 'recent' ? active.filter(c => c.usedAt).sort(recentFirst).slice(0, 40) : active.filter(c => !family || c.family === family)).filter(c => matches(q, c.name.fr, c.name.ar, c.name.en, c.hex.join(' '))), [active, family, q]);
  const chip = (id: string, text: string, hex?: string) => <button key={id} type="button" aria-pressed={family === id} onClick={() => setFamily(family === id ? '' : id)} className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold ${family === id ? 'border-[#59483B] bg-[#59483B] text-white' : 'border-[#e8dfd1] bg-white text-[#59483B]'}`}>{hex && <span className="h-3 w-3 rounded-full border border-black/10" style={{ background: hex }} />}{text}</button>;
  return <div className="space-y-3">
    <div className="relative"><Search size={15} className="absolute start-3 top-4 text-slate-400" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={L(lang, 'Rechercher parmi toutes les couleurs : bordeaux, camel, #5E1224…', 'قلب ف جميع الألوان…', 'Search all colours: burgundy, camel, #5E1224…')} aria-label={L(lang, 'Rechercher une couleur', 'قلب على لون', 'Search a colour')} className={`${input} ps-9`} /></div>
    <div className="flex gap-1.5 overflow-x-auto pb-1">{chip('fav', L(lang, 'Favoris', 'المفضلة', 'Favourites'))}{chip('recent', L(lang, 'Récents', 'الأخيرة', 'Recent'))}{COLOR_FAMILIES.map(f => chip(f.id, f[lang], f.hex))}</div>
    <div className="grid max-h-72 grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-[#e8dfd1] bg-[#fbf8f3] p-2 sm:grid-cols-3 lg:grid-cols-4">
      {list.map(c => { const on = selected.has(c.id); return <div key={c.id} className={`flex items-center rounded-lg border bg-white ${on ? 'border-[#59483B]' : 'border-transparent'}`}>
        <button type="button" aria-pressed={on} onClick={() => onToggle(c)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-2 text-start"><Swatch value={c} size={26} /><span className="min-w-0 flex-1 truncate text-xs font-semibold text-[#59483B]">{c.name[lang] || c.name.fr}</span>{on && <Check size={14} className="shrink-0 text-[#59483B]" />}</button>
        {onFavorite && <button type="button" onClick={() => onFavorite(c)} aria-pressed={!!c.favorite} aria-label={`${L(lang, 'Favori', 'مفضل', 'Favourite')} ${c.name.fr}`} className="flex h-11 w-8 items-center justify-center"><Star size={14} className={c.favorite ? 'fill-[#B89455] text-[#B89455]' : 'text-slate-300'} /></button>}</div>; })}
      {!list.length && <p className="col-span-full p-4 text-center text-xs text-slate-500">{L(lang, 'Aucune couleur ne correspond.', 'ما كاين حتى لون.', 'No matching colour.')}</p>}
    </div>
    {onCreate && <button type="button" onClick={() => onCreate(q)} className={btnGhost}><Plus size={14} />{q && !list.length ? `${L(lang, 'Créer', 'صاوب', 'Create')} « ${q} »` : L(lang, 'Créer une couleur personnalisée', 'صاوب لون خاص', 'Create a custom colour')}</button>}
  </div>;
}
export const toggleFavorite = async (c: LibraryColor, upsert: (c: LibraryColor) => void) => { upsert({ ...c, favorite: !c.favorite }); try { await call(`/api/admin/library/color/${c.id}`, 'PUT', { favorite: !c.favorite }); } catch { upsert(c); } };
