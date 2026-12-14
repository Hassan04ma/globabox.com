import { useEffect, useState } from 'react';
import { Check, X, RotateCcw, Star, BadgeCheck, LoaderCircle } from 'lucide-react';
import type { Product } from '../types';

type ReviewStatus = 'pending' | 'approved' | 'rejected';
interface AdminReview {
  id: string; productId: string; name: string; rating: number; comment: string;
  verified: boolean; status: ReviewStatus; createdAt: string; moderatedAt: string | null;
}

const COPY = {
  fr: { pending: 'En attente', approved: 'Publiés', rejected: 'Refusés', approve: 'Publier', reject: 'Refuser', reset: 'Remettre en attente',
    empty: 'Aucun avis dans cette liste.', verified: 'Achat vérifié', anonymous: 'Client', error: 'Impossible de charger les avis.',
    note: 'Seuls les avis publiés sont visibles sur la boutique et comptent dans la note du produit.' },
  ar: { pending: 'قيد المراجعة', approved: 'منشورة', rejected: 'مرفوضة', approve: 'نشر', reject: 'رفض', reset: 'إرجاع للمراجعة',
    empty: 'لا توجد آراء في هذه القائمة.', verified: 'مشتري مؤكد', anonymous: 'زبون', error: 'تعذر تحميل الآراء.',
    note: 'الآراء المنشورة فقط تظهر في المتجر وتُحتسب في تقييم المنتج.' },
  en: { pending: 'Pending', approved: 'Published', rejected: 'Rejected', approve: 'Publish', reject: 'Reject', reset: 'Back to pending',
    empty: 'No reviews in this list.', verified: 'Verified purchase', anonymous: 'Customer', error: 'Could not load reviews.',
    note: 'Only published reviews are visible in the store and count towards the product rating.' }
};

export default function AdminReviewsWorkspace({ language, products }: { language: 'fr' | 'ar' | 'en'; products: Product[] }) {
  const t = COPY[language] || COPY.fr;
  const [status, setStatus] = useState<ReviewStatus>('pending');
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = async (wanted: ReviewStatus) => {
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/admin/reviews?status=' + wanted, { credentials: 'same-origin', cache: 'no-store' });
      const data = await res.json().catch(() => null) as { reviews?: AdminReview[]; error?: string } | null;
      if (!res.ok) throw new Error(data?.error || t.error);
      setReviews(Array.isArray(data?.reviews) ? data!.reviews! : []);
    } catch (err) {
      setReviews([]);
      setError(err instanceof Error ? err.message : t.error);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(status); }, [status]);

  const moderate = async (id: string, next: ReviewStatus) => {
    setBusy(id); setError('');
    try {
      const res = await fetch('/api/admin/reviews/' + encodeURIComponent(id), {
        method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: next })
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null) as any)?.error || t.error);
      setReviews(list => list.filter(r => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : t.error);
    } finally { setBusy(null); }
  };

  const productName = (id: string) => {
    const p = products.find(x => x.id === id);
    return p ? (p.name[language] || p.name.fr) : id;
  };
  const date = (iso: string) => {
    const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
    return Number.isNaN(d.getTime()) ? iso : new Intl.DateTimeFormat(language === 'ar' ? 'ar-MA' : language === 'en' ? 'en-GB' : 'fr-MA', { dateStyle: 'medium', timeZone: 'Africa/Casablanca' }).format(d);
  };

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 p-4 sm:p-5 xl:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="inline-flex rounded-xl border border-[#e7e5e4] bg-white p-1">
          {(['pending', 'approved', 'rejected'] as ReviewStatus[]).map(s => (
            <button key={s} role="tab" aria-selected={status === s} type="button" onClick={() => setStatus(s)}
              className={'min-h-9 rounded-lg px-4 text-xs font-bold transition ' + (status === s ? 'bg-[#171717] text-white' : 'text-[#57534e] hover:bg-[#f5f5f4]')}>
              {t[s]}
            </button>
          ))}
        </div>
        <p className="text-xs text-[#57534e]">{t.note}</p>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">{error}</p>}
      {loading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#e7e5e4] bg-white p-6 text-sm text-[#57534e]"><LoaderCircle className="animate-spin" size={16} />…</div>
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#d6d3d1] bg-white p-8 text-center text-sm text-[#57534e]">{t.empty}</div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {reviews.map(r => (
            <li key={r.id} className="rounded-2xl border border-[#e7e5e4] bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-[#171717]">{productName(r.productId)}</p>
                  <p className="mt-0.5 text-[11px] text-[#78716c]">{r.name || t.anonymous} · {date(r.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {r.verified && <span className="inline-flex items-center gap-1 rounded-full bg-[#fff7ed] px-2 py-0.5 text-[10px] font-bold text-[#9a3412]"><BadgeCheck size={12} />{t.verified}</span>}
                  <span className="flex" aria-label={`${r.rating}/5`}>{[1, 2, 3, 4, 5].map(n => <Star key={n} size={13} className={n <= r.rating ? 'fill-[#f97316] text-[#f97316]' : 'text-[#d6d3d1]'} />)}</span>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#292524]">{r.comment}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {status !== 'approved' && (
                  <button type="button" disabled={busy === r.id} onClick={() => moderate(r.id, 'approved')}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#f97316] px-3 text-xs font-extrabold text-[#171717] hover:bg-[#ea580c] disabled:opacity-50"><Check size={14} />{t.approve}</button>
                )}
                {status !== 'rejected' && (
                  <button type="button" disabled={busy === r.id} onClick={() => moderate(r.id, 'rejected')}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#e7e5e4] bg-white px-3 text-xs font-bold text-[#171717] hover:bg-[#f5f5f4] disabled:opacity-50"><X size={14} />{t.reject}</button>
                )}
                {status !== 'pending' && (
                  <button type="button" disabled={busy === r.id} onClick={() => moderate(r.id, 'pending')}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#e7e5e4] bg-white px-3 text-xs font-bold text-[#57534e] hover:bg-[#f5f5f4] disabled:opacity-50"><RotateCcw size={14} />{t.reset}</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
