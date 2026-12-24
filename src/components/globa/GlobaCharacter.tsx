import React, { useEffect, useRef, useState } from 'react';

/**
 * GLOBA — layered character built from the official illustration.
 *
 * What is really animated (no full-image stretching):
 * - blinking: a pre-rendered "closed eyes" layer shown for ~120 ms at random intervals;
 * - waving: the hand is a separate layer rotated around the wrist;
 * - talking: three pre-rendered lower-lip / jaw positions cycled while the voice speaks,
 *   with an accent on each word boundary reported by the browser (not phoneme lip-sync);
 * - breathing / head movement: very small translation and rotation of the whole figure.
 * Low-power devices, "reduce motion" and data-saver users get the static image.
 */

export type GlobaState = 'idle' | 'welcome' | 'listening' | 'thinking' | 'speaking' | 'recommending' | 'success' | 'error';

const SRC = (name: string) => `/globa/globa-${name}-400.webp`;
const LAYERS = ['base', 'eyes', 'mouth-open', 'mouth-mid', 'mouth-closed', 'hand'];

export function prefersLiteCharacter(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    if (nav.connection?.saveData) return true;
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return true;
    if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 2) return true;
  } catch { /* ignore */ }
  return false;
}

type Mouth = 'rest' | 'open' | 'mid' | 'closed';

interface Props {
  size: number;
  state?: GlobaState;
  /** Incremented on every spoken word boundary (from speechSynthesis), to accent the mouth. */
  wordTick?: number;
  /**
   * Loudness (0..1) of the audio GLOBA is playing right now (server voice). When present the
   * mouth follows the real audio envelope instead of the generic talking cycle.
   */
  level?: number | null;
  lite?: boolean;
  className?: string;
  label?: string;
}

export default function GlobaCharacter({ size, state = 'idle', wordTick = 0, level = null, lite, className = '', label }: Props) {
  const [blink, setBlink] = useState(false);
  const [mouth, setMouth] = useState<Mouth>('rest');
  const [ready, setReady] = useState(false);
  const isLite = lite ?? false;
  const speaking = state === 'speaking';
  const loaded = useRef(0);

  // Natural blinking: 2.5–6 s apart, occasional double blink; eyes stay open while listening intently.
  useEffect(() => {
    if (isLite) return;
    let timer: number;
    const schedule = () => {
      timer = window.setTimeout(() => {
        setBlink(true);
        window.setTimeout(() => setBlink(false), 120);
        if (Math.random() < 0.18) window.setTimeout(() => { setBlink(true); window.setTimeout(() => setBlink(false), 110); }, 260);
        schedule();
      }, 2500 + Math.random() * 3500);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [isLite]);

  // Talking: cycle lower-lip positions while speaking; neutral expression on error.
  const audioSync = speaking && typeof level === 'number';
  useEffect(() => {
    if (isLite || !audioSync) return;
    const l = level as number;
    setMouth(l > 0.55 ? 'open' : l > 0.28 ? 'mid' : l > 0.1 ? 'closed' : 'rest');
  }, [level, audioSync, isLite]);
  useEffect(() => {
    if (isLite || audioSync) return;
    if (!speaking) { setMouth(state === 'error' || state === 'thinking' ? 'mid' : 'rest'); return; }
    const seq: Mouth[] = ['open', 'mid', 'rest', 'closed', 'mid', 'open', 'rest', 'mid'];
    let i = 0;
    const id = window.setInterval(() => { i = (i + 1) % seq.length; setMouth(seq[i]); }, 115);
    return () => window.clearInterval(id);
  }, [speaking, state, isLite, audioSync]);
  useEffect(() => { if (speaking && !isLite && !audioSync) setMouth('open'); }, [wordTick, speaking, isLite]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLite) {
    const file = size <= 110 ? 'globa-static-220' : 'globa-static-400';
    return (
      <div className={`globa-char is-lite ${className}`} style={{ width: size, height: size }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        <img src={`/globa/${file}.webp`} alt="" width={size} height={size} decoding="async" className="h-full w-full object-contain" />
      </div>
    );
  }

  const onLoad = () => { loaded.current += 1; if (loaded.current >= LAYERS.length) setReady(true); };
  const layer = (name: string, visible: boolean, extra = '') => (
    <img key={name} src={SRC(name)} alt="" width={size} height={size} decoding="async" draggable={false} onLoad={onLoad}
      className={`globa-layer ${extra}`} style={{ opacity: visible ? 1 : 0 }} />
  );

  return (
    <div className={`globa-char ${className}`} data-state={state} style={{ width: size, height: size }}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {state === 'listening' && <span className="globa-ring" />}
      <div className="globa-figure" style={{ opacity: ready ? 1 : 0 }}>
        {layer('base', true)}
        {layer('mouth-open', mouth === 'open')}
        {layer('mouth-mid', mouth === 'mid')}
        {layer('mouth-closed', mouth === 'closed')}
        {layer('eyes', blink)}
        {layer('hand', true, 'globa-hand')}
      </div>
      {!ready && <img src="/globa/globa-static-220.webp" alt="" className="globa-layer" />}
      {(state === 'thinking') && <span className="globa-dots"><i /><i /><i /></span>}
      {(state === 'success' || state === 'recommending') && <span className="globa-sparkles"><i /><i /><i /></span>}
    </div>
  );
}
