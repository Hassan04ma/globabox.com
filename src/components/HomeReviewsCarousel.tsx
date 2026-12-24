import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { BadgeCheck, ChevronLeft, ChevronRight, MapPin, Star } from 'lucide-react';

type Lang = 'fr' | 'ar' | 'en';
interface Review { id: string; name: string; city: string; rating: number; comment: string; verified: boolean; createdAt: string; photo?: string; productName?: string }

const T = {
  fr: { eyebrow: 'AVIS CLIENTS', title: 'Ils ont choisi GLOBABOX', intro: 'Avis publiés après vérification par notre équipe.', verified: 'Achat vérifié', prev: 'Avis précédents', next: 'Avis suivants', page: 'Page', of: 'sur', more: 'Lire la suite', less: 'Réduire', client: 'Client', stars: 'sur 5 étoiles', photo: 'Photo du client', carousel: 'Avis clients', pause: 'Défilement en pause' },
  ar: { eyebrow: 'آراء الزبناء', title: 'اختارو GLOBABOX', intro: 'آراء كتنشر من بعد ما كيراجعها الفريق ديالنا.', verified: 'شراء مؤكد', prev: 'الآراء السابقة', next: 'الآراء التالية', page: 'صفحة', of: 'من', more: 'قرا الباقي', less: 'صغّر', client: 'زبون', stars: 'من 5 نجوم', photo: 'صورة الزبون', carousel: 'آراء الزبناء', pause: 'التمرير متوقف' },
  en: { eyebrow: 'CUSTOMER REVIEWS', title: 'They chose GLOBABOX', intro: 'Reviews are published after our team checks them.', verified: 'Verified purchase', prev: 'Previous reviews', next: 'Next reviews', page: 'Page', of: 'of', more: 'Read more', less: 'Show less', client: 'Customer', stars: 'out of 5 stars', photo: 'Customer photo', carousel: 'Customer reviews', pause: 'Rotation paused' },
} as const;

const AUTOPLAY_MS = 5000;
const RESUME_AFTER_MS = 8000;
const LONG = 220;

function usePerView() {
  const get = () => (typeof window === 'undefined' ? 1 : window.matchMedia('(min-width: 1024px)').matches ? 3 : window.matchMedia('(min-width: 640px)').matches ? 2 : 1);
  const [n, setN] = useState(get);
  useEffect(() => {
    const on = () => setN(get());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return n;
}

/**
 * Homepage testimonials: approved reviews that the admin featured (max 20).
 * Hidden entirely until the server reports enough of them. Loaded only when the section nears the screen.
 */
export default function HomeReviewsCarousel({ language }: { language: Lang }) {
  const t = T[language] || T.fr;
  const rtl = language === 'ar';
  const anchor = useRef<HTMLElement | null>(null);
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [page, setPage] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [interactedAt, setInteractedAt] = useState(0);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const reduced = useMemo(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, []);
  const perView = usePerView();
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);

  // Lazy: fetch once the section is close to the viewport.
  useEffect(() => {
    const node = anchor.current; if (!node) return;
    let done = false;
    const load = () => {
      if (done) return; done = true;
      fetch('/api/reviews/featured').then(r => (r.ok ? r.json() : null)).then((d: any) => {
        setReviews(d?.show && Array.isArray(d.reviews) ? d.reviews : []);
      }).catch(() => setReviews([]));
    };
    if (typeof IntersectionObserver === 'undefined') { load(); return; }
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { load(); io.disconnect(); } }, { rootMargin: '600px' });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const pages = reviews ? Math.max(1, Math.ceil(reviews.length / perView)) : 1;
  useEffect(() => { if (page >= pages) setPage(0); }, [pages, page]);

  const interact = useCallback(() => setInteractedAt(Date.now()), []);
  const go = useCallback((p: number) => { setPage(((p % pages) + pages) % pages); }, [pages]);
  const paused = hovered || focused || reduced || Object.values(expanded).some(Boolean);

  useEffect(() => {
    if (!reviews?.length || pages < 2 || paused) return;
    const wait = Math.max(AUTOPLAY_MS, interactedAt + RESUME_AFTER_MS - Date.now());
    const id = window.setTimeout(() => setPage(p => (p + 1) % pages), wait);
    return () => window.clearTimeout(id);
  }, [page, pages, paused, interactedAt, reviews]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); interact();
    const forward = (e.key === 'ArrowRight') !== rtl;
    go(page + (forward ? 1 : -1));
  };
  const onDown = (e: PointerEvent) => { if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; };
  const onUp = (e: PointerEvent) => {
    const s = swipe.current; swipe.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    interact();
    const forward = (dx < 0) !== rtl; // swipe towards the start of the reading direction = next
    go(page + (forward ? 1 : -1));
  };

  if (!reviews || reviews.length === 0) return <div ref={el => { anchor.current = el; }} aria-hidden="true" />;

  const dateFmt = new Intl.DateTimeFormat(language === 'ar' ? 'ar-MA' : language === 'en' ? 'en-GB' : 'fr-FR', { month: 'long', year: 'numeric' });
  const fmtDate = (s: string) => { const d = new Date(s.replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z')); return isNaN(+d) ? '' : dateFmt.format(d); };
  // The last page is filled with the final reviews instead of leaving empty slots.
  const offset = Math.max(0, Math.min(page * perView, reviews.length - perView));
  const Prev = rtl ? ChevronRight : ChevronLeft, Next = rtl ? ChevronLeft : ChevronRight;

  return (
    <section id="avis-clients" ref={el => { anchor.current = el; }} dir={rtl ? 'rtl' : 'ltr'} lang={language} aria-roledescription="carousel" aria-label={t.carousel}
      className="border-t border-[#efe7da] bg-[#F7F3ED] py-14 sm:py-20"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocused(false); }}>
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[.28em] text-[#7f6334]">{t.eyebrow}</p>
            <h2 className="mt-2 font-serif text-[26px] font-medium leading-tight text-[#59483B] sm:text-[32px]">{t.title}</h2>
            <p className="mt-2 text-[13px] text-[#6b5a4c]">{t.intro}</p>
          </div>
          {pages > 1 && <div className="flex gap-2">
            <button type="button" onClick={() => { interact(); go(page - 1); }} aria-label={t.prev}
              className="grid h-11 w-11 place-items-center rounded-full border border-[#d9cdbb] bg-white text-[#59483B] transition hover:border-[#B89455] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]"><Prev size={20} strokeWidth={1.6} /></button>
            <button type="button" onClick={() => { interact(); go(page + 1); }} aria-label={t.next}
              className="grid h-11 w-11 place-items-center rounded-full border border-[#d9cdbb] bg-white text-[#59483B] transition hover:border-[#B89455] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]"><Next size={20} strokeWidth={1.6} /></button>
          </div>}
        </div>

        <div tabIndex={0} onKeyDown={onKey} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { swipe.current = null; }}
          aria-live={paused ? 'polite' : 'off'} style={{ touchAction: 'pan-y' }}
          className="overflow-hidden rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B89455]">
          <ul className="flex transition-transform duration-700 ease-out motion-reduce:transition-none"
            style={{ transform: `translateX(${(rtl ? 1 : -1) * (offset / reviews.length) * 100}%)`, width: `${(reviews.length / perView) * 100}%` }}>
            {reviews.map((r, i) => {
              const visible = i >= offset && i < offset + perView;
              const long = r.comment.length > LONG, open = !!expanded[r.id];
              return (
                <li key={r.id} role="group" aria-roledescription="slide" aria-label={`${i + 1} / ${reviews.length}`} aria-hidden={!visible}
                  style={{ width: `${100 / reviews.length}%` }} className="px-2 sm:px-3">
                  <article className="flex h-full flex-col bg-white p-6 shadow-[0_1px_0_rgba(89,72,59,.06)] ring-1 ring-[#ece4d8]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-0.5" role="img" aria-label={`${r.rating} ${t.stars}`}>
                        {[1, 2, 3, 4, 5].map(n => <Star key={n} size={15} aria-hidden="true" className={n <= r.rating ? 'fill-[#B89455] text-[#B89455]' : 'text-[#ddd2c2]'} />)}
                      </div>
                      {r.verified && <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4f6b4a]"><BadgeCheck size={14} aria-hidden="true" />{t.verified}</span>}
                    </div>
                    {r.productName && <p className="mt-3 line-clamp-1 text-[11px] uppercase tracking-[.14em] text-[#7f6334]">{r.productName}</p>}
                    <blockquote className="mt-3 flex-1 text-[14px] leading-6 text-[#59483B]">
                      <p dir="auto" className={long && !open ? 'line-clamp-5' : ''}>« {r.comment} »</p>
                      {long && <button type="button" tabIndex={visible ? 0 : -1} aria-expanded={open}
                        onClick={() => { interact(); setExpanded(x => ({ ...x, [r.id]: !open })); }}
                        className="mt-2 text-[12px] font-semibold text-[#7f6334] underline underline-offset-4 hover:text-[#59483B]">{open ? t.less : t.more}</button>}
                    </blockquote>
                    {r.photo && <img src={r.photo} alt={t.photo} loading="lazy" decoding="async" width={160} height={160}
                      className="mt-4 h-24 w-24 rounded-sm object-cover ring-1 ring-[#ece4d8]" />}
                    <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0e9de] pt-4 text-[12px] text-[#6b5a4c]">
                      <span className="font-semibold text-[#59483B]">{r.name || t.client}{r.city && <span className="ms-2 inline-flex items-center gap-1 font-normal text-[#6b5a4c]"><MapPin size={12} aria-hidden="true" />{r.city}</span>}</span>
                      <time dateTime={r.createdAt}>{fmtDate(r.createdAt)}</time>
                    </footer>
                  </article>
                </li>
              );
            })}
          </ul>
        </div>

        {pages > 10 && <p className="mt-6 text-center text-[12px] font-semibold tracking-[.2em] text-[#6b5a4c]" aria-live="polite"><span dir="ltr">{page + 1} / {pages}</span></p>}
        {pages > 1 && pages <= 10 && <div className="mt-6 flex justify-center gap-0.5" role="group" aria-label={t.carousel}>
          {Array.from({ length: pages }, (_, p) => (
            <button key={p} type="button" onClick={() => { interact(); go(p); }} aria-label={`${t.page} ${p + 1} ${t.of} ${pages}`} aria-current={p === page}
              className="group grid h-6 min-w-6 place-items-center px-1">
              <span className={'block h-2 rounded-full transition-all ' + (p === page ? 'w-6 bg-[#B89455]' : 'w-2 bg-[#d9cdbb] group-hover:bg-[#B89455]')} />
            </button>
          ))}
        </div>}
      </div>
    </section>
  );
}
