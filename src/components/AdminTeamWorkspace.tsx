import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { BarChart3, Copy, KeyRound, Loader2, LogOut, Pencil, Plus, RefreshCw, ShieldCheck, UserX, Users, X } from 'lucide-react';

type Lang = 'fr' | 'ar' | 'en';
interface Me { id: string; isOwner: boolean; permissions: string[] }
interface Staff { id: string; username: string; name: string; email: string; phone: string; role: string; status: 'active' | 'suspended' | 'deactivated';
  extraPermissions: string[]; deniedPermissions: string[]; permissions: string[]; mustChangePassword: boolean; locked: boolean; lastLoginAt: string | null; activeSessions: number }
interface Role { id: string; label: Record<Lang, string>; permissions: string[] }

const T = {
  fr: {
    tabs: { staff: 'Équipe', perf: 'Performance' }, add: 'Ajouter un membre', owner: 'Propriétaire (compte principal)', ownerNote: 'Compte protégé, géré dans les secrets Cloudflare. Il ne peut pas être modifié ni suspendu depuis l’admin.',
    revokeMine: 'Fermer mes autres sessions', revoked: 'sessions fermées', username: 'Identifiant', name: 'Nom', email: 'E-mail', phone: 'Téléphone', role: 'Rôle', status: 'Statut',
    create: 'Créer le compte', cancel: 'Annuler', save: 'Enregistrer', close: 'Fermer',
    tempTitle: 'Mot de passe temporaire', tempNote: 'Transmettez-le en privé (en personne ou par téléphone). Il ne sera plus affiché. La personne devra choisir son propre mot de passe à la première connexion.', copy: 'Copier', copied: 'Copié',
    statuses: { active: 'Actif', suspended: 'Suspendu', deactivated: 'Désactivé' }, lastLogin: 'Dernière connexion', never: 'Jamais', sessions: 'sessions actives', locked: 'Verrouillé (tentatives)', mustChange: 'Mot de passe à définir',
    edit: 'Modifier', reset: 'Réinitialiser l’accès', revoke: 'Fermer les sessions', deactivate: 'Désactiver', confirmDeactivate: 'Désactiver ce compte ? Ses sessions seront fermées ; son historique reste dans le journal.',
    confirmReset: 'Générer un nouveau mot de passe temporaire ? Les sessions en cours seront fermées.', perms: 'Permissions individuelles', permsNote: 'Ajoutez ou retirez des permissions par rapport au rôle.', fromRole: 'inclus dans le rôle',
    granted: 'ajoutée', removed: 'retirée', errors: { cannot_grant_more_than_you_have: 'Vous ne pouvez pas accorder des permissions que vous n’avez pas.', only_owner_manages_admins: 'Seul le propriétaire gère les administrateurs.', cannot_modify_yourself: 'Vous ne pouvez pas modifier votre propre compte.', username_taken: 'Cet identifiant existe déjà.', invalid_username: 'Identifiant invalide (3–40 caractères : lettres, chiffres, . _ -).', invalid_role: 'Rôle invalide.', generic: 'Action impossible.' },
    from: 'Du', to: 'au', employee: 'Employé', all: 'Tous', perfCols: ['Assignées', 'Clients contactés', 'Appels', 'Confirmées', 'Annulées', 'Taux de confirmation', 'Livrées', 'Retours', 'Taux de livraison', 'Délai moyen de confirmation', 'En attente'],
    perfNote: 'Calculé à partir de l’historique des commandes : confirmations et annulations faites par l’employé, livraisons = statut actuel des commandes qu’il a confirmées sur la période.', minutes: 'min', noData: 'Aucune activité sur la période.',
    modules: { dashboard: 'Tableau de bord', orders: 'Commandes', confirmation: 'Confirmation', products: 'Produits', product_costs: 'Prix d’achat / marges', categories: 'Catégories', customers: 'Clients', reviews: 'Avis', storefront: 'Vitrine', marketing: 'Marketing', reports: 'Rapports', staff: 'Équipe', audit: 'Journal', settings: 'Paramètres' },
    actions: { view: 'voir', view_all: 'voir tout', create: 'créer', edit: 'modifier', delete: 'supprimer', export: 'exporter', assign: 'assigner', approve: 'approuver' },
  },
  ar: {
    tabs: { staff: 'الفريق', perf: 'الأداء' }, add: 'زيد عضو', owner: 'المالك (الحساب الرئيسي)', ownerNote: 'حساب محمي، مسير فأسرار Cloudflare. ما يمكنش يتبدل ولا يتوقف من لوحة الإدارة.',
    revokeMine: 'سد الجلسات الأخرى ديالي', revoked: 'جلسات تسدات', username: 'اسم الدخول', name: 'الاسم', email: 'الإيميل', phone: 'الهاتف', role: 'الدور', status: 'الحالة',
    create: 'صايب الحساب', cancel: 'إلغاء', save: 'سجل', close: 'سد',
    tempTitle: 'كلمة سر مؤقتة', tempNote: 'عطيها بشكل خاص (وجهاً لوجه ولا فالتيليفون). ما غاديش تبان عاوتاني. الشخص غادي يختار كلمة السر ديالو فأول دخول.', copy: 'نسخ', copied: 'تنسخ',
    statuses: { active: 'نشيط', suspended: 'موقوف', deactivated: 'معطل' }, lastLogin: 'آخر دخول', never: 'عمرو', sessions: 'جلسات نشيطة', locked: 'مقفول (محاولات)', mustChange: 'خاصو يختار كلمة السر',
    edit: 'تعديل', reset: 'إعادة الدخول', revoke: 'سد الجلسات', deactivate: 'تعطيل', confirmDeactivate: 'نعطلو هاد الحساب؟ الجلسات ديالو غادي يتسدو والسجل ديالو كيبقى.',
    confirmReset: 'نصايبو كلمة سر مؤقتة جديدة؟ الجلسات الحالية غادي يتسدو.', perms: 'صلاحيات فردية', permsNote: 'زيد ولا حيد صلاحيات على حساب الدور.', fromRole: 'من الدور',
    granted: 'مزادة', removed: 'محيدة', errors: { cannot_grant_more_than_you_have: 'ما يمكنش تعطي صلاحيات ما عندكش.', only_owner_manages_admins: 'غير المالك اللي كيسير المسؤولين.', cannot_modify_yourself: 'ما يمكنش تبدل الحساب ديالك.', username_taken: 'هاد الاسم كاين ديجا.', invalid_username: 'اسم دخول غالط (3–40 حرف: حروف، أرقام، . _ -).', invalid_role: 'دور غالط.', generic: 'ما نجحش.' },
    from: 'من', to: 'حتى', employee: 'الموظف', all: 'الكل', perfCols: ['معينة', 'زبناء تتاصلنا بيهم', 'مكالمات', 'مؤكدة', 'ملغاة', 'نسبة التأكيد', 'موصولة', 'راجعة', 'نسبة التوصيل', 'متوسط وقت التأكيد', 'فالانتظار'],
    perfNote: 'محسوب من سجل الطلبات: التأكيدات والإلغاءات اللي دارها الموظف، والتوصيل حسب الحالة الحالية ديال الطلبات اللي أكدها فالفترة.', minutes: 'دقيقة', noData: 'ما كاين حتى نشاط فهاد الفترة.',
    modules: { dashboard: 'الرئيسية', orders: 'الطلبات', confirmation: 'التأكيد', products: 'المنتجات', product_costs: 'ثمن الشراء / الهامش', categories: 'التصنيفات', customers: 'الزبناء', reviews: 'الآراء', storefront: 'الواجهة', marketing: 'التسويق', reports: 'التقارير', staff: 'الفريق', audit: 'السجل', settings: 'الإعدادات' },
    actions: { view: 'شوف', view_all: 'شوف كلشي', create: 'زيد', edit: 'بدل', delete: 'مسح', export: 'صدر', assign: 'عين', approve: 'وافق' },
  },
  en: {
    tabs: { staff: 'Team', perf: 'Performance' }, add: 'Add a member', owner: 'Owner (primary account)', ownerNote: 'Protected account managed in Cloudflare secrets. It cannot be edited or suspended from the admin.',
    revokeMine: 'Sign out my other sessions', revoked: 'sessions closed', username: 'Username', name: 'Name', email: 'Email', phone: 'Phone', role: 'Role', status: 'Status',
    create: 'Create account', cancel: 'Cancel', save: 'Save', close: 'Close',
    tempTitle: 'Temporary password', tempNote: 'Share it privately (in person or by phone). It will not be shown again. The person must choose their own password at first login.', copy: 'Copy', copied: 'Copied',
    statuses: { active: 'Active', suspended: 'Suspended', deactivated: 'Deactivated' }, lastLogin: 'Last login', never: 'Never', sessions: 'active sessions', locked: 'Locked (attempts)', mustChange: 'Password to set',
    edit: 'Edit', reset: 'Reset access', revoke: 'Sign out sessions', deactivate: 'Deactivate', confirmDeactivate: 'Deactivate this account? Its sessions are closed; its history stays in the log.',
    confirmReset: 'Generate a new temporary password? Current sessions will be closed.', perms: 'Individual permissions', permsNote: 'Add or remove permissions compared to the role.', fromRole: 'from role',
    granted: 'added', removed: 'removed', errors: { cannot_grant_more_than_you_have: 'You cannot grant permissions you do not have.', only_owner_manages_admins: 'Only the owner manages administrators.', cannot_modify_yourself: 'You cannot modify your own account.', username_taken: 'This username already exists.', invalid_username: 'Invalid username (3–40 characters: letters, digits, . _ -).', invalid_role: 'Invalid role.', generic: 'Action failed.' },
    from: 'From', to: 'to', employee: 'Employee', all: 'All', perfCols: ['Assigned', 'Customers contacted', 'Calls', 'Confirmed', 'Cancelled', 'Confirmation rate', 'Delivered', 'Returns', 'Delivery rate', 'Avg. time to confirm', 'Pending'],
    perfNote: 'Computed from order history: confirmations and cancellations made by the employee; deliveries = current status of the orders they confirmed in the period.', minutes: 'min', noData: 'No activity in this period.',
    modules: { dashboard: 'Dashboard', orders: 'Orders', confirmation: 'Confirmation', products: 'Products', product_costs: 'Purchase prices / margins', categories: 'Categories', customers: 'Customers', reviews: 'Reviews', storefront: 'Storefront', marketing: 'Marketing', reports: 'Reports', staff: 'Team', audit: 'Log', settings: 'Settings' },
    actions: { view: 'view', view_all: 'view all', create: 'create', edit: 'edit', delete: 'delete', export: 'export', assign: 'assign', approve: 'approve' },
  },
} as const;

const api = async (path: string, method = 'GET', body?: unknown) => {
  const r = await fetch(path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const d: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || 'generic');
  return d;
};
const input = 'mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#59483B] outline-none focus:border-[#B89455]';
const btn = 'inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-bold transition disabled:opacity-40';

export default function AdminTeamWorkspace({ language, me }: { language: Lang; me: Me }) {
  const t = T[language] || T.fr;
  const can = (p: string) => me.permissions.includes(p);
  const [tab, setTab] = useState<'staff' | 'perf'>(can('staff.view') ? 'staff' : 'perf');
  const [staff, setStaff] = useState<Staff[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [modules, setModules] = useState<Record<string, string[]>>({});
  const [ownerSessions, setOwnerSessions] = useState(0);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [temp, setTemp] = useState<{ username: string; password: string } | null>(null);

  const err = (e: unknown) => { const k = e instanceof Error ? e.message : 'generic'; setError((t.errors as Record<string, string>)[k] || t.errors.generic); };
  const load = useCallback(async () => {
    if (!can('staff.view')) return;
    setLoading(true); setError('');
    try {
      const [s, r] = await Promise.all([api('/api/admin/staff'), api('/api/admin/roles')]);
      setStaff(s.staff); setOwnerSessions(s.ownerActiveSessions || 0); setRoles(r.roles); setModules(r.modules);
    } catch (e) { err(e); } finally { setLoading(false); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [load]);
  const roleLabel = (id: string) => roles.find(r => r.id === id)?.label[language] || id;
  const assignable = roles.filter(r => r.id !== 'owner' && (me.isOwner || r.id !== 'admin') && r.permissions.every(p => me.permissions.includes(p)));

  const act = async (fn: () => Promise<any>, msg?: (d: any) => string) => {
    setError(''); setNotice('');
    try { const d = await fn(); if (msg) setNotice(msg(d)); await load(); return d; } catch (e) { err(e); }
  };

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language} className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {can('staff.view') && <button type="button" onClick={() => setTab('staff')} aria-pressed={tab === 'staff'} className={`${btn} ${tab === 'staff' ? 'border-[#59483B] bg-[#59483B] text-white' : 'border-[#e8dfd1] bg-white text-[#59483B]'}`}><Users size={14} />{t.tabs.staff}</button>}
        {(can('reports.view') || can('confirmation.view')) && <button type="button" onClick={() => setTab('perf')} aria-pressed={tab === 'perf'} className={`${btn} ${tab === 'perf' ? 'border-[#59483B] bg-[#59483B] text-white' : 'border-[#e8dfd1] bg-white text-[#59483B]'}`}><BarChart3 size={14} />{t.tabs.perf}</button>}
        {tab === 'staff' && can('staff.create') && <button type="button" onClick={() => { setAdding(true); setEditing(null); }} className={`${btn} ms-auto border-[#59483B] bg-[#59483B] text-white`}><Plus size={14} />{t.add}</button>}
        {tab === 'staff' && <button type="button" onClick={() => void load()} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`} aria-label="Refresh">{loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}</button>}
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-[#f3f8f2] p-3 text-xs text-[#3f5a3b]">{notice}</p>}

      {temp && <div className="rounded-2xl border border-[#B89455] bg-[#fbf8f3] p-4">
        <p className="flex items-center gap-2 text-sm font-black text-[#59483B]"><KeyRound size={16} />{t.tempTitle} — {temp.username}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <code dir="ltr" className="rounded-lg bg-white px-3 py-2 font-mono text-base font-bold tracking-wider text-[#59483B] ring-1 ring-[#e8dfd1]">{temp.password}</code>
          <CopyButton text={temp.password} label={t.copy} done={t.copied} />
          <button type="button" onClick={() => setTemp(null)} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}><X size={14} />{t.close}</button>
        </div>
        <p className="mt-2 text-xs leading-5 text-[#6b5a4c]">{t.tempNote}</p>
      </div>}

      {tab === 'staff' && <>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#e8dfd1] bg-white p-4">
          <ShieldCheck size={20} className="text-[#B89455]" />
          <div className="min-w-0 flex-1 basis-[220px]"><p className="text-sm font-bold text-[#59483B]">{t.owner}</p><p className="text-xs text-slate-500">{t.ownerNote}</p></div>
          {me.isOwner && <button type="button" onClick={() => act(() => api('/api/admin/owner/sessions', 'DELETE'), d => `${d.revoked} ${t.revoked}`)} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}><LogOut size={14} />{t.revokeMine} ({Math.max(0, ownerSessions - 1)})</button>}
        </div>

        {adding && <CreateForm t={t} lang={language} roles={assignable} onCancel={() => setAdding(false)} onCreate={async b => {
          const d = await act(() => api('/api/admin/staff', 'POST', b));
          if (d?.temporaryPassword) { setTemp({ username: d.username, password: d.temporaryPassword }); setAdding(false); }
        }} />}

        <ul className="grid gap-3 xl:grid-cols-2">
          {staff.map(s => {
            const locked = s.id === me.id || (s.role === 'admin' && !me.isOwner) || s.status === 'deactivated';
            return <li key={s.id} className="rounded-2xl border border-[#e8dfd1] bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0"><p className="truncate text-sm font-black text-[#59483B]">{s.name}</p><p dir="ltr" className="text-xs text-slate-500">@{s.username}{s.email ? ' · ' + s.email : ''}</p></div>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                  <span className="rounded-full bg-[#F7F3ED] px-2 py-0.5 text-[#7f6334]">{roleLabel(s.role)}</span>
                  <span className={`rounded-full px-2 py-0.5 ${s.status === 'active' ? 'bg-[#eef6ec] text-[#3f5a3b]' : s.status === 'suspended' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-500'}`}>{t.statuses[s.status]}</span>
                  {s.locked && <span className="rounded-full bg-red-50 px-2 py-0.5 text-red-700">{t.locked}</span>}
                  {s.mustChangePassword && <span className="rounded-full bg-slate-50 px-2 py-0.5 text-slate-600">{t.mustChange}</span>}
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">{t.lastLogin} : {s.lastLoginAt ? new Date(s.lastLoginAt.replace(' ', 'T') + 'Z').toLocaleString(language === 'ar' ? 'ar-MA' : language === 'en' ? 'en-GB' : 'fr-FR') : t.never} · {s.activeSessions} {t.sessions}</p>
              {!locked && <div className="mt-3 flex flex-wrap gap-2 border-t border-[#f2ece2] pt-3">
                {can('staff.edit') && <button type="button" onClick={() => { setEditing(s); setAdding(false); }} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}><Pencil size={14} />{t.edit}</button>}
                {can('staff.edit') && <button type="button" onClick={async () => { if (!window.confirm(t.confirmReset)) return; const d = await act(() => api(`/api/admin/staff/${s.id}/reset`, 'POST', {})); if (d?.temporaryPassword) setTemp({ username: s.username, password: d.temporaryPassword }); }} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}><KeyRound size={14} />{t.reset}</button>}
                {can('staff.edit') && s.activeSessions > 0 && <button type="button" onClick={() => act(() => api(`/api/admin/staff/${s.id}/sessions`, 'DELETE'), d => `${d.revoked} ${t.revoked}`)} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}><LogOut size={14} />{t.revoke}</button>}
                {can('staff.delete') && <button type="button" onClick={() => { if (window.confirm(t.confirmDeactivate)) void act(() => api(`/api/admin/staff/${s.id}`, 'DELETE')); }} className={`${btn} ms-auto border-red-200 bg-white text-red-700`}><UserX size={14} />{t.deactivate}</button>}
              </div>}
              {editing?.id === s.id && <EditForm t={t} lang={language} staff={s} roles={assignable} modules={modules} me={me} onCancel={() => setEditing(null)}
                onSave={async b => { const d = await act(() => api(`/api/admin/staff/${s.id}`, 'PATCH', b)); if (d) setEditing(null); }} />}
            </li>;
          })}
        </ul>
      </>}

      {tab === 'perf' && <Performance t={t} language={language} staff={staff} canAll={can('reports.view')} />}
    </div>
  );
}

function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }); }}
    className={`${btn} border-[#59483B] bg-[#59483B] text-white`}><Copy size={14} />{ok ? done : label}</button>;
}

function CreateForm({ t, lang, roles, onCancel, onCreate }: { t: any; lang: Lang; roles: Role[]; onCancel: () => void; onCreate: (b: any) => Promise<void> }) {
  const [b, setB] = useState({ username: '', name: '', email: '', phone: '', role: roles.find(r => r.id === 'confirmation_agent')?.id || roles[0]?.id || '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { await onCreate(b); } finally { setBusy(false); } };
  return <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-[#e8dfd1] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
    <label className="text-xs font-bold text-[#59483B]">{t.username} *<input required pattern="[A-Za-z0-9._\-]{3,40}" dir="ltr" value={b.username} onChange={e => setB({ ...b, username: e.target.value })} className={input} /></label>
    <label className="text-xs font-bold text-[#59483B]">{t.name}<input value={b.name} onChange={e => setB({ ...b, name: e.target.value })} className={input} /></label>
    <label className="text-xs font-bold text-[#59483B]">{t.email}<input type="email" dir="ltr" value={b.email} onChange={e => setB({ ...b, email: e.target.value })} className={input} /></label>
    <label className="text-xs font-bold text-[#59483B]">{t.phone}<input type="tel" dir="ltr" value={b.phone} onChange={e => setB({ ...b, phone: e.target.value })} className={input} /></label>
    <label className="text-xs font-bold text-[#59483B]">{t.role} *<select value={b.role} onChange={e => setB({ ...b, role: e.target.value })} className={input}>{roles.map(r => <option key={r.id} value={r.id}>{r.label[lang] || r.label.fr}</option>)}</select></label>
    <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
      <button type="submit" disabled={busy} className={`${btn} border-[#59483B] bg-[#59483B] text-white`}>{busy && <Loader2 size={14} className="animate-spin" />}{t.create}</button>
      <button type="button" onClick={onCancel} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}>{t.cancel}</button>
    </div>
  </form>;
}

function EditForm({ t, lang, staff, roles, modules, me, onCancel, onSave }: { t: any; lang: Lang; staff: Staff; roles: Role[]; modules: Record<string, string[]>; me: Me; onCancel: () => void; onSave: (b: any) => Promise<void> }) {
  const [b, setB] = useState({ name: staff.name, email: staff.email, phone: staff.phone, role: staff.role, status: staff.status, extra: new Set(staff.extraPermissions), denied: new Set(staff.deniedPermissions) });
  const rolePerms = useMemo(() => new Set(roles.find(r => r.id === b.role)?.permissions || []), [b.role, roles]);
  const toggle = (perm: string) => {
    const extra = new Set(b.extra), denied = new Set(b.denied);
    if (rolePerms.has(perm)) { denied.has(perm) ? denied.delete(perm) : denied.add(perm); } else { extra.has(perm) ? extra.delete(perm) : extra.add(perm); }
    setB({ ...b, extra, denied });
  };
  const has = (perm: string) => (rolePerms.has(perm) && !b.denied.has(perm)) || b.extra.has(perm);
  return <form onSubmit={e => { e.preventDefault(); void onSave({ name: b.name, email: b.email, phone: b.phone, role: b.role, status: b.status, extraPermissions: [...b.extra].filter(p => !rolePerms.has(p)), deniedPermissions: [...b.denied].filter(p => rolePerms.has(p)) }); }}
    className="mt-3 space-y-3 rounded-xl bg-[#fbf8f3] p-3">
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="text-xs font-bold text-[#59483B]">{t.name}<input value={b.name} onChange={e => setB({ ...b, name: e.target.value })} className={input} /></label>
      <label className="text-xs font-bold text-[#59483B]">{t.email}<input dir="ltr" value={b.email} onChange={e => setB({ ...b, email: e.target.value })} className={input} /></label>
      <label className="text-xs font-bold text-[#59483B]">{t.role}<select value={b.role} onChange={e => setB({ ...b, role: e.target.value, extra: new Set(), denied: new Set() })} className={input}>{[...roles, ...(roles.some(r => r.id === staff.role) ? [] : [{ id: staff.role, label: { fr: staff.role, ar: staff.role, en: staff.role }, permissions: [] }])].map(r => <option key={r.id} value={r.id}>{r.label[lang] || r.label.fr}</option>)}</select></label>
      <label className="text-xs font-bold text-[#59483B]">{t.status}<select value={b.status} onChange={e => setB({ ...b, status: e.target.value as Staff['status'] })} className={input}>{(['active', 'suspended', 'deactivated'] as const).map(s => <option key={s} value={s}>{t.statuses[s]}</option>)}</select></label>
    </div>
    <details className="rounded-lg bg-white p-3 ring-1 ring-[#ece4d8]">
      <summary className="cursor-pointer text-xs font-bold text-[#59483B]">{t.perms}</summary>
      <p className="mt-1 text-[11px] text-slate-500">{t.permsNote}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {Object.entries(modules).map(([m, acts]) => <fieldset key={m} className="rounded-lg border border-[#f0e9de] p-2">
          <legend className="px-1 text-[11px] font-bold text-[#7f6334]">{t.modules[m] || m}</legend>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {acts.map(a => { const p = `${m}.${a}`; const mine = me.permissions.includes(p);
              return <label key={p} className={`inline-flex items-center gap-1 text-[11px] ${mine ? 'text-[#59483B]' : 'text-slate-300'}`} title={rolePerms.has(p) ? t.fromRole : ''}>
                <input type="checkbox" disabled={!mine && !has(p)} checked={has(p)} onChange={() => toggle(p)} />{t.actions[a] || a}{rolePerms.has(p) && !b.denied.has(p) ? ' •' : ''}</label>; })}
          </div>
        </fieldset>)}
      </div>
    </details>
    <div className="flex gap-2">
      <button type="submit" className={`${btn} border-[#59483B] bg-[#59483B] text-white`}>{t.save}</button>
      <button type="button" onClick={onCancel} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}>{t.cancel}</button>
    </div>
  </form>;
}

function Performance({ t, language, staff, canAll }: { t: any; language: Lang; staff: Staff[]; canAll: boolean }) {
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10));
  const [to, setTo] = useState(today);
  const [who, setWho] = useState('');
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    setRows(null);
    api(`/api/admin/performance?from=${from}&to=${to}${who ? '&staff=' + encodeURIComponent(who) : ''}`).then(d => setRows(d.rows)).catch(() => setRows([]));
  }, [from, to, who]);
  const pct = (v: number | null) => (v === null ? '—' : `${v.toLocaleString(language === 'ar' ? 'ar-MA' : 'fr-FR')} %`);
  return <section className="space-y-3">
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#e8dfd1] bg-white p-4">
      <label className="text-xs font-bold text-[#59483B]">{t.from}<input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className={input} /></label>
      <label className="text-xs font-bold text-[#59483B]">{t.to}<input type="date" value={to} min={from} max={today} onChange={e => setTo(e.target.value)} className={input} /></label>
      {canAll && staff.length > 0 && <label className="text-xs font-bold text-[#59483B]">{t.employee}<select value={who} onChange={e => setWho(e.target.value)} className={input}><option value="">{t.all}</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
    </div>
    <div className="overflow-x-auto rounded-2xl border border-[#e8dfd1] bg-white">
      <table className="w-full min-w-[900px] text-start text-xs text-[#59483B]">
        <thead className="bg-[#F7F3ED] text-[11px] uppercase tracking-wide text-[#7f6334]"><tr><th className="p-3 text-start">{t.employee}</th>{t.perfCols.map((c: string) => <th key={c} className="p-3 text-start">{c}</th>)}</tr></thead>
        <tbody>
          {rows === null && <tr><td colSpan={12} className="p-4"><Loader2 size={16} className="animate-spin" /></td></tr>}
          {rows?.length === 0 && <tr><td colSpan={12} className="p-6 text-center text-slate-500">{t.noData}</td></tr>}
          {rows?.map(r => <tr key={r.staffId} className="border-t border-[#f2ece2]">
            <td className="p-3 font-bold">{r.name}</td><td className="p-3">{r.assigned}</td><td className="p-3">{r.contacted}</td><td className="p-3">{r.calls}</td>
            <td className="p-3">{r.confirmed}</td><td className="p-3">{r.cancelled}</td><td className="p-3 font-bold">{pct(r.confirmationRate)}</td>
            <td className="p-3">{r.delivered}</td><td className="p-3">{r.returned + r.failed}</td><td className="p-3 font-bold">{pct(r.deliveryRate)}</td>
            <td className="p-3">{r.avgConfirmMinutes === null ? '—' : `${r.avgConfirmMinutes} ${t.minutes}`}</td><td className="p-3">{r.pending}</td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <p className="text-[11px] leading-5 text-slate-500">{t.perfNote}</p>
  </section>;
}
