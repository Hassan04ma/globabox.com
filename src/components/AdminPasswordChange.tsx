import { useState, type FormEvent } from 'react';
import { KeyRound, Loader2, LogOut } from 'lucide-react';

type Lang = 'fr' | 'ar' | 'en';
const T = {
  fr: { title: 'Choisissez votre mot de passe', intro: 'Pour sécuriser votre compte, remplacez le mot de passe temporaire reçu de votre responsable.', current: 'Mot de passe temporaire', next: 'Nouveau mot de passe', confirm: 'Confirmer le nouveau mot de passe', rule: '12 caractères minimum, avec des lettres et des chiffres.', save: 'Enregistrer et continuer', logout: 'Se déconnecter', mismatch: 'Les deux mots de passe ne correspondent pas.', weak: 'Mot de passe trop faible : 12 caractères minimum, lettres et chiffres, différent du temporaire.', wrong: 'Mot de passe temporaire incorrect.', failed: 'Enregistrement impossible. Réessayez.', hello: 'Bonjour' },
  ar: { title: 'ختار كلمة السر ديالك', intro: 'باش تأمن الحساب ديالك، بدل كلمة السر المؤقتة اللي عطاك المسؤول.', current: 'كلمة السر المؤقتة', next: 'كلمة السر الجديدة', confirm: 'أكد كلمة السر الجديدة', rule: '12 حرف على الأقل، فيها حروف وأرقام.', save: 'سجل وكمل', logout: 'خروج', mismatch: 'كلمتي السر ماشي بحال بحال.', weak: 'كلمة السر ضعيفة: 12 حرف على الأقل، حروف وأرقام، ومختلفة على المؤقتة.', wrong: 'كلمة السر المؤقتة غالطة.', failed: 'ما تسجلاتش. عاود.', hello: 'مرحبا' },
  en: { title: 'Choose your password', intro: 'To secure your account, replace the temporary password you received from your manager.', current: 'Temporary password', next: 'New password', confirm: 'Confirm new password', rule: 'At least 12 characters, with letters and numbers.', save: 'Save and continue', logout: 'Sign out', mismatch: 'The two passwords do not match.', weak: 'Password too weak: 12+ characters, letters and numbers, different from the temporary one.', wrong: 'Temporary password is incorrect.', failed: 'Could not save. Please retry.', hello: 'Hello' },
} as const;

export default function AdminPasswordChange({ language, name, onDone, onLogout }: { language: Lang; name: string; onDone: () => void | Promise<void>; onLogout: () => void }) {
  const t = T[language] || T.fr;
  const [cur, setCur] = useState(''), [next, setNext] = useState(''), [conf, setConf] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    if (next !== conf) { setError(t.mismatch); return; }
    if (next.length < 12 || !/[a-zA-Z]/.test(next) || !/\d/.test(next) || next === cur) { setError(t.weak); return; }
    setBusy(true);
    try {
      const r = await fetch('/api/admin/me/password', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: cur, newPassword: next }) });
      if (r.status === 403) { setError(t.wrong); return; }
      if (r.status === 400) { setError(t.weak); return; }
      if (!r.ok) { setError(t.failed); return; }
      await onDone();
    } catch { setError(t.failed); } finally { setBusy(false); }
  };
  const input = 'mt-1.5 min-h-12 w-full rounded-xl border border-slate-200 px-4 text-sm text-[#59483B] outline-none focus:border-[#B89455]';
  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language} className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-[#F7F3ED] p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-[#e8dfd1] bg-white p-6 shadow-sm sm:p-8">
        <img src="/brand/globabox-logo.svg" alt="GLOBABOX" width={300} height={70} className="mx-auto mb-6 h-10 w-auto" />
        <p className="flex items-center gap-2 text-lg font-black text-[#59483B]"><KeyRound size={20} className="text-[#B89455]" />{t.title}</p>
        <p className="mt-2 text-xs leading-5 text-slate-600">{t.hello} {name}. {t.intro}</p>
        <label className="mt-5 block text-xs font-bold text-[#59483B]">{t.current}<input type="password" autoComplete="current-password" required value={cur} onChange={e => setCur(e.target.value)} className={input} /></label>
        <label className="mt-4 block text-xs font-bold text-[#59483B]">{t.next}<input type="password" autoComplete="new-password" required minLength={12} value={next} onChange={e => setNext(e.target.value)} className={input} /></label>
        <label className="mt-4 block text-xs font-bold text-[#59483B]">{t.confirm}<input type="password" autoComplete="new-password" required minLength={12} value={conf} onChange={e => setConf(e.target.value)} className={input} /></label>
        <p className="mt-2 text-[11px] text-slate-500">{t.rule}</p>
        {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-800">{error}</p>}
        <button type="submit" disabled={busy} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#59483B] text-sm font-bold text-white disabled:opacity-60">{busy && <Loader2 size={16} className="animate-spin" />}{t.save}</button>
        <button type="button" onClick={onLogout} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-xs font-bold text-[#59483B]"><LogOut size={15} />{t.logout}</button>
      </form>
    </div>
  );
}
