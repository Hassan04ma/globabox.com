import { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, Truck } from 'lucide-react';
import type { Language } from '../types';

const COPY = {
  fr: { eyebrow: 'NOTRE BOUTIQUE', title: 'GLOBABOX à Agadir', text: 'Notre boutique est basée à Agadir. Nous livrons partout au Maroc, avec paiement à la réception.', city: 'Agadir, Souss-Massa — Maroc', delivery: 'Livraison dans tout le Maroc', directions: 'Itinéraire Google Maps', map: 'Carte : GLOBABOX à Agadir' },
  ar: { eyebrow: 'متجرنا', title: 'GLOBABOX في أكادير', text: 'متجرنا موجود في مدينة أكادير، ونوصل لجميع مدن المغرب مع الدفع عند الاستلام.', city: 'أكادير، سوس ماسة — المغرب', delivery: 'التوصيل لجميع مدن المغرب', directions: 'الاتجاهات على Google Maps', map: 'خريطة: GLOBABOX في أكادير' },
  en: { eyebrow: 'OUR STORE', title: 'GLOBABOX in Agadir', text: 'Our store is based in Agadir. We deliver everywhere in Morocco, with cash on delivery.', city: 'Agadir, Souss-Massa — Morocco', delivery: 'Delivery across Morocco', directions: 'Directions on Google Maps', map: 'Map: GLOBABOX in Agadir' }
} as const;

const EMBED = 'https://www.google.com/maps?q=Agadir%2C%20Maroc&z=12&output=embed';
const DIRECTIONS = 'https://www.google.com/maps/search/?api=1&query=Agadir%2C+Maroc';

/** Store location (Agadir). The map loads only when the section is about to appear, so the page stays light. */
export default function StoreLocation({ language, mapsLink }: { language: Language; mapsLink?: string }) {
  const t = COPY[language] || COPY.fr;
  const ref = useRef<HTMLElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setShow(true); return; }
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { setShow(true); io.disconnect(); } }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section ref={ref} id="store-location" dir={language === 'ar' ? 'rtl' : 'ltr'} className="gb-reveal mx-auto w-full max-w-[1680px] px-4 py-14 sm:px-6 lg:px-10 lg:py-20" aria-labelledby="store-location-title">
      <div className="grid overflow-hidden rounded-3xl border border-[#e8dfd1] bg-white shadow-[0_18px_50px_rgba(89,72,59,.08)] lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
        <div className="flex flex-col justify-center p-8 sm:p-12 lg:p-16">
          <span className="inline-flex items-center gap-3 text-[11px] font-semibold tracking-[.3em] text-[#7f6334]"><span className="h-px w-8 bg-[#B89455]" />{t.eyebrow}</span>
          <h2 id="store-location-title" className="gb-hero-title mt-3 text-[34px] leading-tight text-[#59483B] sm:text-[44px]">{t.title}</h2>
          <p className="mt-4 max-w-[440px] text-[14px] leading-7 text-[#6b5a4c] sm:text-[15px]">{t.text}</p>
          <ul className="mt-6 space-y-3 text-[14px] text-[#59483B]">
            <li className="flex items-center gap-3"><MapPin size={18} className="shrink-0 text-[#B89455]" aria-hidden="true" />{t.city}</li>
            <li className="flex items-center gap-3"><Truck size={18} className="shrink-0 text-[#B89455]" aria-hidden="true" />{t.delivery}</li>
          </ul>
          <a href={mapsLink || DIRECTIONS} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex min-h-11 w-fit items-center gap-3 rounded-full bg-[#866632] px-6 text-[12px] font-semibold tracking-wide text-white transition hover:bg-[#6f5427]">
            <Navigation size={16} aria-hidden="true" />{t.directions}
          </a>
        </div>
        <div className="relative min-h-[320px] bg-[#efe6d8] sm:min-h-[380px] lg:min-h-[460px]">
          {show
            ? <iframe title={t.map} src={EMBED} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="absolute inset-0 h-full w-full border-0 [filter:sepia(.18)_saturate(.9)]" allowFullScreen />
            : <div className="absolute inset-0 flex items-center justify-center text-[#B89455]"><MapPin size={36} aria-hidden="true" /></div>}
        </div>
      </div>
    </section>
  );
}
