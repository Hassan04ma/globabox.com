import { useCallback, useEffect, useRef, useState } from 'react';
import { LevelMeter, SttError, canRecord, createAudioContext, isIOS, isTouchDevice, micErrorCode, openMic, pickMime, stopStream, transcribe, type MicErrorCode, type SttLang } from './audio';
import { getRecognition, type SpeakResult, type SR, type VoiceLang } from './useGlobaVoice';

/**
 * Hands-free voice call with GLOBA (ChatGPT-style), turn by turn:
 *   listening → (customer speaks) hearing → silence detected → transcribing → thinking → speaking → listening …
 *
 * Speech-to-text engines:
 *  - "server" (default): real microphone capture with MediaRecorder, voice-activity and silence detection
 *    on the live level, then Workers AI Whisper (works the same on Chrome, Edge, Safari iPhone, Android).
 *  - "browser": the browser's SpeechRecognition, used automatically when the server transcription is
 *    unavailable (daily cap reached, network error) — and the other way round.
 * Echo: GLOBA never records while she speaks (half-duplex) + browser echo cancellation; voice interruption
 * ("barge-in") uses a much higher, adaptive threshold and is only enabled on computers. Everyone can tap to interrupt.
 * Privacy: the microphone is released on mute, hang-up, closing, page hide and unmount. Nothing is stored.
 */

export type CallPhase = 'idle' | 'connecting' | 'listening' | 'hearing' | 'transcribing' | 'thinking' | 'speaking' | 'muted' | 'ended';
export type CallEngine = 'server' | 'browser';
export type CallNotice = null | 'not-understood' | 'stt-fallback-browser' | 'stt-fallback-server' | 'stt-failed' | 'no-arabic-voice' | 'reply-failed' | 'rate';
export interface CallReply { text: string; lang?: string; /** Text for the voice when it differs from the displayed text. */ speech?: string }

interface Options {
  serverStt: boolean;
  /** Language hint for transcription; undefined = automatic detection. */
  sttLang: () => SttLang;
  /** Language used by the browser recognizer fallback. */
  browserLang: () => VoiceLang;
  ask: (text: string) => Promise<CallReply | null>;
  speak: (text: string, lang?: string) => Promise<SpeakResult>;
  stopSpeaking: () => void;
  unlockSpeech: () => void;
  greeting: () => CallReply;
}

const SILENCE_MS = 950;      // end of the customer's sentence
const MIN_SPEECH_MS = 220;   // shorter noises are ignored
const NO_SPEECH_RESET_MS = 14000;
const MAX_UTTERANCE_MS = 28000;
const TAIL_GUARD_MS = 320;   // ignore the room echo just after GLOBA stops talking

export function useLiveCall(opts: Options) {
  const [phase, setPhaseState] = useState<CallPhase>('idle');
  const [engine, setEngine] = useState<CallEngine>('server');
  const [level, setLevel] = useState(0);
  const [micMuted, setMicMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [error, setError] = useState<MicErrorCode | 'no-engine' | null>(null);
  const [notice, setNotice] = useState<CallNotice>(null);
  const [userText, setUserText] = useState('');
  const [interim, setInterim] = useState('');
  const [replyText, setReplyText] = useState('');
  const [startedAt, setStartedAt] = useState(0);

  const o = useRef(opts); o.current = opts;
  const session = useRef(0);
  const turn = useRef(0);
  const phaseRef = useRef<CallPhase>('idle');
  const engineRef = useRef<CallEngine>('server');
  const micMutedRef = useRef(false);
  const speakerRef = useRef(true);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const meterRef = useRef<LevelMeter | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const srRef = useRef<SR | null>(null);
  const tick = useRef<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const vad = useRef({ floor: 0.01, speechMs: 0, silenceMs: 0, heard: false, startAt: 0, ignoreUntil: 0, last: 0, echoPeak: 0, speakStart: 0, bargeMs: 0, lastLevelUi: 0 });
  const fails = useRef({ empty: 0, stt: 0 });
  const bargeIn = useRef(false);

  const setPhase = useCallback((p: CallPhase) => { phaseRef.current = p; setPhaseState(p); }, []);
  const alive = (id: number) => id === session.current && phaseRef.current !== 'ended' && phaseRef.current !== 'idle';

  /* --------------------------------------------------------- microphone */

  const stopRecorder = useCallback((keep: boolean): Promise<Blob | null> => new Promise(resolve => {
    const rec = recRef.current; recRef.current = null;
    if (!rec || rec.state === 'inactive') { resolve(null); return; }
    rec.onstop = () => resolve(keep ? new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' }) : null);
    try { rec.stop(); } catch { resolve(null); }
  }), []);

  const stopBrowserRec = useCallback(() => {
    const sr = srRef.current; srRef.current = null;
    if (sr) { sr.onend = null; sr.onresult = null; sr.onerror = null; try { sr.abort(); } catch { /* */ } }
  }, []);

  const releaseMic = useCallback(() => {
    void stopRecorder(false);
    stopBrowserRec();
    meterRef.current?.close(); meterRef.current = null;
    stopStream(streamRef.current); streamRef.current = null;
    setLevel(0);
  }, [stopRecorder, stopBrowserRec]);

  const ensureMic = useCallback(async (): Promise<boolean> => {
    if (streamRef.current && streamRef.current.getAudioTracks().some(t => t.readyState === 'live')) return true;
    try {
      const s = await openMic();
      streamRef.current = s;
      if (!ctxRef.current) ctxRef.current = createAudioContext();
      meterRef.current = new LevelMeter(s, ctxRef.current);
      return true;
    } catch (e) { setError(micErrorCode(e)); return false; }
  }, []);

  /* ------------------------------------------------------------- turns */

  // Declared through refs so the turn functions can call each other.
  const listenRef = useRef<(barge?: boolean) => void>(() => {});
  const handleTextRef = useRef<(text: string) => void>(() => {});

  const startRecorderTurn = useCallback(() => {
    const stream = streamRef.current; if (!stream) return;
    const mime = pickMime();
    let rec: MediaRecorder;
    try { rec = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 48000 }) : new MediaRecorder(stream); }
    catch { rec = new MediaRecorder(stream); }
    chunks.current = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.current.push(e.data); };
    recRef.current = rec;
    try { rec.start(250); } catch { /* handled by the watchdog: no audio → restart */ }
    const now = performance.now();
    Object.assign(vad.current, { speechMs: 0, silenceMs: 0, heard: false, startAt: now, last: now });
  }, []);

  const finishUtterance = useCallback(async () => {
    const id = session.current, myTurn = turn.current;
    setPhase('transcribing');
    const blob = await stopRecorder(true);
    if (!alive(id) || myTurn !== turn.current) return;
    if (!blob || blob.size < 1200) { listenRef.current(); return; }
    const ctrl = new AbortController(); abort.current = ctrl;
    try {
      const { text } = await transcribe(blob, o.current.sttLang(), ctrl.signal);
      if (!alive(id) || myTurn !== turn.current) return;
      fails.current.stt = 0;
      if (!text) {
        fails.current.empty += 1;
        if (fails.current.empty >= 2) setNotice('not-understood');
        listenRef.current(); return;
      }
      fails.current.empty = 0;
      handleTextRef.current(text);
    } catch (e) {
      if (!alive(id) || (e as Error)?.name === 'AbortError') return;
      const code = e instanceof SttError ? e.code : 'failed';
      fails.current.stt += 1;
      const canBrowser = !!getRecognition();
      if ((code === 'quota' || code === 'unavailable' || fails.current.stt >= 2) && canBrowser) {
        engineRef.current = 'browser'; setEngine('browser'); setNotice('stt-fallback-browser');
        meterRef.current?.close(); meterRef.current = null; stopStream(streamRef.current); streamRef.current = null; // the recognizer opens its own mic
      } else setNotice(code === 'rate' ? 'rate' : 'stt-failed');
      listenRef.current();
    }
  }, [setPhase, stopRecorder]); // eslint-disable-line react-hooks/exhaustive-deps

  const listenBrowser = useCallback(() => {
    const Rec = getRecognition(); if (!Rec) { setError('no-engine'); return; }
    const id = session.current, myTurn = turn.current;
    stopBrowserRec();
    const sr = new Rec();
    sr.lang = o.current.browserLang(); sr.interimResults = true; sr.continuous = false; sr.maxAlternatives = 1;
    let finalText = '', gotError = '';
    sr.onresult = (e: any) => {
      let partial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]; if (r.isFinal) finalText += r[0].transcript; else partial += r[0].transcript;
      }
      if (phaseRef.current === 'listening') setPhase('hearing');
      setInterim((finalText + ' ' + partial).trim());
    };
    sr.onerror = (e: any) => { gotError = e?.error || 'error'; };
    sr.onend = () => {
      if (!alive(id) || myTurn !== turn.current || srRef.current !== sr) return;
      srRef.current = null; setInterim('');
      const text = finalText.trim();
      if (text) { fails.current.stt = 0; handleTextRef.current(text); return; }
      if (gotError === 'not-allowed' || gotError === 'service-not-allowed') {
        if (o.current.serverStt && canRecord()) { engineRef.current = 'server'; setEngine('server'); setNotice('stt-fallback-server'); }
        else { setError('denied'); return; }
      } else if (gotError === 'network' || gotError === 'audio-capture' || gotError === 'language-not-supported') {
        fails.current.stt += 1;
        if (o.current.serverStt && canRecord()) { engineRef.current = 'server'; setEngine('server'); setNotice('stt-fallback-server'); }
        else if (fails.current.stt >= 3) { setNotice('stt-failed'); }
      }
      window.setTimeout(() => { if (alive(id) && myTurn === turn.current) listenRef.current(); }, gotError && gotError !== 'no-speech' ? 600 : 150);
    };
    srRef.current = sr;
    try { sr.start(); } catch { window.setTimeout(() => { if (alive(id)) listenRef.current(); }, 500); }
  }, [setPhase, stopBrowserRec]); // eslint-disable-line react-hooks/exhaustive-deps

  const listen = useCallback(async (barge = false) => {
    const id = session.current;
    if (!alive(id)) return;
    turn.current += 1;
    setInterim('');
    if (micMutedRef.current) { setPhase('muted'); return; }
    vad.current.ignoreUntil = performance.now() + TAIL_GUARD_MS;
    if (engineRef.current === 'server') {
      if (!await ensureMic()) return;
      if (!alive(id)) return;
      setPhase('listening');
      startRecorderTurn();
      if (barge) {
        // The customer is already talking: capture right away, no echo guard.
        Object.assign(vad.current, { heard: true, speechMs: MIN_SPEECH_MS, ignoreUntil: 0 });
        setPhase('hearing');
      }
    } else {
      setPhase('listening');
      listenBrowser();
    }
  }, [ensureMic, listenBrowser, setPhase, startRecorderTurn]); // eslint-disable-line react-hooks/exhaustive-deps
  listenRef.current = (barge?: boolean) => { void listen(barge); };

  const say = useCallback(async (reply: CallReply): Promise<void> => {
    const id = session.current, myTurn = ++turn.current;
    setReplyText(reply.text);
    if (!speakerRef.current) return;
    setPhase('speaking');
    const now = performance.now();
    Object.assign(vad.current, { speakStart: now, echoPeak: 0, bargeMs: 0, last: now });
    const r = await o.current.speak(reply.speech || reply.text, reply.lang);
    if (!alive(id) || myTurn !== turn.current) return;
    if (r === 'unavailable' && (reply.lang === 'ar' || reply.lang === 'darija_latin')) setNotice('no-arabic-voice');
  }, [setPhase]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleText = useCallback(async (text: string) => {
    const id = session.current;
    turn.current += 1;
    void stopRecorder(false); stopBrowserRec();
    setUserText(text); setInterim(''); setNotice(null);
    setPhase('thinking');
    const reply = await o.current.ask(text);
    if (!alive(id)) return;
    if (!reply || !reply.text) { setNotice('reply-failed'); listenRef.current(); return; }
    const before = turn.current;
    await say(reply);
    // Only continue if nobody interrupted / hung up meanwhile.
    if (alive(id) && turn.current === before + 1) listenRef.current();
  }, [say, setPhase, stopBrowserRec, stopRecorder]); // eslint-disable-line react-hooks/exhaustive-deps
  handleTextRef.current = (t: string) => { void handleText(t); };

  /* ------------------------------------------------ level / VAD (50 ms) */

  const onTick = useCallback(() => {
    const m = meterRef.current;
    const now = performance.now();
    const v = vad.current;
    const dt = Math.min(200, now - v.last); v.last = now;
    const lvl = m ? m.level() : 0;
    if (now - v.lastLevelUi > 90) { v.lastLevelUi = now; setLevel(lvl); }
    const p = phaseRef.current;
    if (!m || engineRef.current !== 'server') return;

    if (p === 'speaking') {
      if (!bargeIn.current) return;
      // Learn how loud GLOBA's own voice comes back into the mic, then require clearly louder speech.
      if (now - v.speakStart < 700) { v.echoPeak = Math.max(v.echoPeak, lvl); return; }
      // Measured with Chrome's audio processing: normal speech ≈ 0.04–0.19 RMS (median 0.08).
      const th = Math.max(0.045, v.echoPeak * 2.2, v.floor * 6);
      v.bargeMs = lvl > th ? v.bargeMs + dt : Math.max(0, v.bargeMs - dt * 0.5);
      if (v.bargeMs >= 350) interruptRef.current(true);
      return;
    }
    if (p !== 'listening' && p !== 'hearing') return;
    if (now < v.ignoreUntil) return;
    const th = Math.max(0.018, v.floor * 3);
    if (!v.heard && lvl < th) v.floor = Math.max(0.003, Math.min(0.06, v.floor * 0.96 + lvl * 0.04));
    if (lvl > th) {
      v.speechMs += dt; v.silenceMs = 0;
      if (!v.heard && v.speechMs >= MIN_SPEECH_MS) { v.heard = true; setPhase('hearing'); }
    } else if (v.heard) v.silenceMs += dt;
    else v.speechMs = Math.max(0, v.speechMs - dt / 2);

    const age = now - v.startAt;
    if (v.heard && (v.silenceMs >= SILENCE_MS || age >= MAX_UTTERANCE_MS)) { v.heard = false; void finishUtterance(); return; }
    if (!v.heard && age >= NO_SPEECH_RESET_MS) {
      // Keep clips short: drop the silent recording and start a fresh one.
      v.startAt = now;
      void stopRecorder(false).then(() => { if (phaseRef.current === 'listening' && engineRef.current === 'server') startRecorderTurn(); });
    }
  }, [finishUtterance, setPhase, startRecorderTurn, stopRecorder]);

  /* --------------------------------------------------------- controls */

  const interrupt = useCallback((barge = false) => {
    if (phaseRef.current !== 'speaking') return;
    turn.current += 1;
    o.current.stopSpeaking();
    listenRef.current(barge === true);
  }, []);
  const interruptRef = useRef(interrupt); interruptRef.current = interrupt;
  const tapInterrupt = useCallback(() => interrupt(false), [interrupt]);

  const end = useCallback(() => {
    session.current += 1; turn.current += 1;
    abort.current?.abort(); abort.current = null;
    if (tick.current) { window.clearInterval(tick.current); tick.current = null; }
    o.current.stopSpeaking();
    releaseMic();
    try { ctxRef.current?.close(); } catch { /* */ } ctxRef.current = null;
    setPhase('ended'); setInterim(''); setLevel(0);
  }, [releaseMic, setPhase]);

  const start = useCallback(async () => {
    if (phaseRef.current !== 'idle' && phaseRef.current !== 'ended') return;
    const id = ++session.current;
    // Synchronous part of the tap: unlock audio output and the audio graph (Safari).
    o.current.unlockSpeech();
    ctxRef.current = createAudioContext();
    setError(null); setNotice(null); setUserText(''); setReplyText(''); setInterim('');
    fails.current = { empty: 0, stt: 0 };
    micMutedRef.current = false; setMicMuted(false);
    bargeIn.current = !isTouchDevice() && !isIOS();
    const eng: CallEngine | null = o.current.serverStt && canRecord() ? 'server' : getRecognition() ? 'browser' : canRecord() ? 'server' : null;
    if (!eng) { setError('no-engine'); setPhase('ended'); return; }
    engineRef.current = eng; setEngine(eng);
    setPhase('connecting'); setStartedAt(Date.now());
    if (eng === 'server' && !await ensureMic()) { if (id === session.current) end(); return; }
    if (id !== session.current) return;
    tick.current = window.setInterval(onTick, 50);
    const before = turn.current;
    await say(o.current.greeting());
    if (alive(id) && turn.current === before + 1) listenRef.current();
  }, [end, ensureMic, onTick, say, setPhase]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleMic = useCallback(() => {
    const next = !micMutedRef.current;
    micMutedRef.current = next; setMicMuted(next);
    if (next) {
      // Muted = microphone really released (indicator off), not just silenced.
      turn.current += 1; abort.current?.abort();
      releaseMic();
      if (phaseRef.current !== 'speaking' && phaseRef.current !== 'thinking') setPhase('muted');
    } else if (phaseRef.current === 'muted') listenRef.current();
  }, [releaseMic, setPhase]);

  const toggleSpeaker = useCallback(() => {
    const next = !speakerRef.current;
    speakerRef.current = next; setSpeakerOn(next);
    if (!next && phaseRef.current === 'speaking') interrupt();
  }, [interrupt]);

  // Privacy: hang up when the page is hidden or closed, and on unmount.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden' && phaseRef.current !== 'idle' && phaseRef.current !== 'ended') end(); };
    const onPageHide = () => { if (phaseRef.current !== 'idle' && phaseRef.current !== 'ended') end(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onPageHide); };
  }, [end]);
  useEffect(() => () => { session.current += 1; if (tick.current) window.clearInterval(tick.current); releaseMic(); try { ctxRef.current?.close(); } catch { /* */ } }, [releaseMic]);

  const active = phase !== 'idle' && phase !== 'ended';
  return {
    phase, active, engine, level, micMuted, speakerOn, error, notice, userText, interim, replyText, startedAt, bargeIn: bargeIn.current,
    start, end, interrupt: tapInterrupt, toggleMic, toggleSpeaker,
    reset: () => { if (!active) { setPhase('idle'); setError(null); setNotice(null); } },
  };
}
