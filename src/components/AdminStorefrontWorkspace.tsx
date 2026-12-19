import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Images, Plus, RefreshCw, Save, Share2, Trash2 } from 'lucide-react';
import { DEFAULT_STOREFRONT_SETTINGS, SOCIAL_NETWORKS, safeSocialUrl, validateStorefrontSettings, type HomeSlide, type SocialNetwork, type StorefrontSettings } from '../storefrontSettings';
import { STORE_DEPARTMENTS } from '../storefrontDepartments';
import { WHATSAPP_BUSINESS_DISPLAY, WHATSAPP_BUSINESS_LINK } from '../contactConfig';

type Status = 'idle' | 'loading' | 'saving' | 'saved' | 'error';
const LANGS = ['fr', 'ar', 'en'] as const;
const NETWORK_LABEL: Record<SocialNetwork, string> = {
  whatsapp: 'WhatsApp', facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', snapchat: 'Snapchat', pinterest: 'Pinterest', youtube: 'YouTube', maps: 'Google Maps'
};
const NETWORK_HINT: Record<SocialNetwork, string> = {
  whatsapp: WHATSAPP_BUSINESS_LINK, facebook: 'https://www.facebook.com/…', instagram: 'https://www.instagram.com/…',
  tiktok: 'https://www.tiktok.com/@…', snapchat: 'https://www.snapchat.com/add/…', pinterest: 'https://www.pinterest.com/…', youtube: 'https://www.youtube.com/@…', maps: 'https://maps.app.goo.gl/…'
};

const blankSlide = (n: number): HomeSlide => ({
  id: 'slide-' + n, image: '', position: 'center', alt: '', department: 'sacs', active: true,
  eyebrow: { fr: '', ar: '', en: '' }, title: { fr: '', ar: '', en: '' }, subtitle: { fr: '', ar: '', en: '' }
});

/** Admin editor for the homepage slider and verified social links (stored in D1). */
export default function AdminStorefrontWorkspace({ language }: { language: 'ar' | 'fr' | 'en' }) {
  const [form, setForm] = useState<StorefrontSettings>(DEFAULT_STOREFRONT_SETTINGS);
  const [stored, setStored] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const ar = language === 'ar';
  const t = ar ? {
    title: 'واجهة المتجر', intro: 'عدّل شرائح الصفحة الرئيسية وروابط الشبكات الاجتماعية الرسمية. يتم الحفظ في قاعدة البيانات D1 ويظهر لكل الزوار.',
    slides: 'شرائح الصفحة الرئيسية', add: 'إضافة شريحة', social: 'الشبكات الاجتماعية', save: 'حفظ', reload: 'تحديث', saved: 'تم الحفظ', defaults: 'تُعرض الشرائح الافتراضية حتى تحفظ تعديلاتك.',
    image: 'رابط الصورة (HTTPS أو /campaign/…)', position: 'موضع الصورة', dept: 'القسم المرتبط', eyebrow: 'العنوان الصغير', heading: 'العنوان', subtitle: 'النص', alt: 'وصف الصورة', socialHint: 'أدخل فقط روابط الحسابات الرسمية الموثقة. الروابط الفارغة لا تظهر في المتجر.'
  } : language === 'en' ? {
    title: 'Storefront', intro: 'Edit the homepage slides and the official social media links. Saved to Cloudflare D1 and shown to every visitor.',
    slides: 'Homepage slides', add: 'Add slide', social: 'Social media', save: 'Save', reload: 'Reload', saved: 'Saved', defaults: 'Default slides are shown until you save your changes.',
    image: 'Image URL (HTTPS or /campaign/…)', position: 'Image position', dept: 'Linked department', eyebrow: 'Eyebrow', heading: 'Title', subtitle: 'Text', alt: 'Image description', socialHint: 'Only enter verified official account links. Empty links are not displayed.'
  } : {
    title: 'Vitrine', intro: 'Modifiez les diapositives de la page d’accueil et les liens officiels des réseaux sociaux. Enregistré dans Cloudflare D1 et visible par tous les visiteurs.',
    slides: 'Diapositives de la page d’accueil', add: 'Ajouter une diapositive', social: 'Réseaux sociaux', save: 'Enregistrer', reload: 'Actualiser', saved: 'Enregistré', defaults: 'Les diapositives par défaut sont affichées tant que vous n’avez pas enregistré.',
    image: 'URL de l’image (HTTPS ou /campaign/…)', position: 'Position de l’image', dept: 'Rayon associé', eyebrow: 'Sur-titre', heading: 'Titre', subtitle: 'Texte', alt: 'Description de l’image', socialHint: 'Renseignez uniquement les liens des comptes officiels vérifiés. Un lien vide n’est pas affiché.'
  };

  const load = async () => {
    setStatus('loading'); setError('');
    try {
      const res = await fetch('/api/admin/storefront-settings', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) throw new Error(res.status === 401 ? 'Session administrateur expirée' : 'Chargement impossible (HTTP ' + res.status + ')');
      const data = await res.json() as { settings?: unknown; stored?: boolean };
      const parsed = validateStorefrontSettings(data.settings);
      if (!parsed) throw new Error('Données de vitrine invalides sur le serveur');
      setForm(parsed); setStored(!!data.stored); setStatus('idle');
    } catch (err) { setError(err instanceof Error ? err.message : 'Connexion impossible'); setStatus('error'); }
  };
  useEffect(() => { void load(); }, []);

  const save = async () => {
    // WhatsApp Business is fixed by contactConfig; never persist another WhatsApp number.
    const validated = validateStorefrontSettings({ ...form, social: { ...form.social, whatsapp: WHATSAPP_BUSINESS_LINK } });
    if (!validated) { setError('Vérifiez chaque diapositive (image HTTPS ou /campaign/…, titre FR obligatoire, identifiant unique) et les liens sociaux (domaine officiel, HTTPS).'); setStatus('error'); return; }
    setStatus('saving'); setError('');
    try {
      const res = await fetch('/api/admin/storefront-settings', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(validated) });
      const data = await res.json() as { success?: boolean; settings?: unknown; error?: string };
      if (!res.ok || !data.success) throw new Error(data.error || 'Sauvegarde D1 non confirmée (HTTP ' + res.status + ')');
      setForm(validateStorefrontSettings(data.settings) || validated); setStored(true); setStatus('saved');
    } catch (err) { setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde'); setStatus('error'); }
  };

  const updateSlide = (index: number, patch: Partial<HomeSlide>) => setForm(f => ({ ...f, slides: f.slides.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));
  const move = (index: number, dir: -1 | 1) => setForm(f => {
    const slides = [...f.slides]; const j = index + dir;
    if (j < 0 || j >= slides.length) return f;
    [slides[index], slides[j]] = [slides[j], slides[index]];
    return { ...f, slides };
  });
  const field = 'min-h-11 w-full rounded-lg border border-[#e8dfd1] bg-white px-3 py-2 text-sm text-[#59483B] placeholder:text-[#a89888] focus:border-[#B89455] focus:outline-none focus:ring-2 focus:ring-[#B89455]/20';
  const label = 'mb-1 block text-[11px] font-semibold text-[#7d6c5e]';
  const card = 'rounded-2xl border border-[#e8dfd1] bg-white p-5 shadow-[0_2px_10px_rgba(89,72,59,.04)] sm:p-6';

  return (
    <div dir={ar ? 'rtl' : 'ltr'} lang={language} className="space-y-6">
      <header className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#9c7b43]">GLOBABOX</p>
            <h2 className="mt-1 flex items-center gap-2 text-2xl font-semibold text-[#59483B]"><Images size={24} className="text-[#B89455]" />{t.title}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#7d6c5e]">{t.intro}</p>
            {!stored && <p className="mt-2 text-xs text-[#9c7b43]">{t.defaults}</p>}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => void load()} disabled={status === 'loading' || status === 'saving'} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#e8dfd1] bg-white px-4 text-sm font-semibold text-[#59483B] hover:border-[#B89455] disabled:opacity-50"><RefreshCw size={16} className={status === 'loading' ? 'animate-spin' : ''} />{t.reload}</button>
            <button type="button" onClick={() => void save()} disabled={status === 'loading' || status === 'saving'} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#59483B] px-5 text-sm font-semibold text-white hover:bg-[#B89455] disabled:opacity-50"><Save size={16} />{status === 'saving' ? '…' : t.save}</button>
          </div>
        </div>
        {status === 'saved' && <p role="status" className="mt-4 rounded-lg bg-[#F7F3ED] px-4 py-3 text-sm font-semibold text-[#59483B]">✓ {t.saved}</p>}
        {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </header>

      <section className={card} aria-label={t.slides}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-[#59483B]">{t.slides}</h3>
          <button type="button" disabled={form.slides.length >= 8} onClick={() => setForm(f => ({ ...f, slides: [...f.slides, blankSlide(f.slides.length + 1)] }))} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#B89455] px-3 text-sm font-semibold text-[#8f6f3c] hover:bg-[#F7F3ED] disabled:opacity-40"><Plus size={16} />{t.add}</button>
        </div>
        <div className="space-y-4">
          {form.slides.map((slide, index) => (
            <article key={index} className="rounded-xl border border-[#efe8de] bg-[#fdfbf8] p-4">
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F7F3ED] text-xs font-bold text-[#59483B]">{index + 1}</span>
                {slide.image && <img src={slide.image} alt="" className="h-12 w-24 rounded-md object-cover ring-1 ring-[#e8dfd1]" style={{ objectPosition: slide.position }} />}
                <strong className="min-w-0 flex-1 truncate text-sm text-[#59483B]">{slide.title.fr.replace(/\n/g, ' ') || '—'}</strong>
                <button type="button" onClick={() => updateSlide(index, { active: !slide.active })} aria-label={slide.active ? 'Masquer' : 'Afficher'} title={slide.active ? 'Masquer' : 'Afficher'} className="rounded-lg p-2 text-[#59483B] hover:bg-white">{slide.active ? <Eye size={17} /> : <EyeOff size={17} className="text-[#a89888]" />}</button>
                <button type="button" onClick={() => move(index, -1)} aria-label="Monter" className="rounded-lg p-2 text-[#59483B] hover:bg-white"><ArrowUp size={17} /></button>
                <button type="button" onClick={() => move(index, 1)} aria-label="Descendre" className="rounded-lg p-2 text-[#59483B] hover:bg-white"><ArrowDown size={17} /></button>
                <button type="button" onClick={() => setForm(f => ({ ...f, slides: f.slides.filter((_, i) => i !== index) }))} aria-label="Supprimer" className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={17} /></button>
              </div>
              <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr]">
                <label><span className={label}>{t.image}</span><input className={field} dir="ltr" value={slide.image} onChange={e => updateSlide(index, { image: e.target.value })} /></label>
                <label><span className={label}>{t.position}</span><input className={field} dir="ltr" value={slide.position} onChange={e => updateSlide(index, { position: e.target.value })} placeholder="center" /></label>
                <label><span className={label}>{t.dept}</span><select className={field} value={slide.department} onChange={e => updateSlide(index, { department: e.target.value })}>{STORE_DEPARTMENTS.map(d => <option key={d.id} value={d.id}>{d.name.fr}</option>)}</select></label>
                <label><span className={label}>ID</span><input className={field} dir="ltr" value={slide.id} onChange={e => updateSlide(index, { id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} /></label>
              </div>
              <label className="mt-3 block"><span className={label}>{t.alt}</span><input className={field} value={slide.alt} onChange={e => updateSlide(index, { alt: e.target.value })} /></label>
              <div className="mt-3 grid gap-3 lg:grid-cols-3">
                {LANGS.map(lang => (
                  <fieldset key={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-2 rounded-lg border border-[#efe8de] bg-white p-3">
                    <legend className="px-1 text-[11px] font-bold uppercase text-[#9c7b43]">{lang}</legend>
                    <input className={field} placeholder={t.eyebrow} value={slide.eyebrow[lang]} onChange={e => updateSlide(index, { eyebrow: { ...slide.eyebrow, [lang]: e.target.value } })} />
                    <textarea className={field} rows={2} placeholder={t.heading + (lang === 'fr' ? ' *' : '')} value={slide.title[lang]} onChange={e => updateSlide(index, { title: { ...slide.title, [lang]: e.target.value } })} />
                    <textarea className={field} rows={2} placeholder={t.subtitle} value={slide.subtitle[lang]} onChange={e => updateSlide(index, { subtitle: { ...slide.subtitle, [lang]: e.target.value } })} />
                  </fieldset>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={card} aria-label={t.social}>
        <h3 className="flex items-center gap-2 text-lg font-semibold text-[#59483B]"><Share2 size={18} className="text-[#B89455]" />{t.social}</h3>
        <p className="mt-1 text-sm text-[#7d6c5e]">{t.socialHint}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {SOCIAL_NETWORKS.map(network => {
            if (network === 'whatsapp') return (
              <label key={network}>
                <span className={label}>{NETWORK_LABEL[network]} Business</span>
                <input className={field + ' bg-slate-50 text-slate-500'} dir="ltr" type="url" value={WHATSAPP_BUSINESS_LINK} readOnly aria-readonly="true" />
                <span className="mt-1 block text-xs text-[#7d6c5e]">{ar ? `الرقم الرسمي لواتساب: ${WHATSAPP_BUSINESS_DISPLAY} (منفصل عن رقم المكالمات)` : language === 'en' ? `Official WhatsApp number: ${WHATSAPP_BUSINESS_DISPLAY} (separate from the call line)` : `Numéro WhatsApp officiel : ${WHATSAPP_BUSINESS_DISPLAY} (distinct du numéro d’appel)`}</span>
              </label>
            );
            const value = form.social[network] || '';
            const invalid = !!value && !safeSocialUrl(network, value);
            return (
              <label key={network}>
                <span className={label}>{NETWORK_LABEL[network]}</span>
                <input className={field + (invalid ? ' border-red-300' : '')} dir="ltr" type="url" inputMode="url" placeholder={NETWORK_HINT[network]} value={value} aria-invalid={invalid}
                  onChange={e => setForm(f => ({ ...f, social: { ...f.social, [network]: e.target.value.trim() } }))} />
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}
