import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Check, EyeOff, Home, Loader2, MapPin, RefreshCw, Star, Trash2, Undo2 } from 'lucide-react';

type Lang = 'fr' | 'ar' | 'en';
type Status = 'pending' | 'approved' | 'rejected';
interface AdminReview {
  id: string; productId: string; productName: string; name: string; city: string; rating: number; comment: string;
  verified: boolean; status: Status; featured: boolean; photo?: string; orderReference?: string; source: string; createdAt: string;
}
type Filter = 'pending' | 'approved' | 'featured' | 'rejected' | 'all';

const T = {
  fr: {
    filters: { pending: 'À modérer', approved: 'Publiés', featured: 'Page d’accueil', rejected: 'Refusés', all: 'Tous' },
    home: (n: number, max: number, min: number) => n >= min ? `Section « Avis clients » visible sur l’accueil : ${n}/${max} avis mis en avant.` : `Section « Avis clients » masquée : ${n} avis mis en avant, minimum ${min} pour l’afficher.`,
    rule: 'Seuls de vrais avis clients sont publiés. Le badge « Achat vérifié » est attribué automatiquement quand la référence et le téléphone correspondent à une commande livrée contenant ce produit — il ne peut pas être ajouté à la main.',
    approve: 'Publier', reject: 'Refuser', pend: 'Remettre en attente', feature: 'Mettre sur l’accueil', unfeature: 'Retirer de l’accueil', del: 'Supprimer',
    confirmDel: 'Supprimer définitivement cet avis ? Cette action est irréversible.', verified: 'Achat vérifié', notVerified: 'Non vérifié',
    order: 'Commande', fromOrder: 'Depuis une commande livrée', fromProduct: 'Depuis la fiche produit', empty: 'Aucun avis dans cette liste.',
    refresh: 'Actualiser', limit: 'Limite de 20 avis sur l’accueil atteinte.', error: 'Action impossible. Réessayez.', photo: 'Photo du client',
    status: { pending: 'En attente', approved: 'Publié', rejected: 'Refusé' },
  },
  ar: {
    filters: { pending: 'للمراجعة', approved: 'منشورة', featured: 'الصفحة الرئيسية', rejected: 'مرفوضة', all: 'الكل' },
    home: (n: number, max: number, min: number) => n >= min ? `قسم «آراء الزبناء» ظاهر فالرئيسية: ${n}/${max} رأي مختار.` : `قسم «آراء الزبناء» مخفي: ${n} رأي مختار، خاص على الأقل ${min} باش يبان.`,
    rule: 'كنشرو غير آراء زبناء حقيقيين. شارة «شراء مؤكد» كتعطى أوتوماتيكياً ملي المرجع والهاتف كيطابقو طلبية موصولة فيها هاد المنتج — ما يمكنش تزادها باليد.',
    approve: 'نشر', reject: 'رفض', pend: 'رجوع للانتظار', feature: 'زيد للرئيسية', unfeature: 'حيد من الرئيسية', del: 'حذف',
    confirmDel: 'نحذفو هاد الرأي نهائياً؟ ما يمكنش نرجعوه.', verified: 'شراء مؤكد', notVerified: 'غير مؤكد',
    order: 'الطلبية', fromOrder: 'من طلبية موصولة', fromProduct: 'من صفحة المنتج', empty: 'ما كاين حتى رأي هنا.',
    refresh: 'تحديث', limit: 'وصلتي للحد ديال 20 رأي فالرئيسية.', error: 'ما نجحش. عاود.', photo: 'صورة الزبون',
    status: { pending: 'فالانتظار', approved: 'منشور', rejected: 'مرفوض' },
  },
  en: {
    filters: { pending: 'To moderate', approved: 'Published', featured: 'Homepage', rejected: 'Rejected', all: 'All' },
    home: (n: number, max: number, min: number) => n >= min ? `“Customer reviews” section visible on the homepage: ${n}/${max} featured reviews.` : `“Customer reviews” section hidden: ${n} featured, at least ${min} needed to show it.`,
    rule: 'Only genuine customer reviews are published. The “Verified purchase” badge is set automatically when the reference and phone match a delivered order containing the product — it cannot be added by hand.',
    approve: 'Publish', reject: 'Reject', pend: 'Back to pending', feature: 'Feature on homepage', unfeature: 'Remove from homepage', del: 'Delete',
    confirmDel: 'Permanently delete this review? This cannot be undone.', verified: 'Verified purchase', notVerified: 'Not verified',
    order: 'Order', fromOrder: 'From a delivered order', fromProduct: 'From the product page', empty: 'No reviews in this list.',
    refresh: 'Refresh', limit: 'The 20-review homepage limit is reached.', error: 'Action failed. Please retry.', photo: 'Customer photo',
    status: { pending: 'Pending', approved: 'Published', rejected: 'Rejected' },
  },
} as const;

export default function AdminReviewsWorkspace({ language }: { language: Lang }) {
  const t = T[language] || T.fr;
  const [filter, setFilter] = useState<Filter>('pending');
  const [data, setData] = useState<{ counts: Record<string, number>; reviews: AdminReview[]; maxFeatured: number; minToShow: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setNotice('');
    try {
      const q = filter === 'featured' ? '?status=approved&featured=1' : filter === 'all' ? '' : `?status=${filter}`;
      const r = await fetch('/api/admin/reviews' + q, { credentials: 'same-origin' });
      if (!r.ok) throw new Error();
      setData(await r.json() as any);
    } catch { setNotice(t.error); } finally { setLoading(false); }
  }, [filter, t.error]);
  useEffect(() => { void load(); }, [load]);

  const act = async (rv: AdminReview, patch: { status?: Status; featured?: boolean } | 'delete') => {
    if (patch === 'delete' && !window.confirm(t.confirmDel)) return;
    setBusy(rv.id); setNotice('');
    try {
      const r = await fetch('/api/admin/reviews/' + rv.id, {
        method: patch === 'delete' ? 'DELETE' : 'PATCH', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' }, ...(patch === 'delete' ? {} : { body: JSON.stringify(patch) }),
      });
      if (r.status === 409) { setNotice(t.limit); return; }
      if (!r.ok) throw new Error();
      await load();
    } catch { setNotice(t.error); } finally { setBusy(null); }
  };

  const counts = data?.counts || { pending: 0, approved: 0, rejected: 0, featured: 0 };
  const total = counts.pending + counts.approved + counts.rejected;
  const featuredN = counts.featured || 0, max = data?.maxFeatured ?? 20, min = data?.minToShow ?? 3;
  const btn = 'inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-bold transition disabled:opacity-40';

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language} className="space-y-5">
      <div className={`flex items-start gap-3 rounded-xl border p-4 text-xs leading-5 ${featuredN >= min ? 'border-[#d5e5d2] bg-[#f3f8f2] text-[#3f5a3b]' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
        <Home size={16} className="mt-0.5 shrink-0" />
        <div><p className="font-bold">{t.home(featuredN, max, min)}</p><p className="mt-1 opacity-90">{t.rule}</p></div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(t.filters) as Filter[]).map(f => {
          const n = f === 'all' ? total : f === 'featured' ? featuredN : counts[f] || 0;
          return <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
            className={`min-h-9 rounded-full border px-3.5 text-xs font-bold ${filter === f ? 'border-[#59483B] bg-[#59483B] text-white' : 'border-[#e8dfd1] bg-white text-[#59483B] hover:border-[#B89455]'}`}>
            {t.filters[f]} <span className="opacity-70">({n})</span></button>;
        })}
        <button type="button" onClick={() => void load()} className={`${btn} ms-auto border-[#e8dfd1] bg-white text-[#59483B]`}>
          {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}{t.refresh}</button>
      </div>

      {notice && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800">{notice}</p>}

      {data && !data.reviews.length && <p className="rounded-xl border border-dashed border-[#e8dfd1] bg-white p-8 text-center text-sm text-slate-500">{t.empty}</p>}

      <ul className="grid gap-3 lg:grid-cols-2">
        {data?.reviews.map(rv => (
          <li key={rv.id} className="rounded-2xl border border-[#e8dfd1] bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-0.5" aria-label={`${rv.rating}/5`}>
                {[1, 2, 3, 4, 5].map(n => <Star key={n} size={14} className={n <= rv.rating ? 'fill-[#B89455] text-[#B89455]' : 'text-slate-200'} />)}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className={`rounded-full px-2 py-0.5 ${rv.status === 'approved' ? 'bg-[#eef6ec] text-[#3f5a3b]' : rv.status === 'pending' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{t.status[rv.status]}</span>
                {rv.featured && <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F3ED] px-2 py-0.5 text-[#7f6334]"><Home size={11} />{t.filters.featured}</span>}
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${rv.verified ? 'bg-[#eef6ec] text-[#3f5a3b]' : 'bg-slate-50 text-slate-500'}`}>
                  {rv.verified && <BadgeCheck size={12} />}{rv.verified ? t.verified : t.notVerified}</span>
              </div>
            </div>
            <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[#7f6334]">{rv.productName || rv.productId}</p>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#59483B]">{rv.comment}</p>
            {rv.photo && <a href={rv.photo} target="_blank" rel="noopener noreferrer"><img src={rv.photo} alt={t.photo} className="mt-3 h-24 w-24 rounded-lg object-cover ring-1 ring-[#e8dfd1]" /></a>}
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
              <span className="font-bold text-[#59483B]">{rv.name || '—'}</span>
              {rv.city && <span className="inline-flex items-center gap-1"><MapPin size={11} />{rv.city}</span>}
              <span>{new Date(rv.createdAt.replace(' ', 'T') + 'Z').toLocaleDateString(language === 'ar' ? 'ar-MA' : language === 'en' ? 'en-GB' : 'fr-FR')}</span>
              <span>{rv.source === 'order' ? t.fromOrder : t.fromProduct}</span>
              {rv.orderReference && <span dir="ltr">{t.order} {rv.orderReference}</span>}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-[#f2ece2] pt-3">
              {rv.status !== 'approved' && <button type="button" disabled={busy === rv.id} onClick={() => act(rv, { status: 'approved' })} className={`${btn} border-[#59483B] bg-[#59483B] text-white`}><Check size={14} />{t.approve}</button>}
              {rv.status === 'approved' && <button type="button" disabled={busy === rv.id || (!rv.featured && featuredN >= max)} onClick={() => act(rv, { featured: !rv.featured })}
                className={`${btn} ${rv.featured ? 'border-[#e8dfd1] bg-white text-[#59483B]' : 'border-[#B89455] bg-[#F7F3ED] text-[#59483B]'}`}><Home size={14} />{rv.featured ? t.unfeature : t.feature}</button>}
              {rv.status !== 'rejected' && <button type="button" disabled={busy === rv.id} onClick={() => act(rv, { status: 'rejected' })} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}><EyeOff size={14} />{t.reject}</button>}
              {rv.status !== 'pending' && <button type="button" disabled={busy === rv.id} onClick={() => act(rv, { status: 'pending' })} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}><Undo2 size={14} />{t.pend}</button>}
              <button type="button" disabled={busy === rv.id} onClick={() => act(rv, 'delete')} className={`${btn} ms-auto border-red-200 bg-white text-red-700 hover:bg-red-50`}><Trash2 size={14} />{t.del}</button>
            </div>
          </li>
        ))}
      </ul>
      {loading && !data && <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin" /> …</p>}
    </div>
  );
}
