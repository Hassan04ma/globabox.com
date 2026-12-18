import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import type { Language } from '../types';

/** Campaign film (Pexels licence: free commercial use). Loaded only when the section comes into view. */
const FILM_SRC = 'https://videos.pexels.com/video-files/6874763/6874763-hd_1920_1080_25fps.mp4';
const FILM_POSTER = 'https://images.pexels.com/videos/6874763/pexels-photo-6874763.jpeg?auto=compress&cs=tinysrgb&w=1920';

const COPY = {
  fr: { eyebrow: 'LE FILM', title: 'L’art du détail', text: 'Bijoux dorés, perles et finitions soignées : une sélection pensée pour sublimer chaque tenue.', cta: 'Découvrir les bijoux', play: 'Lire la vidéo', pause: 'Mettre la vidéo en pause' },
  ar: { eyebrow: 'الفيلم', title: 'فن التفاصيل', text: 'مجوهرات ذهبية ولآلئ ولمسات راقية: تشكيلة مختارة لتكمل كل إطلالة.', cta: 'اكتشف المجوهرات', play: 'تشغيل الفيديو', pause: 'إيقاف الفيديو' },
  en: { eyebrow: 'THE FILM', title: 'The art of detail', text: 'Golden jewelry, pearls and careful finishes: a selection made to elevate every look.', cta: 'Discover jewelry', play: 'Play video', pause: 'Pause video' }
} as const;

export default function CampaignFilm({ language, onSelectDepartment }: { language: Language; onSelectDepartment: (id: string) => void }) {
  const t = COPY[language] || COPY.fr;
  const rtl = language === 'ar';
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [load, setLoad] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    try { setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { /* ignore */ }
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setLoad(true); return; }
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setLoad(true); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);

  const toggle = () => {
    const v = videoRef.current; if (!v) return;
    if (v.paused) { void v.play().catch(() => undefined); setPlaying(true); } else { v.pause(); setPlaying(false); }
  };

  return (
    <section ref={sectionRef} className="gb-film relative mx-auto mt-10 w-full max-w-[1680px] overflow-hidden px-0 sm:px-6 lg:px-10" aria-label={t.title}>
      <div className="relative h-[380px] overflow-hidden bg-[#59483B] sm:h-[460px] sm:rounded-2xl lg:h-[540px]">
        <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" poster={FILM_POSTER}
          src={load ? FILM_SRC : undefined} autoPlay={!reduced} muted loop playsInline preload="none" aria-hidden="true" />
        <div className={'absolute inset-0 ' + (rtl ? 'bg-gradient-to-l' : 'bg-gradient-to-r') + ' from-[#59483B]/85 via-[#59483B]/45 to-transparent'} />
        <div className={'absolute inset-y-0 flex max-w-[520px] flex-col justify-center px-6 sm:px-12 lg:px-20 ' + (rtl ? 'right-0 text-right' : 'left-0')}>
          <span className="mb-4 inline-flex items-center gap-3 text-[11px] font-semibold tracking-[.3em] text-[#E6CF9F]"><span className="h-px w-8 bg-[#B89455]" />{t.eyebrow}</span>
          <h2 className="gb-hero-title text-[40px] leading-[1.05] text-white sm:text-[54px] lg:text-[64px]">{t.title}</h2>
          <p className="mt-4 max-w-[400px] text-[14px] leading-7 text-white/85 sm:text-[15px]">{t.text}</p>
          <button type="button" onClick={() => onSelectDepartment('bijoux')} className="mt-7 inline-flex min-h-11 w-fit items-center gap-3 rounded-full bg-[#F7F3ED] px-6 text-[12px] font-semibold tracking-wide text-[#59483B] transition hover:bg-[#B89455] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E6CF9F]">
            {t.cta}<ArrowRight size={16} className={rtl ? 'rotate-180' : ''} aria-hidden="true" />
          </button>
        </div>
        <button type="button" onClick={toggle} aria-label={playing ? t.pause : t.play}
          className={'absolute bottom-5 flex h-11 w-11 items-center justify-center rounded-full border border-white/40 bg-white/15 text-white backdrop-blur transition hover:bg-white/30 ' + (rtl ? 'left-5' : 'right-5')}>
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>
      </div>
    </section>
  );
}
