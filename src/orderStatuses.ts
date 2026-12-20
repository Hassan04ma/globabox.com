/**
 * Order statuses — shared by the Worker, the admin and the customer tracking page.
 * Historical values stay valid: "pending" is "New", "processing" is "Preparing".
 */
export const ORDER_STATUSES = [
  'pending', 'assigned', 'awaiting_confirmation', 'no_answer', 'callback_scheduled', 'confirmed', 'cancelled',
  'processing', 'ready_for_pickup', 'picked_up', 'shipped', 'in_transit', 'out_for_delivery', 'delivered',
  'delivery_failed', 'returned', 'refused', 'exchanged',
] as const;
export type OrderStatus = typeof ORDER_STATUSES[number];
export const isOrderStatus = (v: unknown): v is OrderStatus => typeof v === 'string' && (ORDER_STATUSES as readonly string[]).includes(v);

/** Statuses handled by confirmation agents. */
export const CONFIRMATION_STAGE: OrderStatus[] = ['pending', 'assigned', 'awaiting_confirmation', 'no_answer', 'callback_scheduled'];
/** Final statuses (the order no longer moves). */
export const FINAL_STATUSES: OrderStatus[] = ['delivered', 'returned', 'refused', 'cancelled', 'exchanged'];

export const STATUS_LABELS: Record<OrderStatus, { fr: string; ar: string; en: string }> = {
  pending: { fr: 'Nouvelle', ar: 'جديدة', en: 'New' },
  assigned: { fr: 'Assignée', ar: 'معيّنة', en: 'Assigned' },
  awaiting_confirmation: { fr: 'En attente de confirmation', ar: 'فانتظار التأكيد', en: 'Awaiting confirmation' },
  no_answer: { fr: 'Pas de réponse', ar: 'ما جاوبش', en: 'No answer' },
  callback_scheduled: { fr: 'Rappel programmé', ar: 'إعادة الاتصال مبرمجة', en: 'Callback scheduled' },
  confirmed: { fr: 'Confirmée', ar: 'مؤكدة', en: 'Confirmed' },
  cancelled: { fr: 'Annulée', ar: 'ملغاة', en: 'Cancelled' },
  processing: { fr: 'En préparation', ar: 'كتوجد', en: 'Preparing' },
  ready_for_pickup: { fr: 'Prête pour enlèvement', ar: 'واجدة للاستلام', en: 'Ready for pickup' },
  picked_up: { fr: 'Prise en charge par le transporteur', ar: 'عند شركة التوصيل', en: 'Picked up' },
  shipped: { fr: 'Expédiée', ar: 'تصيفطات', en: 'Shipped' },
  in_transit: { fr: 'En transit', ar: 'فالطريق', en: 'In transit' },
  out_for_delivery: { fr: 'En cours de livraison', ar: 'خارجة للتوصيل', en: 'Out for delivery' },
  delivered: { fr: 'Livrée', ar: 'توصلات', en: 'Delivered' },
  delivery_failed: { fr: 'Échec de livraison', ar: 'التوصيل ما نجحش', en: 'Delivery failed' },
  returned: { fr: 'Retournée', ar: 'رجعات', en: 'Returned' },
  refused: { fr: 'Refusée', ar: 'مرفوضة', en: 'Refused' },
  exchanged: { fr: 'Échangée', ar: 'تبدلات', en: 'Exchanged' },
};

/**
 * What the customer sees on the tracking page. Internal call-centre steps are shown as one
 * "being confirmed" step — the customer is never told about assignments or call attempts.
 */
export function customerStage(status: string): 'received' | 'confirming' | 'confirmed' | 'preparing' | 'shipped' | 'out_for_delivery' | 'delivered' | 'issue' | 'cancelled' {
  switch (status) {
    case 'pending': return 'received';
    case 'assigned': case 'awaiting_confirmation': case 'no_answer': case 'callback_scheduled': return 'confirming';
    case 'confirmed': return 'confirmed';
    case 'processing': case 'ready_for_pickup': return 'preparing';
    case 'picked_up': case 'shipped': case 'in_transit': return 'shipped';
    case 'out_for_delivery': return 'out_for_delivery';
    case 'delivered': case 'exchanged': return 'delivered';
    case 'delivery_failed': case 'returned': case 'refused': return 'issue';
    case 'cancelled': return 'cancelled';
    default: return 'received';
  }
}

export const CANCEL_REASONS = ['customer_cancelled', 'unreachable', 'wrong_number', 'duplicate', 'out_of_stock', 'fake_order', 'price', 'delivery_area', 'other'] as const;
export const CANCEL_REASON_LABELS: Record<typeof CANCEL_REASONS[number], { fr: string; ar: string; en: string }> = {
  customer_cancelled: { fr: 'Annulée par le client', ar: 'الزبون لغاها', en: 'Cancelled by customer' },
  unreachable: { fr: 'Client injoignable', ar: 'الزبون ما كيجاوبش', en: 'Customer unreachable' },
  wrong_number: { fr: 'Mauvais numéro', ar: 'رقم غالط', en: 'Wrong number' },
  duplicate: { fr: 'Commande en double', ar: 'طلبية مكررة', en: 'Duplicate order' },
  out_of_stock: { fr: 'Rupture de stock', ar: 'السلعة سالات', en: 'Out of stock' },
  fake_order: { fr: 'Fausse commande', ar: 'طلبية مزورة', en: 'Fake order' },
  price: { fr: 'Prix / frais de livraison', ar: 'الثمن ولا التوصيل', en: 'Price / delivery fee' },
  delivery_area: { fr: 'Zone non desservie', ar: 'المنطقة ما كنوصلوش ليها', en: 'Area not served' },
  other: { fr: 'Autre', ar: 'أخرى', en: 'Other' },
};

export const CALL_OUTCOMES = ['answered', 'no_answer', 'busy', 'unreachable', 'wrong_number', 'callback'] as const;
export const CALL_OUTCOME_LABELS: Record<typeof CALL_OUTCOMES[number], { fr: string; ar: string; en: string }> = {
  answered: { fr: 'A répondu', ar: 'جاوب', en: 'Answered' },
  no_answer: { fr: 'Pas de réponse', ar: 'ما جاوبش', en: 'No answer' },
  busy: { fr: 'Occupé', ar: 'مشغول', en: 'Busy' },
  unreachable: { fr: 'Injoignable / éteint', ar: 'مطفي', en: 'Unreachable' },
  wrong_number: { fr: 'Mauvais numéro', ar: 'رقم غالط', en: 'Wrong number' },
  callback: { fr: 'Rappeler plus tard', ar: 'عاود عيط من بعد', en: 'Call back later' },
};
