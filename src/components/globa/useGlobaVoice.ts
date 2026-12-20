import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeForSpeech, darijaLatinToArabic } from '../../globaSpeech';

/**
 * GLOBA's spoken voice.
 * 1. Server voice (POST /api/assistant/tts → Azure neural voices, ar-MA-MounaNeural for Darija/Arabic)
 *    when the server reports it as available: works on every device, no installed voice needed.
 *    The mouth follows the real loudness envelope of the generated audio.
 * 2. Fallback: the browser's speechSynthesis with the best local female voice.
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

/** Text prepared for speech: same rules as the server voice (brand names, no URLs/emojis, prices, sizes). */
export function speakableText(text: string, lang: VoiceLang = 'fr-FR'): string {
  let t = String(text || '');
  // Darija in Latin letters is read by the Moroccan voice: convert it to Arabic script first.
  if (lang === 'ar-MA' && !/[\u0600-\u06FF]/.test(t) && /[a-z]/i.test(t)) t = darijaLatinToArabic(t);
  return normalizeForSpeech(t, lang === 'ar-MA' ? 'ar' : lang === 'en-US' ? 'en' : 'fr');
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
type TtsLang = 'ar' | 'fr' | 'en';

const SILENT_MP3 = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//OEwAAAAAAAAAAAAEluZm8AAAAPAAAACQAABCAARUVFRUVFRUVFRUVdXV1dXV1dXV1dXXR0dHR0dHR0dHR0i4uLi4uLi4uLi4uioqKioqKioqKiorq6urq6urq6urq60dHR0dHR0dHR0dHo6Ojo6Ojo6Ojo6P//////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQD8AAAAAAAAAQgDeb0IwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//NExAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExFMAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKYAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKwAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKwAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKwAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKwAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
const ENV_STEP = 0.04; // seconds per envelope value (25 values/s)

const ttsLangOf = (lang: VoiceLang): TtsLang => (lang === 'ar-MA' ? 'ar' : lang === 'en-US' ? 'en' : 'fr');

/** Loudness envelope (0..1, normalised to the clip's peak) decoded from the MP3 — drives the mouth. */
async function envelopeOf(buf: ArrayBuffer): Promise<number[]> {
  try {
    const OAC = (window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext;
    if (!OAC) return [];
    const ctx = new OAC(1, 1, 24000);
    const audio: AudioBuffer = await new Promise((res, rej) => {
      const p = ctx.decodeAudioData(buf.slice(0), res, rej);
      if (p && typeof p.then === 'function') p.then(res, rej);
    });
    const data = audio.getChannelData(0);
    const win = Math.max(1, Math.round(audio.sampleRate * ENV_STEP));
    const out: number[] = [];
    for (let i = 0; i < data.length; i += win) {
      let sum = 0; const end = Math.min(data.length, i + win);
      for (let j = i; j < end; j++) sum += data[j] * data[j];
      out.push(Math.sqrt(sum / (end - i)));
    }
    const peak = Math.max(...out, 1e-4);
    return out.map(v => Math.min(1, v / peak));
  } catch { return []; }
}

/** Splits long replies into sentence groups (≤ 380 chars) so the first audio starts quickly. */
function ttsChunks(text: string): string[] {
  const parts = text.match(/[^.!?؟\n]+[.!?؟]?/g) || [text];
  const out: string[] = []; let cur = '';
  for (const p of parts) { if ((cur + p).length > 380 && cur) { out.push(cur.trim()); cur = p; } else cur += p; }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean).slice(0, 4);
}

export function useGlobaVoice() {
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const [speaking, setSpeaking] = useState(false);
  const [wordTick, setWordTick] = useState(0);
  const [level, setLevel] = useState<number | null>(null);
  const [engine, setEngine] = useState<'server' | 'browser' | null>(null);
  const [muted, setMutedState] = useState<boolean>(() => { try { return localStorage.getItem('globa_voice_muted') === '1'; } catch { return false; } });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const speakId = useRef(0);
  const pending = useRef<((r: SpeakResult) => void) | null>(null);
  const watchdog = useRef<number | null>(null);
  const serverTts = useRef(false);
  const audioEl = useRef<HTMLAudioElement | null>(null);
  const fetchCtrl = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!canSpeak) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => { window.speechSynthesis.removeEventListener?.('voiceschanged', load); window.speechSynthesis.cancel(); };
  }, [canSpeak]);
  useEffect(() => () => { audioEl.current?.pause(); fetchCtrl.current?.abort(); }, []);

  const audio = useCallback(() => {
    if (!audioEl.current) {
      const a = new Audio();
      a.preload = 'auto';
      a.setAttribute('playsinline', '');
      audioEl.current = a;
    }
    return audioEl.current;
  }, []);

  const settle = useCallback((r: SpeakResult) => {
    if (watchdog.current) { window.clearTimeout(watchdog.current); watchdog.current = null; }
    const p = pending.current; pending.current = null; p?.(r);
  }, []);

  const stopSpeaking = useCallback(() => {
    speakId.current += 1;
    fetchCtrl.current?.abort(); fetchCtrl.current = null;
    if (audioEl.current) { try { audioEl.current.pause(); } catch { /* */ } }
    if (canSpeak) window.speechSynthesis.cancel();
    setSpeaking(false); setLevel(null);
    settle('interrupted');
  }, [canSpeak, settle]);

  const setMuted = useCallback((m: boolean) => {
    setMutedState(m);
    try { localStorage.setItem('globa_voice_muted', m ? '1' : '0'); } catch { /* */ }
    if (m) stopSpeaking();
  }, [stopSpeaking]);

  /** Enables the server voice (from /api/assistant/status). */
  const setServerVoice = useCallback((on: boolean) => { serverTts.current = on; }, []);

  /** Safari/iOS only allow audio after a tap: call this synchronously in the tap handler. */
  const unlock = useCallback(() => {
    try { const a = audio(); a.src = SILENT_MP3; a.muted = false; void a.play().catch(() => {}); } catch { /* */ }
    if (!canSpeak) return;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } catch { /* */ }
  }, [audio, canSpeak]);

  const allVoices = useCallback(() => (voices.length ? voices : (canSpeak ? window.speechSynthesis.getVoices() : [])), [voices, canSpeak]);
  const hasVoiceFor = useCallback((lang: VoiceLang) => serverTts.current || !!pickVoice(allVoices(), lang), [allVoices]);

  /* ---------------- server voice ---------------- */

  const fetchClip = useCallback(async (text: string, lang: TtsLang, signal: AbortSignal) => {
    const res = await fetch('/api/assistant/tts', {
      method: 'POST', signal, headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, lang }),
    });
    if (!res.ok || !(res.headers.get('content-type') || '').includes('audio')) throw new Error('tts ' + res.status);
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 200) throw new Error('tts empty');
    const env = await envelopeOf(buf);
    return { url: URL.createObjectURL(new Blob([buf], { type: 'audio/mpeg' })), env };
  }, []);

  /** Plays the server voice; resolves 'failed' when the browser voice should be used instead. */
  const speakServer = useCallback(async (clean: string, lang: VoiceLang, id: number): Promise<SpeakResult | 'failed'> => {
    const parts = ttsChunks(clean);
    const ctrl = new AbortController(); fetchCtrl.current = ctrl;
    const tl = ttsLangOf(lang);
    let next = fetchClip(parts[0], tl, ctrl.signal);
    for (let i = 0; i < parts.length; i++) {
      let clip: { url: string; env: number[] };
      try { clip = await next; } catch {
        if (id !== speakId.current) return 'interrupted';
        return i === 0 ? 'failed' : 'done';
      }
      if (id !== speakId.current) { URL.revokeObjectURL(clip.url); return 'interrupted'; }
      if (i + 1 < parts.length) { next = fetchClip(parts[i + 1], tl, ctrl.signal); next.catch(() => {}); }
      const a = audio();
      const result = await new Promise<'ended' | 'error' | 'blocked'>(resolve => {
        let timer = 0;
        const cleanup = () => { a.onended = null; a.onerror = null; a.onpause = null; window.clearInterval(timer); };
        a.onended = () => { cleanup(); resolve('ended'); };
        a.onerror = () => { cleanup(); resolve('error'); };
        a.onpause = () => { if (id !== speakId.current) { cleanup(); resolve('ended'); } };
        a.src = clip.url;
        a.play().then(() => {
          if (id !== speakId.current) { a.pause(); return; }
          setSpeaking(true);
          timer = window.setInterval(() => {
            if (!clip.env.length) { setLevel(0.6 * Math.abs(Math.sin(a.currentTime * 11))); return; }
            const k = Math.min(clip.env.length - 1, Math.floor(a.currentTime / ENV_STEP));
            setLevel(clip.env[k]);
          }, 40);
        }).catch(err => { cleanup(); resolve((err as Error)?.name === 'NotAllowedError' ? 'blocked' : 'error'); });
      });
      URL.revokeObjectURL(clip.url);
      if (id !== speakId.current) return 'interrupted';
      if (result !== 'ended') { setLevel(null); return i === 0 ? 'failed' : 'done'; }
    }
    return 'done';
  }, [audio, fetchClip]);

  /* ---------------- speak (server first, browser fallback) ---------------- */

  const speakBrowser = useCallback((clean: string, lang: VoiceLang, id: number): Promise<SpeakResult> => {
    if (!canSpeak) return Promise.resolve('unavailable');
    const voice = pickVoice(allVoices(), lang);
    // Without an Arabic voice the browser would read Arabic letters with a French/English voice: skip instead.
    if (!voice && lang === 'ar-MA') return Promise.resolve('unavailable');
    const parts = chunks(clean);
    return new Promise<SpeakResult>(resolve => {
      pending.current = resolve;
      watchdog.current = window.setTimeout(() => { if (id === speakId.current) { setSpeaking(false); settle('done'); } }, 4000 + clean.length * 95);
      setEngine('browser');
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
  }, [canSpeak, allVoices, settle]);

  /** Speaks and resolves when finished ('done'), stopped ('interrupted') or impossible ('unavailable'). */
  const speakAsync = useCallback(async (text: string, lang: VoiceLang, opts: { force?: boolean } = {}): Promise<SpeakResult> => {
    if (muted && !opts.force) return 'unavailable';
    const clean = speakableText(text, lang);
    if (!clean) return 'unavailable';
    // Stop whatever was playing, then take a new turn id.
    fetchCtrl.current?.abort();
    if (audioEl.current) { try { audioEl.current.pause(); } catch { /* */ } }
    if (canSpeak) window.speechSynthesis.cancel();
    settle('interrupted');
    const id = ++speakId.current;
    if (serverTts.current) {
      setEngine('server');
      const r = await speakServer(clean, lang, id);
      if (id === speakId.current) { setSpeaking(false); setLevel(null); }
      if (r !== 'failed') return r;
      if (id !== speakId.current) return 'interrupted';
    }
    return speakBrowser(clean, lang, id);
  }, [muted, canSpeak, settle, speakServer, speakBrowser]);

  const speak = useCallback((text: string, lang: VoiceLang, opts: { force?: boolean } = {}) => { void speakAsync(text, lang, opts); }, [speakAsync]);

  return { canSpeak: canSpeak || serverTts.current, speaking, wordTick, level, engine, muted, setMuted, speak, speakAsync, stopSpeaking, unlock, hasVoiceFor, setServerVoice, voices };
}
