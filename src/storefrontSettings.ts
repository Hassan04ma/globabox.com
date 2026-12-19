/**
 * Storefront content managed from the admin dashboard ("Vitrine").
 * Shared by the Cloudflare Worker (validation + persistence in D1 store_settings)
 * and the React storefront (rendering, with safe defaults when D1 has nothing yet).
 */
export type Localized = { fr: string; ar: string; en: string };

export interface HomeSlide {
  id: string;
  image: string;
  /** CSS object-position, e.g. "62% center". */
  position: string;
  /** Show the photo mirrored horizontally (keeps the product away from the text). */
  mirror?: boolean;
  /** How the photo is framed. cover: fills its panel. contain: whole photo shown as a framed card. wide: panoramic banner (full width on large screens). */
  fit?: 'cover' | 'contain' | 'wide';
  alt: string;
  /** Department opened by the call-to-action. */
  department: string;
  eyebrow: Localized;
  title: Localized;
  subtitle: Localized;
  active: boolean;
}

export type SocialNetwork = 'whatsapp' | 'facebook' | 'instagram' | 'tiktok' | 'snapchat' | 'pinterest' | 'youtube' | 'maps';
export type SocialLinks = Partial<Record<SocialNetwork, string>>;

export interface StorefrontSettings {
  slides: HomeSlide[];
  /** Only links verified by the store owner are stored here; nothing is shown when empty. */
  social: SocialLinks;
}

const L = (fr: string, ar: string, en: string): Localized => ({ fr, ar, en });

const pexels = (id: number, w = 2200) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

/** Five campaign slides — editorial photos only, no logos added on the products. */
export const DEFAULT_HOME_SLIDES: HomeSlide[] = [
  {
    id: 'collection',
    image: '/campaign/globabox-hero-v3.webp',
    position: '100% center',
    fit: 'wide',
    alt: 'Couple élégant et sac à main en cuir noir',
    department: 'sacs',
    eyebrow: L('NOUVELLE COLLECTION', 'تشكيلة جديدة', 'NEW COLLECTION'),
    title: L('Élégance\nintemporelle', 'أناقة\nخالدة', 'Timeless\nelegance'),
    subtitle: L('Sacs, chaussures et accessoires choisis pour elle et lui.', 'حقائب وأحذية وإكسسوارات مختارة لها وله.', 'Bags, shoes and accessories selected for her and him.'),
    active: true
  },
  {
    id: 'femme',
    image: pexels(14039947),
    position: 'center 20%',
    fit: 'cover',
    alt: 'Tailleur ivoire et sac en cuir beige',
    department: 'women',
    eyebrow: L('COLLECTION FEMME', 'تشكيلة النساء', "WOMEN'S COLLECTION"),
    title: L('L’allure\nau naturel', 'أناقة\nبكل بساطة', 'Effortless\nallure'),
    subtitle: L('Des pièces sobres et raffinées pour chaque moment de la journée.', 'قطع راقية وبسيطة لكل لحظة من يومك.', 'Refined, understated pieces for every moment of the day.'),
    active: true
  },
  {
    id: 'bijoux',
    image: pexels(29502931),
    position: 'center',
    fit: 'contain',
    alt: 'Colliers et bague dorés',
    department: 'bijoux',
    eyebrow: L('BIJOUX', 'المجوهرات', 'JEWELRY'),
    title: L('L’éclat\ndu détail', 'لمعة\nالتفاصيل', 'The glow\nof detail'),
    subtitle: L('Colliers, bagues et bracelets dorés pour sublimer chaque tenue.', 'قلائد وخواتم وأساور ذهبية تكمل إطلالتك.', 'Golden necklaces, rings and bracelets to finish every look.'),
    active: true
  },
  {
    id: 'lunettes',
    image: pexels(36312853),
    position: 'center',
    fit: 'contain',
    alt: 'Lunettes de soleil sur un tissu blanc baigné de lumière',
    department: 'lunettes',
    eyebrow: L('LUNETTES', 'النظارات', 'EYEWEAR'),
    title: L('Sous le soleil,\navec style', 'تحت الشمس\nبأناقة', 'In the sun,\nin style'),
    subtitle: L('Des montures choisies pour la lumière et l’élégance.', 'إطارات مختارة للضوء والأناقة.', 'Frames chosen for light and elegance.'),
    active: true
  },
  {
    id: 'parfums',
    image: pexels(34089130),
    position: 'center 70%',
    mirror: true,
    fit: 'cover',
    alt: 'Flacon de parfum en verre dépoli sur fond caramel',
    department: 'parfums',
    eyebrow: L('PARFUMS', 'العطور', 'FRAGRANCES'),
    title: L('Une signature\nolfactive', 'توقيعك\nالعطري', 'Your scent\nsignature'),
    subtitle: L('Parfums homme et femme, sélectionnés avec soin.', 'عطور رجالية ونسائية مختارة بعناية.', 'Men’s and women’s fragrances, carefully selected.'),
    active: true
  }
];

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = { slides: DEFAULT_HOME_SLIDES, social: {} };

const SOCIAL_HOSTS: Record<SocialNetwork, RegExp> = {
  whatsapp: /^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com|www\.whatsapp\.com)$/,
  facebook: /^((www|m|web)\.)?(facebook\.com|fb\.com)$/,
  instagram: /^(www\.)?instagram\.com$/,
  tiktok: /^(www\.)?tiktok\.com$/,
  snapchat: /^(www\.)?snapchat\.com$/,
  pinterest: /^((www|[a-z]{2})\.)?pinterest\.[a-z.]+$|^pin\.it$/,
  youtube: /^((www|m)\.)?(youtube\.com|youtu\.be)$/,
  maps: /^((www|maps)\.)?(google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl)$/
};
export const SOCIAL_NETWORKS = Object.keys(SOCIAL_HOSTS) as SocialNetwork[];

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '';
const localized = (value: unknown, max: number): Localized | null => {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const fr = text(v.fr, max);
  if (!fr) return null;
  return { fr, ar: text(v.ar, max) || fr, en: text(v.en, max) || fr };
};
const safeImage = (value: unknown) => {
  const raw = text(value, 600);
  if (/^\/[a-z0-9/_\-.]+\.(webp|jpe?g|png|avif)$/i.test(raw) && !raw.includes('..')) return raw;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : '';
  } catch { return ''; }
};
export const safeSocialUrl = (network: SocialNetwork, value: unknown) => {
  const raw = text(value, 400);
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    return SOCIAL_HOSTS[network].test(url.hostname.toLowerCase()) ? url.toString() : '';
  } catch { return ''; }
};

/** Returns null when the payload is unusable; never throws. */
export function validateStorefrontSettings(payload: unknown): StorefrontSettings | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const p = payload as { slides?: unknown; social?: unknown };
  if (!Array.isArray(p.slides) || p.slides.length > 8) return null;
  const ids = new Set<string>();
  const slides: HomeSlide[] = [];
  for (const raw of p.slides) {
    if (!raw || typeof raw !== 'object') return null;
    const s = raw as Record<string, unknown>;
    const id = text(s.id, 40).toLowerCase();
    const image = safeImage(s.image);
    const department = text(s.department, 64);
    const title = localized(s.title, 80);
    if (!/^[a-z0-9-]{2,40}$/.test(id) || ids.has(id) || !image || !/^[a-z0-9_-]{1,64}$/.test(department) || !title) return null;
    ids.add(id);
    const position = text(s.position, 30);
    slides.push({
      id, image, department, title,
      position: /^[a-z0-9% .-]{1,30}$/i.test(position) ? position : 'center',
      alt: text(s.alt, 160) || title.fr.replace(/\n/g, ' '),
      eyebrow: localized(s.eyebrow, 60) || { fr: '', ar: '', en: '' },
      subtitle: localized(s.subtitle, 200) || { fr: '', ar: '', en: '' },
      active: s.active !== false,
      ...(s.mirror === true ? { mirror: true } : {}),
      ...(s.fit === 'contain' || s.fit === 'wide' || s.fit === 'cover' ? { fit: s.fit } : {})
    });
  }
  const social: SocialLinks = {};
  const rawSocial = (p.social && typeof p.social === 'object' ? p.social : {}) as Record<string, unknown>;
  for (const network of SOCIAL_NETWORKS) {
    if (rawSocial[network] === undefined || rawSocial[network] === '') continue;
    const url = safeSocialUrl(network, rawSocial[network]);
    if (!url) return null;
    social[network] = url;
  }
  return { slides, social };
}
