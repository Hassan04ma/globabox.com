import type { MouseEvent } from 'react';
import type { Language } from '../types';
import type { Target } from '../navigation';

/** Laisse le navigateur gérer un clic avec Ctrl, Cmd ou la molette (nouvel onglet). */
export const plainClick = (e: MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);

export default function Breadcrumbs({ language, items, current, onNavigate }: { language: Language; items: Array<{ label: string; href: string; target: Target }>; current?: string; onNavigate: (t: Target) => void }) {
  return <nav aria-label={language === 'ar' ? 'مسار التنقل' : language === 'en' ? 'Breadcrumb' : 'Fil d’Ariane'} className="text-[12px] text-[#7d6c5e]">
    <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">{items.map((c, i) => {
      const last = i === items.length - 1 && !current;
      return <li key={c.href + i} className="flex items-center gap-1.5">{i > 0 && <span aria-hidden="true">/</span>}{last ? <span aria-current="page" className="font-semibold text-[#59483B]">{c.label}</span>
        : <a href={c.href} onClick={e => { if (plainClick(e)) { e.preventDefault(); onNavigate(c.target); } }} className="hover:text-[#8f6f3c] hover:underline">{c.label}</a>}</li>;
    })}{/* Le nom du produit est déjà le titre juste en dessous. */}{current && <li className="sr-only"><span aria-current="page">{current}</span></li>}</ol>
  </nav>;
}
