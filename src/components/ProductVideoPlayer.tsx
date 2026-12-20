import { useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { videoShape, type ProductVideo } from '../productVideos';

type Lang = 'fr' | 'ar' | 'en';
const T = {
  fr: { play: 'Lire la vidéo', pause: 'Mettre en pause', mute: 'Couper le son', unmute: 'Activer le son', full: 'Plein écran', video: 'vidéo' },
  ar: { play: 'شغّل الفيديو', pause: 'وقّف الفيديو', mute: 'سكّت الصوت', unmute: 'شغّل الصوت', full: 'الشاشة كاملة', video: 'فيديو' },
  en: { play: 'Play video', pause: 'Pause video', mute: 'Mute', unmute: 'Unmute', full: 'Full screen', video: 'video' },
} as const;

/**
 * Product video inside the gallery's square frame.
 * - Lazy: nothing is downloaded before the frame comes near the screen; only the cover (or first frame) is shown.
 * - Never plays by itself: playback starts on a tap/click (with sound, since the customer asked for it).
 * - Vertical, square and horizontal videos are shown whole (contain) on the ivory background.
 * - Pauses when swiped or scrolled out of view.
 */
export default function ProductVideoPlayer({ video, language, label, eager = false }: {
  video: ProductVideo; language: Lang; label: string; eager?: boolean;
}) {
  const t = T[language] || T.fr;
  const box = useRef<HTMLDivElement>(null);
  const el = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(eager);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = box.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) setNear(true);
        if (e.intersectionRatio < 0.35 && el.current && !el.current.paused) el.current.pause();
      }
    }, { rootMargin: '300px', threshold: [0, 0.35] });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const start = () => {
    const v = el.current; if (!v) return;
    setStarted(true);
    v.muted = muted;
    void v.play().catch(() => { v.muted = true; setMuted(true); void v.play().catch(() => {}); });
  };
  const toggle = () => { const v = el.current; if (!v) return; if (v.paused) start(); else v.pause(); };
  const toggleMute = () => { const v = el.current; if (!v) return; v.muted = !v.muted; setMuted(v.muted); };
  const fullscreen = () => {
    const v = el.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!v) return;
    if (v.requestFullscreen) void v.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
    else v.webkitEnterFullscreen?.(); // iOS Safari
  };

  const shape = videoShape(video);
  const src = near ? (video.poster ? video.url : video.url + '#t=0.1') : undefined;
  const btn = 'grid h-10 w-10 place-items-center rounded-full bg-white/90 text-[#59483B] shadow-sm backdrop-blur transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]';

  return (
    <div ref={box} className="group relative h-full w-full overflow-hidden bg-[#F7F3ED]" data-shape={shape}>
      {near && !failed && (
        <video
          ref={el}
          src={src}
          poster={video.poster}
          preload={started ? 'auto' : video.poster ? 'none' : 'metadata'}
          playsInline
          controls={started}
          controlsList="nodownload"
          disablePictureInPicture={false}
          className="h-full w-full object-contain"
          aria-label={`${label} — ${t.video}`}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onVolumeChange={e => setMuted((e.target as HTMLVideoElement).muted)}
          onError={() => setFailed(true)}
        />
      )}
      {(!near || failed) && video.poster && <img src={video.poster} alt="" loading="lazy" className="h-full w-full object-contain" />}

      {!playing && !failed && (
        <button type="button" onClick={start} aria-label={t.play}
          className="absolute inset-0 grid place-items-center bg-gradient-to-t from-black/15 via-transparent to-transparent">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-white/90 text-[#59483B] shadow-lg backdrop-blur transition group-hover:scale-105">
            <Play size={26} fill="currentColor" className="ms-1" />
          </span>
        </button>
      )}

      {started && !failed && (
        <div className="absolute end-3 top-3 flex gap-2">
          <button type="button" onClick={toggle} aria-label={playing ? t.pause : t.play} className={btn}>{playing ? <Pause size={17} /> : <Play size={17} />}</button>
          <button type="button" onClick={toggleMute} aria-label={muted ? t.unmute : t.mute} aria-pressed={muted} className={btn}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
          <button type="button" onClick={fullscreen} aria-label={t.full} className={btn}><Maximize2 size={16} /></button>
        </div>
      )}
      {!started && <span className="pointer-events-none absolute bottom-3 start-3 inline-flex items-center gap-1 bg-white/85 px-2 py-1 text-[10px] font-semibold uppercase tracking-[.18em] text-[#59483B]">
        <Play size={10} fill="currentColor" />{t.video}{video.duration ? ` · ${Math.floor(video.duration / 60)}:${String(Math.round(video.duration % 60)).padStart(2, '0')}` : ''}
      </span>}
    </div>
  );
}
