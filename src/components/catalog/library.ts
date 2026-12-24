/** Accès de l'administration aux bibliothèques Produits › Attributs (couleurs, tailles, attributs, guides). */
import { useCallback, useEffect, useState } from 'react';
import { L, type Lang } from '../erp/kit';
import { normName, type AxisValue, type LibraryAttribute, type LibraryColor, type LibrarySize, type SizeGuide } from '../../variants/types';

export type LibraryKind = 'color' | 'size' | 'attribute' | 'size_guide';
type ItemOf = { color: LibraryColor; size: LibrarySize; attribute: LibraryAttribute; size_guide: SizeGuide };

/** Erreur d'API qui garde le détail renvoyé par le serveur (SKU en cause, doublon trouvé, problèmes de publication…). */
export class CatalogError extends Error { constructor(readonly code: string, readonly status: number, readonly detail: any = {}) { super(code); } }
export async function call<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(path, { method, credentials: 'same-origin', headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined }); }
  catch { throw new CatalogError('network', 0); }
  const d: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new CatalogError(typeof d?.error === 'string' ? d.error : 'error', r.status, d);
  return d as T;
}

export function useLibrary<K extends LibraryKind>(kind: K) {
  const [items, setItems] = useState<ItemOf[K][] | null>(null), [error, setError] = useState('');
  const reload = useCallback(async () => {
    try { setItems((await call<{ items: ItemOf[K][] }>(`/api/admin/library/${kind}`)).items); setError(''); }
    catch (e) { setError((e as CatalogError).code); }
  }, [kind]);
  useEffect(() => { void reload(); }, [reload]);
  /** Remplace ou ajoute un élément sans recharger toute la bibliothèque. */
  const upsert = useCallback((item: ItemOf[K]) => setItems(cur => { const list = cur || [], i = list.findIndex(x => x.id === item.id); return i < 0 ? [...list, item] : list.map(x => x.id === item.id ? { ...x, ...item } : x); }), []);
  const drop = useCallback((id: string) => setItems(cur => (cur || []).filter(x => x.id !== id)), []);
  return { items: items || [], loading: items === null && !error, error, reload, upsert, drop };
}
export const markUsed = (kind: 'color' | 'size', ids: string[]) => { if (ids.length) void call(`/api/admin/library/${kind}/used`, 'POST', { ids }).catch(() => undefined); };

export const colorValue = (c: LibraryColor): AxisValue => ({ id: c.id, label: c.name, hex: c.hex, kind: c.kind, family: c.family, ...(c.image ? { image: c.image } : {}) });
export const matches = (q: string, ...texts: Array<string | undefined>) => { const n = normName(q); return !n || texts.some(t => normName(t || '').includes(n)) || texts.some(t => (t || '').toLowerCase().includes(q.trim().toLowerCase())); };

export const libraryError = (lang: Lang, e: unknown): string => {
  const c = e instanceof CatalogError ? e : null, match = c?.detail?.match?.name;
  const known: Record<string, string> = {
    network: L(lang, 'Connexion perdue. Réessayez.', 'تقطعات الكونيكسيون. عاود جرب.', 'Connection lost. Try again.'),
    name_required: L(lang, 'Le nom en français est obligatoire.', 'السمية بالفرنسية ضرورية.', 'The French name is required.'),
    invalid_hex: L(lang, 'Code couleur invalide : utilisez #RRGGBB.', 'كود اللون غالط: استعمل ‎#RRGGBB.', 'Invalid colour code: use #RRGGBB.'),
    image_required: L(lang, 'Ajoutez une photo pour ce type de pastille.', 'زيد صورة لهاد النوع.', 'Add a photo for this swatch type.'),
    duplicate_name: L(lang, 'Ce nom existe déjà', 'هاد السمية ديجا كاينة', 'This name already exists'), duplicate_hex: L(lang, 'Cette teinte existe déjà', 'هاد اللون ديجا كاين', 'This shade already exists'),
    duplicate_option: L(lang, 'Deux options portent le même nom.', 'كاين جوج خيارات بنفس السمية.', 'Two options have the same name.'), invalid_option: L(lang, 'Chaque option doit avoir un nom en français.', 'كل خيار خاصو سمية بالفرنسية.', 'Every option needs a French name.'),
    guide_empty: L(lang, 'Ajoutez au moins une colonne et une ligne remplies.', 'زيد على الأقل عمود وسطر عامرين.', 'Add at least one filled column and row.'),
    invalid_series: L(lang, 'Série invalide : vérifiez minimum, maximum et intervalle (200 tailles au plus).', 'السلسلة غالطة: شوف الأدنى والأقصى والفرق.', 'Invalid series: check minimum, maximum and step (200 sizes max).'),
    empty_csv: L(lang, 'Fichier CSV vide ou illisible.', 'ملف CSV خاوي.', 'Empty or unreadable CSV.'), builtin: L(lang, 'Valeur préinstallée : désactivez-la au lieu de la supprimer.', 'قيمة أصلية: عطلها بلا ما تمسحها.', 'Preinstalled value: disable it instead of deleting it.'),
    in_use: L(lang, `Utilisée par ${c?.detail?.products ?? ''} produit(s) : désactivez-la plutôt.`, `مستعملة ف ${c?.detail?.products ?? ''} منتج: عطلها أحسن.`, `Used by ${c?.detail?.products ?? ''} product(s): disable it instead.`),
    Forbidden: L(lang, 'Action non autorisée pour votre compte.', 'هاد العملية ما مسموحاش ليك.', 'Not allowed for your account.'), Unauthorized: L(lang, 'Session expirée : reconnectez-vous.', 'السيشن سالات: عاود دخل.', 'Session expired: sign in again.'),
  };
  return (known[c?.code || ''] || L(lang, 'Action impossible. Réessayez.', 'ما نجحش. عاود جرب.', 'Action failed. Try again.')) + (match ? ` : ${match[lang] || match.fr}` : '');
};
