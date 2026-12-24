/** Petits éléments partagés par l'éditeur de produit et la section Attributs. */
import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { input, L, type Lang } from '../erp/kit';
import type { L10n } from '../../variants/types';

/** Nombre facultatif : champ vide = null (valeur héritée), jamais 0 par erreur. */
export function NumInput({ value, onChange, placeholder, disabled, label, step = 0.01, min = 0, className = '', id }: { value: number | null | undefined; onChange: (v: number | null) => void; placeholder?: string; disabled?: boolean; label: string; step?: number; min?: number; className?: string; id?: string }) {
  return <input id={id} type="number" inputMode="decimal" min={min} step={step} disabled={disabled} aria-label={label} placeholder={placeholder} value={value ?? ''}
    onChange={e => { const n = Number(e.target.value); onChange(e.target.value === '' || !Number.isFinite(n) ? null : n); }} className={`${input} ${className}`} />;
}

/** Nom en trois langues. L'arabe et l'anglais sont facultatifs : le français sert alors de secours. */
export function NameFields({ lang, value, onChange, required = true, title }: { lang: Lang; value: Partial<L10n>; onChange: (v: L10n) => void; required?: boolean; title?: string }) {
  const set = (k: keyof L10n, v: string) => onChange({ fr: value.fr || '', ar: value.ar || '', en: value.en || '', [k]: v } as L10n);
  const name = title || L(lang, 'Nom', 'السمية', 'Name');
  return <div className="grid gap-3 sm:grid-cols-3">
    {([['fr', L(lang, 'français', 'بالفرنسية', 'French')], ['ar', L(lang, 'arabe', 'بالعربية', 'Arabic')], ['en', L(lang, 'anglais', 'بالإنجليزية', 'English')]] as const).map(([k, t]) =>
      <label key={k} className="block text-xs font-bold text-[#59483B]">{name} ({t}){k === 'fr' && required ? ' *' : ''}
        <input dir={k === 'ar' ? 'rtl' : 'ltr'} maxLength={80} value={value[k] || ''} onChange={e => set(k, e.target.value)} className={input} /></label>)}
  </div>;
}

export function Modal({ title, onClose, children, lang, wide = false, busy = false }: { title: string; onClose: () => void; children: ReactNode; lang: Lang; wide?: boolean; busy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), close = useRef(onClose); close.current = () => { if (!busy) onClose(); };
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close.current(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      const all = [...ref.current.querySelectorAll<HTMLElement>('button,input,select,textarea,a[href],[tabindex="0"]')].filter(x => !x.hasAttribute('disabled') && x.offsetParent);
      const first = all[0], last = all[all.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last?.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('keydown', key, true); before?.focus?.(); };
  }, []);
  return <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="fixed inset-0 z-[90] flex items-end justify-center bg-[#2b221b]/45 sm:items-center sm:p-4" onMouseDown={e => { if (e.target === e.currentTarget) close.current(); }}>
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`flex max-h-[94dvh] w-full flex-col rounded-t-2xl bg-white shadow-2xl outline-none sm:rounded-2xl ${wide ? 'sm:max-w-5xl' : 'sm:max-w-2xl'}`}>
      <header className="flex items-center justify-between gap-3 border-b border-[#e8dfd1] px-5 py-3"><h3 className="text-base font-black text-[#59483B]">{title}</h3>
        <button type="button" disabled={busy} onClick={() => close.current()} aria-label={L(lang, 'Fermer', 'سد', 'Close')} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#59483B] hover:bg-[#F7F3ED] disabled:opacity-40"><X size={18} /></button></header>
      <div className="min-h-0 overflow-y-auto p-5">{children}</div>
    </div>
  </div>;
}
