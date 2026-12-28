import { useRef, type CSSProperties, type KeyboardEvent } from 'react';
import type { AxisValue } from '../../variants/types';
import { isLight, swatchStyle } from '../../variants/swatch';

type Lang = 'fr' | 'ar' | 'en';
/** Pastille seule : vraie teinte, bordure discrète si claire, double anneau si choisie, barrée si épuisée. */
export function Swatch({ value, size = 34, selected = false, out = false }: { value: Pick<AxisValue, 'hex' | 'kind' | 'image'>; /** Nombre de pixels, ou longueur CSS (var(--gb-swatch)). */ size?: number | string; selected?: boolean; out?: boolean }) {
  const light = !value.image && isLight(value.hex);
  const shadow = [`inset 0 0 0 1px ${light ? 'rgba(89,72,59,.38)' : 'rgba(43,34,27,.14)'}`, ...(selected ? ['0 0 0 2px #fff', '0 0 0 4px #59483B'] : [])].join(', ');
  return <span aria-hidden="true" className="relative inline-block shrink-0 overflow-visible rounded-full transition-shadow duration-200" style={{ width: size, height: size, ...(swatchStyle(value) as CSSProperties), boxShadow: shadow, opacity: out ? .55 : 1 }}>
    {out && <span className="absolute inset-0 rounded-full" style={{ background: 'linear-gradient(to top right, transparent calc(50% - 1.6px), #fff calc(50% - 1.6px), #fff calc(50% - .8px), #59483B calc(50% - .8px), #59483B calc(50% + .8px), #fff calc(50% + .8px), #fff calc(50% + 1.6px), transparent calc(50% + 1.6px))' }} />}
  </span>;
}

/** Flèches du clavier dans un groupe de choix (sens inversé en arabe). */
export function useRovingKeys(ids: string[], current: string | undefined, onSelect: (id: string) => void, rtl: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
    const i = Math.max(0, ids.indexOf(current || ''));
    const next = step ? (i + step + ids.length) % ids.length : e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault(); onSelect(ids[next]);
    ref.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(ids[next])}"]`)?.focus();
  };
  return { ref, onKeyDown };
}

/** Sélecteur de couleur accessible : zone tactile de 44 px, navigation clavier, nom de la couleur affiché. */
export default function ColorSwatches({ values, value, onSelect, state, label, language, onPreload }: {
  key?: string; values: AxisValue[]; value?: string; onSelect: (id: string) => void; state: (id: string) => 'ok' | 'out' | 'none'; label: string; language: Lang; onPreload?: (id: string) => void;
}) {
  const roving = useRovingKeys(values.map(v => v.id), value, onSelect, language === 'ar');
  const current = values.find(v => v.id === value);
  const soldOut = { fr: 'épuisé', ar: 'نفد المخزون', en: 'sold out' }[language];
  return <div>
    <p className="mb-2 text-[11px] uppercase tracking-[.18em] text-[#6b5a4c]">{label} : <span className="font-semibold text-[#59483B]" aria-live="polite">{current?.label[language] || current?.label.fr || '—'}{current && state(current.id) !== 'ok' ? ` (${soldOut})` : ''}</span></p>
    <div ref={roving.ref} onKeyDown={roving.onKeyDown} role="radiogroup" aria-label={label} className="-ms-1 flex flex-wrap gap-1">
      {values.map((v, i) => {
        const active = v.id === value, out = state(v.id) !== 'ok', name = v.label[language] || v.label.fr;
        return <button key={v.id} type="button" role="radio" data-value={v.id} aria-checked={active} tabIndex={active || (!current && i === 0) ? 0 : -1} aria-label={out ? `${name} (${soldOut})` : name} title={name}
          onClick={() => onSelect(v.id)} onPointerEnter={() => onPreload?.(v.id)} onFocus={() => onPreload?.(v.id)}
          className="flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-200 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#B89455] motion-reduce:transition-none motion-reduce:hover:scale-100">
          <Swatch value={v} selected={active} out={out} />
        </button>;
      })}
    </div>
  </div>;
}
