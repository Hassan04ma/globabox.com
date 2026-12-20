import { Banknote, Boxes, ContactRound, Truck } from 'lucide-react';

/** ERP sections added to the admin navigation. `perm` = any of these permissions shows the item (also enforced by the API). */
export const ERP_NAV = [
  { id: 'shipping', label: 'Expéditions', description: 'Transporteurs et suivi', icon: Truck, g: 1, perm: ['shipping.view', 'integrations.view'],
    labels: { fr: 'Expéditions', ar: 'الإرساليات', en: 'Shipping' }, descriptions: { fr: 'Transporteurs et suivi', ar: 'شركات التوصيل والتتبع', en: 'Carriers and tracking' },
    subtitles: { fr: 'Créez les expéditions, suivez les colis et configurez les transporteurs', ar: 'صاوب الإرساليات، تبع الطرود وضبط شركات التوصيل', en: 'Create shipments, track parcels and configure carriers' } },
] as Array<{ id: string; label: string; description: string; icon: any; g: number; perm: string[]; labels: Record<string, string>; descriptions: Record<string, string>; subtitles: Record<string, string> }>;
