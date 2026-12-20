import { Banknote, Truck } from 'lucide-react';

/** ERP sections added to the admin navigation. `perm` = any of these permissions shows the item (also enforced by the API). */
export const ERP_NAV = [
  { id: 'shipping', label: 'Expéditions', description: 'Transporteurs et suivi', icon: Truck, g: 1, perm: ['shipping.view', 'integrations.view'],
    labels: { fr: 'Expéditions', ar: 'الإرساليات', en: 'Shipping' }, descriptions: { fr: 'Transporteurs et suivi', ar: 'شركات التوصيل والتتبع', en: 'Carriers and tracking' },
    subtitles: { fr: 'Créez les expéditions, suivez les colis et configurez les transporteurs', ar: 'صاوب الإرساليات، تبع الطرود وضبط شركات التوصيل', en: 'Create shipments, track parcels and configure carriers' } },
  { id: 'finance', label: 'Finances et COD', description: 'Profits, dépenses, encaissements', icon: Banknote, g: 3, perm: ['finance.view', 'cod.view'],
    labels: { fr: 'Finances et COD', ar: 'المالية والدفع عند الاستلام', en: 'Finance & COD' }, descriptions: { fr: 'Profits, dépenses, encaissements', ar: 'الأرباح، المصاريف، التحصيل', en: 'Profit, expenses, collections' },
    subtitles: { fr: 'Chiffre d’affaires, coûts, bénéfices, dépenses et argent encaissé par les transporteurs', ar: 'المبيعات، التكاليف، الأرباح والفلوس اللي عند شركات التوصيل', en: 'Revenue, costs, profit, expenses and cash held by carriers' } },
] as Array<{ id: string; label: string; description: string; icon: any; g: number; perm: string[]; labels: Record<string, string>; descriptions: Record<string, string>; subtitles: Record<string, string> }>;
