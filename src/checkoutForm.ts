import { MOROCCAN_CITIES } from './data';
import type { Language } from './types';

/** Noms arabes des villes proposées ; la commande garde toujours le nom français, attendu par l'admin et la livraison. */
const AR: Record<string, string> = {
  Casablanca: 'الدار البيضاء', Rabat: 'الرباط', Marrakech: 'مراكش', 'Fès': 'فاس', Tanger: 'طنجة', Agadir: 'أكادير', 'Meknès': 'مكناس', Oujda: 'وجدة',
  'Kénitra': 'القنيطرة', 'Tétouan': 'تطوان', Safi: 'آسفي', Temara: 'تمارة', Inezgane: 'إنزكان', 'Laâyoune': 'العيون', Nador: 'الناظور', Khouribga: 'خريبكة',
  'Béni Mellal': 'بني ملال', 'El Jadida': 'الجديدة', 'Mohammédia': 'المحمدية', Taza: 'تازة', Khemisset: 'الخميسات', Ouarzazate: 'ورزازات', Taroudant: 'تارودانت',
  Chefchaouen: 'شفشاون', Dakhla: 'الداخلة', Essaouira: 'الصويرة', Errachidia: 'الرشيدية', Ifrane: 'إفران', 'Al Hoceima': 'الحسيمة',
};
export const cityLabel = (city: string, language: Language) => (language === 'ar' && AR[city]) || city;
export const isListedCity = (city: string) => MOROCCAN_CITIES.includes(city);

/** Chiffres arabes (٠-٩, ۰-۹) convertis : certains claviers mobiles les saisissent par défaut. */
export const latinDigits = (value: string) => value.replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) & 0xf));

/** Numéro marocain ramené à 0XXXXXXXXX (accepte +212, 00212, 212, espaces, points) ; null s'il est invalide. */
export function moroccanPhone(value: string): string | null {
  const digits = latinDigits(value).replace(/[^\d]/g, '');
  const local = digits.replace(/^(?:00212|212)0?/, '').replace(/^0/, '');
  return /^[5-7]\d{8}$/.test(local) ? '0' + local : null;
}

const KEY = 'gb_checkout_attempt';
/**
 * Identifiant d'une tentative de commande. Le même contenu renvoyé (réseau coupé, double appui, page rechargée)
 * garde le même identifiant, et le serveur répond avec la commande déjà enregistrée au lieu d'en créer une seconde.
 */
export function checkoutAttemptId(content: unknown): string {
  const signature = JSON.stringify(content);
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (saved?.signature === signature && typeof saved.id === 'string') return saved.id;
  } catch { /* stockage indisponible */ }
  const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  try { sessionStorage.setItem(KEY, JSON.stringify({ signature, id })); } catch { /* */ }
  return id;
}
/** Commande confirmée : un nouvel achat identique redevient une nouvelle commande. */
export const endCheckoutAttempt = () => { try { sessionStorage.removeItem(KEY); } catch { /* */ } };
