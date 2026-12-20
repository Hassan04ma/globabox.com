import type { Principal } from '../staff';

/** Central "order status changed" hooks (cost snapshots, stock reservation, notifications...).
 *  Called from logOrderEvent after the order is saved, wherever the change happens (admin edit, calls, shipments).
 *  Hooks are isolated: one failing hook never blocks the order workflow; failures are logged. */
export type StatusHook = (db: D1Database, orderId: string, from: string, to: string, actor: Principal) => Promise<void>;
const hooks: Array<[string, StatusHook]> = [];
export function onOrderStatus(name: string, h: StatusHook) { if (!hooks.some(([n]) => n === name)) hooks.push([name, h]); }
export async function runStatusHooks(db: D1Database, orderId: string, from: string, to: string, actor: Principal) {
  for (const [name, h] of hooks) {
    try { await h(db, orderId, from, to, actor); }
    catch (e) { console.error(`[GLOBABOX] status hook ${name} failed`, e); }
  }
}
export async function loadOrderJson(db: D1Database, id: string) {
  const row = await db.prepare('SELECT data_json FROM orders WHERE id=?').bind(id).first<{ data_json: string }>();
  return row ? JSON.parse(row.data_json) : null;
}
export async function saveOrderJson(db: D1Database, id: string, order: any) {
  await db.prepare('UPDATE orders SET status=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(order.status, JSON.stringify(order), id).run();
}
