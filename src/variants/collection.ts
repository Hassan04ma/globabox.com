/**
 * Import d'une collection organisée par couleur : « 1-Bordeaux/01-ensemble.jpg », « 6-Noir/04-foulard.webp »…
 * Chaque dossier devient une couleur, chaque fichier une photo de SA galerie, dans l'ordre des noms de fichiers.
 */
import { normName, type L10n, type LibraryColor } from './types';

export interface CollectionFile<F> { path: string; name: string; file: F }
export interface CollectionFolder<F> { folder: string; label: string; colorId?: string; files: CollectionFile<F>[] }
const PHOTO = /\.(jpe?g|png|webp|avif)$/i, VIDEO = /\.(mp4|webm|mov|m4v)$/i;
const natural = (a: string, b: string) => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' });
export const folderLabel = (folder: string) => folder.replace(/^\s*\d+\s*[-_. )]+\s*/, '').replace(/[-_]+/g, ' ').trim() || folder;
export const matchColor = (label: string, colors: LibraryColor[]) => { const n = normName(label); return colors.find(c => [c.name.fr, c.name.en, c.name.ar, c.id].some(x => normName(x) === n)); };

/** Regroupe les fichiers par dossier parent ; ignore les fichiers cachés et ceux de macOS. */
export function groupByFolder<F>(files: Array<{ path: string; file: F }>, colors: LibraryColor[]): { folders: CollectionFolder<F>[]; loose: number; videos: number; other: number } {
  const map = new Map<string, CollectionFolder<F>>(); let loose = 0, videos = 0, other = 0;
  for (const { path, file } of files) {
    const parts = path.split(/[\\/]+/).filter(Boolean), name = parts.pop() || '';
    if (!name || name.startsWith('.') || parts.includes('__MACOSX')) continue;
    if (VIDEO.test(name)) { videos++; continue; }
    if (!PHOTO.test(name)) { other++; continue; }
    const folder = parts[parts.length - 1]; if (!folder) { loose++; continue; }
    const key = parts.join('/');
    if (!map.has(key)) { const label = folderLabel(folder); map.set(key, { folder, label, colorId: matchColor(label, colors)?.id, files: [] }); }
    map.get(key)!.files.push({ path, name, file });
  }
  const folders = [...map.values()].sort((a, b) => natural(a.folder, b.folder));
  for (const f of folders) f.files.sort((a, b) => natural(a.name, b.name));
  return { folders, loose, videos, other };
}

const ROLES: Array<[RegExp, L10n]> = [
  [/ensemble|set\b/, { fr: 'ensemble avec portefeuille assorti', ar: 'الطقم مع المحفظة', en: 'set with matching wallet' }],
  [/portefeuille|wallet/, { fr: 'détails du portefeuille', ar: 'تفاصيل المحفظة', en: 'wallet details' }],
  [/porte|worn|model/, { fr: 'porté', ar: 'على العارضة', en: 'worn' }],
  [/foulard|scarf|finition/, { fr: 'détails du foulard et des finitions', ar: 'تفاصيل الوشاح واللمسات النهائية', en: 'scarf and finishing details' }],
  [/face|front/, { fr: 'vue de face', ar: 'من الأمام', en: 'front view' }], [/dos|back/, { fr: 'vue de dos', ar: 'من الخلف', en: 'back view' }],
  [/interieur|inside/, { fr: 'intérieur', ar: 'من الداخل', en: 'inside' }], [/detail/, { fr: 'détail', ar: 'تفصيل', en: 'detail' }],
];
/** Texte alternatif proposé : nom du produit, couleur et, si le nom du fichier l'indique, ce que montre la photo. */
export function altFor(product: Partial<L10n>, color: L10n, fileName: string): L10n {
  const n = normName(fileName.replace(/\.[a-z0-9]+$/i, '')), role = ROLES.find(([re]) => re.test(n))?.[1];
  const make = (l: keyof L10n) => [product[l] || product.fr, color[l]].filter(Boolean).join(l === 'ar' ? '، ' : ', ') + (role ? ` — ${role[l]}` : '');
  return { fr: make('fr'), ar: make('ar'), en: make('en') };
}

/** Fiche demandée pour la collection 24 : uniquement les informations confirmées, ni prix, ni quantité, ni matière. */
export const COLLECTION_24 = {
  test: (source: string) => /globabox[-_ ]?collection[-_ ]?24/i.test(source),
  name: { fr: 'Sac à main élégant avec portefeuille assorti', ar: 'حقيبة يد أنيقة مع محفظة متناسقة', en: 'Elegant handbag with matching wallet' } as L10n,
  category: 'sacs', subcategory: 'sacs-main', sizeId: 'bags-taille-unique',
  genre: { fr: 'Femme', ar: 'نساء', en: 'Women' } as L10n,
};
