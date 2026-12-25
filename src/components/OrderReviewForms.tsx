import { useState, type FormEvent } from 'react';
import { Camera, CheckCircle2, Loader2, Star, X } from 'lucide-react';

type Lang = 'fr' | 'ar' | 'en';
const T = {
  fr: { title: 'Votre commande est livrée : donnez votre avis', intro: 'Votre avis sera publié avec le badge « Achat vérifié » après vérification par notre équipe.', write: 'Donner mon avis', rating: 'Votre note', name: 'Prénom (affiché)', comment: 'Votre avis', commentPh: 'Qualité, taille, confort, livraison…', photo: 'Ajouter une photo (facultatif)', send: 'Envoyer mon avis', cancel: 'Annuler', thanks: 'Merci ! Votre avis sera publié après vérification.', photoFail: 'Avis envoyé, mais la photo n’a pas pu être ajoutée.', errors: { short: 'Écrivez au moins quelques mots.', already: 'Vous avez déjà donné votre avis sur cet article.', eligible: 'Cette commande ne permet pas encore de donner un avis.', failed: 'Envoi impossible. Réessayez.', image: 'Photo JPG, PNG ou WebP uniquement.' }, star: 'étoile', stars: 'étoiles' },
  ar: { title: 'الطلبية ديالك توصلات: عطينا رأيك', intro: 'الرأي ديالك غادي يتنشر مع شارة «شراء مؤكد» من بعد ما يراجعو الفريق.', write: 'عطي رأيك', rating: 'التقييم ديالك', name: 'الاسم (كيبان)', comment: 'رأيك', commentPh: 'الجودة، المقاس، الراحة، التوصيل…', photo: 'زيد صورة (اختياري)', send: 'صيفط الرأي', cancel: 'إلغاء', thanks: 'شكراً! الرأي ديالك غادي يتنشر من بعد المراجعة.', photoFail: 'الرأي تصيفط، ولكن الصورة ما تزادتش.', errors: { short: 'كتب على الأقل شي كلمات.', already: 'ديجا عطيتي رأيك على هاد المنتج.', eligible: 'هاد الطلبية مازال ما كتسمحش بالتقييم.', failed: 'ما تصيفطش. عاود.', image: 'صورة JPG ولا PNG ولا WebP فقط.' }, star: 'نجمة', stars: 'نجوم' },
  en: { title: 'Your order was delivered: share your review', intro: 'Your review will be published with a “Verified purchase” badge after our team checks it.', write: 'Write a review', rating: 'Your rating', name: 'First name (shown)', comment: 'Your review', commentPh: 'Quality, size, comfort, delivery…', photo: 'Add a photo (optional)', send: 'Send my review', cancel: 'Cancel', thanks: 'Thank you! Your review will be published after it is checked.', photoFail: 'Review sent, but the photo could not be added.', errors: { short: 'Please write a few words.', already: 'You already reviewed this item.', eligible: 'This order cannot be reviewed yet.', failed: 'Could not send. Please retry.', image: 'JPG, PNG or WebP photo only.' }, star: 'star', stars: 'stars' },
} as const;

/** Downscales a photo to a JPEG under the 750 KB limit. */
async function toPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    for (const [max, q] of [[1280, 0.84], [1024, 0.78], [800, 0.72]] as const) {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      const b = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', q));
      if (b && b.size <= 740_000) return b;
    }
    throw new Error('image');
  } finally { URL.revokeObjectURL(url); }
}

function ReviewForm({ item, reference, phone, language, onDone, onCancel }: {
  item: { productId: string; name: string }; reference: string; phone: string; language: Lang; onDone: (msg: string) => void; onCancel: () => void;
}) {
  const t = T[language] || T.fr;
  const [rating, setRating] = useState(5);
  const [name, setName] = useState('');
  const [comment, setComment] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    if (comment.trim().length < 3) { setError(t.errors.short); return; }
    setSending(true);
    try {
      const r = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: item.productId, reference, phone, rating, name: name.trim(), comment: comment.trim() }) });
      const d: any = await r.json().catch(() => ({}));
      if (r.status === 409) { setError(t.errors.already); return; }
      if (r.status === 403) { setError(t.errors.eligible); return; }
      if (!r.ok || !d?.id) { setError(t.errors.failed); return; }
      if (photo) {
        try {
          const blob = await toPhoto(photo);
          const up = await fetch(`/api/reviews/${d.id}/photo`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'X-Review-Token': d.photoToken }, body: blob });
          if (!up.ok) { onDone(t.photoFail); return; }
        } catch { onDone(t.photoFail); return; }
      }
      onDone(t.thanks);
    } catch { setError(t.errors.failed); } finally { setSending(false); }
  };

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-xl border border-[#e8dfd1] bg-white p-4">
      <fieldset>
        <legend className="mb-1 text-xs font-bold text-[#59483B]">{t.rating}</legend>
        <div className="flex gap-1" role="radiogroup">
          {[1, 2, 3, 4, 5].map(n => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} ${n > 1 ? t.stars : t.star}`} onClick={() => setRating(n)}
              className="grid h-10 w-10 place-items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
              <Star size={24} className={n <= rating ? 'fill-[#B89455] text-[#B89455]' : 'text-[#d9cdbb]'} />
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block text-xs font-bold text-[#59483B]">{t.name}
        <input value={name} onChange={e => setName(e.target.value)} maxLength={30} autoComplete="given-name"
          className="mt-1 min-h-11 w-full rounded-lg border border-[#ebe2d5] px-3 text-sm font-normal" /></label>
      <label className="block text-xs font-bold text-[#59483B]">{t.comment} *
        <textarea value={comment} onChange={e => setComment(e.target.value)} required minLength={3} maxLength={1000} rows={4} placeholder={t.commentPh}
          className="mt-1 w-full rounded-lg border border-[#ebe2d5] px-3 py-2 text-sm font-normal" /></label>
      <div>
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#d9cdbb] px-3 text-xs font-bold text-[#59483B] hover:bg-[#F7F3ED]">
          <Camera size={16} />{photo ? photo.name.slice(0, 30) : t.photo}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
            onChange={e => { const f = e.target.files?.[0] || null; if (f && !/^image\/(jpeg|png|webp)$/.test(f.type)) { setError(t.errors.image); return; } setPhoto(f); }} />
        </label>
        {photo && <button type="button" onClick={() => setPhoto(null)} aria-label={t.cancel} className="ms-2 align-middle text-[#6b5a4c]"><X size={16} /></button>}
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-800">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={sending} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#866632] px-4 text-xs font-bold text-white disabled:opacity-60">
          {sending && <Loader2 size={14} className="animate-spin" />}{t.send}</button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-[#ebe2d5] px-4 text-xs font-bold text-[#59483B]">{t.cancel}</button>
      </div>
    </form>
  );
}

/** Shown on the tracking page when the order is delivered: one review per purchased product. */
export default function OrderReviewForms({ items, reference, phone, language }: {
  items: Array<{ productId: string; name: string }>; reference: string; phone: string; language: Lang;
}) {
  const t = T[language] || T.fr;
  const [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, string>>({});
  if (!items.length) return null;
  return (
    <section className="rounded-xl border border-[#e8dfd1] bg-[#F7F3ED] p-4" aria-label={t.title}>
      <p className="text-sm font-bold text-[#59483B]">{t.title}</p>
      <p className="mt-1 text-xs leading-5 text-[#6b5a4c]">{t.intro}</p>
      <ul className="mt-3 space-y-3">
        {items.map(item => (
          <li key={item.productId}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#59483B]">{item.name}</span>
              {done[item.productId]
                ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#3f5a3b]"><CheckCircle2 size={14} />{done[item.productId]}</span>
                : open !== item.productId && <button type="button" onClick={() => setOpen(item.productId)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#B89455] bg-white px-3 text-xs font-bold text-[#59483B]"><Star size={14} />{t.write}</button>}
            </div>
            {open === item.productId && !done[item.productId] && (
              <ReviewForm item={item} reference={reference} phone={phone} language={language}
                onCancel={() => setOpen(null)} onDone={msg => { setDone(d => ({ ...d, [item.productId]: msg })); setOpen(null); }} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
