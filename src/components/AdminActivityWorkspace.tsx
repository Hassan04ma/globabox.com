import { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';

type Lang = 'fr' | 'ar' | 'en';
const ACTIONS: Record<string, Record<Lang, string>> = {
  login: { fr: 'Connexion', ar: 'دخول', en: 'Sign-in' }, 'login.failed': { fr: 'Échec de connexion', ar: 'دخول فاشل', en: 'Failed sign-in' }, 'login.locked': { fr: 'Compte verrouillé', ar: 'حساب مقفول', en: 'Account locked' },
  'password.changed': { fr: 'Mot de passe modifié', ar: 'تبدلات كلمة السر', en: 'Password changed' },
  'staff.created': { fr: 'Compte créé', ar: 'حساب جديد', en: 'Account created' }, 'staff.updated': { fr: 'Compte modifié', ar: 'تعديل حساب', en: 'Account updated' },
  'staff.access_reset': { fr: 'Accès réinitialisé', ar: 'إعادة الدخول', en: 'Access reset' }, 'staff.sessions_revoked': { fr: 'Sessions fermées', ar: 'جلسات تسدات', en: 'Sessions revoked' },
  'staff.deactivated': { fr: 'Compte désactivé', ar: 'حساب معطل', en: 'Account deactivated' }, 'owner.other_sessions_revoked': { fr: 'Sessions du propriétaire fermées', ar: 'جلسات المالك تسدات', en: 'Owner sessions revoked' },
  'order.assigned': { fr: 'Commande assignée', ar: 'طلبية معينة', en: 'Order assigned' }, 'order.status': { fr: 'Statut de commande', ar: 'حالة الطلبية', en: 'Order status' }, 'order.archived': { fr: 'Commande masquée', ar: 'طلبية مخفية', en: 'Order hidden' },
  'product.created': { fr: 'Produit créé', ar: 'منتج جديد', en: 'Product created' }, 'product.updated': { fr: 'Produit modifié', ar: 'تعديل منتج', en: 'Product updated' }, 'product.deleted': { fr: 'Produit supprimé', ar: 'منتج محذوف', en: 'Product deleted' },
  'review.moderated': { fr: 'Avis modéré', ar: 'رأي مراجع', en: 'Review moderated' }, 'review.deleted': { fr: 'Avis supprimé', ar: 'رأي محذوف', en: 'Review deleted' },
};
const GROUPS: Record<string, Record<Lang, string>> = {
  login: { fr: 'Connexions', ar: 'الدخول', en: 'Sign-ins' }, staff: { fr: 'Équipe', ar: 'الفريق', en: 'Team' }, password: { fr: 'Mots de passe', ar: 'كلمات السر', en: 'Passwords' },
  order: { fr: 'Commandes', ar: 'الطلبات', en: 'Orders' }, product: { fr: 'Produits', ar: 'المنتجات', en: 'Products' }, review: { fr: 'Avis', ar: 'الآراء', en: 'Reviews' },
};
const T = {
  fr: { all: 'Toutes les actions', from: 'Du', to: 'au', who: 'Par', when: 'Date', what: 'Action', record: 'Élément', change: 'Avant → après', empty: 'Aucune entrée.', note: '300 dernières entrées correspondant aux filtres.' },
  ar: { all: 'كل العمليات', from: 'من', to: 'حتى', who: 'شكون', when: 'التاريخ', what: 'العملية', record: 'العنصر', change: 'قبل ← بعد', empty: 'ما كاين والو.', note: 'آخر 300 عملية حسب الفلاتر.' },
  en: { all: 'All actions', from: 'From', to: 'to', who: 'By', when: 'Date', what: 'Action', record: 'Record', change: 'Before → after', empty: 'No entries.', note: 'Latest 300 entries matching the filters.' },
} as const;
const input = 'mt-1 min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#59483B] outline-none focus:border-[#B89455]';
const show = (v: unknown) => v === undefined || v === null ? '' : typeof v === 'object' ? Object.entries(v as Record<string, unknown>).map(([k, x]) => `${k}: ${Array.isArray(x) ? x.join(', ') || '—' : x ?? '—'}`).join(' · ') : String(v);

export default function AdminActivityWorkspace({ language }: { language: Lang }) {
  const t = T[language] || T.fr;
  const [action, setAction] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [entries, setEntries] = useState<any[] | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    setEntries(null);
    const q = new URLSearchParams({ ...(action ? { action } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) });
    fetch('/api/admin/audit?' + q, { credentials: 'same-origin' }).then(r => r.ok ? r.json() : { entries: [] }).then((d: any) => setEntries(d.entries || [])).catch(() => setEntries([]));
  }, [action, from, to, tick]);
  const fmt = (s: string) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString(language === 'ar' ? 'ar-MA' : language === 'en' ? 'en-GB' : 'fr-FR');
  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language} className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#e8dfd1] bg-white p-4">
        <label className="text-xs font-bold text-[#59483B]">{t.what}<select value={action} onChange={e => setAction(e.target.value)} className={`${input} block`}>
          <option value="">{t.all}</option>{Object.entries(GROUPS).map(([k, l]) => <option key={k} value={k}>{l[language]}</option>)}</select></label>
        <label className="text-xs font-bold text-[#59483B]">{t.from}<input type="date" value={from} onChange={e => setFrom(e.target.value)} className={`${input} block`} /></label>
        <label className="text-xs font-bold text-[#59483B]">{t.to}<input type="date" value={to} onChange={e => setTo(e.target.value)} className={`${input} block`} /></label>
        <button type="button" onClick={() => setTick(x => x + 1)} className="ms-auto inline-flex min-h-10 items-center rounded-lg border border-[#e8dfd1] bg-white px-3 text-[#59483B]" aria-label="Refresh"><RefreshCw size={15} /></button>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-[#e8dfd1] bg-white">
        <table className="w-full min-w-[760px] text-xs text-[#59483B]">
          <thead className="bg-[#F7F3ED] text-[11px] uppercase tracking-wide text-[#7f6334]"><tr>{[t.when, t.who, t.what, t.record, t.change].map(h => <th key={h} className="p-3 text-start">{h}</th>)}</tr></thead>
          <tbody>
            {entries === null && <tr><td colSpan={5} className="p-4"><Loader2 size={16} className="animate-spin" /></td></tr>}
            {entries?.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-500">{t.empty}</td></tr>}
            {entries?.map(e => <tr key={e.id} className="border-t border-[#f2ece2] align-top">
              <td className="whitespace-nowrap p-3 text-slate-500">{fmt(e.at)}</td>
              <td className="p-3 font-bold" dir="ltr">{e.actorName}{e.ip ? <span className="block font-normal text-slate-400">{e.ip}</span> : null}</td>
              <td className={`p-3 ${/failed|locked/.test(e.action) ? 'font-bold text-red-700' : ''}`}>{ACTIONS[e.action]?.[language] || e.action}</td>
              <td className="p-3" dir="ltr">{e.entity}{e.entityId ? ` · ${e.entityId}` : ''}</td>
              <td className="p-3 text-slate-600">{e.before ? <span className="text-slate-400">{show(e.before)} → </span> : null}{show(e.after)}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-slate-500">{t.note}</p>
    </div>
  );
}
