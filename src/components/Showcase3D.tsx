import type React from 'react';
import { useEffect, useState } from 'react';
import type { Language } from '../types';
import { squareSrc } from '../utils/responsiveImage';

export interface ShowcaseItem { id: string; label: string; image: string; position?: string; zoom?: number }

const COPY = {
  fr: { eyebrow: 'COLLECTION 360°', title: 'Nos univers', hint: 'Survolez pour arrêter, cliquez pour découvrir' },
  ar: { eyebrow: 'تشكيلة 360°', title: 'عوالمنا', hint: 'مرّر المؤشر للإيقاف واضغط للاكتشاف' },
  en: { eyebrow: '360° COLLECTION', title: 'Our worlds', hint: 'Hover to pause, click to discover' }
} as const;

/** A slowly turning 3D carousel of the categories (pure CSS 3D, no library). */
export default function Showcase3D({ language, items, onSelect }: { language: Language; items: ShowcaseItem[]; onSelect: (id: string) => void }) {
  const t = COPY[language] || COPY.fr;
  const [radius, setRadius] = useState(330);
  const [card, setCard] = useState(190);

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      const c = w < 640 ? 118 : w < 1024 ? 160 : w < 1536 ? 200 : 240;
      setCard(c);
      setRadius(Math.round((c + 22) / (2 * Math.tan(Math.PI / Math.max(items.length, 3)))));
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [items.length]);

  if (items.length < 3) return null;
  const step = 360 / items.length;

  return (
    <section className="gb-showcase gb-reveal mx-auto mt-12 w-full max-w-[1680px] overflow-hidden px-3 sm:px-6 lg:px-10" aria-label={t.title}>
      <div className="text-center">
        <span className="inline-flex items-center gap-3 text-[11px] font-semibold tracking-[.3em] text-[#9c7b43]"><span className="h-px w-8 bg-[#B89455]" />{t.eyebrow}<span className="h-px w-8 bg-[#B89455]" /></span>
        <h2 className="gb-hero-title mt-3 text-[34px] text-[#59483B] sm:text-[44px]">{t.title}</h2>
        <p className="mt-1 text-[12px] text-[#8a7a6b]">{t.hint}</p>
      </div>
      <div className="gb-showcase-stage relative mx-auto mt-6" style={{ height: Math.round(card * 1.25) + 70 }}>
        <ul className="gb-showcase-ring" style={{ width: card, height: Math.round(card * 1.25), ['--gb-r' as string]: `${radius}px` } as React.CSSProperties}>
          {items.map((item, i) => (
            <li key={item.id} className="gb-showcase-card" style={{ transform: `rotateY(${i * step}deg) translateZ(${radius}px)`, width: card, height: Math.round(card * 1.25) }}>
              <button type="button" onClick={() => onSelect(item.id)} className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#efe8de] bg-white shadow-[0_18px_40px_rgba(89,72,59,.14)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
                <span className="relative w-full flex-1 overflow-hidden bg-[#F7F3ED]">
                  <img src={squareSrc(item.image, 400)} alt="" loading="lazy" decoding="async" draggable={false}
                    style={{ objectPosition: item.position, transform: item.zoom ? `scale(${item.zoom})` : undefined }}
                    className="absolute inset-0 h-full w-full object-cover" />
                </span>
                <span className="py-2.5 text-center text-[12px] font-semibold text-[#59483B] sm:text-[14px]">{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
