/** Galerie de photos modifiable : ajout multiple, ordre par glisser-déposer ou flèches, remplacement, texte alternatif. */
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Link2, Loader2, RefreshCw, Star, Trash2, Type } from 'lucide-react';
import { btnGhost, input, L, Notice, type Lang } from '../erp/kit';
import type { MediaImage } from '../../variants/types';
import { PHOTO_ACCEPT, uploadMany, uploadPhoto, type UploadError } from './upload';

export const uploadText = (lang: Lang, code: string) => ({
  photo_type: L(lang, 'format non accepté (JPG, PNG, WebP ou AVIF)', 'الصيغة ما مقبولاش', 'format not accepted (JPG, PNG, WebP or AVIF)'), photo_size: L(lang, 'plus de 30 Mo', 'كثر من 30 ميغا', 'over 30 MB'),
  photo_unreadable: L(lang, 'image illisible par ce navigateur', 'الصورة ما تقراتش', 'image unreadable in this browser'), network: L(lang, 'connexion perdue', 'تقطعات الكونيكسيون', 'connection lost'),
  Unauthorized: L(lang, 'session expirée', 'السيشن سالات', 'session expired'), Forbidden: L(lang, 'action non autorisée', 'ما مسموحش', 'not allowed'),
} as Record<string, string>)[code] || L(lang, 'refusée par le serveur', 'السيرفر رفضها', 'rejected by the server');

export default function MediaGallery({ lang, images, onChange, onBusy, defaultAlt, label }: { lang: Lang; images: MediaImage[]; onChange: (next: (cur: MediaImage[]) => MediaImage[]) => void; onBusy?: (delta: number) => void; defaultAlt?: string; label: string }) {
  const [progress, setProgress] = useState<[number, number] | null>(null), [errors, setErrors] = useState<string[]>([]), [drag, setDrag] = useState<number | null>(null), [over, setOver] = useState(false), [alt, setAlt] = useState<string | null>(null), [link, setLink] = useState('');
  const replacing = useRef<string | null>(null), replaceInput = useRef<HTMLInputElement>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const say = (e: UploadError) => `${e.file} : ${uploadText(lang, e.code)}`;
  const add = async (files: File[]) => {
    if (!files.length) return;
    setErrors([]); setProgress([0, files.length]); onBusy?.(1);
    try {
      const { ok, failed } = await uploadMany(files, f => f, n => alive.current && setProgress([n, files.length]));
      if (ok.length) onChange(cur => [...cur, ...ok.map(o => ({ url: o.url }))]);
      if (alive.current) setErrors(failed.map(f => say(f.error)));
    } finally { onBusy?.(-1); if (alive.current) setProgress(null); }
  };
  const replace = async (f?: File) => {
    const old = replacing.current; if (!f || !old) return;
    setErrors([]); setProgress([0, 1]); onBusy?.(1);
    try { const url = await uploadPhoto(f); onChange(cur => cur.map(i => i.url === old ? { ...i, url } : i)); } catch (e) { if (alive.current) setErrors([say(e as UploadError)]); } finally { onBusy?.(-1); if (alive.current) setProgress(null); }
  };
  const move = (from: number, to: number) => onChange(cur => { if (to < 0 || to >= cur.length || from === to) return cur; const n = [...cur], [x] = n.splice(from, 1); n.splice(to, 0, x); return n; });
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); if (drag === null) void add([...e.dataTransfer.files]); };
  const addLink = () => { const url = link.trim(); if (!/^https:\/\/[^\s"'()\\]+$/.test(url)) { setErrors([L(lang, 'Lien invalide : une adresse https:// est nécessaire.', 'اللينك غالط: خاصو يبدا ب https://', 'Invalid link: an https:// address is required.')]); return; } setErrors([]); setLink(''); onChange(cur => cur.some(i => i.url === url) ? cur : [...cur, { url }]); };
  const mini = 'flex h-9 w-9 items-center justify-center rounded-lg text-[#59483B] hover:bg-[#F7F3ED] disabled:opacity-30';
  const selected = images.find(i => i.url === alt);
  return <div role="group" aria-label={label}>
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {images.map((img, i) => <li key={img.url} draggable onDragStart={e => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => setDrag(null)} onDragOver={e => { if (drag !== null) e.preventDefault(); }} onDrop={e => { if (drag !== null) { e.preventDefault(); e.stopPropagation(); move(drag, i); setDrag(null); } }}
        className={`overflow-hidden rounded-xl border bg-white ${i === 0 ? 'border-[#B89455]' : 'border-[#e8dfd1]'} ${drag === i ? 'opacity-40' : ''}`}>
        <div className="relative aspect-square cursor-grab bg-white"><img src={img.url} alt={img.alt?.[lang] || img.alt?.fr || defaultAlt || ''} loading="lazy" draggable={false} className="h-full w-full object-contain" />
          {i === 0 && <span className="absolute start-2 top-2 rounded-full bg-[#59483B] px-2 py-0.5 text-[10px] font-bold text-white">{L(lang, 'Principale', 'الرئيسية', 'Main')}</span>}</div>
        <div className="flex flex-wrap items-center justify-between border-t border-[#f2ece2] px-1">
          <button type="button" className={mini} disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`${L(lang, 'Avancer la photo', 'قدم الصورة', 'Move photo earlier')} ${i + 1}`}><ArrowLeft size={15} className="rtl:rotate-180" /></button>
          <button type="button" className={mini} disabled={i === images.length - 1} onClick={() => move(i, i + 1)} aria-label={`${L(lang, 'Reculer la photo', 'أخر الصورة', 'Move photo later')} ${i + 1}`}><ArrowRight size={15} className="rtl:rotate-180" /></button>
          <button type="button" className={mini} disabled={i === 0} onClick={() => move(i, 0)} aria-label={`${L(lang, 'Définir comme photo principale', 'رجعها هي الرئيسية', 'Set as main photo')} ${i + 1}`} title={L(lang, 'Photo principale', 'الصورة الرئيسية', 'Main photo')}><Star size={15} /></button>
          <button type="button" className={mini} aria-expanded={alt === img.url} onClick={() => setAlt(alt === img.url ? null : img.url)} aria-label={`${L(lang, 'Texte alternatif de la photo', 'النص البديل للصورة', 'Alt text of photo')} ${i + 1}`} title={L(lang, 'Texte alternatif (SEO)', 'النص البديل (SEO)', 'Alt text (SEO)')}><Type size={15} className={img.alt?.fr ? 'text-[#B89455]' : ''} /></button>
          <button type="button" className={mini} onClick={() => { replacing.current = img.url; replaceInput.current?.click(); }} aria-label={`${L(lang, 'Remplacer la photo', 'بدل الصورة', 'Replace photo')} ${i + 1}`}><RefreshCw size={15} /></button>
          <button type="button" className={`${mini} !text-red-700`} onClick={() => onChange(cur => cur.filter(x => x.url !== img.url))} aria-label={`${L(lang, 'Supprimer la photo', 'مسح الصورة', 'Delete photo')} ${i + 1}`}><Trash2 size={15} /></button>
        </div></li>)}
      <li onDragOver={e => { if (drag === null) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <label className={`flex h-full min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-3 text-center text-xs font-bold text-[#59483B] focus-within:border-[#59483B] ${over ? 'border-[#59483B] bg-[#F7F3ED]' : 'border-[#d9c9ad] bg-[#fbf8f3]'}`}>
          {progress ? <><Loader2 size={22} className="animate-spin" /><span role="status">{progress[0]} / {progress[1]}</span></> : <><ImagePlus size={22} />{L(lang, 'Ajouter ou déposer des photos', 'زيد ولا حط الصور هنا', 'Add or drop photos')}<span className="font-normal text-slate-500">JPG, PNG, WebP, AVIF</span></>}
          <input type="file" multiple accept={PHOTO_ACCEPT} disabled={!!progress} className="sr-only" aria-label={`${L(lang, 'Ajouter des photos', 'زيد صور', 'Add photos')} — ${label}`} onChange={e => { void add([...(e.target.files || [])]); e.target.value = ''; }} /></label></li>
    </ul>
    <input ref={replaceInput} type="file" accept={PHOTO_ACCEPT} className="hidden" onChange={e => { void replace(e.target.files?.[0]); e.target.value = ''; }} />
    {selected && <div className="mt-3 grid gap-2 rounded-xl bg-[#F7F3ED] p-3 sm:grid-cols-3">{(['fr', 'ar', 'en'] as const).map(k => <label key={k} className="text-xs font-bold text-[#59483B]">{L(lang, 'Texte alternatif', 'النص البديل', 'Alt text')} ({k.toUpperCase()})<input dir={k === 'ar' ? 'rtl' : 'ltr'} maxLength={200} value={selected.alt?.[k] || ''} placeholder={defaultAlt} onChange={e => { const v = e.target.value; onChange(cur => cur.map(x => x.url === selected.url ? { ...x, alt: { ...x.alt, [k]: v } } : x)); }} className={input} /></label>)}</div>}
    {errors.length > 0 && <div className="mt-3"><Notice kind="error">{errors.map((e, i) => <span key={i} className="block">{e}</span>)}</Notice></div>}
    <details className="mt-3 text-xs text-[#59483B]"><summary className="cursor-pointer font-bold"><Link2 size={13} className="me-1 inline" />{L(lang, 'Ajouter une photo par lien', 'زيد صورة بلينك', 'Add a photo by link')}</summary><div className="flex items-end gap-2"><input dir="ltr" value={link} onChange={e => setLink(e.target.value)} placeholder="https://" aria-label="URL" className={input} /><button type="button" onClick={addLink} className={btnGhost}>{L(lang, 'Ajouter', 'زيد', 'Add')}</button></div></details>
  </div>;
}
