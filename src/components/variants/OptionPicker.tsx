import type { Axis } from '../../variants/types';
import { useRovingKeys } from './ColorSwatches';

type Lang = 'fr' | 'ar' | 'en';
/** Taille, pointure et autres options : boutons, liste déroulante ou miniatures selon le type choisi par l'administrateur. */
export default function OptionPicker({ axis, value, onSelect, state, language, missing, onGuide }: {
  key?: string; axis: Axis; value?: string; onSelect: (id: string) => void; state: (id: string) => 'ok' | 'out' | 'none'; language: Lang; missing?: boolean; onGuide?: () => void;
}) {
  const t = {
    fr: { guide: 'Guide des tailles', out: 'épuisé', none: 'indisponible dans cette couleur', choose: `Choisissez : ${axis.name.fr.toLowerCase()}`, pick: 'Choisir' },
    ar: { guide: 'دليل المقاسات', out: 'نفد المخزون', none: 'غير متوفر بهذا اللون', choose: `المرجو اختيار: ${axis.name.ar}`, pick: 'اختر' },
    en: { guide: 'Size guide', out: 'sold out', none: 'not available in this colour', choose: `Please choose: ${axis.name.en.toLowerCase()}`, pick: 'Choose' },
  }[language];
  const roving = useRovingKeys(axis.values.filter(v => state(v.id) === 'ok').map(v => v.id), value, onSelect, language === 'ar');
  const name = axis.name[language] || axis.name.fr, current = axis.values.find(v => v.id === value);
  const longest = Math.max(...axis.values.map(v => (v.label[language] || v.label.fr).length));
  return <div id={`gb-axis-${axis.attr}`} className="scroll-mt-24">
    <div className="mb-3 flex items-center justify-between gap-3">
      <p className="text-[11px] uppercase tracking-[.18em] text-[#6b5a4c]">{name} : <span className="font-semibold text-[#59483B]">{current ? current.label[language] || current.label.fr : '—'}</span></p>
      {onGuide && <button type="button" onClick={onGuide} className="text-[11px] font-semibold text-[#7f6334] underline underline-offset-4 hover:text-[#59483B]">{t.guide}</button>}
    </div>
    {axis.type === 'select' ? (
      <select aria-label={name} aria-invalid={missing} value={value || ''} onChange={e => e.target.value && onSelect(e.target.value)} className={'min-h-12 w-full border bg-white px-3 text-[13px] text-[#59483B] outline-none focus:border-[#59483B] ' + (missing ? 'border-[#b94735]' : 'border-[#e2d9cc]')}>
        <option value="">{t.pick}</option>
        {axis.values.map(v => { const s = state(v.id); return <option key={v.id} value={v.id} disabled={s !== 'ok'}>{v.label[language] || v.label.fr}{s === 'out' ? ` — ${t.out}` : s === 'none' ? ` — ${t.none}` : ''}</option>; })}
      </select>
    ) : (
      <div ref={roving.ref} onKeyDown={roving.onKeyDown} role="radiogroup" aria-label={name} className={'grid gap-2 ' + (axis.type === 'thumbs' ? 'grid-cols-4 sm:grid-cols-5' : longest > 8 ? 'grid-cols-2' : 'grid-cols-4 sm:grid-cols-5')}>
        {axis.values.map((v, i) => {
          const s = state(v.id), active = v.id === value, label = v.label[language] || v.label.fr, off = s !== 'ok';
          return <button key={v.id} type="button" role="radio" data-value={v.id} aria-checked={active} disabled={off} tabIndex={active || (!current && i === 0) ? 0 : -1}
            aria-label={off ? `${label} (${s === 'out' ? t.out : t.none})` : label} title={off ? (s === 'out' ? t.out : t.none) : undefined} onClick={() => onSelect(v.id)}
            className={'min-h-11 border px-2 text-[12px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#B89455] ' +
              (active && !off ? 'border-[#59483B] bg-[#866632] font-semibold text-white' : off ? 'cursor-not-allowed border-[#efe8de] bg-[#faf8f5] text-[#a99a8b] line-through' : missing ? 'border-[#b94735] bg-white text-[#59483B]' : 'border-[#e2d9cc] bg-white text-[#59483B] hover:border-[#59483B]')}>
            {axis.type === 'thumbs' && v.image ? <img src={v.image} alt="" className="mx-auto aspect-square w-full object-contain" /> : label}
          </button>;
        })}
      </div>
    )}
    {missing && <p role="alert" className="mt-2 text-[12px] font-semibold text-[#b94735]">{t.choose}</p>}
  </div>;
}
