/** Produits › Attributs : bibliothèques de couleurs, tailles, attributs et guides des tailles, sans modifier le code. */
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Eye, EyeOff, Loader2, Pencil, Plus, Search, Star, Trash2, Upload } from 'lucide-react';
import { Badge, btnDanger, btnGhost, btnPrimary, Card, Field, input, L, Notice, Shell, Tabs, type Lang, type Me } from './kit';
import { Swatch } from '../variants/ColorSwatches';
import { COLOR_FAMILIES } from '../../variants/families';
import { SIZE_GROUPS } from '../../variants/sizeLibrary';
import { type AttributeOption, type FieldType, type LibraryAttribute, type LibraryColor, type LibrarySize, type SizeGuide } from '../../variants/types';
import { STORE_DEPARTMENTS } from '../../storefrontDepartments';
import ColorForm from '../catalog/ColorForm';
import { recentFirst, toggleFavorite } from '../catalog/ColorPicker';
import SizeSeries, { hasSeries, NewSize } from '../catalog/SizeTools';
import { Modal, NameFields } from '../catalog/Bits';
import { call, CatalogError, libraryError, matches, useLibrary } from '../catalog/library';
import { PHOTO_ACCEPT, uploadPhoto } from '../catalog/upload';

type Msg = { k: 'ok' | 'error' | 'warn'; t: string } | null;
type P = { lang: Lang; can: (p: string) => boolean };
export const FIELD_TYPES: Array<[FieldType, string, string, string]> = [['text', 'Texte', 'نص', 'Text'], ['number', 'Nombre', 'رقم', 'Number'], ['select', 'Liste déroulante', 'قائمة منسدلة', 'Drop-down list'], ['buttons', 'Boutons', 'أزرار', 'Buttons'],
  ['color', 'Pastilles de couleur', 'دوائر الألوان', 'Colour swatches'], ['thumbs', 'Miniatures photo', 'صور مصغرة', 'Photo thumbnails'], ['checkbox', 'Cases à cocher', 'خانات الاختيار', 'Checkboxes'], ['boolean', 'Oui / Non', 'نعم / لا', 'Yes / No']];
const small = 'inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#59483B] hover:bg-[#F7F3ED] disabled:opacity-30';
const Loading = () => <div className="flex justify-center p-10 text-[#B89455]"><Loader2 className="animate-spin" /></div>;

function CsvTools({ lang, kind, canEdit, onDone, say }: { lang: Lang; kind: 'color' | 'size'; canEdit: boolean; onDone: () => void; say: (m: Msg) => void }) {
  const run = async (f?: File) => {
    if (!f) return;
    try {
      const r = await call(`/api/admin/library/${kind}/import`, 'POST', { csv: await f.text() });
      const t = L(lang, `Import terminé : ${r.created} créée(s), ${r.updated} modifiée(s), ${r.unchanged} inchangée(s).`, `سالا الاستيراد: ${r.created} جديدة، ${r.updated} معدلة، ${r.unchanged} بلا تغيير.`, `Import done: ${r.created} created, ${r.updated} updated, ${r.unchanged} unchanged.`);
      say({ k: r.errors.length ? 'warn' : 'ok', t: t + (r.errors.length ? ` ${L(lang, 'Lignes refusées', 'سطور مرفوضة', 'Rejected lines')} : ${r.errors.slice(0, 6).map((e: any) => `${e.line}${e.name ? ` (${e.name})` : ''} ${e.error === 'duplicate_name' ? L(lang, 'nom en double', 'سمية مكررة', 'duplicate name') : e.error === 'invalid_hex' ? L(lang, 'HEX invalide', 'HEX غالط', 'invalid HEX') : L(lang, 'incomplète', 'ناقصة', 'incomplete')}`).join(' · ')}` : '') });
      onDone();
    } catch (e) { say({ k: 'error', t: libraryError(lang, e) }); }
  };
  return <><a className={btnGhost} href={`/api/admin/library/${kind}/export`}><Download size={14} />{L(lang, 'Exporter CSV', 'تصدير CSV', 'Export CSV')}</a>
    {canEdit && <label className={`${btnGhost} cursor-pointer`}><Upload size={14} />{L(lang, 'Importer CSV', 'استيراد CSV', 'Import CSV')}<input type="file" accept=".csv,text/csv" className="sr-only" onChange={e => { void run(e.target.files?.[0]); e.target.value = ''; }} /></label>}</>;
}

function Colors({ lang, can }: P) {
  const lib = useLibrary('color'), canEdit = can('products.edit') || can('products.create');
  const [q, setQ] = useState(''), [family, setFamily] = useState(''), [show, setShow] = useState<'all' | 'fav' | 'recent' | 'custom' | 'off'>('all'), [edit, setEdit] = useState<LibraryColor | 'new' | null>(null), [msg, setMsg] = useState<Msg>(null);
  const list = useMemo(() => {
    const base = lib.items.filter(c => (show === 'fav' ? c.favorite : show === 'recent' ? c.usedAt : show === 'custom' ? !c.builtin : show === 'off' ? !c.active : true) && (!family || c.family === family) && matches(q, c.name.fr, c.name.ar, c.name.en, c.hex.join(' ')));
    return show === 'recent' ? base.sort(recentFirst) : base;
  }, [lib.items, q, family, show]);
  const act = async (fn: () => Promise<any>, ok?: string) => { try { const r = await fn(); if (r?.item) lib.upsert(r.item); setMsg(ok ? { k: 'ok', t: ok } : null); } catch (e) { setMsg({ k: 'error', t: libraryError(lang, e) }); } };
  if (lib.error) return <Notice kind="error">{libraryError(lang, new CatalogError(lib.error, 0))}</Notice>;
  if (lib.loading) return <Loading />;
  const n = (f: (c: LibraryColor) => unknown) => lib.items.filter(f).length;
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Tabs value={show} onChange={setShow} items={[['all', L(lang, 'Toutes', 'الكل', 'All'), lib.items.length], ['fav', L(lang, 'Favoris', 'المفضلة', 'Favourites'), n(c => c.favorite)], ['recent', L(lang, 'Récentes', 'الأخيرة', 'Recent'), n(c => c.usedAt)], ['custom', L(lang, 'Ajoutées', 'المضافة', 'Added'), n(c => !c.builtin)], ['off', L(lang, 'Désactivées', 'المعطلة', 'Disabled'), n(c => !c.active)]]} />
      <div className="flex flex-wrap gap-2"><CsvTools lang={lang} kind="color" canEdit={canEdit} onDone={() => void lib.reload()} say={setMsg} />{canEdit && <button type="button" className={btnPrimary} onClick={() => setEdit('new')}><Plus size={14} />{L(lang, 'Ajouter une couleur', 'زيد لون', 'Add a colour')}</button>}</div>
    </div>
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    <div className="grid gap-2 sm:grid-cols-[1fr_240px]">
      <div className="relative"><Search size={15} className="absolute start-3 top-4 text-slate-400" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={L(lang, 'Nom ou code HEX…', 'السمية ولا كود HEX…', 'Name or HEX code…')} aria-label={L(lang, 'Rechercher une couleur', 'قلب على لون', 'Search a colour')} className={`${input} ps-9`} /></div>
      <select value={family} onChange={e => setFamily(e.target.value)} aria-label={L(lang, 'Famille', 'العائلة', 'Family')} className={input}><option value="">{L(lang, 'Toutes les familles', 'جميع العائلات', 'All families')}</option>{COLOR_FAMILIES.map(f => <option key={f.id} value={f.id}>{f[lang]} ({n(c => c.family === f.id)})</option>)}</select>
    </div>
    <p className="text-[11px] text-slate-500">{L(lang, `${list.length} couleur(s). Le rendu à l’écran est une approximation : la photo du produit fait foi.`, `${list.length} لون. اللون فالشاشة تقريبي: صورة المنتج هي المرجع.`, `${list.length} colour(s). On-screen rendering is approximate: the product photo is the reference.`)}</p>
    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {list.map(c => <li key={c.id} className={`flex items-center gap-3 rounded-xl border border-[#e8dfd1] bg-white p-2.5 ${c.active ? '' : 'opacity-60'}`}>
        <Swatch value={c} size={38} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-[#59483B]">{c.name[lang] || c.name.fr}</p><p dir="ltr" className="truncate text-start font-mono text-[11px] text-slate-500">{c.hex.join(' ')}</p></div>
        {canEdit && <div className="flex shrink-0">
          <button type="button" className={small} aria-pressed={!!c.favorite} onClick={() => void toggleFavorite(c, lib.upsert)} aria-label={`${L(lang, 'Favori', 'مفضل', 'Favourite')} ${c.name.fr}`}><Star size={15} className={c.favorite ? 'fill-[#B89455] text-[#B89455]' : ''} /></button>
          <button type="button" className={small} onClick={() => setEdit(c)} aria-label={`${L(lang, 'Modifier', 'عدل', 'Edit')} ${c.name.fr}`}><Pencil size={15} /></button>
          <button type="button" className={small} onClick={() => void act(() => call(`/api/admin/library/color/${c.id}`, 'PUT', { active: !c.active }))} aria-label={`${c.active ? L(lang, 'Désactiver', 'عطل', 'Disable') : L(lang, 'Activer', 'فعل', 'Enable')} ${c.name.fr}`}>{c.active ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          {!c.builtin && can('products.delete') && <button type="button" className={`${small} !text-red-700`} onClick={() => { if (window.confirm(L(lang, `Supprimer la couleur « ${c.name.fr} » ?`, `نمسحو اللون «${c.name.fr}»؟`, `Delete colour “${c.name.fr}”?`))) void act(async () => { await call(`/api/admin/library/color/${c.id}`, 'DELETE'); lib.drop(c.id); }); }} aria-label={`${L(lang, 'Supprimer', 'مسح', 'Delete')} ${c.name.fr}`}><Trash2 size={15} /></button>}
        </div>}</li>)}
    </ul>
    {!list.length && <Notice>{L(lang, 'Aucune couleur ne correspond.', 'ما كاين حتى لون.', 'No matching colour.')}</Notice>}
    {edit && <Modal lang={lang} title={edit === 'new' ? L(lang, 'Ajouter une couleur', 'زيد لون', 'Add a colour') : L(lang, 'Modifier la couleur', 'عدل اللون', 'Edit colour')} onClose={() => setEdit(null)}><ColorForm lang={lang} color={edit === 'new' ? undefined : edit} onCancel={() => setEdit(null)} onSaved={c => { lib.upsert(c); setEdit(null); setMsg({ k: 'ok', t: `${L(lang, 'Couleur enregistrée', 'تسجل اللون', 'Colour saved')} : ${c.name[lang] || c.name.fr}` }); }} /></Modal>}
  </>;
}

function Sizes({ lang, can }: P) {
  const lib = useLibrary('size'), canEdit = can('products.edit') || can('products.create');
  const [group, setGroup] = useState('alpha'), [msg, setMsg] = useState<Msg>(null), [edit, setEdit] = useState<LibrarySize | null>(null), [busy, setBusy] = useState(false);
  const list = useMemo(() => lib.items.filter(s => s.group === group).sort((a, b) => a.order - b.order), [lib.items, group]);
  if (lib.error) return <Notice kind="error">{libraryError(lang, new CatalogError(lib.error, 0))}</Notice>;
  if (lib.loading) return <Loading />;
  const act = async (fn: () => Promise<any>, ok?: string) => { setBusy(true); try { const r = await fn(); if (r?.item) lib.upsert(r.item); setMsg(ok ? { k: 'ok', t: ok } : null); } catch (e) { setMsg({ k: 'error', t: libraryError(lang, e) }); } finally { setBusy(false); } };
  const move = (i: number, d: number) => act(async () => { const ids = list.map(s => s.id), [x] = ids.splice(i, 1); ids.splice(i + d, 0, x); await call('/api/admin/library/size/reorder', 'POST', { ids }); await lib.reload(); });
  return <>
    <div className="flex flex-wrap items-end justify-between gap-2"><Field className="min-w-60" label={L(lang, 'Famille de tailles', 'عائلة المقاسات', 'Size family')}><select value={group} onChange={e => { setGroup(e.target.value); setEdit(null); }} className={input}>{SIZE_GROUPS.map(g => <option key={g.id} value={g.id}>{g.name[lang]} ({lib.items.filter(s => s.group === g.id).length})</option>)}</select></Field><div className="flex flex-wrap gap-2"><CsvTools lang={lang} kind="size" canEdit={canEdit} onDone={() => void lib.reload()} say={setMsg} /></div></div>
    {group.startsWith('shoes') && <Notice>{L(lang, 'Aucune conversion automatique entre EU, US, UK et cm : les correspondances varient selon les marques. Créez un guide des tailles par marque.', 'ما كاينش تحويل أوتوماتيكي بين EU وUS وUK وسم: كل ماركة وقياسها. صاوب دليل لكل ماركة.', 'No automatic conversion between EU, US, UK and cm: it differs per brand. Create one size guide per brand.')}</Notice>}
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    {canEdit && <div className="grid gap-3 lg:grid-cols-2">{hasSeries(group) && <SizeSeries key={group} lang={lang} group={group} all={lib.items} action={L(lang, 'Ajouter à la bibliothèque', 'زيد للمكتبة', 'Add to library')} onReady={s => { void lib.reload(); setMsg({ k: 'ok', t: `${L(lang, 'Série disponible dans la bibliothèque', 'السلسلة موجودة فالمكتبة', 'Series available in the library')} (${s.length}).` }); }} />}<div className="rounded-xl border border-dashed border-[#d9c9ad] bg-[#fbf8f3] p-3"><NewSize lang={lang} group={group} onCreated={s => { lib.upsert(s); setMsg({ k: 'ok', t: L(lang, 'Taille ajoutée.', 'تزاد المقاس.', 'Size added.') }); }} /></div></div>}
    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{list.map((s, i) => <li key={s.id} className={`flex items-center gap-2 rounded-xl border border-[#e8dfd1] bg-white px-3 py-1.5 ${s.active ? '' : 'opacity-60'}`}>
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-[#59483B]">{s.label[lang] || s.label.fr}</p>{s.note && <p className="truncate text-[11px] text-slate-500">{s.note}</p>}</div>
      {canEdit && <><button type="button" className={small} disabled={busy || i === 0} onClick={() => void move(i, -1)} aria-label={`${L(lang, 'Monter', 'طلع', 'Move up')} ${s.label.fr}`}><ArrowUp size={14} /></button><button type="button" className={small} disabled={busy || i === list.length - 1} onClick={() => void move(i, 1)} aria-label={`${L(lang, 'Descendre', 'هبط', 'Move down')} ${s.label.fr}`}><ArrowDown size={14} /></button>
        <button type="button" className={small} onClick={() => setEdit(s)} aria-label={`${L(lang, 'Modifier', 'عدل', 'Edit')} ${s.label.fr}`}><Pencil size={14} /></button><button type="button" className={small} disabled={busy} onClick={() => void act(() => call(`/api/admin/library/size/${s.id}`, 'PUT', { active: !s.active }))} aria-label={`${s.active ? L(lang, 'Désactiver', 'عطل', 'Disable') : L(lang, 'Activer', 'فعل', 'Enable')} ${s.label.fr}`}>{s.active ? <Eye size={14} /> : <EyeOff size={14} />}</button>
        {!s.builtin && can('products.delete') && <button type="button" className={`${small} !text-red-700`} onClick={() => { if (window.confirm(L(lang, `Supprimer la taille « ${s.label.fr} » ?`, `نمسحو المقاس «${s.label.fr}»؟`, `Delete size “${s.label.fr}”?`))) void act(async () => { await call(`/api/admin/library/size/${s.id}`, 'DELETE'); lib.drop(s.id); }); }} aria-label={`${L(lang, 'Supprimer', 'مسح', 'Delete')} ${s.label.fr}`}><Trash2 size={14} /></button>}</>}</li>)}</ul>
    {edit && <Modal lang={lang} title={L(lang, 'Modifier la taille', 'عدل المقاس', 'Edit size')} onClose={() => setEdit(null)}><div className="space-y-4"><NameFields lang={lang} value={edit.label} onChange={label => setEdit({ ...edit, label })} /><Field label={L(lang, 'Note (mesures, précision)', 'ملاحظة', 'Note (measurements)')}><input value={edit.note || ''} maxLength={200} onChange={e => setEdit({ ...edit, note: e.target.value })} className={input} /></Field>
      <button type="button" className={btnPrimary} disabled={busy} onClick={() => void act(async () => { const r = await call(`/api/admin/library/size/${edit.id}`, 'PUT', { label: edit.label, note: edit.note || '' }); setEdit(null); return r; }, L(lang, 'Taille enregistrée.', 'تسجل المقاس.', 'Size saved.'))}>{L(lang, 'Enregistrer', 'سجل', 'Save')}</button>{msg?.k === 'error' && <Notice kind="error">{msg.t}</Notice>}</div></Modal>}
  </>;
}

const blankAttr = (): Partial<LibraryAttribute> => ({ name: { fr: '', ar: '', en: '' }, type: 'select', usage: 'both', options: [], categories: ['*'], filterable: false });
function AttributeForm({ lang, value, onSaved, onCancel }: { lang: Lang; value: Partial<LibraryAttribute>; onSaved: (a: LibraryAttribute) => void; onCancel: () => void }) {
  const [a, setA] = useState(value), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const options = a.options || [], setOpt = (i: number, patch: Partial<AttributeOption>) => setA({ ...a, options: options.map((o, n) => n === i ? { ...o, ...patch } : o) });
  const withOptions = a.type !== 'text' && a.type !== 'number', all = a.categories?.includes('*');
  const move = (i: number, d: number) => { const n = [...options], [x] = n.splice(i, 1); n.splice(i + d, 0, x); setA({ ...a, options: n }); };
  const save = async () => { setBusy(true); setError(''); try { const opts = a.type === 'boolean' && !options.length ? [{ id: 'oui', label: { fr: 'Oui', ar: 'نعم', en: 'Yes' } }, { id: 'non', label: { fr: 'Non', ar: 'لا', en: 'No' } }] : options; const r = await call(`/api/admin/library/attribute${a.id ? '/' + a.id : ''}`, a.id ? 'PUT' : 'POST', { ...a, options: withOptions ? opts : [] }); onSaved(r.item); } catch (e) { setError(libraryError(lang, e)); setBusy(false); } };
  const photo = async (i: number, f?: File) => { if (!f) return; setBusy(true); setError(''); try { setOpt(i, { image: await uploadPhoto(f) }); } catch { setError(L(lang, 'Photo refusée.', 'الصورة ما تقبلاتش.', 'Photo rejected.')); } finally { setBusy(false); } };
  return <div className="space-y-4">
    <NameFields lang={lang} value={a.name || {}} onChange={name => setA({ ...a, name })} />
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label={L(lang, 'Type de champ', 'نوع الخانة', 'Field type')}><select value={a.type} onChange={e => setA({ ...a, type: e.target.value as FieldType })} className={input}>{FIELD_TYPES.map(([id, fr, ar, en]) => <option key={id} value={id}>{L(lang, fr, ar, en)}</option>)}</select></Field>
      <Field label={L(lang, 'Utilisation', 'الاستعمال', 'Usage')}><select value={a.usage} onChange={e => setA({ ...a, usage: e.target.value as LibraryAttribute['usage'] })} className={input}><option value="spec">{L(lang, 'Caractéristique descriptive', 'خاصية وصفية', 'Descriptive feature')}</option><option value="variant">{L(lang, 'Variante commerciale', 'خيار للبيع', 'Commercial variant')}</option><option value="both">{L(lang, 'Les deux', 'بجوج', 'Both')}</option></select></Field>
      <Field label={L(lang, 'Unité (facultatif)', 'الوحدة (اختياري)', 'Unit (optional)')}><input value={a.unit || ''} maxLength={12} onChange={e => setA({ ...a, unit: e.target.value })} className={input} /></Field>
    </div>
    <p className="text-xs leading-5 text-slate-500">{L(lang, 'Une variante a son propre prix, stock et SKU. Une caractéristique décrit seulement le produit.', 'الخيار عندو ثمن وستوك وSKU ديالو. الخاصية كتوصف المنتج فقط.', 'A variant has its own price, stock and SKU. A feature only describes the product.')}</p>
    {withOptions && <fieldset className="space-y-2"><legend className="text-xs font-black text-[#59483B]">{L(lang, 'Options proposées', 'الخيارات', 'Available options')}</legend>
      {options.map((o, i) => <div key={i} className="flex flex-wrap items-center gap-1.5 rounded-lg bg-[#fbf8f3] p-1.5">
        {(['fr', 'ar', 'en'] as const).map(k => <input key={k} dir={k === 'ar' ? 'rtl' : 'ltr'} value={o.label[k] || ''} placeholder={k.toUpperCase()} aria-label={`Option ${i + 1} ${k.toUpperCase()}`} onChange={e => setOpt(i, { label: { ...o.label, [k]: e.target.value } })} className="min-h-10 min-w-24 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-sm" />)}
        {a.type === 'color' && <input type="color" aria-label={`${L(lang, 'Teinte', 'اللون', 'Shade')} ${i + 1}`} value={o.hex || '#B89455'} onChange={e => setOpt(i, { hex: e.target.value.toUpperCase() })} className="h-10 w-11 rounded border border-slate-200" />}
        {a.type === 'thumbs' && <label className={`${btnGhost} cursor-pointer !px-1.5`}>{o.image ? <img src={o.image} alt="" className="h-7 w-7 rounded object-cover" /> : L(lang, 'Photo', 'صورة', 'Photo')}<input type="file" accept={PHOTO_ACCEPT} className="sr-only" onChange={e => { void photo(i, e.target.files?.[0]); e.target.value = ''; }} /></label>}
        <button type="button" className={small} disabled={!i} onClick={() => move(i, -1)} aria-label={L(lang, 'Monter', 'طلع', 'Move up')}><ArrowUp size={14} /></button><button type="button" className={small} disabled={i === options.length - 1} onClick={() => move(i, 1)} aria-label={L(lang, 'Descendre', 'هبط', 'Move down')}><ArrowDown size={14} /></button><button type="button" className={`${small} !text-red-700`} onClick={() => setA({ ...a, options: options.filter((_, n) => n !== i) })} aria-label={L(lang, 'Retirer l’option', 'حيد الخيار', 'Remove option')}><Trash2 size={14} /></button></div>)}
      <button type="button" className={btnGhost} onClick={() => setA({ ...a, options: [...options, { id: '', label: { fr: '', ar: '', en: '' } }] })}><Plus size={14} />{L(lang, 'Ajouter une option', 'زيد خيار', 'Add an option')}</button></fieldset>}
    <fieldset><legend className="text-xs font-black text-[#59483B]">{L(lang, 'Recommandé pour', 'منصوح به ل', 'Recommended for')}</legend><div className="mt-2 flex flex-wrap gap-1.5">
      <button type="button" aria-pressed={!!all} onClick={() => setA({ ...a, categories: all ? [] : ['*'] })} className={`${btnGhost} ${all ? '!border-[#59483B] !bg-[#59483B] !text-white' : ''}`}>{L(lang, 'Toutes les catégories', 'جميع التصنيفات', 'All categories')}</button>
      {STORE_DEPARTMENTS.map(d => { const on = !!a.categories?.includes(d.id); return <button key={d.id} type="button" aria-pressed={on} onClick={() => setA({ ...a, categories: on ? a.categories!.filter(c => c !== d.id) : [...(a.categories || []).filter(c => c !== '*'), d.id] })} className={`${btnGhost} ${on ? '!border-[#59483B] !bg-[#59483B] !text-white' : ''}`}>{d.name[lang]}</button>; })}</div></fieldset>
    <label className="flex items-center gap-2 text-xs font-bold text-[#59483B]"><input type="checkbox" checked={!!a.filterable} onChange={e => setA({ ...a, filterable: e.target.checked })} className="h-4 w-4 accent-[#59483B]" />{L(lang, 'Proposer comme filtre dans la boutique', 'بينو كفلتر فالمتجر', 'Offer as a storefront filter')}</label>
    {error && <Notice kind="error">{error}</Notice>}
    <div className="flex gap-2"><button type="button" className={btnPrimary} disabled={busy || !a.name?.fr?.trim()} onClick={() => void save()}>{busy && <Loader2 size={14} className="animate-spin" />}{L(lang, 'Enregistrer l’attribut', 'سجل الخاصية', 'Save attribute')}</button><button type="button" className={btnGhost} onClick={onCancel}>{L(lang, 'Annuler', 'إلغاء', 'Cancel')}</button></div>
  </div>;
}

function Attributes({ lang, can }: P) {
  const lib = useLibrary('attribute'), canEdit = can('products.edit') || can('products.create');
  const [edit, setEdit] = useState<Partial<LibraryAttribute> | null>(null), [msg, setMsg] = useState<Msg>(null), [busy, setBusy] = useState(false);
  const list = useMemo(() => [...lib.items].sort((a, b) => a.order - b.order), [lib.items]);
  if (lib.error) return <Notice kind="error">{libraryError(lang, new CatalogError(lib.error, 0))}</Notice>;
  if (lib.loading) return <Loading />;
  const act = async (fn: () => Promise<any>) => { setBusy(true); try { const r = await fn(); if (r?.item) lib.upsert(r.item); setMsg(null); } catch (e) { setMsg({ k: 'error', t: libraryError(lang, e) }); } finally { setBusy(false); } };
  const move = (i: number, d: number) => act(async () => { const ids = list.map(s => s.id), [x] = ids.splice(i, 1); ids.splice(i + d, 0, x); await call('/api/admin/library/attribute/reorder', 'POST', { ids }); await lib.reload(); });
  const reserved = (id: string) => ['couleur', 'taille', 'pointure'].includes(id);
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-slate-500">{L(lang, 'Créez vos propres champs : ils apparaissent aussitôt dans la fiche produit.', 'صاوب الخانات ديالك: كيبانو مباشرة ف بطاقة المنتج.', 'Create your own fields: they appear at once in the product editor.')}</p>{canEdit && <button type="button" className={btnPrimary} onClick={() => setEdit(blankAttr())}><Plus size={14} />{L(lang, 'Créer un attribut', 'صاوب خاصية', 'Create an attribute')}</button>}</div>
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    <ul className="space-y-2">{list.map((a, i) => <li key={a.id} className={`flex flex-wrap items-center gap-2 rounded-xl border border-[#e8dfd1] bg-white px-3 py-2 ${a.active ? '' : 'opacity-60'}`}>
      <div className="min-w-40 flex-1"><p className="text-sm font-bold text-[#59483B]">{a.name[lang] || a.name.fr}{a.unit ? ` (${a.unit})` : ''}</p><p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">{reserved(a.id) ? L(lang, 'Valeurs gérées dans l’onglet dédié', 'القيم كتسير فالتبويب الخاص', 'Values managed in its own tab') : a.options.map(o => o.label[lang] || o.label.fr).join(' · ') || L(lang, 'Saisie libre', 'كتابة حرة', 'Free entry')}</p></div>
      <Badge tone="gold">{(t => L(lang, t[1], t[2], t[3]))(FIELD_TYPES.find(t => t[0] === a.type)!)}</Badge><Badge>{a.usage === 'spec' ? L(lang, 'Caractéristique', 'خاصية', 'Feature') : a.usage === 'variant' ? L(lang, 'Variante', 'خيار', 'Variant') : L(lang, 'Variante + caractéristique', 'خيار + خاصية', 'Variant + feature')}</Badge>{a.filterable && <Badge tone="ok">{L(lang, 'Filtre', 'فلتر', 'Filter')}</Badge>}
      {canEdit && <div className="flex"><button type="button" className={small} disabled={busy || !i} onClick={() => void move(i, -1)} aria-label={`${L(lang, 'Monter', 'طلع', 'Move up')} ${a.name.fr}`}><ArrowUp size={14} /></button><button type="button" className={small} disabled={busy || i === list.length - 1} onClick={() => void move(i, 1)} aria-label={`${L(lang, 'Descendre', 'هبط', 'Move down')} ${a.name.fr}`}><ArrowDown size={14} /></button>
        {!reserved(a.id) && <><button type="button" className={small} onClick={() => setEdit(a)} aria-label={`${L(lang, 'Modifier', 'عدل', 'Edit')} ${a.name.fr}`}><Pencil size={14} /></button><button type="button" className={small} disabled={busy} onClick={() => void act(() => call(`/api/admin/library/attribute/${a.id}`, 'PUT', { active: !a.active }))} aria-label={`${a.active ? L(lang, 'Désactiver', 'عطل', 'Disable') : L(lang, 'Activer', 'فعل', 'Enable')} ${a.name.fr}`}>{a.active ? <Eye size={14} /> : <EyeOff size={14} />}</button></>}
        {!a.builtin && can('products.delete') && <button type="button" className={`${small} !text-red-700`} onClick={() => { if (window.confirm(L(lang, `Supprimer l’attribut « ${a.name.fr} » ?`, `نمسحو الخاصية «${a.name.fr}»؟`, `Delete attribute “${a.name.fr}”?`))) void act(async () => { await call(`/api/admin/library/attribute/${a.id}`, 'DELETE'); lib.drop(a.id); }); }} aria-label={`${L(lang, 'Supprimer', 'مسح', 'Delete')} ${a.name.fr}`}><Trash2 size={14} /></button>}</div>}</li>)}</ul>
    {edit && <Modal wide lang={lang} title={edit.id ? L(lang, 'Modifier l’attribut', 'عدل الخاصية', 'Edit attribute') : L(lang, 'Créer un attribut', 'صاوب خاصية', 'Create an attribute')} onClose={() => setEdit(null)}><AttributeForm lang={lang} value={edit} onCancel={() => setEdit(null)} onSaved={a => { lib.upsert(a); setEdit(null); setMsg({ k: 'ok', t: `${L(lang, 'Attribut enregistré', 'تسجلات الخاصية', 'Attribute saved')} : ${a.name[lang] || a.name.fr}` }); }} /></Modal>}
  </>;
}

function Guides({ lang, can }: P) {
  const lib = useLibrary('size_guide'), canEdit = can('products.edit') || can('products.create');
  const [g, setG] = useState<Partial<SizeGuide> | null>(null), [msg, setMsg] = useState<Msg>(null), [busy, setBusy] = useState(false);
  if (lib.error) return <Notice kind="error">{libraryError(lang, new CatalogError(lib.error, 0))}</Notice>;
  if (lib.loading) return <Loading />;
  const cols = g?.columns || [], rows = g?.rows || [];
  const save = async () => { setBusy(true); try { const r = await call(`/api/admin/library/size_guide${g!.id ? '/' + g!.id : ''}`, g!.id ? 'PUT' : 'POST', { ...g, name: g!.name?.fr?.trim() ? g!.name : { fr: g!.brand || '' } }); lib.upsert(r.item); setG(null); setMsg({ k: 'ok', t: L(lang, 'Guide enregistré.', 'تسجل الدليل.', 'Guide saved.') }); } catch (e) { setMsg({ k: 'error', t: libraryError(lang, e) }); } finally { setBusy(false); } };
  const del = async (x: SizeGuide) => { if (!window.confirm(L(lang, `Supprimer le guide « ${x.name.fr} » ?`, `نمسحو الدليل «${x.name.fr}»؟`, `Delete guide “${x.name.fr}”?`))) return; try { await call(`/api/admin/library/size_guide/${x.id}`, 'DELETE'); lib.drop(x.id); setMsg(null); } catch (e) { setMsg({ k: 'error', t: libraryError(lang, e) }); } };
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-slate-500">{L(lang, 'Un guide par marque ou par modèle, avec les mesures fournies par le fabricant.', 'دليل لكل ماركة ولا موديل، بالقياسات ديال المصنع.', 'One guide per brand or model, with the manufacturer’s measurements.')}</p>{canEdit && <button type="button" className={btnPrimary} onClick={() => { setMsg(null); setG({ name: { fr: '', ar: '', en: '' }, columns: ['EU', 'CM'], rows: [['', '']] }); }}><Plus size={14} />{L(lang, 'Créer un guide', 'صاوب دليل', 'Create a guide')}</button>}</div>
    {msg && !g && <Notice kind={msg.k}>{msg.t}</Notice>}
    {!lib.items.length && <Notice>{L(lang, 'Aucun guide pour le moment.', 'ما كاين حتى دليل.', 'No guide yet.')}</Notice>}
    <div className="grid gap-3 lg:grid-cols-2">{lib.items.map(x => <Card key={x.id} title={<>{x.name[lang] || x.name.fr}{x.brand ? <span className="font-normal text-slate-500"> · {x.brand}</span> : null}</>} actions={canEdit ? <span className="flex gap-1.5"><button type="button" className={btnGhost} onClick={() => { setMsg(null); setG(x); }}><Pencil size={13} />{L(lang, 'Modifier', 'عدل', 'Edit')}</button>{can('products.delete') && <button type="button" className={btnDanger} onClick={() => void del(x)} aria-label={`${L(lang, 'Supprimer', 'مسح', 'Delete')} ${x.name.fr}`}><Trash2 size={13} /></button>}</span> : undefined}>
      <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr>{x.columns.map(c => <th key={c} className="p-2 text-start text-[#7f6334]">{c}</th>)}</tr></thead><tbody>{x.rows.slice(0, 6).map((r, i) => <tr key={i}>{r.map((c, n) => <td key={n} className="border-t border-[#f2ece2] p-2">{c}</td>)}</tr>)}</tbody></table>{x.rows.length > 6 && <p className="pt-2 text-[11px] text-slate-500">+ {x.rows.length - 6}</p>}</div></Card>)}</div>
    {g && <Modal wide busy={busy} lang={lang} title={L(lang, 'Guide des tailles', 'دليل المقاسات', 'Size guide')} onClose={() => setG(null)}><div className="space-y-4">
      <NameFields lang={lang} value={g.name || {}} onChange={name => setG({ ...g, name })} />
      <Field label={L(lang, 'Marque (facultatif)', 'الماركة (اختياري)', 'Brand (optional)')}><input value={g.brand || ''} maxLength={80} onChange={e => setG({ ...g, brand: e.target.value })} className={input} /></Field>
      <div className="overflow-x-auto"><table className="text-xs"><thead><tr>{cols.map((c, i) => <th key={i} className="p-1"><div className="flex items-center"><input value={c} aria-label={`${L(lang, 'Colonne', 'العمود', 'Column')} ${i + 1}`} onChange={e => setG({ ...g, columns: cols.map((x, n) => n === i ? e.target.value : x) })} className="min-h-10 w-24 rounded-lg border border-[#d9c9ad] bg-[#fbf8f3] px-2 font-bold" /><button type="button" disabled={cols.length < 2} className={small} aria-label={`${L(lang, 'Retirer la colonne', 'حيد العمود', 'Remove column')} ${i + 1}`} onClick={() => setG({ ...g, columns: cols.filter((_, n) => n !== i), rows: rows.map(r => r.filter((_, n) => n !== i)) })}><Trash2 size={13} /></button></div></th>)}<th>{cols.length < 10 && <button type="button" className={btnGhost} onClick={() => setG({ ...g, columns: [...cols, ''], rows: rows.map(r => [...r, '']) })}><Plus size={13} />{L(lang, 'Colonne', 'عمود', 'Column')}</button>}</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((_, n) => <td key={n} className="p-1"><input value={r[n] || ''} aria-label={`${L(lang, 'Ligne', 'السطر', 'Row')} ${i + 1}, ${cols[n]}`} onChange={e => setG({ ...g, rows: rows.map((x, k) => k === i ? cols.map((__, m) => m === n ? e.target.value : x[m] || '') : x) })} className="min-h-10 w-24 rounded-lg border border-slate-200 px-2" /></td>)}<td><button type="button" className={small} aria-label={`${L(lang, 'Retirer la ligne', 'حيد السطر', 'Remove row')} ${i + 1}`} onClick={() => setG({ ...g, rows: rows.filter((_, k) => k !== i) })}><Trash2 size={13} /></button></td></tr>)}</tbody></table></div>
      <button type="button" className={btnGhost} onClick={() => setG({ ...g, rows: [...rows, cols.map(() => '')] })}><Plus size={13} />{L(lang, 'Ajouter une ligne', 'زيد سطر', 'Add a row')}</button>
      <Field label={L(lang, 'Conseil affiché sous le tableau', 'نصيحة تحت الجدول', 'Advice shown below the table')}><input value={g.note || ''} maxLength={500} onChange={e => setG({ ...g, note: e.target.value })} className={input} /></Field>
      {msg?.k === 'error' && <Notice kind="error">{msg.t}</Notice>}
      <button type="button" className={btnPrimary} disabled={busy} onClick={() => void save()}>{L(lang, 'Enregistrer le guide', 'سجل الدليل', 'Save guide')}</button></div></Modal>}
  </>;
}

export default function AttributesWorkspace({ language: lang, me }: { language: Lang; me: Me }) {
  const [tab, setTab] = useState<'colors' | 'sizes' | 'attributes' | 'guides'>('colors'), can = (p: string) => me.permissions.includes(p);
  return <Shell lang={lang}>
    <Tabs value={tab} onChange={setTab} items={[['colors', L(lang, 'Couleurs', 'الألوان', 'Colours')], ['sizes', L(lang, 'Tailles', 'المقاسات', 'Sizes')], ['attributes', L(lang, 'Attributs', 'الخصائص', 'Attributes')], ['guides', L(lang, 'Guides des tailles', 'دلائل المقاسات', 'Size guides')]]} />
    {tab === 'colors' && <Colors lang={lang} can={can} />}{tab === 'sizes' && <Sizes lang={lang} can={can} />}{tab === 'attributes' && <Attributes lang={lang} can={can} />}{tab === 'guides' && <Guides lang={lang} can={can} />}
  </Shell>;
}
