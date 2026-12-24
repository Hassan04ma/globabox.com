/** Création ou modification d'une couleur : teinte exacte, plusieurs teintes, motif, photo, pipette. */
import { useRef, useState, type PointerEvent } from 'react';
import { ImagePlus, Loader2, Minus, Pipette, Plus } from 'lucide-react';
import { btnGhost, btnPrimary, Field, input, L, Notice, type Lang } from '../erp/kit';
import { Swatch } from '../variants/ColorSwatches';
import { COLOR_FAMILIES, familyOfHex, familyOfName } from '../../variants/families';
import { isHex } from '../../variants/swatch';
import type { LibraryColor, SwatchKind } from '../../variants/types';
import { NameFields } from './Bits';
import { call, CatalogError, libraryError } from './library';
import { PHOTO_ACCEPT, uploadPhoto } from './upload';

const KINDS: Array<[SwatchKind, string, string, string, number]> = [
  ['solid', 'Couleur unie', 'لون واحد', 'Solid colour', 1], ['metal', 'Métallisé', 'معدني', 'Metallic', 1], ['split', 'Plusieurs couleurs', 'ألوان متعددة', 'Several colours', 2], ['gradient', 'Dégradé', 'تدرج', 'Gradient', 2],
  ['stripes', 'Rayures', 'مخطط', 'Stripes', 2], ['checks', 'Carreaux', 'مربعات', 'Checks', 2], ['dots', 'Pois', 'منقط', 'Dots', 2], ['leopard', 'Léopard', 'فهد', 'Leopard', 2], ['zebra', 'Zèbre', 'زيبرا', 'Zebra', 2],
  ['python', 'Python', 'ثعبان', 'Python', 2], ['floral', 'Fleuri', 'مزهر', 'Floral', 2], ['monogram', 'Monogramme', 'مونوغرام', 'Monogram', 2], ['image', 'Photo de la matière', 'صورة الثوب', 'Photo of the material', 1],
];

/** Pipette : clic sur la photo → moyenne de 5 × 5 pixels, pour ne pas dépendre d'un seul point. */
function PhotoPicker({ lang, onPick }: { lang: Lang; onPick: (hex: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(false), [bad, setBad] = useState(false);
  const load = async (f?: File) => {
    if (!f) return;
    const url = URL.createObjectURL(f);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const c = canvas.current!, s = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d', { willReadFrequently: true })!.drawImage(img, 0, 0, c.width, c.height); setReady(true); setBad(false);
    } catch { setBad(true); } finally { URL.revokeObjectURL(url); }
  };
  const pick = (e: PointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current!, r = c.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) * c.width / r.width), y = Math.floor((e.clientY - r.top) * c.height / r.height);
    const x0 = Math.max(0, x - 2), y0 = Math.max(0, y - 2), d = c.getContext('2d')!.getImageData(x0, y0, Math.min(5, c.width - x0), Math.min(5, c.height - y0)).data, sum = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k];
    onPick('#' + sum.map(v => Math.round(v / (d.length / 4)).toString(16).padStart(2, '0')).join('').toUpperCase());
  };
  return <div className="rounded-xl border border-dashed border-[#d9c9ad] bg-[#fbf8f3] p-3">
    <label className={`${btnGhost} cursor-pointer`}><Pipette size={14} />{L(lang, 'Relever la couleur sur une photo', 'خود اللون من صورة', 'Pick the colour from a photo')}
      <input type="file" accept={PHOTO_ACCEPT} className="sr-only" onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }} /></label>
    {bad && <p role="alert" className="mt-2 text-xs text-red-700">{L(lang, 'Photo illisible.', 'الصورة ما تقراتش.', 'Unreadable photo.')}</p>}
    {ready && <p className="mt-2 text-xs text-[#59483B]">{L(lang, 'Touchez la zone voulue : la teinte est relevée aussitôt.', 'ورك على البلاصة اللي بغيتي.', 'Tap the area you want: the shade is picked at once.')}</p>}
    <canvas ref={canvas} data-eyedropper onPointerDown={pick} className={`mt-2 max-h-72 max-w-full cursor-crosshair rounded-lg ${ready ? '' : 'hidden'}`} />
  </div>;
}

export default function ColorForm({ lang, color, initialName = '', onSaved, onCancel }: { lang: Lang; color?: LibraryColor; initialName?: string; onSaved: (c: LibraryColor) => void; onCancel: () => void }) {
  const [name, setName] = useState(color?.name || { fr: initialName, ar: '', en: '' });
  const [hex, setHex] = useState<string[]>(color?.hex || ['#B89455']), [slot, setSlot] = useState(0);
  const [kind, setKind] = useState<SwatchKind>(color?.kind || 'solid'), [family, setFamily] = useState(color?.family || ''), [image, setImage] = useState(color?.image || '');
  const [busy, setBusy] = useState(false), [error, setError] = useState<{ text: string; force: boolean } | null>(null);
  const min = KINDS.find(k => k[0] === kind)![4], single = kind === 'solid' || kind === 'metal' || kind === 'image';
  const setKindOf = (k: SwatchKind) => { setKind(k); const need = KINDS.find(x => x[0] === k)![4]; if (hex.length < need) setHex([...hex, '#F7F3ED'].slice(0, need)); setSlot(0); };
  const setAt = (i: number, v: string) => setHex(h => h.map((x, n) => n === i ? v : x));
  const guess = family || familyOfName(name.fr) || (kind === 'solid' ? familyOfHex(hex[0] || '') : '') || 'motif', shown = single ? hex.slice(0, 1) : hex;
  const save = async (force = false) => {
    setBusy(true); setError(null);
    const body = { name, hex: shown.map(h => h.toUpperCase()), kind, family: guess, ...(image || color?.image ? { image: kind === 'image' ? image : '' } : {}), ...(force ? { force } : {}) };
    try { const r = await call(`/api/admin/library/color${color ? '/' + color.id : ''}`, color ? 'PUT' : 'POST', body); onSaved(r.item); }
    catch (e) { setError({ text: libraryError(lang, e), force: (e as CatalogError).code === 'duplicate_hex' }); setBusy(false); }
  };
  const photo = async (f?: File) => { if (!f) return; setBusy(true); setError(null); try { setImage(await uploadPhoto(f)); } catch { setError({ text: L(lang, 'Photo refusée : JPG, PNG, WebP ou AVIF, 30 Mo max.', 'الصورة ما تقبلاتش.', 'Photo rejected: JPG, PNG, WebP or AVIF, 30 MB max.'), force: false }); } finally { setBusy(false); } };
  return <div className="space-y-4">
    <div className="flex items-center gap-4"><Swatch value={{ hex: shown, kind, ...(kind === 'image' && image ? { image } : {}) }} size={56} /><div><p className="text-sm font-black text-[#59483B]">{name[lang] || name.fr || L(lang, 'Nouvelle couleur', 'لون جديد', 'New colour')}</p><p dir="ltr" className="font-mono text-xs text-slate-500">{shown.join(' ')}</p></div></div>
    <NameFields lang={lang} value={name} onChange={setName} />
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={L(lang, 'Rendu de la pastille', 'شكل الدائرة', 'Swatch rendering')}><select value={kind} onChange={e => setKindOf(e.target.value as SwatchKind)} className={input}>{KINDS.map(([id, fr, ar, en]) => <option key={id} value={id}>{L(lang, fr, ar, en)}</option>)}</select></Field>
      <Field label={L(lang, 'Famille', 'العائلة', 'Family')}><select value={guess} onChange={e => setFamily(e.target.value)} className={input}>{COLOR_FAMILIES.map(f => <option key={f.id} value={f.id}>{f[lang]}</option>)}</select></Field>
    </div>
    <div className="flex flex-wrap items-end gap-3">
      {shown.map((h, i) => <div key={i} className={`rounded-xl border p-2 ${slot === i && !single ? 'border-[#B89455]' : 'border-[#e8dfd1]'}`} onFocus={() => setSlot(i)}>
        <p className="text-[11px] font-bold text-[#59483B]">{single ? L(lang, 'Teinte', 'اللون', 'Shade') : `${L(lang, 'Teinte', 'اللون', 'Shade')} ${i + 1}`}</p>
        <div dir="ltr" className="mt-1 flex items-center gap-2"><input type="color" aria-label={L(lang, 'Sélecteur de couleur', 'اختيار اللون', 'Colour picker')} value={isHex(h) ? h : '#000000'} onChange={e => setAt(i, e.target.value.toUpperCase())} className="h-10 w-12 cursor-pointer rounded border border-slate-200 bg-white" />
          <input value={h} maxLength={7} aria-label="HEX" aria-invalid={!isHex(h)} onChange={e => { const v = e.target.value.trim(); setAt(i, v && !v.startsWith('#') ? '#' + v : v); }} className={`min-h-10 w-24 rounded-lg border px-2 font-mono text-sm ${isHex(h) ? 'border-slate-200' : 'border-red-400'}`} />
          {!single && shown.length > min && <button type="button" onClick={() => { setHex(hex.filter((_, n) => n !== i)); setSlot(0); }} aria-label={L(lang, 'Retirer cette teinte', 'حيد هاد اللون', 'Remove this shade')} className="flex h-9 w-9 items-center justify-center rounded-lg text-red-700 hover:bg-red-50"><Minus size={14} /></button>}</div></div>)}
      {!single && shown.length < 6 && <button type="button" className={btnGhost} onClick={() => { setHex([...hex, '#F7F3ED']); setSlot(hex.length); }}><Plus size={14} />{L(lang, 'Teinte', 'لون', 'Shade')}</button>}
    </div>
    <PhotoPicker lang={lang} onPick={h => setAt(single ? 0 : slot, h)} />
    {kind === 'image' && <div className="flex items-center gap-3">{image && <img src={image} alt="" className="h-14 w-14 rounded-full object-cover" />}<label className={`${btnGhost} cursor-pointer`}><ImagePlus size={14} />{L(lang, 'Choisir la photo de la pastille', 'ختار صورة الدائرة', 'Choose the swatch photo')}<input type="file" accept={PHOTO_ACCEPT} className="sr-only" onChange={e => { void photo(e.target.files?.[0]); e.target.value = ''; }} /></label></div>}
    {error && <Notice kind="error">{error.text}</Notice>}
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy || !name.fr.trim() || !shown.every(isHex)} onClick={() => void save()} className={btnPrimary}>{busy && <Loader2 size={14} className="animate-spin" />}{L(lang, 'Enregistrer la couleur', 'سجل اللون', 'Save colour')}</button>
      {error?.force && <button type="button" disabled={busy} onClick={() => void save(true)} className={btnGhost}>{L(lang, 'Enregistrer quand même', 'سجل واخا هكاك', 'Save anyway')}</button>}
      <button type="button" onClick={onCancel} className={btnGhost}>{L(lang, 'Annuler', 'إلغاء', 'Cancel')}</button>
    </div>
  </div>;
}
