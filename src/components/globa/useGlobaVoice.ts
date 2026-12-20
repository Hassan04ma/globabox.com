import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Voice for GLOBA using the browser's built-in Web Speech APIs (no paid service):
 * - speech-to-text: SpeechRecognition (Chrome/Edge/Safari; the browser vendor processes the audio);
 * - text-to-speech: speechSynthesis with the best available female voice for the language.
 * The microphone only starts after an explicit tap; nothing is recorded or stored by GLOBABOX.
 */

export type VoiceLang = 'ar-MA' | 'fr-FR' | 'en-US';

type SR = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null; onstart: (() => void) | null;
};

const getRecognition = (): (new () => SR) | null => {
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

export function useGlobaVoice() {
  const Recognition = getRecognition();
  const canListen = !!Recognition;
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interim, setInterim] = useState('');
  const [wordTick, setWordTick] = useState(0);
  const [error, setError] = useState<'denied' | 'no-speech' | 'network' | 'unsupported' | null>(null);
  const [muted, setMutedState] = useState<boolean>(() => { try { return localStorage.getItem('globa_voice_muted') === '1'; } catch { return false; } });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const recRef = useRef<SR | null>(null);
  const speakId = useRef(0);

  useEffect(() => {
    if (!canSpeak) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => { window.speechSynthesis.removeEventListener?.('voiceschanged', load); window.speechSynthesis.cancel(); };
  }, [canSpeak]);
  useEffect(() => () => { try { recRef.current?.abort(); } catch { /* */ } }, []);

  const stopSpeaking = useCallback(() => {
    speakId.current += 1;
    if (canSpeak) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [canSpeak]);

  const setMuted = useCallback((m: boolean) => {
    setMutedState(m);
    try { localStorage.setItem('globa_voice_muted', m ? '1' : '0'); } catch { /* */ }
    if (m) stopSpeaking();
  }, [stopSpeaking]);

  const speak = useCallback((text: string, lang: VoiceLang, opts: { force?: boolean } = {}) => {
    if (!canSpeak || (muted && !opts.force)) return false;
    const clean = speakableText(text);
    if (!clean) return false;
    window.speechSynthesis.cancel();
    const id = ++speakId.current;
    const voice = pickVoice(voices.length ? voices : window.speechSynthesis.getVoices(), lang);
    const parts = chunks(clean);
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = voice?.lang || lang; if (voice) u.voice = voice;
      u.rate = lang === 'ar-MA' ? 0.95 : 1; u.pitch = 1.05;
      u.onstart = () => { if (id === speakId.current) setSpeaking(true); };
      u.onboundary = () => { if (id === speakId.current) setWordTick(t => t + 1); };
      const done = () => { if (id === speakId.current && i === parts.length - 1) setSpeaking(false); };
      u.onend = done; u.onerror = done;
      window.speechSynthesis.speak(u);
    });
    return true;
  }, [canSpeak, muted, voices]);

  /** Starts listening once; resolves the final transcript through onFinal. Explicit user gesture only. */
  const listen = useCallback((lang: VoiceLang, onFinal: (text: string) => void) => {
    if (!Recognition) { setError('unsupported'); return; }
    stopSpeaking(); // voice interruption: the customer takes the floor
    try { recRef.current?.abort(); } catch { /* */ }
    const rec = new Recognition();
    rec.lang = lang; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    let finalText = '';
    rec.onstart = () => { setListening(true); setError(null); setInterim(''); };
    rec.onresult = (e: any) => {
      let partial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript; else partial += r[0].transcript;
      }
      setInterim((finalText + ' ' + partial).trim());
    };
    rec.onerror = (e: any) => {
      const code = e?.error;
      setError(code === 'not-allowed' || code === 'service-not-allowed' ? 'denied' : code === 'no-speech' ? 'no-speech' : code === 'network' ? 'network' : null);
    };
    rec.onend = () => {
      setListening(false); setInterim('');
      const t = finalText.trim();
      if (t) onFinal(t);
    };
    recRef.current = rec;
    try { rec.start(); } catch { setListening(false); }
  }, [Recognition, stopSpeaking]);

  const stopListening = useCallback(() => { try { recRef.current?.stop(); } catch { /* */ } }, []);

  return { canListen, canSpeak, listening, speaking, interim, wordTick, error, muted, setMuted, speak, stopSpeaking, listen, stopListening, voices };
}
