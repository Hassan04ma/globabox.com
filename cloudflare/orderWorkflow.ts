import { runStatusHooks } from './erp/hooks';
/**
 * Order confirmation workflow: assignment, call attempts, notes, callbacks, duplicate detection,
 * order history and employee performance. All checks run on the server.
 */
import { audit, ensureStaffSchema, requirePermission, type Principal, type StaffEnv } from './staff';
import { CALL_OUTCOMES, CANCEL_REASONS, CONFIRMATION_STAGE, isOrderStatus } from '../src/orderStatuses';

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const clean = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '';
export const normalisePhone = (value: string) => {
  const d = String(value || '').replace(/[^0-9]/g, '');
  if (d.startsWith('00212')) return d.slice(5);
  if (d.startsWith('212')) return d.slice(3);
  return d.startsWith('0') ? d.slice(1) : d;
};

let ready: Promise<void> | null = null;
export function ensureOrderEvents(db: D1Database) {
  return ready ??= (async () => {
    await ensureStaffSchema(db);
    for (const st of [
      db.prepare(`CREATE TABLE IF NOT EXISTS order_events (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        actor_id TEXT NOT NULL, actor_name TEXT NOT NULL DEFAULT '', type TEXT NOT NULL, status_from TEXT, status_to TEXT, outcome TEXT, note TEXT, data_json TEXT)`),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events(order_id, id)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_order_events_actor ON order_events(actor_id, at)'),
    ]) await st.run();
  })().catch(e => { ready = null; throw e; });
}

/** Order history entry. Best-effort: the order change itself is already saved, so a history failure is logged, not returned. */
export async function logOrderEvent(db: D1Database, orderId: string, actor: Principal, type: string, e: { from?: string; to?: string; outcome?: string; note?: string; data?: unknown } = {}) {
  try {
    await ensureOrderEvents(db);
    await db.prepare('INSERT INTO order_events (order_id,actor_id,actor_name,type,status_from,status_to,outcome,note,data_json) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(orderId, actor.id, actor.username, type, e.from ?? null, e.to ?? null, e.outcome ?? null, e.note ?? null, e.data === undefined ? null : JSON.stringify(e.data)).run();
  } catch (err) { console.error('[GLOBABOX] order history write failed', err); }
  if (e.from && e.to && e.from !== e.to) await runStatusHooks(db, orderId, e.from, e.to, actor);
}

/** Staff without "see all orders" only see unassigned new orders and orders assigned to them. */
export function canSeeOrder(p: Principal, order: any) {
  if (p.permissions.has('orders.view_all')) return true;
  if (order?.assignedTo === p.id) return true;
  return !order?.assignedTo && CONFIRMATION_STAGE.includes(order?.status);
}
export const filterOrdersFor = (p: Principal, orders: any[]) => orders.filter(o => canSeeOrder(p, o));

async function loadOrder(db: D1Database, idOrRef: string) {
  let row = await db.prepare('SELECT id, data_json FROM orders WHERE id=?').bind(idOrRef).first<{ id: string; data_json: string }>();
  if (!row) row = await db.prepare("SELECT id, data_json FROM orders WHERE json_extract(data_json,'$.reference')=? LIMIT 1").bind(idOrRef).first<{ id: string; data_json: string }>();
  return row ? { id: row.id, order: JSON.parse(row.data_json) } : null;
}
async function saveOrder(db: D1Database, id: string, order: any) {
  order.updatedAt = new Date().toISOString();
  const w = await db.prepare('UPDATE orders SET status=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(order.status, JSON.stringify(order), id).run();
  if (!w.success || w.meta?.changes !== 1) throw new Error('D1 did not confirm update');
}

/** Other recent orders from the same phone that are still open (possible duplicates). */
async function duplicatesFor(db: D1Database, orders: any[]) {
  const recent = await db.prepare("SELECT data_json FROM orders WHERE created_at > datetime('now','-14 days') AND status NOT IN ('cancelled')").all<{ data_json: string }>();
  const byPhone = new Map<string, string[]>();
  for (const r of recent.results) { try { const o = JSON.parse(r.data_json); if (o.adminDeletedAt) continue; const k = normalisePhone(o.phoneNumber); if (k) byPhone.set(k, [...(byPhone.get(k) || []), o.reference]); } catch { /* */ } }
  return (o: any) => (byPhone.get(normalisePhone(o.phoneNumber)) || []).filter(r => r !== o.reference);
}

export async function handleOrderWorkflow(request: Request, env: StaffEnv, url: URL): Promise<Response | null> {
  const path = url.pathname, method = request.method;

  if (path === '/api/admin/confirmation/queue' && method === 'GET') {
    const g = await requirePermission(request, env, 'confirmation.view'); if (!g.ok) return g.response;
    const p = g.principal;
    const scope = url.searchParams.get('scope') || 'all';
    const rows = await env.DB.prepare(`SELECT data_json FROM orders WHERE status IN (${CONFIRMATION_STAGE.map(() => '?').join(',')}) ORDER BY created_at ASC LIMIT 500`).bind(...CONFIRMATION_STAGE).all<{ data_json: string }>();
    let orders = rows.results.map(r => JSON.parse(r.data_json)).filter(o => !o.adminDeletedAt && canSeeOrder(p, o));
    if (scope === 'new') orders = orders.filter(o => !o.assignedTo);
    if (scope === 'mine') orders = orders.filter(o => o.assignedTo === p.id);
    if (scope === 'callbacks') orders = orders.filter(o => o.status === 'callback_scheduled').sort((a, b) => String(a.callbackAt).localeCompare(String(b.callbackAt)));
    const dup = await duplicatesFor(env.DB, orders);
    return json({ orders: orders.map(o => ({ ...o, duplicates: dup(o) })) });
  }

  const m = path.match(/^\/api\/admin\/orders\/([A-Za-z0-9-]{6,60})\/(assign|call|note|events)$/);
  if (m) {
    const [, ref, action] = m;
    const perm = action === 'assign' ? ['orders.assign', 'confirmation.edit'] : action === 'events' ? ['orders.view'] : ['confirmation.edit', 'orders.edit'];
    const g = await requirePermission(request, env, ...perm); if (!g.ok) return g.response;
    const p = g.principal;
    await ensureOrderEvents(env.DB);
    const found = await loadOrder(env.DB, ref);
    if (!found || found.order.adminDeletedAt) return json({ error: 'Order not found' }, 404);
    const { id, order } = found;
    if (!canSeeOrder(p, order)) return json({ error: 'Forbidden' }, 403);

    if (action === 'events' && method === 'GET') {
      const ev = await env.DB.prepare('SELECT * FROM order_events WHERE order_id=? ORDER BY id DESC LIMIT 200').bind(id).all<any>();
      return json({ events: ev.results.map(e => ({ id: e.id, at: e.at, actor: e.actor_name, actorId: e.actor_id, type: e.type, from: e.status_from, to: e.status_to, outcome: e.outcome, note: e.note })) });
    }
    if (method !== 'POST') return json({ error: 'Not found' }, 404);
    let b: any; try { b = await request.json(); } catch { return json({ error: 'Invalid body' }, 400); }

    if (action === 'assign') {
      const target = b?.userId === null ? null : clean(b?.userId, 60);
      const self = target === p.id;
      // Assigning to someone else needs orders.assign; an agent may only take an unassigned order for themself.
      if (!p.permissions.has('orders.assign') && !(self && !order.assignedTo)) return json({ error: 'Forbidden' }, 403);
      let targetName = '';
      if (target) {
        if (target === 'owner') targetName = 'owner';
        else {
          await ensureStaffSchema(env.DB);
          const u = await env.DB.prepare("SELECT username FROM staff_users WHERE id=? AND status='active'").bind(target).first<{ username: string }>();
          if (!u) return json({ error: 'unknown_staff' }, 400);
          targetName = u.username;
        }
      }
      const from = order.status;
      order.assignedTo = target || undefined; order.assignedToName = targetName || undefined; order.assignedAt = target ? new Date().toISOString() : undefined;
      if (target && order.status === 'pending') order.status = 'assigned';
      if (!target && order.status === 'assigned') order.status = 'pending';
      await saveOrder(env.DB, id, order);
      await logOrderEvent(env.DB, id, p, 'assignment', { from, to: order.status, data: { assignedTo: target, assignedToName: targetName } });
      await audit(env.DB, request, p, 'order.assigned', 'order', order.reference, undefined, { assignedTo: targetName || null });
      return json({ success: true, order });
    }
    if (action === 'call') {
      const outcome = String(b?.outcome || '');
      if (!(CALL_OUTCOMES as readonly string[]).includes(outcome)) return json({ error: 'invalid_outcome' }, 400);
      const note = clean(b?.note, 500);
      let callbackAt: string | undefined;
      if (outcome === 'callback') {
        const t = Date.parse(String(b?.callbackAt || ''));
        if (!Number.isFinite(t) || t < Date.now() - 60_000 || t > Date.now() + 30 * 86400_000) return json({ error: 'invalid_callback_time' }, 400);
        callbackAt = new Date(t).toISOString();
      }
      const from = order.status;
      if (outcome === 'callback') { order.status = 'callback_scheduled'; order.callbackAt = callbackAt; }
      else if (['no_answer', 'busy', 'unreachable'].includes(outcome)) order.status = 'no_answer';
      else if (outcome === 'answered' && ['pending', 'assigned', 'no_answer', 'callback_scheduled'].includes(order.status)) order.status = 'awaiting_confirmation';
      order.callAttempts = (Number(order.callAttempts) || 0) + 1;
      order.lastCallAt = new Date().toISOString();
      if (!order.assignedTo) { order.assignedTo = p.id; order.assignedToName = p.username; order.assignedAt = order.lastCallAt; }
      await saveOrder(env.DB, id, order);
      await logOrderEvent(env.DB, id, p, 'call', { from, to: order.status, outcome, note: note || undefined, data: callbackAt ? { callbackAt } : undefined });
      return json({ success: true, order });
    }
    if (action === 'note') {
      const note = clean(b?.note, 1000);
      if (!note) return json({ error: 'empty_note' }, 400);
      await logOrderEvent(env.DB, id, p, 'note', { note });
      return json({ success: true });
    }
  }

  if (path === '/api/admin/performance' && method === 'GET') {
    const g = await requirePermission(request, env, 'reports.view', 'confirmation.view'); if (!g.ok) return g.response;
    const p = g.principal;
    await ensureOrderEvents(env.DB);
    const from = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('from') || '') ? url.searchParams.get('from')! : new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
    const to = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('to') || '') ? url.searchParams.get('to')! : new Date().toISOString().slice(0, 10);
    // Without reports.view, an employee only sees their own figures.
    const only = p.permissions.has('reports.view') ? clean(url.searchParams.get('staff'), 60) : p.id;
    return json(await performance(env.DB, from, to, only || undefined));
  }
  return null;
}

/**
 * Per-employee figures over [from, to] (UTC dates, inclusive), computed from order_events and current order states.
 * - assigned: orders assigned to the employee in the period
 * - contacted: distinct orders the employee logged at least one call for
 * - confirmed / cancelled: status changes to confirmed / cancelled made by the employee
 * - confirmationRate = confirmed / (confirmed + cancelled)
 * - delivered / returned / failed: current status of orders the employee confirmed in the period
 * - deliveryRate = delivered / (delivered + returned + refused + delivery_failed)
 * - avgConfirmMinutes: average time from order creation to the employee's confirmation
 * - pending: orders currently assigned to the employee and still in the confirmation stage
 */
export async function performance(db: D1Database, from: string, to: string, staffId?: string) {
  const ev = await db.prepare(`SELECT order_id, actor_id, actor_name, type, status_to, outcome, data_json, at FROM order_events WHERE at >= ? AND at < date(?, '+1 day')${staffId ? ' AND (actor_id=? OR type=\'assignment\')' : ''} ORDER BY id`)
    .bind(...(staffId ? [from, to, staffId] : [from, to])).all<any>();
  const orders = new Map<string, any>();
  for (const r of (await db.prepare('SELECT id, data_json, created_at FROM orders').all<any>()).results) { try { orders.set(r.id, { ...JSON.parse(r.data_json), _created: r.created_at }); } catch { /* */ } }
  type S = { staffId: string; name: string; assigned: Set<string>; contacted: Set<string>; confirmed: Set<string>; cancelled: Set<string>; calls: number; confirmMinutes: number[] };
  const stats = new Map<string, S>();
  const get = (id: string, name: string) => { if (!stats.has(id)) stats.set(id, { staffId: id, name, assigned: new Set(), contacted: new Set(), confirmed: new Set(), cancelled: new Set(), calls: 0, confirmMinutes: [] }); return stats.get(id)!; };
  for (const e of ev.results) {
    if (e.type === 'assignment') {
      let d: any = {}; try { d = JSON.parse(e.data_json || '{}'); } catch { /* */ }
      if (d.assignedTo && (!staffId || d.assignedTo === staffId)) get(d.assignedTo, d.assignedToName || d.assignedTo).assigned.add(e.order_id);
      continue;
    }
    if (staffId && e.actor_id !== staffId) continue;
    const s = get(e.actor_id, e.actor_name);
    if (e.type === 'call') { s.calls++; s.contacted.add(e.order_id); }
    if (e.type === 'status' && e.status_to === 'confirmed' && !s.confirmed.has(e.order_id)) {
      s.confirmed.add(e.order_id);
      const o = orders.get(e.order_id);
      const created = o ? Date.parse(String(o.createdAt || o._created + 'Z')) : NaN, at = Date.parse(e.at + 'Z');
      if (Number.isFinite(created) && Number.isFinite(at) && at >= created) s.confirmMinutes.push((at - created) / 60000);
    }
    if (e.type === 'status' && e.status_to === 'cancelled') s.cancelled.add(e.order_id);
  }
  const pendingRows = await db.prepare(`SELECT data_json FROM orders WHERE status IN (${CONFIRMATION_STAGE.map(() => '?').join(',')})`).bind(...CONFIRMATION_STAGE).all<{ data_json: string }>();
  const pending = new Map<string, number>();
  for (const r of pendingRows.results) { try { const o = JSON.parse(r.data_json); if (o.assignedTo && !o.adminDeletedAt) pending.set(o.assignedTo, (pending.get(o.assignedTo) || 0) + 1); } catch { /* */ } }
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);
  const rows = [...stats.values()].map(s => {
    const outcome = (st: string[]) => [...s.confirmed].filter(id => st.includes(orders.get(id)?.status)).length;
    const delivered = outcome(['delivered', 'exchanged']), returned = outcome(['returned']), failed = outcome(['refused', 'delivery_failed']);
    return {
      staffId: s.staffId, name: s.name, assigned: s.assigned.size, contacted: s.contacted.size, calls: s.calls,
      confirmed: s.confirmed.size, cancelled: s.cancelled.size,
      confirmationRate: pct(s.confirmed.size, s.confirmed.size + s.cancelled.size), cancellationRate: pct(s.cancelled.size, s.confirmed.size + s.cancelled.size),
      delivered, returned, failed, deliveryRate: pct(delivered, delivered + returned + failed),
      avgConfirmMinutes: s.confirmMinutes.length ? Math.round(s.confirmMinutes.reduce((a, b) => a + b, 0) / s.confirmMinutes.length) : null,
      pending: pending.get(s.staffId) || 0,
    };
  }).sort((a, b) => b.confirmed - a.confirmed);
  return { from, to, rows };
}

/** Validation + side effects for a status change made through PUT /api/orders/:id. */
export function checkStatusChange(order: any, next: unknown, body: any): { ok: true; cancelReason?: string; note?: string } | { ok: false; error: string } {
  if (!isOrderStatus(next)) return { ok: false, error: 'Invalid order status' };
  if (next === 'cancelled' && order.status !== 'cancelled') {
    const reason = String(body?.cancelReason || '');
    if (!(CANCEL_REASONS as readonly string[]).includes(reason)) return { ok: false, error: 'cancel_reason_required' };
    return { ok: true, cancelReason: reason, note: clean(body?.note, 500) || undefined };
  }
  return { ok: true, note: clean(body?.note, 500) || undefined };
}
