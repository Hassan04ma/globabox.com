import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Film, ImagePlus, Link2, Loader2, Play, RefreshCw, Trash2, UploadCloud, X } from 'lucide-react';
import {
  MAX_PRODUCT_VIDEOS, MAX_VIDEO_BYTES, formatBytes, mimeFromUrl, videoShape,
  type ProductVideo, type VideoMime,
} from '../productVideos';

type Lang = 'fr' | 'ar' | 'en';

const T = {
  fr: {
    title: 'Vidéos du produit', hint: 'MP4 ou WebM · 50 Mo max par vidéo · jusqu’à 5 vidéos · verticale, carrée ou horizontale.',
    drop: 'Glissez vos vidéos ici ou touchez pour choisir', dropMobile: 'Choisir une vidéo (galerie ou caméra)', dropping: 'Déposez pour téléverser',
    uploading: 'Téléversement', processing: 'Préparation de la miniature…', url: 'Ajouter une vidéo par lien HTTPS', urlPh: 'https://…/video.mp4', add: 'Ajouter',
    up: 'Monter', down: 'Descendre', replace: 'Remplacer', remove: 'Supprimer', cover: 'Couverture', coverRemove: 'Retirer la couverture', preview: 'Aperçu',
    confirmRemove: 'Retirer cette vidéo du produit ? Le fichier téléversé sera supprimé à l’enregistrement.',
    saveNote: 'Les vidéos sont enregistrées avec le produit quand vous cliquez sur « Enregistrer ».',
    uploaded: 'Téléversée', external: 'Lien externe', vertical: 'Verticale', square: 'Carrée', horizontal: 'Horizontale', close: 'Fermer',
    storageOff: 'Le téléversement direct sera disponible dès que le stockage vidéo Cloudflare R2 est activé. En attendant, ajoutez vos vidéos par lien HTTPS (.mp4 ou .webm).',
    err: {
      type: 'Format non accepté : utilisez MP4 ou WebM (les vidéos .MOV d’iPhone doivent être exportées en MP4).',
      size: 'Vidéo trop lourde : 50 Mo maximum.', count: 'Maximum 5 vidéos par produit.', url: 'Lien invalide : HTTPS vers un fichier .mp4 ou .webm.',
      duplicate: 'Cette vidéo est déjà dans la liste.', network: 'Connexion perdue pendant le téléversement.', auth: 'Session expirée : reconnectez-vous.',
      storage: 'Stockage vidéo non activé : utilisez un lien HTTPS.', server: 'Le serveur a refusé la vidéo', signature: 'Le fichier n’est pas une vraie vidéo MP4/WebM.',
      cover: 'Image de couverture refusée (JPG, PNG ou WebP).', unreadable: 'Impossible de lire cette vidéo dans le navigateur.',
    },
  },
  ar: {
    title: 'فيديوهات المنتج', hint: 'MP4 أو WebM · 50 ميغا ماكسيموم لكل فيديو · حتى 5 فيديوهات · عمودي، مربع ولا أفقي.',
    drop: 'جر الفيديوهات لهنا ولا ورك باش تختار', dropMobile: 'ختار فيديو (الألبوم ولا الكاميرا)', dropping: 'طلق باش يتحمّل',
    uploading: 'كيتحمّل', processing: 'كنوجد الصورة المصغرة…', url: 'زيد فيديو بلينك HTTPS', urlPh: 'https://…/video.mp4', add: 'زيد',
    up: 'طلع', down: 'هبط', replace: 'بدل', remove: 'مسح', cover: 'الغلاف', coverRemove: 'حيد الغلاف', preview: 'شوف',
    confirmRemove: 'نحيدو هاد الفيديو من المنتج؟ الملف غادي يتمسح ملي تسجل.',
    saveNote: 'الفيديوهات كيتسجلو مع المنتج ملي كتورك على «تسجيل».',
    uploaded: 'محمّل', external: 'لينك خارجي', vertical: 'عمودي', square: 'مربع', horizontal: 'أفقي', close: 'سد',
    storageOff: 'التحميل المباشر غادي يخدم ملي يتفعّل التخزين Cloudflare R2. دابا زيد الفيديوهات بلينك HTTPS (.mp4 ولا .webm).',
    err: {
      type: 'الصيغة ما مقبولاش: استعمل MP4 ولا WebM (فيديوهات .MOV ديال iPhone خاصها تتحول لـ MP4).',
      size: 'الفيديو تقيل بزاف: 50 ميغا ماكسيموم.', count: 'ماكسيموم 5 فيديوهات لكل منتج.', url: 'لينك غالط: خاصو HTTPS لملف .mp4 ولا .webm.',
      duplicate: 'هاد الفيديو ديجا كاين.', network: 'تقطع الكونيكسيون فاش كان كيتحمّل.', auth: 'السيشن سالات: عاود دخل.',
      storage: 'التخزين ديال الفيديو ما مفعّلش: استعمل لينك HTTPS.', server: 'السيرفور رفض الفيديو', signature: 'الملف ماشي فيديو MP4/WebM حقيقي.',
      cover: 'صورة الغلاف مرفوضة (JPG، PNG ولا WebP).', unreadable: 'ما قدرناش نقراو هاد الفيديو فالمتصفح.',
    },
  },
  en: {
    title: 'Product videos', hint: 'MP4 or WebM · 50 MB max per video · up to 5 videos · vertical, square or horizontal.',
    drop: 'Drag your videos here or tap to choose', dropMobile: 'Choose a video (gallery or camera)', dropping: 'Drop to upload',
    uploading: 'Uploading', processing: 'Preparing the thumbnail…', url: 'Add a video by HTTPS link', urlPh: 'https://…/video.mp4', add: 'Add',
    up: 'Move up', down: 'Move down', replace: 'Replace', remove: 'Delete', cover: 'Cover', coverRemove: 'Remove cover', preview: 'Preview',
    confirmRemove: 'Remove this video from the product? The uploaded file is deleted when you save.',
    saveNote: 'Videos are saved with the product when you click “Save”.',
    uploaded: 'Uploaded', external: 'External link', vertical: 'Vertical', square: 'Square', horizontal: 'Horizontal', close: 'Close',
    storageOff: 'Direct upload becomes available once Cloudflare R2 video storage is enabled. Meanwhile, add videos by HTTPS link (.mp4 or .webm).',
    err: {
      type: 'Unsupported format: use MP4 or WebM (iPhone .MOV videos must be exported as MP4).',
      size: 'Video too large: 50 MB maximum.', count: 'Maximum 5 videos per product.', url: 'Invalid link: HTTPS to an .mp4 or .webm file.',
      duplicate: 'This video is already in the list.', network: 'Connection lost during upload.', auth: 'Session expired: please sign in again.',
      storage: 'Video storage is not enabled: use an HTTPS link.', server: 'The server rejected the video', signature: 'The file is not a real MP4/WebM video.',
      cover: 'Cover image rejected (JPG, PNG or WebP).', unreadable: 'This video can’t be read by the browser.',
    },
  },
} as const;

type ErrKey = keyof typeof T.fr.err;
interface Job { key: string; name: string; progress: number; stage: 'upload' | 'thumb'; replaceIndex?: number }

const fileMime = (f: File): VideoMime | null => {
  const t = (f.type || '').toLowerCase();
  if (t === 'video/mp4' || t === 'video/webm') return t;
  if (!t || t === 'application/octet-stream') {
    if (/\.mp4$|\.m4v$/i.test(f.name)) return 'video/mp4';
    if (/\.webm$/i.test(f.name)) return 'video/webm';
  }
  return null;
};

/** Reads width/height/duration and, when the video is readable (same origin or CORS), a JPEG frame for the thumbnail. */
type Meta = { width?: number; height?: number; duration?: number; frame?: Blob };
async function inspectVideo(src: string, wantFrame: boolean): Promise<Meta> {
  const withCors = await readVideo(src, wantFrame, true);
  // A host without CORS headers refuses anonymous loading: read the metadata only.
  if (!withCors.width && !withCors.duration && !src.startsWith('blob:')) return readVideo(src, false, false);
  return withCors;
}
function readVideo(src: string, wantFrame: boolean, cors: boolean): Promise<Meta> {
  return new Promise(resolve => {
    const v = document.createElement('video');
    let done = false;
    const finish = (r: { width?: number; height?: number; duration?: number; frame?: Blob }) => { if (done) return; done = true; v.removeAttribute('src'); v.load(); resolve(r); };
    const timer = window.setTimeout(() => finish({}), 15000);
    v.muted = true; v.playsInline = true; v.preload = 'metadata'; if (cors) v.crossOrigin = 'anonymous';
    v.onerror = () => { window.clearTimeout(timer); finish({}); };
    v.onloadedmetadata = () => {
      const meta = { width: v.videoWidth || undefined, height: v.videoHeight || undefined, duration: Number.isFinite(v.duration) ? v.duration : undefined };
      if (!wantFrame || !v.videoWidth) { window.clearTimeout(timer); finish(meta); return; }
      v.onseeked = () => {
        window.clearTimeout(timer);
        try {
          const scale = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
          const c = document.createElement('canvas');
          c.width = Math.round(v.videoWidth * scale); c.height = Math.round(v.videoHeight * scale);
          c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
          c.toBlob(b => finish({ ...meta, frame: b || undefined }), 'image/jpeg', 0.82);
        } catch { finish(meta); }
      };
      try { v.currentTime = Math.min(1, (meta.duration || 2) / 3); } catch { window.clearTimeout(timer); finish(meta); }
    };
    v.src = src;
  });
}

/** Downscales any picture to a JPEG under the 750 KB image-store limit. */
async function toCoverJpeg(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    for (const [max, q] of [[1280, 0.85], [1080, 0.78], [800, 0.72]] as const) {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      const b = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', q));
      if (b && b.size <= 740_000) return b;
    }
    throw new Error('cover');
  } finally { URL.revokeObjectURL(url); }
}

async function uploadImage(blob: Blob): Promise<string> {
  const r = await fetch('/api/admin/media', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': blob.type || 'image/jpeg' }, body: blob });
  if (!r.ok) throw new Error('cover');
  const d: any = await r.json();
  if (typeof d?.url !== 'string') throw new Error('cover');
  return d.url;
}

function uploadVideo(file: File, mime: VideoMime, onProgress: (p: number) => void): Promise<{ url: string; id: string; size: number }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/videos');
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', mime);
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onerror = () => reject(new Error('network'));
    xhr.onload = () => {
      let data: any = null; try { data = JSON.parse(xhr.responseText); } catch { /* */ }
      if (xhr.status === 201 && typeof data?.url === 'string') { resolve({ url: data.url, id: String(data.id || ''), size: Number(data.size) || file.size }); return; }
      const e = String(data?.error || '');
      reject(new Error(xhr.status === 401 ? 'auth' : xhr.status === 503 ? 'storage' : xhr.status === 413 ? 'size' : xhr.status === 415 ? 'type'
        : e === 'video_signature' ? 'signature' : 'server:' + xhr.status));
    };
    xhr.send(file);
  });
}

export default function AdminProductVideos({ language, videos, onChange, onBusyChange }: {
  language: Lang; videos: ProductVideo[]; onChange: (v: ProductVideo[]) => void; onBusyChange?: (busy: boolean) => void;
}) {
  const t = T[language] || T.fr;
  const [uploadsOn, setUploadsOn] = useState<boolean | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const [url, setUrl] = useState('');
  const [preview, setPreview] = useState<ProductVideo | null>(null);
  const list = useRef(videos); list.current = videos;
  const fileInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const replaceAt = useRef(-1);
  const coverAt = useRef(-1);

  useEffect(() => {
    let alive = true;
    fetch('/api/admin/video-storage', { credentials: 'same-origin' })
      .then(r => (r.ok ? r.json() : null)).then((d: any) => { if (alive) setUploadsOn(!!d?.uploads); })
      .catch(() => { if (alive) setUploadsOn(false); });
    return () => { alive = false; };
  }, []);
  useEffect(() => { onBusyChange?.(jobs.length > 0); }, [jobs.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const errText = (e: unknown) => {
    const m = e instanceof Error ? e.message : String(e);
    if (m.startsWith('server:')) return `${t.err.server} (HTTP ${m.slice(7)}).`;
    return (t.err as Record<string, string>)[m as ErrKey] || t.err.network;
  };
  const patch = (key: string, p: Partial<Job>) => setJobs(js => js.map(j => (j.key === key ? { ...j, ...p } : j)));

  const handleFiles = async (files: FileList | File[] | null, replaceIndex?: number) => {
    setError('');
    const arr = Array.from(files || []);
    if (!arr.length) return;
    if (!uploadsOn) { setError(t.err.storage); return; }
    const free = MAX_PRODUCT_VIDEOS - list.current.length - jobs.filter(j => j.replaceIndex === undefined).length;
    const picked = replaceIndex !== undefined ? arr.slice(0, 1) : arr.slice(0, Math.max(0, free));
    if (replaceIndex === undefined && arr.length > picked.length) setError(t.err.count);
    for (const file of picked) {
      const mime = fileMime(file);
      if (!mime) { setError(t.err.type); continue; }
      if (file.size > MAX_VIDEO_BYTES) { setError(t.err.size); continue; }
      const key = Math.random().toString(36).slice(2);
      setJobs(js => [...js, { key, name: file.name, progress: 0, stage: 'upload', replaceIndex }]);
      try {
        const local = URL.createObjectURL(file);
        const metaP = inspectVideo(local, true);
        const up = await uploadVideo(file, mime, p => patch(key, { progress: p }));
        patch(key, { stage: 'thumb', progress: 100 });
        const meta = await metaP; URL.revokeObjectURL(local);
        let poster: string | undefined;
        if (meta.frame) { try { poster = await uploadImage(meta.frame); } catch { /* the video still works without a thumbnail */ } }
        const video: ProductVideo = {
          id: up.id || key, url: up.url, source: 'upload', mimeType: mime, size: up.size,
          ...(meta.width ? { width: meta.width } : {}), ...(meta.height ? { height: meta.height } : {}),
          ...(meta.duration ? { duration: Math.round(meta.duration * 10) / 10 } : {}), ...(poster ? { poster } : {}),
        };
        const cur = [...list.current];
        if (replaceIndex !== undefined && cur[replaceIndex]) cur[replaceIndex] = video; else cur.push(video);
        onChange(cur.slice(0, MAX_PRODUCT_VIDEOS));
      } catch (e) { setError(errText(e)); }
      finally { setJobs(js => js.filter(j => j.key !== key)); }
    }
  };

  const addUrl = async () => {
    setError('');
    const raw = url.trim();
    let u: URL | null = null; try { u = new URL(raw); } catch { /* */ }
    const mime = u ? mimeFromUrl(u.href) : undefined;
    if (!u || u.protocol !== 'https:' || !mime) { setError(t.err.url); return; }
    if (list.current.some(v => v.url === u!.href)) { setError(t.err.duplicate); return; }
    if (list.current.length >= MAX_PRODUCT_VIDEOS) { setError(t.err.count); return; }
    const key = 'url-' + Date.now();
    setJobs(js => [...js, { key, name: u!.href, progress: 100, stage: 'thumb' }]);
    const meta = await inspectVideo(u.href, true);
    let poster: string | undefined;
    if (meta.frame) { try { poster = await uploadImage(meta.frame); } catch { /* */ } }
    setJobs(js => js.filter(j => j.key !== key));
    if (!meta.width && !meta.duration) setError(t.err.unreadable);
    onChange([...list.current, {
      id: 'link-' + Date.now().toString(36), url: u.href, source: 'external', mimeType: mime,
      ...(meta.width ? { width: meta.width } : {}), ...(meta.height ? { height: meta.height } : {}),
      ...(meta.duration ? { duration: Math.round(meta.duration * 10) / 10 } : {}), ...(poster ? { poster } : {}),
    }].slice(0, MAX_PRODUCT_VIDEOS));
    setUrl('');
  };

  const move = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= videos.length) return;
    const next = [...videos]; [next[i], next[j]] = [next[j], next[i]]; onChange(next);
  };
  const remove = (i: number) => { if (window.confirm(t.confirmRemove)) onChange(videos.filter((_, k) => k !== i)); };
  const setCover = async (file: File | undefined) => {
    const i = coverAt.current; if (!file || i < 0) return;
    setError('');
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setError(t.err.cover); return; }
    const key = 'cover-' + Date.now();
    setJobs(js => [...js, { key, name: file.name, progress: 100, stage: 'thumb' }]);
    try {
      const poster = await uploadImage(await toCoverJpeg(file));
      onChange(list.current.map((v, k) => (k === i ? { ...v, poster } : v)));
    } catch { setError(t.err.cover); }
    finally { setJobs(js => js.filter(j => j.key !== key)); }
  };

  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); void handleFiles(e.dataTransfer.files); };
  const full = videos.length + jobs.filter(j => j.replaceIndex === undefined && !j.key.startsWith('cover')).length >= MAX_PRODUCT_VIDEOS;
  const shapeLabel = (v: ProductVideo) => t[videoShape(v)];

  return (
    <div className="mt-6 border-t border-[#efe7da] pt-5" dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h5 className="flex items-center gap-2 text-sm font-black text-[#59483B]"><Film size={16} className="text-[#B89455]" />{t.title}
            <span className="rounded-full bg-[#F7F3ED] px-2 py-0.5 text-[10px] font-bold text-[#8a7560]">{videos.length}/{MAX_PRODUCT_VIDEOS}</span></h5>
          <p className="mt-1 text-xs text-slate-500">{t.hint}</p>
        </div>
      </div>

      {uploadsOn === false && <p className="mb-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">{t.storageOff}</p>}

      {uploadsOn && !full && (
        <div role="button" tabIndex={0} onClick={() => fileInput.current?.click()}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.current?.click(); } }}
          onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
          className={`flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-4 text-center text-xs font-bold text-[#59483B] transition ${drag ? 'border-[#B89455] bg-[#F7F3ED]' : 'border-[#d9c9ad] bg-[#fbf8f3] hover:bg-[#F7F3ED]'}`}>
          <UploadCloud size={26} className="text-[#B89455]" />
          <span className="hidden sm:inline">{drag ? t.dropping : t.drop}</span><span className="sm:hidden">{t.dropMobile}</span>
          <span className="font-normal text-slate-500">MP4 · WebM · ≤ {formatBytes(MAX_VIDEO_BYTES)}</span>
        </div>
      )}
      <input ref={fileInput} type="file" multiple accept="video/mp4,video/webm,.mp4,.webm,.m4v" className="sr-only"
        onChange={e => { void handleFiles(e.target.files); e.target.value = ''; }} />
      <input ref={replaceInput} type="file" accept="video/mp4,video/webm,.mp4,.webm,.m4v" className="sr-only"
        onChange={e => { const i = replaceAt.current; void handleFiles(e.target.files, i); e.target.value = ''; }} />
      <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
        onChange={e => { void setCover(e.target.files?.[0]); e.target.value = ''; }} />

      {jobs.length > 0 && <ul className="mt-3 space-y-2" aria-live="polite">
        {jobs.map(j => <li key={j.key} className="rounded-xl border border-[#e8dfd1] bg-white p-3 text-xs text-[#59483B]">
          <div className="flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-2"><Loader2 size={14} className="shrink-0 animate-spin text-[#B89455]" /><span className="truncate">{j.name}</span></span>
            <span className="shrink-0 font-bold">{j.stage === 'upload' ? `${t.uploading} ${j.progress}%` : t.processing}</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#F7F3ED]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={j.progress}>
            <div className="h-full rounded-full bg-[#B89455] transition-all" style={{ width: j.progress + '%' }} /></div>
        </li>)}
      </ul>}

      {error && <p role="alert" className="mt-3 flex items-start justify-between gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-800">
        <span>{error}</span><button type="button" onClick={() => setError('')} aria-label={t.close}><X size={14} /></button></p>}

      {videos.length > 0 && <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {videos.map((v, i) => <li key={v.id + v.url} className="flex gap-3 rounded-xl border border-[#e8dfd1] bg-white p-2.5">
          <button type="button" onClick={() => setPreview(v)} aria-label={t.preview}
            className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-[#2b231d]">
            {v.poster ? <img src={v.poster} alt="" className="h-full w-full object-cover" />
              : <video src={v.url + '#t=0.5'} preload="metadata" muted playsInline className="h-full w-full object-cover" />}
            <span className="absolute inset-0 grid place-items-center bg-black/20"><span className="grid h-9 w-9 place-items-center rounded-full bg-white/90 text-[#59483B]"><Play size={16} fill="currentColor" /></span></span>
            <span className="absolute start-1 top-1 rounded bg-[#59483B] px-1.5 text-[10px] font-bold text-white">{i + 1}</span>
          </button>
          <div className="min-w-0 flex-1 text-xs text-[#59483B]">
            <p className="truncate font-bold" title={v.url}>{v.source === 'upload' ? t.uploaded : t.external}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{[shapeLabel(v), v.duration ? Math.round(v.duration) + ' s' : '', v.size ? formatBytes(v.size) : '', v.mimeType === 'video/webm' ? 'WebM' : 'MP4'].filter(Boolean).join(' · ')}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              <IconBtn label={t.up} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={13} /></IconBtn>
              <IconBtn label={t.down} disabled={i === videos.length - 1} onClick={() => move(i, 1)}><ArrowDown size={13} /></IconBtn>
              {uploadsOn && <IconBtn label={t.replace} onClick={() => { replaceAt.current = i; replaceInput.current?.click(); }}><RefreshCw size={13} /></IconBtn>}
              <IconBtn label={t.cover} onClick={() => { coverAt.current = i; coverInput.current?.click(); }}><ImagePlus size={13} /></IconBtn>
              {v.poster && <IconBtn label={t.coverRemove} onClick={() => onChange(videos.map((x, k) => (k === i ? { ...x, poster: undefined } : x)))}><X size={13} /></IconBtn>}
              <IconBtn label={t.remove} danger onClick={() => remove(i)}><Trash2 size={13} /></IconBtn>
            </div>
          </div>
        </li>)}
      </ul>}

      {!full && <details className="mt-4 rounded-xl bg-[#F7F3ED] p-3" open={uploadsOn === false}>
        <summary className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#59483B]"><Link2 size={14} />{t.url}</summary>
        <div className="mt-3 flex gap-2">
          <input value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void addUrl(); } }}
            inputMode="url" dir="ltr" placeholder={t.urlPh} className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs text-[#59483B]" />
          <button type="button" onClick={() => void addUrl()} className="min-h-10 rounded-lg bg-[#59483B] px-4 text-xs font-bold text-white">{t.add}</button>
        </div>
      </details>}
      {videos.length > 0 && <p className="mt-3 text-[11px] text-slate-500">{t.saveNote}</p>}

      {preview && <div className="fixed inset-0 z-[120] grid place-items-center bg-black/80 p-4" role="dialog" aria-modal="true" onClick={() => setPreview(null)}>
        <div className="relative max-h-full max-w-3xl" onClick={e => e.stopPropagation()}>
          <video src={preview.url} poster={preview.poster} controls playsInline className="max-h-[85vh] max-w-full rounded-xl bg-black" />
          <button type="button" onClick={() => setPreview(null)} className="absolute -top-3 end-0 rounded-full bg-white p-1.5 text-[#59483B] shadow" aria-label={t.close}><X size={16} /></button>
        </div>
      </div>}
    </div>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) {
  return <button type="button" onClick={onClick} disabled={disabled} title={label} aria-label={label}
    className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold disabled:opacity-30 ${danger ? 'border-red-200 text-red-700 hover:bg-red-50' : 'border-[#e8dfd1] text-[#59483B] hover:border-[#B89455]'}`}>
    {children}<span className="hidden lg:inline">{label}</span></button>;
}
