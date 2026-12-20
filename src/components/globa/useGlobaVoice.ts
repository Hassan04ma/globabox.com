import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * GLOBA's spoken voice: the browser's built-in speechSynthesis (free, on-device or vendor voices),
 * with the best available female voice for the language. Workers AI has no Arabic/Darija
 * text-to-speech model, so no paid TTS service is used.
 * Speech-to-text lives in useLiveCall / useVoiceRecorder (server Whisper + browser fallback).
 */

export type VoiceLang = 'ar-MA' | 'fr-FR' | 'en-US';

export type SR = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null; onstart: (() => void) | null;
};

export const getRecognition = (): (new () => SR) | null => {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

// Common female system voices by platform (names are vendor-defined; checked case-insensitively).
const FEMALE_HINTS = ['female', 'femme', 'woman', 'mouna', 'salma', 'zariyah', 'hoda', 'laila', 'mariam', 'amina', 'fatima', 'sana',
  'denise', 'amélie', 'amelie', 'audrey', 'aurélie', 'aurelie', 'virginie', 'marie', 'julie', 'céline', 'celine', 'eloise', 'vivienne',
  'samantha', 'zira', 'aria', 'jenny', 'michelle', 'karen', 'moira', 'tessa', 'serena', 'victoria', 'allison', 'ava', 'susan', 'libby', 'sonia',
  'google français', 'google us english', 'google uk english female'];
const MALE_HINTS = ['male', 'homme', 'hamed', 'jamal', 'naayf', 'thomas', 'henri', 'paul', 'daniel', 'david', 'guy', 'ryan', 'mark', 'george', 'fred', 'alex', 'rami', 'majed', 'tarik', 'maged'];

export function pickVoice(voices: SpeechSynthesisVoice[], lang: VoiceLang): SpeechSynthesisVoice | null {
  const base = lang.slice(0, 2);
  const pool = voices.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(base));
  if (!pool.length) return null;
  const score = (v: SpeechSynthesisVoice) => {
    const n = v.name.toLowerCase(); let s = 0;
    if (v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase()) s += 4; // ar-MA first for Moroccan Arabic
    if (FEMALE_HINTS.some(h => n.includes(h))) s += 3;
    if (MALE_HINTS.some(h => n.split(/[\s()-]+/).includes(h) || n.includes(' ' + h))) s -= 5;
    if (/natural|neural|online|premium|enhanced/.test(n)) s += 2;
    if (v.localService === false) s += 0.5;
    return s;
  };
  return [...pool].sort((a, b) => score(b) - score(a))[0];
}

/** Text prepared for speech: no emojis, URLs, markdown bullets or product ids. */
export function speakableText(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[•*_#]/g, ' ')
    .replace(/\bMAD\b/g, 'dirhams').replace(/\bDH\b/g, 'dirhams')
    .replace(/\s+/g, ' ').trim();
}

function chunks(text: string): string[] {
  // Long utterances can be cut by some browsers: speak sentence by sentence.
  const parts = text.match(/[^.!?؟\n]+[.!?؟]?/g) || [text];
  const out: string[] = []; let cur = '';
  for (const p of parts) { if ((cur + p).length > 180 && cur) { out.push(cur.trim()); cur = p; } else cur += p; }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export type SpeakResult = 'done' | 'interrupted' | 'unavailable';

export function useGlobaVoice() {
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const [speaking, setSpeaking] = useState(false);
  const [wordTick, setWordTick] = useState(0);
  const [muted, setMutedState] = useState<boolean>(() => { try { return localStorage.getItem('globa_voice_muted') === '1'; } catch { return false; } });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const speakId = useRef(0);
  const pending = useRef<((r: SpeakResult) => void) | null>(null);
  const watchdog = useRef<number | null>(null);

  useEffect(() => {
    if (!canSpeak) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => { window.speechSynthesis.removeEventListener?.('voiceschanged', load); window.speechSynthesis.cancel(); };
  }, [canSpeak]);

  const settle = useCallback((r: SpeakResult) => {
    if (watchdog.current) { window.clearTimeout(watchdog.current); watchdog.current = null; }
    const p = pending.current; pending.current = null; p?.(r);
  }, []);

  const stopSpeaking = useCallback(() => {
    speakId.current += 1;
    if (canSpeak) window.speechSynthesis.cancel();
    setSpeaking(false);
    settle('interrupted');
  }, [canSpeak, settle]);

  const setMuted = useCallback((m: boolean) => {
    setMutedState(m);
    try { localStorage.setItem('globa_voice_muted', m ? '1' : '0'); } catch { /* */ }
    if (m) stopSpeaking();
  }, [stopSpeaking]);

  /** Safari/iOS only allow speech after a tap: call this synchronously in the tap handler. */
  const unlock = useCallback(() => {
    if (!canSpeak) return;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } catch { /* */ }
  }, [canSpeak]);

  const allVoices = useCallback(() => (voices.length ? voices : (canSpeak ? window.speechSynthesis.getVoices() : [])), [voices, canSpeak]);
  const hasVoiceFor = useCallback((lang: VoiceLang) => !!pickVoice(allVoices(), lang), [allVoices]);

  /** Speaks and resolves when finished ('done'), stopped ('interrupted') or impossible ('unavailable'). */
  const speakAsync = useCallback((text: string, lang: VoiceLang, opts: { force?: boolean } = {}): Promise<SpeakResult> => {
    if (!canSpeak || (muted && !opts.force)) return Promise.resolve('unavailable');
    const clean = speakableText(text);
    if (!clean) return Promise.resolve('unavailable');
    const voice = pickVoice(allVoices(), lang);
    // Without an Arabic voice the browser would read Arabic letters with a French/English voice: skip instead.
    if (!voice && lang === 'ar-MA') return Promise.resolve('unavailable');
    window.speechSynthesis.cancel();
    settle('interrupted');
    const id = ++speakId.current;
    const parts = chunks(clean);
    return new Promise<SpeakResult>(resolve => {
      pending.current = resolve;
      // Some browsers never fire `end`: resolve after a generous estimate of the speaking time.
      watchdog.current = window.setTimeout(() => { if (id === speakId.current) { setSpeaking(false); settle('done'); } }, 4000 + clean.length * 95);
      parts.forEach((part, i) => {
        const u = new SpeechSynthesisUtterance(part);
        u.lang = voice?.lang || lang; if (voice) u.voice = voice;
        u.rate = lang === 'ar-MA' ? 0.95 : 1; u.pitch = 1.05;
        u.onstart = () => { if (id === speakId.current) setSpeaking(true); };
        u.onboundary = () => { if (id === speakId.current) setWordTick(t => t + 1); };
        const done = (ev?: Event) => {
          if (id !== speakId.current) return;
          const failed = (ev as SpeechSynthesisErrorEvent | undefined)?.type === 'error' && !['interrupted', 'canceled'].includes((ev as SpeechSynthesisErrorEvent).error);
          if (i === parts.length - 1 || failed) { setSpeaking(false); settle(failed && i === 0 ? 'unavailable' : 'done'); }
        };
        u.onend = done; u.onerror = done;
        window.speechSynthesis.speak(u);
      });
    });
  }, [canSpeak, muted, allVoices, settle]);

  const speak = useCallback((text: string, lang: VoiceLang, opts: { force?: boolean } = {}) => { void speakAsync(text, lang, opts); }, [speakAsync]);

  return { canSpeak, speaking, wordTick, muted, setMuted, speak, speakAsync, stopSpeaking, unlock, hasVoiceFor, voices };
}
