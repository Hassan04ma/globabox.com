import { useCallback, useEffect, useRef, useState } from 'react';
import { LevelMeter, createAudioContext, downsample, micErrorCode, openMic, pickMime, stopStream, type MicErrorCode } from './audio';

/**
 * WhatsApp-style voice message recorder (real MediaRecorder capture).
 * idle → recording → preview (listen / delete / send). The microphone is released the
 * moment recording stops or is cancelled; the clip only lives in memory (object URL).
 */

export type RecState = 'idle' | 'starting' | 'recording' | 'preview';
export interface Clip { blob: Blob; url: string; duration: number; bars: number[]; mime: string }

const MAX_SECONDS = 45;
const MIN_SECONDS = 0.6;

export function useVoiceRecorder() {
  const [state, setState] = useState<RecState>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [live, setLive] = useState<number[]>([]);
  const [error, setError] = useState<MicErrorCode | 'too-short' | null>(null);
  const [clip, setClip] = useState<Clip | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const meterRef = useRef<LevelMeter | null>(null);
  const chunks = useRef<Blob[]>([]);
  const levels = useRef<number[]>([]);
  const timer = useRef<number | null>(null);
  const startedAt = useRef(0);
  const stopWaiter = useRef<((c: Clip | null) => void) | null>(null);
  const discard = useRef(false);

  const release = useCallback(() => {
    if (timer.current) { window.clearInterval(timer.current); timer.current = null; }
    meterRef.current?.close(); meterRef.current = null;
    stopStream(streamRef.current); streamRef.current = null;
    try { ctxRef.current?.close(); } catch { /* */ } ctxRef.current = null;
  }, []);

  const finish = useCallback((): Promise<Clip | null> => new Promise(resolve => {
    const rec = recRef.current;
    if (!rec || rec.state === 'inactive') { release(); resolve(null); return; }
    stopWaiter.current = resolve;
    try { rec.requestData?.(); } catch { /* */ }
    try { rec.stop(); } catch { release(); resolve(null); }
  }), [release]);

  const start = useCallback(async (): Promise<boolean> => {
    if (state === 'recording' || state === 'starting') return false;
    setError(null);
    if (clip) { URL.revokeObjectURL(clip.url); setClip(null); }
    setState('starting');
    ctxRef.current = createAudioContext(); // inside the tap, for Safari
    let stream: MediaStream;
    try { stream = await openMic(); } catch (e) {
      release(); setState('idle'); setError(micErrorCode(e)); return false;
    }
    streamRef.current = stream;
    const mime = pickMime();
    let rec: MediaRecorder;
    try { rec = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 48000 }) : new MediaRecorder(stream); }
    catch { try { rec = new MediaRecorder(stream); } catch { release(); setState('idle'); setError('unsupported'); return false; } }
    recRef.current = rec; chunks.current = []; levels.current = []; discard.current = false;
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.current.push(e.data); };
    rec.onstop = () => {
      const duration = (performance.now() - startedAt.current) / 1000;
      const type = rec.mimeType || mime || 'audio/webm';
      const blob = new Blob(chunks.current, { type });
      release();
      recRef.current = null;
      const waiter = stopWaiter.current; stopWaiter.current = null;
      if (discard.current) { setState('idle'); waiter?.(null); return; }
      if (duration < MIN_SECONDS || blob.size < 800) { setState('idle'); setError('too-short'); waiter?.(null); return; }
      const c: Clip = { blob, url: URL.createObjectURL(blob), duration, bars: downsample(levels.current, 32), mime: type };
      setClip(c); setState('preview'); waiter?.(c);
    };
    meterRef.current = new LevelMeter(stream, ctxRef.current);
    startedAt.current = performance.now();
    try { rec.start(250); } catch { release(); setState('idle'); setError('unsupported'); return false; }
    setElapsed(0); setLive([]); setState('recording');
    timer.current = window.setInterval(() => {
      const lvl = meterRef.current?.level() ?? 0;
      levels.current.push(lvl);
      setLive(prev => [...prev.slice(-39), lvl]);
      const sec = (performance.now() - startedAt.current) / 1000;
      setElapsed(sec);
      if (sec >= MAX_SECONDS) void finish(); // auto-stop → preview
    }, 100);
    return true;
  }, [state, clip, release, finish]);

  /** Stops recording and shows the preview. */
  const stop = useCallback(() => finish(), [finish]);

  /** Deletes the recording (while recording or in preview) and frees the microphone. */
  const cancel = useCallback(() => {
    discard.current = true;
    if (recRef.current && recRef.current.state !== 'inactive') { void finish(); }
    else release();
    setClip(c => { if (c) URL.revokeObjectURL(c.url); return null; });
    setState('idle'); setElapsed(0); setLive([]);
  }, [finish, release]);

  /** Hands the clip over (to a chat message, which now owns its object URL). */
  const take = useCallback((): Clip | null => {
    const c = clip; setClip(null); setState('idle'); setElapsed(0); setLive([]);
    return c;
  }, [clip]);

  useEffect(() => () => {
    discard.current = true;
    try { if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop(); } catch { /* */ }
    release();
  }, [release]);

  return { state, elapsed, live, error, clip, start, stop, cancel, take, clearError: () => setError(null), maxSeconds: MAX_SECONDS };
}
