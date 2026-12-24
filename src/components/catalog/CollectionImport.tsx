/** Import d'un dossier ou d'un ZIP rangé par couleur : contrôle des associations avant tout envoi. */
import { useState } from 'react';
import { FileArchive, FolderOpen, Loader2 } from 'lucide-react';
import { btnGhost, btnPrimary, input, L, Notice, type Lang } from '../erp/kit';
import { Swatch } from '../variants/ColorSwatches';
import { altFor, COLLECTION_24, groupByFolder, type CollectionFolder } from '../../variants/collection';
import type { L10n, LibraryColor, MediaImage } from '../../variants/types';
import { Modal } from './Bits';
import ColorForm from './ColorForm';
import { uploadText } from './MediaGallery';
import { uploadMany } from './upload';

const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif' };
const MAX_ZIP = 400_000_000, MAX_FILES = 600;
export interface ImportResult { groups: Array<{ color: LibraryColor; images: MediaImage[] }>; createVariants: boolean; collection24: boolean }

async function readZip(file: File): Promise<Array<{ path: string; file: File }>> {
  if (file.size > MAX_ZIP) throw new Error('zip_size');
  const { unzip } = await import('fflate'), buffer = new Uint8Array(await file.arrayBuffer()); let count = 0;
  const entries = await new Promise<Record<string, Uint8Array>>((ok, no) => unzip(buffer, { filter: f => /\.(jpe?g|png|webp|avif)$/i.test(f.name) && !/(^|\/)(__MACOSX\/|\.)/.test(f.name) && f.originalSize <= 40_000_000 && ++count <= MAX_FILES }, (e, d) => e ? no(new Error('zip_bad')) : ok(d)));
  return Object.entries(entries).map(([path, data]) => { const name = path.split('/').pop()!; return { path, file: new File([data as BlobPart], name, { type: TYPES[name.split('.').pop()!.toLowerCase()] }) }; });
}

export default function CollectionImport({ lang, colors, product, onColor, onClose, onDone }: { lang: Lang; colors: LibraryColor[]; product: L10n; onColor: (c: LibraryColor) => void; onClose: () => void; onDone: (r: ImportResult) => void }) {
  const [folders, setFolders] = useState<CollectionFolder<File>[] | null>(null), [notes, setNotes] = useState<string[]>([]), [error, setError] = useState(''), [busy, setBusy] = useState<string | null>(null), [variants, setVariants] = useState(true), [is24, setIs24] = useState(false), [use24, setUse24] = useState(true), [create, setCreate] = useState<number | null>(null);
  const [partial, setPartial] = useState<{ result: ImportResult; failed: string[] } | null>(null);
  const read = async (list: File[], zip: boolean) => {
    if (!list.length) return;
    setError(''); setBusy(L(lang, 'Lecture des fichiers…', 'كنقراو الملفات…', 'Reading files…'));
    try {
      const files = zip ? await readZip(list[0]) : list.map(file => ({ path: file.webkitRelativePath || file.name, file }));
      const g = groupByFolder(files, colors);
      if (!g.folders.length) throw new Error('none');
      setFolders(g.folders); setIs24(COLLECTION_24.test([zip ? list[0].name : '', ...files.slice(0, 3).map(f => f.path)].join(' ')));
      setNotes([g.loose ? L(lang, `${g.loose} photo(s) hors dossier ignorée(s) : placez-les dans un dossier de couleur.`, `${g.loose} صور برا المجلدات ما تحسبوش.`, `${g.loose} photo(s) outside folders ignored: place them in a colour folder.`) : '', g.videos ? L(lang, `${g.videos} vidéo(s) ignorée(s) : ajoutez-les dans la galerie de la couleur.`, `${g.videos} فيديوهات ما تحسبوش: زيدهم فصور اللون.`, `${g.videos} video(s) ignored: add them in the colour gallery.`) : ''].filter(Boolean));
    } catch (e) { const c = (e as Error).message; setError(c === 'zip_size' ? L(lang, 'ZIP trop lourd : 400 Mo maximum.', 'ZIP تقيل: 400 ميغا ماكسيموم.', 'ZIP too large: 400 MB maximum.') : c === 'none' ? L(lang, 'Aucun dossier de photos trouvé. Rangez les photos dans un dossier par couleur, par exemple « 1-Bordeaux ».', 'ما لقينا حتى مجلد ديال الصور. دير مجلد لكل لون.', 'No photo folder found. Put photos in one folder per colour, for example “1-Burgundy”.') : L(lang, 'Fichier illisible. Vérifiez qu’il s’agit bien d’un ZIP non protégé.', 'الملف ما تقراش. تأكد أنه ZIP بلا مودباس.', 'Unreadable file. Check that it is an unprotected ZIP.')); }
    finally { setBusy(null); }
  };
  const setColor = (i: number, id: string) => setFolders(f => f!.map((x, n) => n === i ? { ...x, colorId: id || undefined } : x));
  const chosen = (folders || []).filter(f => f.colorId), twice = chosen.some((f, i) => chosen.findIndex(x => x.colorId === f.colorId) !== i), total = chosen.reduce((n, f) => n + f.files.length, 0);
  const run = async () => {
    const title = product.fr.trim() ? product : is24 && use24 ? COLLECTION_24.name : product;
    const jobs: Array<{ color: LibraryColor; path: string; name: string; file: File }> = chosen.flatMap(f => { const color = colors.find(c => c.id === f.colorId)!; return f.files.map(x => ({ color, ...x })); });
    setBusy(`0 / ${jobs.length}`);
    const { ok, failed } = await uploadMany(jobs, j => j.file, n => setBusy(`${n} / ${jobs.length}`));
    setBusy(null);
    const groups = chosen.map(f => ({ color: colors.find(c => c.id === f.colorId)!, images: ok.filter(o => o.job.color.id === f.colorId).map(o => ({ url: o.url, alt: altFor(title, o.job.color.name, o.job.name) })) })).filter(g => g.images.length);
    const result = { groups, createVariants: variants, collection24: is24 && use24 };
    if (failed.length) setPartial({ result, failed: failed.map(f => `${f.job.path} : ${uploadText(lang, f.error.code)}`) }); else onDone(result);
  };
  return <Modal wide lang={lang} busy={!!busy} title={L(lang, 'Importer une collection par couleur', 'استورد مجموعة حسب اللون', 'Import a collection by colour')} onClose={onClose}><div className="space-y-4">
    {!folders && <><p className="text-sm leading-6 text-[#59483B]">{L(lang, 'Un dossier par couleur, par exemple 1-Bordeaux, 2-Cognac, 6-Noir. La première photo de chaque dossier (01-…) devient la photo principale.', 'مجلد لكل لون، مثلا 1-Bordeaux و6-Noir. أول صورة (…-01) كتولي هي الرئيسية.', 'One folder per colour, for example 1-Burgundy, 2-Cognac, 6-Black. The first photo of each folder (01-…) becomes the main photo.')}</p>
      <div className="grid gap-3 sm:grid-cols-2"><label className={`${btnPrimary} min-h-16 cursor-pointer`}><FileArchive size={18} />{L(lang, 'Choisir un fichier ZIP', 'ختار ملف ZIP', 'Choose a ZIP file')}<input data-zip type="file" accept=".zip,application/zip" className="sr-only" disabled={!!busy} onChange={e => { void read([...(e.target.files || [])], true); e.target.value = ''; }} /></label>
        <label className={`${btnGhost} min-h-16 cursor-pointer`}><FolderOpen size={18} />{L(lang, 'Choisir un dossier', 'ختار مجلد', 'Choose a folder')}<input data-folder type="file" multiple className="sr-only" disabled={!!busy} ref={el => { el?.setAttribute('webkitdirectory', ''); }} onChange={e => { void read([...(e.target.files || [])], false); e.target.value = ''; }} /></label></div></>}
    {error && <Notice kind="error">{error}</Notice>}
    {folders && !partial && create === null && <>
      <p className="text-sm font-bold text-[#59483B]">{L(lang, 'Vérifiez la couleur associée à chaque dossier avant l’envoi.', 'تأكد من لون كل مجلد قبل الإرسال.', 'Check the colour linked to each folder before uploading.')}</p>
      <ul className="space-y-2">{folders.map((f, i) => { const c = colors.find(x => x.id === f.colorId); return <li key={i} data-folder-row={f.folder} className={`flex flex-wrap items-center gap-3 rounded-xl border p-2.5 ${c ? 'border-[#e8dfd1]' : 'border-amber-300 bg-amber-50'}`}>
        {c ? <Swatch value={c} size={34} /> : <span className="h-[34px] w-[34px] rounded-full border border-dashed border-amber-500" />}<div className="min-w-36 flex-1"><p className="text-sm font-bold text-[#59483B]">{f.folder}</p><p className="text-[11px] text-slate-500">{f.files.map(x => x.name).join(' · ')}</p></div>
        <select value={f.colorId || ''} disabled={!!busy} aria-label={`${L(lang, 'Couleur du dossier', 'لون المجلد', 'Folder colour')} ${f.folder}`} onChange={e => setColor(i, e.target.value)} className={`${input} !mt-0 sm:w-52`}><option value="">{L(lang, 'Ne pas importer', 'ما تستوردوش', 'Do not import')}</option>{[...colors].filter(x => x.active || x.id === f.colorId).sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang)).map(x => <option key={x.id} value={x.id}>{x.name[lang]}</option>)}</select>
        {!c && <button type="button" className={btnGhost} onClick={() => setCreate(i)}>{L(lang, 'Créer cette couleur', 'صاوب هاد اللون', 'Create this colour')}</button>}</li>; })}</ul>
      {notes.length > 0 && <Notice kind="warn">{notes.join(' ')}</Notice>}{twice && <Notice kind="error">{L(lang, 'Deux dossiers utilisent la même couleur.', 'جوج مجلدات عندهم نفس اللون.', 'Two folders use the same colour.')}</Notice>}
      <label className="flex items-start gap-2 text-xs font-bold text-[#59483B]"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#59483B]" checked={variants} onChange={e => setVariants(e.target.checked)} />{L(lang, 'Créer une variante par couleur (stock 0, prix à définir)', 'صاوب خيار لكل لون (ستوك 0، الثمن من بعد)', 'Create one variant per colour (stock 0, price to be set)')}</label>
      {is24 && <label className="flex items-start gap-2 text-xs font-bold text-[#59483B]"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#59483B]" checked={use24} onChange={e => setUse24(e.target.checked)} />{L(lang, 'Collection 24 reconnue : préremplir le nom, la catégorie Sacs à main, le genre Femme et « Taille unique »', 'تعرفنا على المجموعة 24: عمر السمية والتصنيف والجنس والمقاس', 'Collection 24 recognised: prefill the name, Handbags category, Women and “One size”')}</label>}
      <button type="button" className={btnPrimary} disabled={!!busy || !total || twice} onClick={() => void run()}>{busy ? <><Loader2 size={14} className="animate-spin" />{busy}</> : L(lang, `Importer ${total} photo(s) dans ${chosen.length} couleur(s)`, `استورد ${total} صور ف ${chosen.length} ألوان`, `Import ${total} photo(s) into ${chosen.length} colour(s)`)}</button></>}
    {create !== null && folders && <ColorForm lang={lang} initialName={folders[create].label} onCancel={() => setCreate(null)} onSaved={c => { onColor(c); setColor(create, c.id); setCreate(null); }} />}
    {partial && <><Notice kind="warn">{L(lang, `${partial.failed.length} photo(s) non importée(s). Les autres sont prêtes.`, `${partial.failed.length} صور ما دازوش. الباقي واجد.`, `${partial.failed.length} photo(s) not imported. The others are ready.`)}</Notice><ul className="list-disc ps-5 text-xs text-[#59483B]">{partial.failed.map(f => <li key={f}>{f}</li>)}</ul><button type="button" className={btnPrimary} onClick={() => onDone(partial.result)}>{L(lang, 'Continuer avec les photos importées', 'كمل بالصور اللي دازو', 'Continue with imported photos')}</button></>}
    {busy && !folders && <p role="status" className="flex items-center gap-2 text-xs text-[#59483B]"><Loader2 size={14} className="animate-spin" />{busy}</p>}
  </div></Modal>;
}
