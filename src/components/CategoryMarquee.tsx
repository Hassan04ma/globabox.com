import { useEffect, useRef } from 'react';
import { squareSrc, squareSrcSet } from '../utils/responsiveImage';

export interface MarqueeItem { id: string; label: string; image: string; position?: string; zoom?: number }

/**
 * Category tiles that glide on their own, in a loop, on every screen size.
 * They stop while the visitor hovers, touches, drags or focuses them, and start again a moment later.
 */
export default function CategoryMarquee({ items, onSelect, ariaLabel }: { items: MarqueeItem[]; onSelect: (id: string) => void; ariaLabel: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const resumeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const el = scroller.current;
    if (!el || items.length === 0) return;
    let reduced = false;
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* ignore */ }
    if (reduced) return;
    let raf = 0;
    let last = performance.now();
    let pos = el.scrollLeft;
    const speed = 38; // px per second
    const tick = (now: number) => {
      const dt = Math.min(now - last, 64) / 1000;
      last = now;
      const half = el.scrollWidth / 2;
      if (!paused.current && half > el.clientWidth) {
        pos += speed * dt;
        if (pos >= half) pos -= half;
        el.scrollLeft = pos;
      } else {
        pos = el.scrollLeft >= half ? el.scrollLeft - half : el.scrollLeft;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [items.length]);

  const pause = () => { paused.current = true; window.clearTimeout(resumeTimer.current); };
  const resumeSoon = (ms = 2500) => { window.clearTimeout(resumeTimer.current); resumeTimer.current = window.setTimeout(() => { paused.current = false; }, ms); };
  useEffect(() => () => window.clearTimeout(resumeTimer.current), []);

  const loop = [...items, ...items];
  return (
    <div ref={scroller} dir="ltr" aria-label={ariaLabel} role="region"
      className="gb-marquee no-scrollbar overflow-x-auto"
      onPointerEnter={e => { if (e.pointerType === 'mouse') pause(); }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') resumeSoon(600); }}
      onTouchStart={pause} onTouchEnd={() => resumeSoon(3000)}
      onWheel={() => { pause(); resumeSoon(2500); }}
      onFocusCapture={pause} onBlurCapture={() => resumeSoon(1500)}>
      <ul className="flex w-max gap-3 py-1 sm:gap-4 2xl:gap-5">
        {loop.map((item, i) => {
          const clone = i >= items.length;
          return (
            <li key={item.id + (clone ? '-b' : '')} className="w-[118px] shrink-0 sm:w-[140px] lg:w-[160px] 2xl:w-[190px]" aria-hidden={clone || undefined}>
              <button type="button" tabIndex={clone ? -1 : 0} onClick={() => onSelect(item.id)}
                className="gb-category-tile gb-tilt group flex w-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#efe8de] bg-white text-center hover:border-[#B89455] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89455]">
                <span className="aspect-square w-full overflow-hidden bg-[#F7F3ED]">
                  <img src={squareSrc(item.image)} srcSet={squareSrcSet(item.image)} alt="" loading="lazy" decoding="async" width="300" height="300" draggable={false}
                    style={item.position || item.zoom ? { objectPosition: item.position, transform: item.zoom ? `scale(${item.zoom})` : undefined } : undefined}
                    className="h-full w-full object-cover transition duration-500 group-hover:brightness-105" />
                </span>
                <span className="flex min-h-10 items-center justify-center px-1 py-2 text-[12px] font-semibold text-[#59483B] sm:text-[13px] 2xl:min-h-12 2xl:text-[15px]">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
