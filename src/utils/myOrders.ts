/**
 * Orders placed from this browser, kept on the customer's own device only
 * so they can come back later, see what they bought and track it.
 * Nothing here is sent anywhere; the server stays the source of truth for status.
 */
export interface MyOrderItem { name: string; image: string; quantity: number; price: number; size?: string; color?: string; }
export interface MyOrder { reference: string; date: string; phone: string; total: number; shippingCost?: number; items: MyOrderItem[]; }

const KEY = 'globabox_my_orders';
const MAX = 20;

const read = (): MyOrder[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(o => o && typeof o.reference === 'string' && Array.isArray(o.items)) : [];
  } catch { return []; }
};
const write = (orders: MyOrder[]) => {
  try { localStorage.setItem(KEY, JSON.stringify(orders.slice(0, MAX))); } catch { /* storage full or blocked */ }
};

export const listMyOrders = (): MyOrder[] => read();

export const saveMyOrder = (order: MyOrder) => {
  if (!/^GB-[A-Z0-9-]{6,36}$/i.test(order.reference)) return;
  write([order, ...read().filter(o => o.reference !== order.reference)]);
};

export const removeMyOrder = (reference: string) => write(read().filter(o => o.reference !== reference));

export const findMyOrder = (reference: string) =>
  read().find(o => o.reference.toUpperCase() === reference.trim().toUpperCase());
