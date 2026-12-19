import { useEffect, useRef } from 'react';
import { squareSrc, squareSrcSet } from '../utils/responsiveImage';

export interface MarqueeItem { id: string; label: string; image: string; position?: string; zoom?: number }

/**
 * Category tiles that glide on their own, in a loop, on every screen size.
 * They stop while the visitor hovers, touches, drags or focuses them, and start again a moment later.
 */
/** Four copies so the strip always overflows, even on very wide screens. */
const COPIES = 4;

export default function CategoryMarquee({ items, onSelect, ariaLabel }: { items: MarqueeItem[]; onSelect: (id: string) => void; ariaLabel: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const resumeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const el = scroller.current;
    if (!el || items.length === 0) return;
    let raf = 0;
    let last = performance.now();
    let pos = el.scrollLeft;
    const speed = 38; // px per second
    const tick = (now: number) => {
      const dt = Math.min(now - last, 64) / 1000;
      last = now;
      const set = el.scrollWidth / COPIES; // width of one full set of categories
      if (!paused.current) {
        pos += speed * dt;
        if (pos >= set) pos -= set;
        el.scrollLeft = pos;
      } else {
        pos = el.scrollLeft >= set ? el.scrollLeft - set : el.scrollLeft;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [items.length]);

  const pause = () => { paused.current = true; window.clearTimeout(resumeTimer.current); };
  const resumeSoon = (ms = 2500) => { window.clearTimeout(resumeTimer.current); resumeTimer.current = window.setTimeout(() => { paused.current = false; }, ms); };
  useEffect(() => () => window.clearTimeout(resumeTimer.current), []);

  const loop = Array.from({ length: COPIES }, () => items).flat();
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
            <li key={item.id + '-' + i} className="w-[132px] shrink-0 sm:w-[160px] lg:w-[190px] 2xl:w-[220px]" aria-hidden={clone || undefined}>
              <button type="button" tabIndex={clone ? -1 : 0} onClick={() => onSelect(item.id)}
                className="gb-category-tile gb-tilt group relative block aspect-[4/5] w-full overflow-hidden rounded-2xl bg-[#F7F3ED] text-center shadow-[0_6px_18px_rgba(89,72,59,.08)] ring-1 ring-[#efe8de] transition hover:ring-[#B89455] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89455]">
                <img src={squareSrc(item.image)} srcSet={squareSrcSet(item.image)} alt="" loading="eager" decoding="async" width="300" height="375" draggable={false}
                  style={item.position || item.zoom ? { objectPosition: item.position, transform: item.zoom ? `scale(${item.zoom})` : undefined } : undefined}
                  className="gb-cat-photo absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.06]" />
                <span className="absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-t from-[#3d3027]/75 via-[#3d3027]/25 to-transparent" aria-hidden="true" />
                <span className="absolute inset-x-0 bottom-0 flex flex-col items-center pb-3 sm:pb-4">
                  <span className="text-[13px] font-semibold tracking-wide text-white drop-shadow sm:text-[15px] 2xl:text-[17px]">{item.label}</span>
                  <span className="mt-1 h-px w-6 bg-[#E6CF9F] transition-all duration-500 group-hover:w-12" aria-hidden="true" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
