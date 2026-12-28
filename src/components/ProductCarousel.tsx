import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { Language } from '../types';

const AUTOPLAY_MS = 3500, SLIDE_MS = 520;
/** Cartes visibles : 5 sur grand écran, 4 sur ordinateur, 3 sur tablette, 2 sur téléphone. */
export const visibleFor = (width: number) => width >= 1440 ? 5 : width >= 1024 ? 4 : width >= 640 ? 3 : 2;
const mod = (n: number, m: number) => ((n % m) + m) % m;
/** Place d'une carte (0 = première visible) pour une position donnée. La boucle est continue sans copier de carte. */
export const slotOf = (item: number, position: number, count: number) => { const s = mod(item - position, count); return s > count - 1 ? s - count : s; };

interface Props { language: Language; label: string; items: Array<{ key: string; node: ReactNode }> }

export default function ProductCarousel({ language, label, items }: Props) {
  const L = (fr: string, ar: string, en: string) => language === 'ar' ? ar : language === 'en' ? en : fr;
  const rtl = language === 'ar', count = items.length;
  const [visible, setVisible] = useState(() => visibleFor(window.innerWidth));
  const loop = count > visible;
  const root = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null);
  const position = useRef(0), goal = useRef(0), frame = useRef(0), dragged = useRef(false);
  const drag = useRef<{ id: number; x: number; y: number; from: number; active: boolean; last: number; time: number; speed: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [hover, setHover] = useState(false), [focus, setFocus] = useState(false), [touching, setTouching] = useState(false), [onScreen, setOnScreen] = useState(false), [tabVisible, setTabVisible] = useState(true);
  const reduced = useRef(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  // Mouvement réduit : rien ne défile tant que le visiteur ne le demande pas.
  const [paused, setPaused] = useState(reduced.current);

  const paint = useCallback(() => {
    const el = track.current; if (!el) return;
    // Flèches centrées sur la photo carrée, quelle que soit la largeur des cartes.
    const first = el.children[0] as HTMLElement | undefined; if (first) root.current?.style.setProperty('--gb-arrow', `${12 + first.offsetWidth / 2}px`);
    const cells = el.children, step = cells.length > 1 ? Math.abs((cells[1] as HTMLElement).offsetLeft - (cells[0] as HTMLElement).offsetLeft) : 0;
    for (let i = 0; i < cells.length; i++) (cells[i] as HTMLElement).style.transform = loop ? `translate3d(${(slotOf(i, position.current, count) - i) * step * (rtl ? -1 : 1)}px,0,0)` : '';
  }, [count, loop, rtl]);
  const stepPx = () => { const c = track.current?.children; return c && c.length > 1 ? Math.abs((c[1] as HTMLElement).offsetLeft - (c[0] as HTMLElement).offsetLeft) : 1; };

  const slideTo = useCallback((target: number) => {
    cancelAnimationFrame(frame.current);
    const from = position.current, start = performance.now();
    goal.current = target;
    setIndex(mod(target, count));
    if (reduced.current) { position.current = goal.current = mod(target, count); paint(); return; }
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / SLIDE_MS), eased = 1 - Math.pow(1 - p, 3);
      position.current = from + (target - from) * eased; paint();
      if (p < 1) frame.current = requestAnimationFrame(tick); else { position.current = goal.current = mod(target, count); paint(); }
    };
    frame.current = requestAnimationFrame(tick);
  }, [count, paint]);
  // Part de la destination en cours : des clics rapides s'additionnent au lieu de s'annuler.
  const move = useCallback((by: number) => slideTo(goal.current + by), [slideTo]);

  useLayoutEffect(() => { if (!loop) { cancelAnimationFrame(frame.current); position.current = goal.current = 0; setIndex(0); } paint(); }, [paint, loop, visible]);
  useEffect(() => {
    const resize = () => { setVisible(visibleFor(window.innerWidth)); paint(); };
    window.addEventListener('resize', resize);
    const seen = () => setTabVisible(!document.hidden); document.addEventListener('visibilitychange', seen);
    const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: .25 });
    if (root.current) io?.observe(root.current);
    return () => { window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', seen); io?.disconnect(); cancelAnimationFrame(frame.current); };
  }, [paint]);

  const running = loop && !paused && !hover && !focus && !touching && onScreen && tabVisible;
  useEffect(() => { if (!running) return; const t = window.setTimeout(() => move(1), AUTOPLAY_MS); return () => window.clearTimeout(t); }, [running, index, move]);

  // Glisser au doigt ou à la souris. touch-action: pan-y laisse le défilement vertical de la page au navigateur.
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!loop || (e.pointerType === 'mouse' && e.button !== 0)) return;
    dragged.current = false; setTouching(true);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: position.current, active: false, last: e.clientX, time: e.timeStamp, speed: 0 };
  };
  const moveDrag = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.active) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return;
      d.active = true; dragged.current = true; cancelAnimationFrame(frame.current); d.from = position.current; d.x = e.clientX; d.last = e.clientX; d.time = e.timeStamp;
      e.currentTarget.setPointerCapture(e.pointerId); return;
    }
    const elapsed = e.timeStamp - d.time; if (elapsed > 0) d.speed = (e.clientX - d.last) / elapsed;
    d.last = e.clientX; d.time = e.timeStamp;
    position.current = d.from - dx / stepPx() * (rtl ? -1 : 1); paint();
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    drag.current = null; setTouching(false);
    if (!d.active) return;
    const travelled = position.current - d.from, flick = e.timeStamp - d.time < 80 && Math.abs(d.speed) > .35 ? -Math.sign(d.speed) * (rtl ? -1 : 1) * .5 : 0;
    slideTo(Math.round(d.from + travelled + flick));
    // Le clic qui suit un glissement n'ouvre pas le produit.
    window.setTimeout(() => { dragged.current = false; }, 60);
  };
  const keys = (e: KeyboardEvent) => { if (!loop || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return; e.preventDefault(); move((e.key === 'ArrowRight') !== rtl ? 1 : -1); };

  const pages = Math.ceil(count / visible), page = Math.min(pages - 1, Math.floor(index / visible));
  const arrow = 'absolute top-[var(--gb-arrow,30%)] z-10 -mt-5 flex h-10 w-10 sm:-mt-[22px] sm:h-11 sm:w-11 items-center justify-center rounded-full border border-[#e6dccd] bg-white/95 text-[#59483B] shadow-[0_6px_18px_rgba(89,72,59,.14)] transition hover:border-[#B89455] hover:text-[#8f6f3c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89455]';
  return (
    <div ref={root} role="group" aria-roledescription={L('carrousel', 'شريط منتجات', 'carousel')} aria-label={label} data-carousel data-running={running} onKeyDown={keys}
      onPointerEnter={e => { if (e.pointerType === 'mouse') setHover(true); }} onPointerLeave={() => setHover(false)}
      onFocus={e => { if ((e.target as HTMLElement).matches(':focus-visible')) setFocus(true); }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocus(false); }}>
      <div className="relative">
        {/* clip : contrairement à hidden, la zone ne peut pas être décalée par une recherche dans la page ou un focus. */}
        <div className="overflow-hidden py-3 [overflow:clip]">
          <div ref={track} className={`flex gap-3 sm:gap-5 ${loop ? 'cursor-grab select-none active:cursor-grabbing' : 'justify-center'}`} style={loop ? { touchAction: 'pan-y' } : undefined}
            onPointerDown={down} onPointerMove={moveDrag} onPointerUp={up} onPointerCancel={up} onDragStart={e => e.preventDefault()}
            onClickCapture={e => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); } }}>
            {items.map((item, i) => { const shown = !loop || slotOf(i, index, count) < visible; return (
              <div key={item.key} data-slide={i} data-visible={shown} inert={!shown} className="shrink-0 grow-0 will-change-transform [--gap:12px] sm:[--gap:20px]" style={{ width: `calc((100% - ${visible - 1} * var(--gap)) / ${visible})` }}>{item.node}</div>
            ); })}
          </div>
        </div>
        {loop && <>
          <button type="button" onClick={() => move(-1)} aria-label={L('Produits précédents', 'المنتجات السابقة', 'Previous products')} className={`${arrow} start-1 sm:-start-3 lg:-start-5`}>{rtl ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}</button>
          <button type="button" onClick={() => move(1)} aria-label={L('Produits suivants', 'المنتجات التالية', 'Next products')} className={`${arrow} end-1 sm:-end-3 lg:-end-5`}>{rtl ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}</button>
        </>}
      </div>
      {loop && <div className="mt-2 flex items-center justify-center gap-3">
        <div className="flex items-center">{Array.from({ length: pages }, (_, i) => (
          <button key={i} type="button" onClick={() => slideTo(i * visible)} aria-label={L(`Page ${i + 1} sur ${pages}`, `الصفحة ${i + 1} من ${pages}`, `Page ${i + 1} of ${pages}`)} aria-current={i === page ? 'true' : undefined} className="flex h-8 min-w-6 items-center justify-center px-1">
            <span className={`h-1.5 rounded-full transition-all motion-reduce:transition-none ${i === page ? 'w-5 bg-[#B89455]' : 'w-1.5 bg-[#ddd0bc]'}`} /></button>))}</div>
        <button type="button" onClick={() => setPaused(p => !p)} aria-pressed={paused} data-carousel-toggle aria-label={paused ? L('Reprendre le défilement', 'تشغيل التمرير', 'Resume the slideshow') : L('Mettre le défilement en pause', 'إيقاف التمرير', 'Pause the slideshow')} className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e6dccd] text-[#7f6334] hover:border-[#B89455]">{paused ? <Play size={15} /> : <Pause size={15} />}</button>
      </div>}
    </div>
  );
}
