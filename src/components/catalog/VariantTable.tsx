/** Liste des variantes : édition par ligne, sélection et actions groupées. Trois vues : complète, prix, stock. */
import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Copy, Star, Trash2 } from 'lucide-react';
import { Badge, btnDanger, btnGhost, btnPrimary, Field, input, L, mad, Notice, type Lang } from '../erp/kit';
import { Swatch } from '../variants/ColorSwatches';
import AdminProductVideos from '../AdminProductVideos';
import { effectivePrice } from '../../variants/model';
import { COLOR_ATTR, type ShippingInfo, type VariantConfig } from '../../variants/types';
import { csvToRows, duplicateRow, fillSkus, keyOf, labelOf, moveItem, rowsToCsv, type Row, type State } from '../../variants/editor';
import { NumInput } from './Bits';
import MediaGallery from './MediaGallery';

export type View = 'all' | 'price' | 'stock';
export interface Rights { stock: boolean; level: boolean; seeCost: boolean; editCost: boolean }
export const DIMS: Array<[Exclude<keyof ShippingInfo, 'note'>, string, string, string]> = [['weightG', 'Poids (g)', 'الوزن (غ)', 'Weight (g)'], ['lengthCm', 'Longueur (cm)', 'الطول (سم)', 'Length (cm)'], ['widthCm', 'Largeur (cm)', 'العرض (سم)', 'Width (cm)'], ['heightCm', 'Hauteur (cm)', 'العلو (سم)', 'Height (cm)'], ['depthCm', 'Profondeur (cm)', 'العمق (سم)', 'Depth (cm)'], ['strapCm', 'Bandoulière (cm)', 'حزام الكتف (سم)', 'Strap (cm)']];
export const toLocal = (iso: string | null) => { if (!iso) return ''; const d = new Date(iso); return Number.isNaN(+d) ? '' : new Date(+d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
export const fromLocal = (v: string) => { const d = new Date(v); return v && !Number.isNaN(+d) ? d.toISOString() : null; };

type Bulk = 'price' | 'compareAt' | 'promo' | 'stock' | 'lowStock' | 'cost' | 'photos' | '';
export default function VariantTable({ lang, state, onState, base, skuRoot, view, rights, onBusy, fileName }: { lang: Lang; state: State; onState: (f: (s: State) => State) => void; base: { price: number; originalPrice?: number }; skuRoot: string; view: View; rights: Rights; onBusy: (n: number) => void; fileName: string; key?: string }) {
  const { cfg, rows } = state;
  const [picked, setPicked] = useState<Set<string>>(new Set()), [open, setOpen] = useState<string | null>(null), [bulk, setBulk] = useState<Bulk>(''), [n1, setN1] = useState<number | null>(null), [mode, setMode] = useState<'set' | 'percent' | 'add'>('set'), [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [msg, setMsg] = useState<{ k: 'ok' | 'error' | 'warn'; t: string } | null>(null), [copy, setCopy] = useState<{ row: Row; options: Record<string, string> } | null>(null);
  const live = new Set(rows.map(keyOf)), sel = new Set([...picked].filter(k => live.has(k)));
  const setRows = (f: (r: Row[], c: VariantConfig) => Row[]) => onState(s => ({ ...s, rows: f(s.rows, s.cfg) }));
  const patch = (key: string, p: Partial<Row>) => setRows(rs => rs.map(r => keyOf(r) === key ? { ...r, ...p } : r));
  const patchSel = (f: (r: Row) => Partial<Row>) => { setRows(rs => rs.map(r => sel.has(keyOf(r)) ? { ...r, ...f(r) } : r)); };
  const done = (t = L(lang, `${sel.size} variante(s) modifiée(s). Pensez à enregistrer le produit.`, `تبدلو ${sel.size} خيارات. ما تنساش تسجل المنتج.`, `${sel.size} variant(s) changed. Remember to save the product.`)) => { setBulk(''); setN1(null); setMsg({ k: 'ok', t }); };
  const round = (n: number) => Math.round(n * 100) / 100, regular = (r: Row) => r.price ?? (base.price > 0 ? base.price : null);
  const applyBulk = () => {
    if (bulk === 'promo') {
      const start = fromLocal(from), end = fromLocal(to);
      if (start && end && start >= end) return setMsg({ k: 'error', t: L(lang, 'La fin de la promotion doit suivre son début.', 'نهاية العرض خاصها تكون من بعد البداية.', 'The promotion must end after it starts.') });
      if (mode === 'percent' && (n1 === null || n1 <= 0 || n1 >= 100)) return setMsg({ k: 'error', t: L(lang, 'Indiquez un pourcentage entre 1 et 99.', 'دخل نسبة بين 1 و99.', 'Enter a percentage between 1 and 99.') });
      const skipped = rows.filter(r => sel.has(keyOf(r)) && (regular(r) === null || (mode === 'set' && n1 !== null && n1 >= regular(r)!))).length;
      patchSel(r => { const p = regular(r); if (n1 === null) return { promoPrice: null, promoStart: null, promoEnd: null }; if (p === null || (mode === 'set' && n1 >= p)) return {}; return { promoPrice: mode === 'percent' ? round(p * (1 - n1 / 100)) : n1, promoStart: start, promoEnd: end }; });
      done(); if (skipped && n1 !== null) setMsg({ k: 'warn', t: L(lang, `${skipped} variante(s) ignorée(s) : prix normal absent ou inférieur au prix promotionnel.`, `${skipped} خيارات ما تبدلوش: الثمن العادي ناقص ولا قل من ثمن العرض.`, `${skipped} variant(s) skipped: regular price missing or not above the promotional price.`) });
      return;
    }
    if (bulk === 'stock' && n1 !== null) patchSel(r => ({ stock: Math.max(0, Math.round(mode === 'add' ? r.stock + n1 : n1)) }));
    else if (bulk === 'lowStock' && n1 !== null) patchSel(() => ({ lowStock: Math.max(0, Math.round(n1)) }));
    else if (bulk === 'price') patchSel(r => mode === 'percent' && n1 !== null ? (regular(r) !== null ? { price: round(regular(r)! * (1 + n1 / 100)) } : {}) : { price: n1 || null });
    else if (bulk === 'compareAt') patchSel(() => ({ compareAt: n1 }));
    else if (bulk === 'cost') patchSel(() => ({ cost: n1 }));
    done();
  };
  const exportCsv = () => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([rowsToCsv(cfg, rows, rights.seeCost)], { type: 'text/csv;charset=utf-8' })); a.href = url; a.download = `${fileName}-variantes.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
  const importCsv = async (f?: File) => {
    if (!f) return;
    const r = csvToRows(cfg, rows, await f.text(), { stock: rights.stock, cost: rights.editCost });
    if (r.updated + r.created) onState(s => ({ ...s, rows: r.rows }));
    const code = { unknown_value: L(lang, 'valeur absente de ce produit', 'قيمة ما كايناش فهاد المنتج', 'value not on this product'), invalid_number: L(lang, 'nombre invalide', 'رقم غالط', 'invalid number'), invalid_date: L(lang, 'date invalide', 'تاريخ غالط', 'invalid date'), duplicate_line: L(lang, 'ligne en double', 'سطر مكرر', 'duplicate line') };
    setMsg({ k: r.errors.length ? 'warn' : 'ok', t: L(lang, `${r.updated} variante(s) mise(s) à jour, ${r.created} créée(s).`, `تبدلو ${r.updated} وتزادو ${r.created}.`, `${r.updated} variant(s) updated, ${r.created} created.`) + (r.errors.length ? ` ${L(lang, 'Lignes refusées', 'سطور مرفوضة', 'Rejected lines')} — ${r.errors.slice(0, 6).map(e => `${e.line} : ${code[e.code]} (${e.detail})`).join(' ; ')}` : '') });
  };
  const remove = (keys: Set<string>) => { if (window.confirm(L(lang, `Supprimer ${keys.size} variante(s) ? Les anciennes commandes gardent leurs informations.`, `نمسحو ${keys.size} خيارات؟ الطلبيات القديمة ما كتبدلش.`, `Delete ${keys.size} variant(s)? Past orders keep their information.`))) { setRows(rs => { const n = rs.filter(r => !keys.has(keyOf(r))); return n.length && !n.some(r => r.isDefault) ? n.map((r, i) => i ? r : { ...r, isDefault: true }) : n; }); setPicked(new Set()); } };
  const bulkItems: Array<[Bulk, string, boolean]> = [['price', L(lang, 'Prix', 'الثمن', 'Price'), true], ['compareAt', L(lang, 'Ancien prix', 'الثمن القديم', 'Old price'), true], ['promo', L(lang, 'Promotion', 'عرض', 'Promotion'), true], ['stock', L(lang, 'Stock', 'الستوك', 'Stock'), rights.stock], ['lowStock', L(lang, 'Seuil d’alerte', 'حد التنبيه', 'Alert level'), rights.level], ['cost', L(lang, 'Prix d’achat', 'ثمن الشراء', 'Purchase price'), rights.editCost], ['photos', L(lang, 'Ajouter des photos', 'زيد صور', 'Add photos'), true]];
  const icon = 'flex h-10 w-10 items-center justify-center rounded-lg text-[#59483B] hover:bg-[#F7F3ED] disabled:opacity-30';
  const name = (r: Row) => labelOf(cfg, r.options, lang) || labelOf(cfg, r.options);
  const thumb = (r: Row) => r.images[0]?.url || cfg.colors.find(c => c.id === r.options[COLOR_ATTR])?.images[0]?.url;
  if (!rows.length) return <Notice>{L(lang, 'Aucune variante pour le moment. Cochez les combinaisons disponibles dans l’onglet Variantes.', 'ما كاين حتى خيار. علم على التركيبات المتوفرة فتبويب الخيارات.', 'No variant yet. Tick the available combinations in the Variants tab.')}</Notice>;
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#F7F3ED] p-2">
      <label className="flex min-h-10 items-center gap-2 px-2 text-xs font-bold text-[#59483B]"><input type="checkbox" className="h-5 w-5 accent-[#59483B]" checked={sel.size === rows.length} ref={el => { if (el) el.indeterminate = sel.size > 0 && sel.size < rows.length; }} onChange={() => setPicked(sel.size === rows.length ? new Set() : new Set(rows.map(keyOf)))} />{sel.size ? `${sel.size} / ${rows.length}` : L(lang, 'Tout sélectionner', 'ختار الكل', 'Select all')}</label>
      {sel.size > 0 && <>{bulkItems.filter(b => b[2]).map(([id, t]) => <button key={id} type="button" aria-expanded={bulk === id} className={bulk === id ? btnPrimary : btnGhost} onClick={() => { setBulk(bulk === id ? '' : id); setN1(null); setMode(id === 'promo' ? 'percent' : 'set'); setMsg(null); }}>{t}</button>)}
        <button type="button" className={btnGhost} onClick={() => { setRows((rs, c) => fillSkus(c, rs, sel, skuRoot, true)); done(L(lang, 'SKU générés.', 'تصاوبو SKU.', 'SKUs generated.')); }}>{L(lang, 'Générer les SKU', 'صاوب SKU', 'Generate SKUs')}</button>
        <button type="button" className={btnGhost} onClick={() => { patchSel(() => ({ active: true })); done(); }}>{L(lang, 'Activer', 'فعل', 'Enable')}</button><button type="button" className={btnGhost} onClick={() => { patchSel(() => ({ active: false })); done(); }}>{L(lang, 'Masquer', 'خبي', 'Hide')}</button>
        <button type="button" className={btnDanger} onClick={() => remove(sel)}><Trash2 size={14} />{L(lang, 'Supprimer', 'مسح', 'Delete')}</button></>}
      <span className="ms-auto flex gap-2"><button type="button" className={btnGhost} onClick={exportCsv}>{L(lang, 'Exporter CSV', 'تصدير CSV', 'Export CSV')}</button><label className={`${btnGhost} cursor-pointer`}>{L(lang, 'Importer CSV', 'استيراد CSV', 'Import CSV')}<input type="file" accept=".csv,text/csv" className="sr-only" onChange={e => { void importCsv(e.target.files?.[0]); e.target.value = ''; }} /></label></span>
    </div>
    {bulk && sel.size > 0 && <div className="rounded-xl border border-[#d9c9ad] bg-[#fbf8f3] p-3" data-bulk={bulk}>
      {bulk === 'photos' ? <><p className="mb-2 text-xs text-[#59483B]">{L(lang, 'Ces photos s’affichent à la place de la galerie de la couleur, uniquement pour les variantes sélectionnées. Pour une photo commune à toutes les tailles, utilisez l’onglet Couleurs.', 'هاد الصور كيبانو بلاصة صور اللون، غير للخيارات المختارة. للصور المشتركة استعمل تبويب الألوان.', 'These photos replace the colour gallery for the selected variants only. For photos shared by every size, use the Colours tab.')}</p>
        <MediaGallery lang={lang} images={[]} label={L(lang, 'Photos des variantes sélectionnées', 'صور الخيارات المختارة', 'Photos of selected variants')} onBusy={onBusy} onChange={f => { const added = f([]); setRows(rs => rs.map(r => sel.has(keyOf(r)) ? { ...r, images: [...r.images, ...added.filter(a => !r.images.some(i => i.url === a.url))] } : r)); done(); }} /></>
        : <div className="flex flex-wrap items-end gap-2">
          {(bulk === 'price' || bulk === 'promo') && <Field label={L(lang, 'Mode', 'الطريقة', 'Mode')}><select value={mode} onChange={e => setMode(e.target.value as typeof mode)} className={input}><option value="set">{L(lang, 'Montant (DH)', 'مبلغ (درهم)', 'Amount (MAD)')}</option><option value="percent">{bulk === 'promo' ? L(lang, 'Réduction en %', 'تخفيض %', 'Discount in %') : L(lang, 'Variation en %', 'تغيير %', 'Change in %')}</option></select></Field>}
          {bulk === 'stock' && <Field label={L(lang, 'Mode', 'الطريقة', 'Mode')}><select value={mode} onChange={e => setMode(e.target.value as typeof mode)} className={input}><option value="set">{L(lang, 'Fixer à', 'حدد ف', 'Set to')}</option><option value="add">{L(lang, 'Ajouter', 'زيد', 'Add')}</option></select></Field>}
          <Field label={L(lang, 'Valeur', 'القيمة', 'Value')}><NumInput label={L(lang, 'Valeur', 'القيمة', 'Value')} value={n1} onChange={setN1} min={bulk === 'price' && mode === 'percent' || bulk === 'stock' && mode === 'add' ? -100000 : 0} step={bulk === 'stock' || bulk === 'lowStock' ? 1 : 0.01} className="w-32" /></Field>
          {bulk === 'promo' && <><Field label={L(lang, 'Début (facultatif)', 'البداية (اختياري)', 'Start (optional)')}><input type="datetime-local" value={from} onChange={e => setFrom(e.target.value)} className={input} /></Field><Field label={L(lang, 'Fin (facultatif)', 'النهاية (اختياري)', 'End (optional)')}><input type="datetime-local" value={to} onChange={e => setTo(e.target.value)} className={input} /></Field></>}
          <button type="button" className={btnPrimary} disabled={(bulk === 'stock' || bulk === 'lowStock') && n1 === null} onClick={applyBulk}>{bulk === 'promo' && n1 === null ? L(lang, 'Retirer la promotion', 'حيد العرض', 'Remove promotion') : L(lang, 'Appliquer', 'طبق', 'Apply')}</button></div>}
    </div>}
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    <ul className="space-y-2">{rows.map((r, i) => {
      const key = keyOf(r), isOpen = open === key, p = effectivePrice(r, base), free = r.stock - (r.reserved || 0), img = thumb(r), color = cfg.axes.find(a => a.attr === COLOR_ATTR)?.values.find(v => v.id === r.options[COLOR_ATTR]);
      const L1 = (t: string) => `${t} — ${name(r)}`;
      return <li key={key} data-variant={key} className={`rounded-xl border bg-white ${sel.has(key) ? 'border-[#B89455]' : 'border-[#e8dfd1]'} ${r.active ? '' : 'bg-slate-50'}`}>
        <div className="flex flex-wrap items-center gap-3 p-2.5">
          <input type="checkbox" className="h-5 w-5 accent-[#59483B]" checked={sel.has(key)} aria-label={L1(L(lang, 'Sélectionner', 'ختار', 'Select'))} onChange={() => setPicked(s => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; })} />
          {img ? <img src={img} alt="" loading="lazy" className="h-12 w-12 rounded-lg border border-[#f2ece2] object-contain" /> : color ? <Swatch value={color} size={34} /> : null}
          <div className="min-w-36 flex-1"><p className="text-sm font-bold text-[#59483B]">{name(r)}</p><div className="mt-1 flex flex-wrap gap-1">{r.isDefault && <Badge tone="gold">{L(lang, 'Principale', 'الرئيسي', 'Main')}</Badge>}{!r.active ? <Badge>{L(lang, 'Masquée', 'مخبي', 'Hidden')}</Badge> : r.forceOut || free <= 0 ? <Badge tone="bad">{L(lang, 'Épuisée', 'نفد', 'Sold out')}</Badge> : free <= r.lowStock ? <Badge tone="warn">{L(lang, 'Stock faible', 'ستوك قليل', 'Low stock')}</Badge> : <Badge tone="ok">{L(lang, 'Disponible', 'متوفر', 'Available')}</Badge>}{p.promo && <Badge tone="gold">{L(lang, 'Promo', 'عرض', 'Promo')} {mad(p.price, lang)}</Badge>}</div></div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-end">
            {view === 'all' && <Field className="sm:w-44" label="SKU"><input dir="ltr" value={r.sku} maxLength={60} placeholder={L(lang, 'Automatique', 'أوتوماتيكي', 'Automatic')} aria-label={L1('SKU')} onChange={e => patch(key, { sku: e.target.value })} className={input} /></Field>}
            {view !== 'stock' && <Field className="sm:w-28" label={L(lang, 'Prix (DH)', 'الثمن', 'Price (MAD)')}><NumInput label={L1(L(lang, 'Prix', 'الثمن', 'Price'))} value={r.price} placeholder={base.price > 0 ? String(base.price) : '—'} onChange={v => patch(key, { price: v })} /></Field>}
            {view === 'price' && <><Field className="sm:w-28" label={L(lang, 'Ancien prix', 'الثمن القديم', 'Old price')}><NumInput label={L1(L(lang, 'Ancien prix', 'الثمن القديم', 'Old price'))} value={r.compareAt} onChange={v => patch(key, { compareAt: v })} /></Field><Field className="sm:w-28" label={L(lang, 'Prix promo', 'ثمن العرض', 'Promo price')}><NumInput label={L1(L(lang, 'Prix promo', 'ثمن العرض', 'Promo price'))} value={r.promoPrice} onChange={v => patch(key, { promoPrice: v })} /></Field>{rights.seeCost && <Field className="sm:w-28" label={L(lang, 'Prix d’achat', 'ثمن الشراء', 'Cost')}><NumInput label={L1(L(lang, 'Prix d’achat', 'ثمن الشراء', 'Cost'))} disabled={!rights.editCost} value={r.cost} onChange={v => patch(key, { cost: v })} /></Field>}</>}
            {view !== 'price' && <Field className="sm:w-24" label={L(lang, 'Stock', 'الستوك', 'Stock')}><NumInput label={L1(L(lang, 'Stock', 'الستوك', 'Stock'))} step={1} disabled={!rights.stock} value={r.stock} onChange={v => patch(key, { stock: Math.max(0, Math.round(v || 0)) })} /></Field>}
            {view === 'stock' && <Field className="sm:w-28" label={L(lang, 'Seuil d’alerte', 'حد التنبيه', 'Alert level')}><NumInput label={L1(L(lang, 'Seuil d’alerte', 'حد التنبيه', 'Alert level'))} step={1} disabled={!rights.level} value={r.lowStock} onChange={v => patch(key, { lowStock: Math.max(0, Math.round(v || 0)) })} /></Field>}
          </div>
          {view === 'stock' && <p className="text-xs text-slate-500">{L(lang, 'Réservé', 'محجوز', 'Reserved')} : <strong>{r.reserved || 0}</strong><br />{L(lang, 'Disponible', 'متوفر', 'Available')} : <strong>{Math.max(0, free)}</strong></p>}
          <button type="button" className={icon} aria-expanded={isOpen} aria-label={L1(L(lang, 'Détails', 'التفاصيل', 'Details'))} onClick={() => setOpen(isOpen ? null : key)}><ChevronDown size={17} className={isOpen ? 'rotate-180' : ''} /></button>
        </div>
        {isOpen && <div className="space-y-4 border-t border-[#f2ece2] bg-[#fbf8f3] p-3">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <Field label={L(lang, 'Prix de vente', 'ثمن البيع', 'Selling price')}><NumInput label={L1(L(lang, 'Prix de vente', 'ثمن البيع', 'Selling price'))} value={r.price} placeholder={base.price > 0 ? `${base.price} (${L(lang, 'produit', 'المنتج', 'product')})` : '—'} onChange={v => patch(key, { price: v })} /></Field>
            <Field label={L(lang, 'Ancien prix', 'الثمن القديم', 'Old price')}><NumInput label={L1(L(lang, 'Ancien prix (détail)', 'الثمن القديم', 'Old price (details)'))} value={r.compareAt} onChange={v => patch(key, { compareAt: v })} /></Field>
            <Field label={L(lang, 'Prix promotionnel', 'ثمن العرض', 'Promotional price')}><NumInput label={L1(L(lang, 'Prix promotionnel', 'ثمن العرض', 'Promotional price'))} value={r.promoPrice} onChange={v => patch(key, { promoPrice: v })} /></Field>
            {rights.seeCost && <Field label={L(lang, 'Prix d’achat (confidentiel)', 'ثمن الشراء (سري)', 'Purchase price (confidential)')}><NumInput label={L1(L(lang, 'Prix d’achat (confidentiel)', 'ثمن الشراء', 'Purchase price'))} disabled={!rights.editCost} value={r.cost} onChange={v => patch(key, { cost: v })} /></Field>}
            <Field label={L(lang, 'Début de promotion', 'بداية العرض', 'Promotion start')}><input type="datetime-local" value={toLocal(r.promoStart)} onChange={e => patch(key, { promoStart: fromLocal(e.target.value) })} className={input} /></Field>
            <Field label={L(lang, 'Fin de promotion', 'نهاية العرض', 'Promotion end')}><input type="datetime-local" value={toLocal(r.promoEnd)} onChange={e => patch(key, { promoEnd: fromLocal(e.target.value) })} className={input} /></Field>
            <Field label={L(lang, 'Code-barres', 'الباركود', 'Barcode')}><input dir="ltr" inputMode="numeric" value={r.barcode || ''} maxLength={14} onChange={e => patch(key, { barcode: e.target.value.replace(/\D/g, '') || undefined })} className={input} /></Field>
            <Field label={L(lang, 'Seuil d’alerte', 'حد التنبيه', 'Alert level')}><NumInput label={L1(L(lang, 'Seuil d’alerte (détail)', 'حد التنبيه', 'Alert level (details)'))} step={1} disabled={!rights.level} value={r.lowStock} onChange={v => patch(key, { lowStock: Math.max(0, Math.round(v || 0)) })} /></Field>
            {DIMS.map(([k, fr, ar, en]) => <Field key={k} label={L(lang, fr, ar, en)}><NumInput label={L1(L(lang, fr, ar, en))} value={(r.dims?.[k] as number) ?? null} placeholder={cfg.shipping[k] ? String(cfg.shipping[k]) : ''} onChange={v => patch(key, { dims: { ...r.dims, [k]: v ?? undefined } })} /></Field>)}
          </div>
          <p className="text-[11px] text-slate-500">{L(lang, 'Un champ vide reprend la valeur du produit.', 'الخانة الخاوية كتاخد القيمة ديال المنتج.', 'An empty field uses the product’s value.')}</p>
          <div className="flex flex-wrap gap-4 text-xs font-bold text-[#59483B]"><label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[#59483B]" checked={r.active} onChange={e => patch(key, { active: e.target.checked })} />{L(lang, 'Visible dans la boutique', 'باين فالمتجر', 'Visible in the store')}</label><label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[#59483B]" checked={r.forceOut} onChange={e => patch(key, { forceOut: e.target.checked })} />{L(lang, 'Marquer épuisée malgré le stock', 'بينو نافد واخا كاين الستوك', 'Mark sold out despite stock')}</label></div>
          <details open={r.images.length > 0}><summary className="cursor-pointer text-xs font-bold text-[#59483B]">{L(lang, 'Photos propres à cette variante', 'صور خاصة بهاد الخيار', 'Photos specific to this variant')} ({r.images.length})</summary><p className="my-2 text-[11px] text-slate-500">{L(lang, 'Sans photo ici, la variante utilise la galerie de sa couleur.', 'بلا صور هنا، كيستعمل صور اللون ديالو.', 'Without photos here, the variant uses its colour gallery.')}</p><MediaGallery lang={lang} images={r.images} label={name(r)} onBusy={onBusy} onChange={f => setRows(rs => rs.map(x => keyOf(x) === key ? { ...x, images: f(x.images) } : x))} /><AdminProductVideos language={lang} videos={r.videos as any} onChange={v => patch(key, { videos: v as any })} /></details>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnGhost} disabled={r.isDefault} onClick={() => setRows(rs => rs.map(x => ({ ...x, isDefault: keyOf(x) === key })))}><Star size={14} />{L(lang, 'Définir comme principale', 'رجعو هو الرئيسي', 'Set as main')}</button>
            <button type="button" className={btnGhost} onClick={() => setCopy({ row: r, options: { ...r.options } })}><Copy size={14} />{L(lang, 'Dupliquer', 'كرر', 'Duplicate')}</button>
            <button type="button" className={btnGhost} disabled={!i} onClick={() => setRows(rs => moveItem(rs, i, i - 1))} aria-label={L1(L(lang, 'Monter', 'طلع', 'Move up'))}><ArrowUp size={14} /></button><button type="button" className={btnGhost} disabled={i === rows.length - 1} onClick={() => setRows(rs => moveItem(rs, i, i + 1))} aria-label={L1(L(lang, 'Descendre', 'هبط', 'Move down'))}><ArrowDown size={14} /></button>
            <button type="button" className={btnDanger} onClick={() => remove(new Set([key]))}><Trash2 size={14} />{L(lang, 'Supprimer', 'مسح', 'Delete')}</button></div>
          {copy && keyOf(copy.row) === key && <div className="flex flex-wrap items-end gap-2 rounded-xl border border-[#d9c9ad] bg-white p-3">{cfg.axes.map(a => <Field key={a.attr} label={a.name[lang]}><select value={copy.options[a.attr]} onChange={e => setCopy({ ...copy, options: { ...copy.options, [a.attr]: e.target.value } })} className={input}>{a.values.map(v => <option key={v.id} value={v.id}>{v.label[lang]}</option>)}</select></Field>)}
            <button type="button" className={btnPrimary} onClick={() => { const next = duplicateRow(state, copy.row, copy.options); if (!next) return setMsg({ k: 'error', t: L(lang, 'Cette combinaison existe déjà : choisissez-en une autre.', 'هاد التركيبة ديجا كاينة: ختار وحدة أخرى.', 'This combination already exists: choose another one.') }); onState(() => next); setCopy(null); setMsg({ k: 'ok', t: L(lang, 'Variante dupliquée avec un stock à 0.', 'تكرر الخيار بستوك 0.', 'Variant duplicated with stock at 0.') }); }}>{L(lang, 'Créer la copie', 'صاوب النسخة', 'Create copy')}</button><button type="button" className={btnGhost} onClick={() => setCopy(null)}>{L(lang, 'Annuler', 'إلغاء', 'Cancel')}</button></div>}
        </div>}
      </li>; })}</ul>
  </div>;
}
