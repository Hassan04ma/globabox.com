import { Banknote, BarChart3, Boxes, Palette, Truck } from 'lucide-react';

/** ERP sections added to the admin navigation. `perm` = any of these permissions shows the item (also enforced by the API). */
export const ERP_NAV = [
  { id: 'attributes', label: 'Attributs', description: 'Couleurs, tailles, options', icon: Palette, g: 2, perm: ['products.view'],
    labels: { fr: 'Attributs', ar: 'الخصائص', en: 'Attributes' }, descriptions: { fr: 'Couleurs, tailles, options', ar: 'الألوان، المقاسات، الخيارات', en: 'Colours, sizes, options' },
    subtitles: { fr: 'Bibliothèques de couleurs, tailles, attributs et guides des tailles utilisées par toutes les fiches produit', ar: 'مكتبات الألوان، المقاسات، الخصائص ودلائل المقاسات لجميع المنتجات', en: 'Colour, size, attribute and size-guide libraries used by every product' } },
  { id: 'shipping', label: 'Expéditions', description: 'Transporteurs et suivi', icon: Truck, g: 1, perm: ['shipping.view', 'integrations.view'],
    labels: { fr: 'Expéditions', ar: 'الإرساليات', en: 'Shipping' }, descriptions: { fr: 'Transporteurs et suivi', ar: 'شركات التوصيل والتتبع', en: 'Carriers and tracking' },
    subtitles: { fr: 'Créez les expéditions, suivez les colis et configurez les transporteurs', ar: 'صاوب الإرساليات، تبع الطرود وضبط شركات التوصيل', en: 'Create shipments, track parcels and configure carriers' } },
  { id: 'finance', label: 'Finances et COD', description: 'Profits, dépenses, encaissements', icon: Banknote, g: 3, perm: ['finance.view', 'cod.view'],
    labels: { fr: 'Finances et COD', ar: 'المالية والدفع عند الاستلام', en: 'Finance & COD' }, descriptions: { fr: 'Profits, dépenses, encaissements', ar: 'الأرباح، المصاريف، التحصيل', en: 'Profit, expenses, collections' },
    subtitles: { fr: 'Chiffre d’affaires, coûts, bénéfices, dépenses et argent encaissé par les transporteurs', ar: 'المبيعات، التكاليف، الأرباح والفلوس اللي عند شركات التوصيل', en: 'Revenue, costs, profit, expenses and cash held by carriers' } },
  { id: 'inventory', label: 'Stock et fournisseurs', description: 'Quantités, achats, fournisseurs', icon: Boxes, g: 2, perm: ['inventory.view', 'suppliers.view'],
    labels: { fr: 'Stock et fournisseurs', ar: 'الستوك والموردين', en: 'Inventory & suppliers' }, descriptions: { fr: 'Quantités, achats, fournisseurs', ar: 'الكميات، المشتريات، الموردين', en: 'Quantities, purchasing, suppliers' },
    subtitles: { fr: 'Stock réel par produit, réservations des commandes, bons de commande et fournisseurs', ar: 'الستوك الحقيقي، الحجز ديال الطلبيات، طلبات الشراء والموردين', en: 'Real stock per product, order reservations, purchase orders and suppliers' } },
  { id: 'reports', label: 'Statistiques', description: 'Rapports et performances', icon: BarChart3, g: 0, perm: ['reports.view'],
    labels: { fr: 'Statistiques', ar: 'الإحصائيات', en: 'Reports' }, descriptions: { fr: 'Rapports et performances', ar: 'التقارير والأداء', en: 'Reports and performance' },
    subtitles: { fr: 'Ventes, entonnoir, produits, villes, équipe de confirmation et transporteurs, comparés à la période précédente', ar: 'المبيعات، المنتجات، المدن، فريق التأكيد وشركات التوصيل', en: 'Sales, funnel, products, cities, confirmation team and carriers vs. previous period' } },
] as Array<{ id: string; label: string; description: string; icon: any; g: number; perm: string[]; labels: Record<string, string>; descriptions: Record<string, string>; subtitles: Record<string, string> }>;
