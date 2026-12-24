import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import type { Language, Product } from '../types';
import { countFilters, emptyFilters, facetsOf, type CatalogFilterState, type Facet } from '../variants/filters';
import { Swatch } from './variants/ColorSwatches';

type Sort = 'newest' | 'price_low_high' | 'price_high_low';
interface Props {
  language: Language; products: Product[]; count: number;
  filters: CatalogFilterState; onChange: (f: CatalogFilterState) => void;
  minPrice: number | ''; maxPrice: number | ''; onPrice: (min: number | '', max: number | '') => void;
  sort: Sort; onSort: (s: Sort) => void;
  categories: Array<{ id: string; label: string }>; category: string; onCategory: (id: string) => void;
}
const toggle = (list: string[], id: string) => list.includes(id) ? list.filter(x => x !== id) : [...list, id];

/** Filtres de la boutique : bouton + panneau latéral (plein écran sur téléphone), puces actives et tri. */
export default function CatalogFilters({ language, products, count, filters: f, onChange, minPrice, maxPrice, onPrice, sort, onSort, categories, category, onCategory }: Props) {
  const [open, setOpen] = useState(false);
  const facets = useMemo(() => facetsOf(products), [products]);
  const t = {
    fr: { filter: 'Filtrer', color: 'Couleur', size: 'Taille', shoe: 'Pointure', price: 'Prix (DH)', category: 'Catégorie', all: 'Toutes', stock: 'En stock uniquement', promo: 'En promotion', isNew: 'Nouveautés', show: `Voir ${count} produit${count > 1 ? 's' : ''}`, clear: 'Effacer', close: 'Fermer', min: 'Min', max: 'Max', more: 'Autres critères', sort: 'Trier', newest: 'Plus récents', low: 'Prix croissant', high: 'Prix décroissant' },
    ar: { filter: 'تصفية', color: 'اللون', size: 'المقاس', shoe: 'مقاس الحذاء', price: 'الثمن (درهم)', category: 'القسم', all: 'الكل', stock: 'المتوفر فقط', promo: 'عروض', isNew: 'جديد', show: `عرض ${count} منتج`, clear: 'مسح', close: 'إغلاق', min: 'الأدنى', max: 'الأقصى', more: 'خيارات أخرى', sort: 'ترتيب', newest: 'الأحدث', low: 'الثمن: من الأقل', high: 'الثمن: من الأعلى' },
    en: { filter: 'Filter', color: 'Colour', size: 'Size', shoe: 'Shoe size', price: 'Price (DH)', category: 'Category', all: 'All', stock: 'In stock only', promo: 'On sale', isNew: 'New in', show: `View ${count} product${count === 1 ? '' : 's'}`, clear: 'Clear', close: 'Close', min: 'Min', max: 'Max', more: 'More', sort: 'Sort', newest: 'Newest', low: 'Price: low to high', high: 'Price: high to low' },
  }[language];
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc); const before = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = before; };
  }, [open]);
  const n = countFilters(f) + Number(minPrice !== '' || maxPrice !== '');
  const clear = () => { onChange(emptyFilters()); onPrice('', ''); };
  const text = (x: Facet) => x.label[language] || x.label.fr;
  const chips: Array<{ key: string; label: string; off: () => void }> = [
    ...f.colors.map(id => ({ key: 'c' + id, label: facets.colors.find(x => x.id === id) ? text(facets.colors.find(x => x.id === id)!) : id, off: () => onChange({ ...f, colors: toggle(f.colors, id) }) })),
    ...f.sizes.map(id => ({ key: 's' + id, label: id, off: () => onChange({ ...f, sizes: toggle(f.sizes, id) }) })),
    ...f.shoes.map(id => ({ key: 'p' + id, label: id, off: () => onChange({ ...f, shoes: toggle(f.shoes, id) }) })),
    ...Object.entries(f.attrs).flatMap(([attr, list]) => list.map(id => { const v = facets.attrs.find(a => a.attr === attr)?.values.find(x => x.id === id); return { key: attr + id, label: v ? text(v) : id, off: () => onChange({ ...f, attrs: { ...f.attrs, [attr]: toggle(list, id) } }) }; })),
    ...(['available', 'promo', 'isNew'] as const).filter(k => f[k]).map(k => ({ key: k, label: { available: t.stock, promo: t.promo, isNew: t.isNew }[k], off: () => onChange({ ...f, [k]: false }) })),
    ...(minPrice !== '' || maxPrice !== '' ? [{ key: 'price', label: `${minPrice || 0} – ${maxPrice || '∞'} DH`, off: () => onPrice('', '') }] : []),
  ];
  const Group = ({ title, children }: { title: string; children: ReactNode }) => <fieldset className="border-b border-[#efe8de] py-5"><legend className="float-start mb-3 w-full text-[11px] font-semibold uppercase tracking-[.18em] text-[#6b5a4c]">{title}</legend><div className="clear-both">{children}</div></fieldset>;
  const pill = (on: boolean) => 'min-h-10 border px-3 text-[12px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#B89455] ' + (on ? 'border-[#59483B] bg-[#59483B] font-semibold text-white' : 'border-[#e2d9cc] bg-white text-[#59483B] hover:border-[#59483B]');
  const pills = (list: Facet[], on: string[], set: (v: string[]) => void) => <div className="flex flex-wrap gap-2">{list.map(x => <button key={x.id} type="button" aria-pressed={on.includes(x.id)} onClick={() => set(toggle(on, x.id))} className={pill(on.includes(x.id))}>{text(x)} <span className="opacity-60">({x.count})</span></button>)}</div>;
  const field = 'min-h-11 w-full border border-[#e2d9cc] bg-white px-3 text-[13px] text-[#59483B] outline-none focus:border-[#59483B]';

  return <div className="mb-5">
    <div className="flex items-center justify-between gap-3 border-y border-[#efe8de] py-2">
      <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className="inline-flex min-h-11 items-center gap-2 px-1 text-[12px] font-semibold uppercase tracking-[.14em] text-[#59483B] hover:text-[#8f6f3c]">
        <SlidersHorizontal size={16} strokeWidth={1.7} />{t.filter}{n > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#59483B] px-1.5 text-[11px] text-white">{n}</span>}
      </button>
      <label className="flex items-center gap-2 text-[12px] text-[#6b5a4c]"><span className="hidden sm:inline">{t.sort}</span>
        <select value={sort} aria-label={t.sort} onChange={e => onSort(e.target.value as Sort)} className="min-h-11 bg-transparent text-[12px] font-semibold text-[#59483B] outline-none focus-visible:underline">
          <option value="newest">{t.newest}</option><option value="price_low_high">{t.low}</option><option value="price_high_low">{t.high}</option>
        </select>
      </label>
    </div>
    {chips.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2">
      {chips.map(c => <button key={c.key} type="button" onClick={c.off} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#F7F3ED] px-3 text-[12px] font-medium text-[#59483B] hover:bg-[#efe8de]">{c.label}<X size={13} /></button>)}
      <button type="button" onClick={clear} className="min-h-9 px-2 text-[12px] font-semibold text-[#8f6f3c] underline underline-offset-4">{t.clear}</button>
    </div>}

    {open && <div className="fixed inset-0 z-[90] flex justify-end bg-[#2b221b]/50" onClick={() => setOpen(false)}>
      <div role="dialog" aria-modal="true" aria-label={t.filter} dir={language === 'ar' ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()} className="flex h-full w-full flex-col bg-white sm:max-w-[420px]">
        <header className="flex items-center justify-between border-b border-[#efe8de] px-5 py-3">
          <h2 className="text-[13px] font-semibold uppercase tracking-[.18em] text-[#59483B]">{t.filter}</h2>
          <button type="button" autoFocus onClick={() => setOpen(false)} aria-label={t.close} className="flex h-11 w-11 items-center justify-center rounded-full text-[#59483B] hover:bg-[#F7F3ED]"><X size={20} strokeWidth={1.6} /></button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5">
          {facets.colors.length > 0 && Group({ title: t.color, children: <div className="grid grid-cols-4 gap-y-3 sm:grid-cols-5">{facets.colors.map(c => <button key={c.id} type="button" aria-pressed={f.colors.includes(c.id)} onClick={() => onChange({ ...f, colors: toggle(f.colors, c.id) })}
            className="flex flex-col items-center gap-2 rounded-lg px-1 py-2 text-center text-[11px] leading-4 text-[#59483B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
            <Swatch value={c.id === 'motif' ? { kind: 'split', hex: ['#D0121B', '#F7D117', '#1F8A3B', '#1F5FBF'] } : { hex: [c.hex!], kind: c.id === 'metal' ? 'metal' : 'solid' }} selected={f.colors.includes(c.id)} />
            <span className={f.colors.includes(c.id) ? 'font-semibold' : ''}>{text(c)}</span></button>)}</div> })}
          {facets.sizes.length > 0 && Group({ title: t.size, children: pills(facets.sizes, f.sizes, sizes => onChange({ ...f, sizes })) })}
          {facets.shoes.length > 0 && Group({ title: t.shoe, children: pills(facets.shoes, f.shoes, shoes => onChange({ ...f, shoes })) })}
          {Group({ title: t.price, children: <div className="grid grid-cols-2 gap-3">
            <input type="number" min={0} inputMode="numeric" aria-label={t.min} placeholder={t.min} value={minPrice} onChange={e => onPrice(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)), maxPrice)} className={field} />
            <input type="number" min={0} inputMode="numeric" aria-label={t.max} placeholder={t.max} value={maxPrice} onChange={e => onPrice(minPrice, e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))} className={field} />
          </div> })}
          {Group({ title: t.category, children: <select aria-label={t.category} value={category} onChange={e => onCategory(e.target.value)} className={field}><option value="">{t.all}</option>{categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select> })}
          {facets.attrs.map(a => <div key={a.attr}>{Group({ title: a.name[language] || a.name.fr, children: pills(a.values, f.attrs[a.attr] || [], v => onChange({ ...f, attrs: { ...f.attrs, [a.attr]: v } })) })}</div>)}
          {Group({ title: t.more, children: <div className="space-y-1">{([['available', t.stock], ['promo', t.promo], ['isNew', t.isNew]] as const).map(([k, label]) => <label key={k} className="flex min-h-11 cursor-pointer items-center justify-between text-[13px] text-[#59483B]">{label}<input type="checkbox" checked={f[k]} onChange={e => onChange({ ...f, [k]: e.target.checked })} className="h-5 w-5 accent-[#59483B]" /></label>)}</div> })}
        </div>
        <footer className="grid grid-cols-[auto_1fr] gap-3 border-t border-[#efe8de] p-4">
          <button type="button" onClick={clear} className="min-h-12 border border-[#e2d9cc] px-5 text-[12px] font-semibold text-[#59483B] hover:border-[#59483B]">{t.clear}</button>
          <button type="button" onClick={() => setOpen(false)} className="min-h-12 bg-[#59483B] px-5 text-[12px] font-semibold uppercase tracking-[.12em] text-white hover:bg-[#B89455]">{t.show}</button>
        </footer>
      </div>
    </div>}
  </div>;
}
