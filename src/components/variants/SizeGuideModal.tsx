import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { SizeGuide } from '../../variants/types';

type Lang = 'fr' | 'ar' | 'en';
/** Guide des tailles propre à la marque : les conversions ne sont jamais présentées comme universelles. */
export default function SizeGuideModal({ guide, language, onClose }: { guide: SizeGuide; language: Lang; onClose: () => void }) {
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [onClose]);
  const t = { fr: ['Guide des tailles', 'Correspondances propres à cette marque.', 'Fermer'], ar: ['دليل المقاسات', 'هذه المقاسات خاصة بهذه الماركة فقط.', 'إغلاق'], en: ['Size guide', 'Conversions specific to this brand.', 'Close'] }[language];
  return <div className="fixed inset-0 z-[110] flex items-end justify-center bg-[#59483B]/45 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={t[0]} onClick={onClose} dir={language === 'ar' ? 'rtl' : 'ltr'}>
    <div className="max-h-[85vh] w-full max-w-xl overflow-auto bg-white p-5 sm:p-7" onClick={e => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-4">
        <div><h3 className="text-[15px] font-semibold uppercase tracking-[.12em] text-[#59483B]">{t[0]}</h3>
          <p className="mt-1 text-[12px] text-[#6b5a4c]">{guide.name[language] || guide.name.fr}{guide.brand ? ` · ${guide.brand}` : ''}</p></div>
        <button type="button" autoFocus onClick={onClose} aria-label={t[2]} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#59483B] hover:bg-[#F7F3ED]"><X size={20} strokeWidth={1.6} /></button>
      </div>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-[13px] text-[#59483B]">
        <thead><tr>{guide.columns.map(c => <th key={c} className="border-b border-[#59483B] px-3 py-2 text-start text-[11px] font-semibold uppercase tracking-[.1em]">{c}</th>)}</tr></thead>
        <tbody>{guide.rows.map((r, i) => <tr key={i} className="odd:bg-[#faf8f5]">{r.map((c, j) => <td key={j} className="px-3 py-2" dir="ltr">{c || '—'}</td>)}</tr>)}</tbody>
      </table></div>
      <p className="mt-4 text-[12px] leading-5 text-[#6b5a4c]">{t[1]}{guide.note ? ` ${guide.note}` : ''}</p>
    </div>
  </div>;
}
