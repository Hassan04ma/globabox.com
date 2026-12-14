import { Plus, Trash2, ChevronUp, ChevronDown, Layers } from 'lucide-react';
import {
  MAX_VARIANT_ATTRIBUTES, MAX_VARIANT_VALUES, VARIANT_KINDS, validateVariantAttributes,
  type VariantAttribute, type VariantKind, type VariantValue
} from '../shared/variants';

/**
 * Admin editor for 1-6 real product attributes (colour, size, weight, length,
 * width, dimensions, pack...). Values may carry a price adjustment and can be
 * marked unavailable. The Worker re-validates everything on save.
 */
const KIND_LABELS: Record<VariantKind, { fr: string; ar: string; en: string }> = {
  color: { fr: 'Couleur', ar: 'اللون', en: 'Colour' },
  size: { fr: 'Taille', ar: 'المقاس', en: 'Size' },
  weight: { fr: 'Poids', ar: 'الوزن', en: 'Weight' },
  length: { fr: 'Longueur', ar: 'الطول', en: 'Length' },
  width: { fr: 'Largeur', ar: 'العرض', en: 'Width' },
  dimensions: { fr: 'Dimensions', ar: 'القياسات', en: 'Dimensions' },
  pack: { fr: 'Pack / quantité', ar: 'العبوة', en: 'Pack size' },
  shape: { fr: 'Forme', ar: 'الشكل', en: 'Shape' },
  other: { fr: 'Autre', ar: 'أخرى', en: 'Other' }
};

const emptyValue = (): VariantValue => ({ id: '', label: { fr: '', ar: '', en: '' } });

interface Props {
  value: VariantAttribute[];
  onChange: (next: VariantAttribute[]) => void;
}

export default function AdminVariantEditor({ value, onChange }: Props) {
  const attributes = value || [];
  const check = validateVariantAttributes(
    attributes.map(a => ({ ...a, values: a.values.filter(v => v.label.fr.trim() || v.label.ar.trim() || v.label.en.trim()) }))
  );
  const update = (index: number, patch: Partial<VariantAttribute>) =>
    onChange(attributes.map((a, i) => (i === index ? { ...a, ...patch } : a)));
  const updateValue = (ai: number, vi: number, patch: Partial<VariantValue>) =>
    update(ai, { values: attributes[ai].values.map((v, i) => (i === vi ? { ...v, ...patch } : v)) });
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= attributes.length) return;
    const next = [...attributes];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  const addAttribute = (kind: VariantKind) => {
    if (attributes.length >= MAX_VARIANT_ATTRIBUTES) return;
    onChange([...attributes, { id: '', kind, name: { ...KIND_LABELS[kind] }, values: [emptyValue()] }]);
  };

  return (
    <section className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-[#e7e5e4] bg-white p-5 shadow-sm sm:p-6" aria-labelledby="gb-variants-title">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 id="gb-variants-title" className="flex items-center gap-2 text-base font-black text-[#171717]">
            <Layers size={17} className="text-[#ea580c]" aria-hidden="true" />Options du produit (variantes)
          </h4>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            De 1 à {MAX_VARIANT_ATTRIBUTES} caractéristiques réelles. Le client devra choisir chaque option ; le prix final est recalculé par le serveur.
            Laissez vide pour un produit simple.
          </p>
        </div>
        <span className="rounded-full bg-[#f5f5f4] px-3 py-1 text-[11px] font-bold text-[#171717]">{attributes.length} / {MAX_VARIANT_ATTRIBUTES}</span>
      </div>

      <div className="space-y-4">
        {attributes.map((attr, ai) => (
          <fieldset key={ai} className="min-w-0 rounded-xl border border-slate-200 bg-[#fafaf9] p-4">
            <legend className="sr-only">Option {ai + 1}</legend>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-[11px] font-bold text-[#171717]">Type
                <select value={attr.kind} onChange={e => update(ai, { kind: e.target.value as VariantKind })}
                  className="mt-1 block min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm">
                  {VARIANT_KINDS.map(k => <option key={k} value={k}>{KIND_LABELS[k].fr}</option>)}
                </select>
              </label>
              {(['fr', 'ar', 'en'] as const).map(lang => (
                <label key={lang} className="min-w-[130px] flex-1 text-[11px] font-bold text-[#171717]">Nom {lang.toUpperCase()}{lang === 'fr' ? ' *' : ''}
                  <input dir={lang === 'ar' ? 'rtl' : 'ltr'} maxLength={60} value={attr.name[lang]}
                    onChange={e => update(ai, { name: { ...attr.name, [lang]: e.target.value } })}
                    className="mt-1 block min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" />
                </label>
              ))}
              <div className="flex gap-1">
                <button type="button" onClick={() => move(ai, -1)} disabled={ai === 0} aria-label="Monter l’option"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white disabled:opacity-30"><ChevronUp size={16} /></button>
                <button type="button" onClick={() => move(ai, 1)} disabled={ai === attributes.length - 1} aria-label="Descendre l’option"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white disabled:opacity-30"><ChevronDown size={16} /></button>
                <button type="button" onClick={() => onChange(attributes.filter((_, i) => i !== ai))} aria-label="Supprimer l’option"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-start text-xs">
                <thead className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-1 py-1 text-start">Valeur FR *</th>
                    <th className="px-1 py-1 text-start">Valeur AR</th>
                    <th className="px-1 py-1 text-start">Valeur EN</th>
                    <th className="px-1 py-1 text-start">± Prix (DH)</th>
                    {attr.kind === 'color' && <th className="px-1 py-1 text-start">Pastille</th>}
                    <th className="px-1 py-1 text-start">Disponible</th>
                    <th className="px-1 py-1" />
                  </tr>
                </thead>
                <tbody>
                  {attr.values.map((v, vi) => (
                    <tr key={vi}>
                      {(['fr', 'ar', 'en'] as const).map(lang => (
                        <td key={lang} className="px-1 py-1">
                          <input dir={lang === 'ar' ? 'rtl' : 'ltr'} maxLength={60} value={v.label[lang]}
                            aria-label={`Valeur ${vi + 1} ${lang.toUpperCase()}`}
                            onChange={e => updateValue(ai, vi, { label: { ...v.label, [lang]: e.target.value } })}
                            className="min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm" />
                        </td>
                      ))}
                      <td className="px-1 py-1">
                        <input type="number" step="0.01" value={v.priceDelta ?? ''} aria-label={`Ajustement de prix valeur ${vi + 1}`}
                          onChange={e => updateValue(ai, vi, { priceDelta: e.target.value === '' ? undefined : Number(e.target.value) })}
                          placeholder="0" className="min-h-9 w-24 rounded-lg border border-slate-200 bg-white px-2 text-sm" />
                      </td>
                      {attr.kind === 'color' && (
                        <td className="px-1 py-1">
                          <input type="color" value={v.swatch || '#cccccc'} aria-label={`Couleur valeur ${vi + 1}`}
                            onChange={e => updateValue(ai, vi, { swatch: e.target.value })}
                            className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white" />
                        </td>
                      )}
                      <td className="px-1 py-1 text-center">
                        <input type="checkbox" checked={v.available !== false} aria-label={`Valeur ${vi + 1} disponible`}
                          onChange={e => updateValue(ai, vi, { available: e.target.checked ? undefined : false })}
                          className="h-4 w-4 accent-[#ea580c]" />
                      </td>
                      <td className="px-1 py-1">
                        <button type="button" aria-label={`Supprimer la valeur ${vi + 1}`}
                          onClick={() => update(ai, { values: attr.values.filter((_, i) => i !== vi) })}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" disabled={attr.values.length >= MAX_VARIANT_VALUES}
              onClick={() => update(ai, { values: [...attr.values, emptyValue()] })}
              className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 text-xs font-bold text-[#171717] hover:border-[#ea580c] disabled:opacity-40">
              <Plus size={14} />Ajouter une valeur
            </button>
          </fieldset>
        ))}
      </div>

      {attributes.length < MAX_VARIANT_ATTRIBUTES && (
        <div className="mt-4 flex flex-wrap gap-2">
          {VARIANT_KINDS.map(kind => (
            <button key={kind} type="button" onClick={() => addAttribute(kind)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-bold text-[#171717] hover:border-[#ea580c] hover:text-[#ea580c]">
              <Plus size={13} />{KIND_LABELS[kind].fr}
            </button>
          ))}
        </div>
      )}

      {attributes.length > 0 && 'error' in check && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{check.error}</p>
      )}
    </section>
  );
}

/** Removes empty value rows before saving. */
export function cleanVariantDraft(attributes: VariantAttribute[]): VariantAttribute[] {
  return (attributes || [])
    .map(a => ({ ...a, values: a.values.filter(v => v.label.fr.trim() || v.label.ar.trim() || v.label.en.trim()) }))
    .filter(a => a.values.length > 0);
}
