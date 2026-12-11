/**
 * Order lifecycle. Every rule about orders lives here, so the web pages, the API,
 * and any future mobile app all behave the same.
 *
 *   awaiting_payment ──(paid / staff confirms)──▶ placed ─▶ preparing ─▶ ready ─▶ completed
 *          └──────────────────────────── cancel ◀───────────────┘
 */
import { and, asc, desc, eq, gt, inArray, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { dbReady, type DB } from "@/db";
import {
  menuItems,
  orderEvents,
  orderItems,
  orders,
  stores,
  storeTables,
  tokenCounters,
  type Order,
  type OrderItem,
  type Store,
} from "@/db/schema";
import { businessDate } from "@/lib/format";
import { computeTotals, priceLine } from "./pricing";
import { ACTIVE_STATUSES, STAFF_ACTIONS, type StaffAction } from "./status";

export class OrderError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/* ---------- Placing an order ---------- */

export const createOrderSchema = z.object({
  storeSlug: z.string().min(1).max(60),
  tableCode: z.string().max(20).optional().nullable(),
  type: z.enum(["dine_in", "takeaway"]),
  paymentMethod: z.enum(["counter", "upi", "online"]),
  customerName: z.string().trim().max(40).optional().nullable(),
  customerPhone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""))
    .refine((v) => v === "" || /^[6-9]\d{9}$/.test(v), "Enter a 10-digit mobile number.")
    .optional()
    .nullable(),
  notes: z.string().trim().max(200).optional().nullable(),
  idempotencyKey: z.string().min(8).max(64),
  items: z
    .array(
      z.object({
        menuItemId: z.string().uuid(),
        quantity: z.number().int().min(1).max(50),
        optionIds: z.array(z.string().max(40)).max(20).default([]),
        note: z.string().trim().max(120).optional().nullable(),
      }),
    )
    .min(1, "Your cart is empty.")
    .max(50),
});
export type CreateOrderInput = z.input<typeof createOrderSchema>;

export function paymentMethodAvailable(store: Store, method: "counter" | "upi" | "online", onlineReady: boolean) {
  if (method === "counter") return store.acceptCounter;
  if (method === "upi") return store.acceptUpi && !!store.upiId;
  return store.acceptOnline && onlineReady;
}

export async function createOrder(raw: CreateOrderInput, opts: { onlinePaymentsReady: boolean }) {
  const parsed = createOrderSchema.safeParse(raw);
  if (!parsed.success) throw new OrderError(parsed.error.issues[0]?.message ?? "Invalid order.");
  const input = parsed.data;
  const db = await dbReady();

  const [store] = await db.select().from(stores).where(eq(stores.slug, input.storeSlug)).limit(1);
  if (!store || store.status !== "active") throw new OrderError("This cafe is not taking orders here.", 404);
  if (!store.isOpen) throw new OrderError(`${store.name} is not taking orders right now.`, 409);
  if (!paymentMethodAvailable(store, input.paymentMethod, opts.onlinePaymentsReady))
    throw new OrderError("That payment option isn't available. Please choose another.");

  // Same idempotency key = same order (protects against double taps and retries).
  const existing = await findByIdempotency(db, store.id, input.idempotencyKey);
  if (existing) return existing;

  let table: { id: string; label: string } | null = null;
  if (input.tableCode) {
    const [t] = await db
      .select({ id: storeTables.id, label: storeTables.label })
      .from(storeTables)
      .where(and(eq(storeTables.code, input.tableCode), eq(storeTables.storeId, store.id), eq(storeTables.isActive, true)))
      .limit(1);
    if (!t) throw new OrderError("This table's QR code is no longer active. Please ask the staff.");
    table = t;
  }
  const type = !store.allowTakeaway ? "dine_in" : input.type;

  // Prices always come from the database, never from the browser.
  const ids = [...new Set(input.items.map((i) => i.menuItemId))];
  const found = await db
    .select()
    .from(menuItems)
    .where(and(eq(menuItems.storeId, store.id), inArray(menuItems.id, ids), sql`${menuItems.deletedAt} is null`));
  const byId = new Map(found.map((m) => [m.id, m]));

  const lines = input.items.map((line) => {
    const item = byId.get(line.menuItemId);
    if (!item) throw new OrderError("An item in your cart was removed from the menu. Please review your cart.", 409);
    if (!item.isAvailable) throw new OrderError(`Sorry, ${item.name} just sold out. Please remove it.`, 409);
    const priced = priceLine(item, line.optionIds);
    if ("error" in priced) throw new OrderError(priced.error, 409);
    return {
      menuItemId: item.id,
      name: item.name,
      diet: item.diet,
      unitPrice: priced.unitPrice,
      quantity: line.quantity,
      options: priced.options,
      lineTotal: priced.unitPrice * line.quantity,
      note: line.note || null,
    };
  });

  const totals = computeTotals(
    lines.reduce((s, l) => s + l.lineTotal, 0),
    store.taxBps,
    store.pricesIncludeTax,
  );

  const goesToKitchen = input.paymentMethod !== "online" && store.prepBeforePayment;
  const now = new Date();
  const day = businessDate(store.timezone, now);

  try {
    return await db.transaction(async (tx) => {
      const [counter] = await tx
        .insert(tokenCounters)
        .values({ storeId: store.id, businessDate: day, lastToken: 1 })
        .onConflictDoUpdate({
          target: [tokenCounters.storeId, tokenCounters.businessDate],
          set: { lastToken: sql`${tokenCounters.lastToken} + 1` },
        })
        .returning({ token: tokenCounters.lastToken });

      const [order] = await tx
        .insert(orders)
        .values({
          storeId: store.id,
          tableId: table?.id ?? null,
          tableLabel: table?.label ?? null,
          token: counter.token,
          businessDate: day,
          type,
          status: goesToKitchen ? "placed" : "awaiting_payment",
          paymentMethod: input.paymentMethod,
          customerName: input.customerName || null,
          customerPhone: input.customerPhone || null,
          notes: input.notes || null,
          ...totals,
          idempotencyKey: input.idempotencyKey,
          queuedAt: goesToKitchen ? now : null,
        })
        .returning();

      await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: order.id })));
      await tx.insert(orderEvents).values({ orderId: order.id, type: "created", data: { total: order.total } });
      return order;
    });
  } catch (err) {
    // Two identical requests at the same instant: return the one that won.
    const again = await findByIdempotency(db, store.id, input.idempotencyKey);
    if (again) return again;
    throw err;
  }
}

async function findByIdempotency(db: DB, storeId: string, key: string) {
  const [row] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.storeId, storeId), eq(orders.idempotencyKey, key)))
    .limit(1);
  return row ?? null;
}

/* ---------- Reading orders ---------- */

export async function getOrderWithItems(orderId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
  const db = await dbReady();
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(asc(orderItems.name));
  return { order, items };
}

/** What the customer's tracking page may see. No phone numbers, no internal ids. */
export async function getPublicOrder(orderId: string) {
  const found = await getOrderWithItems(orderId);
  if (!found) return null;
  const { order, items } = found;
  const db = await dbReady();
  const [store] = await db.select().from(stores).where(eq(stores.id, order.storeId)).limit(1);

  let ahead = 0;
  if (order.status === "placed" || order.status === "preparing") {
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(orders)
      .where(
        and(
          eq(orders.storeId, order.storeId),
          inArray(orders.status, ["placed", "preparing"]),
          lt(orders.queuedAt, order.queuedAt ?? order.createdAt),
          ne(orders.id, order.id),
        ),
      );
    ahead = row?.n ?? 0;
  }

  return {
    id: order.id,
    token: order.token,
    status: order.status,
    type: order.type,
    tableLabel: order.tableLabel,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    customerName: order.customerName,
    notes: order.notes,
    subtotal: order.subtotal,
    tax: order.tax,
    total: order.total,
    createdAt: order.createdAt.toISOString(),
    readyAt: order.readyAt?.toISOString() ?? null,
    ahead,
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      diet: i.diet,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
      options: i.options.map((o) => o.optionName),
      note: i.note,
    })),
    store: {
      name: store.name,
      slug: store.slug,
      upiId: store.acceptUpi ? store.upiId : null,
      upiName: store.upiName || store.name,
      avgPrepMinutes: store.avgPrepMinutes,
      pricesIncludeTax: store.pricesIncludeTax,
      taxBps: store.taxBps,
      timezone: store.timezone,
    },
  };
}
export type PublicOrder = NonNullable<Awaited<ReturnType<typeof getPublicOrder>>>;

export type BoardOrder = Omit<Order, "createdAt" | "paidAt" | "queuedAt" | "preparingAt" | "readyAt" | "completedAt" | "cancelledAt"> & {
  createdAt: string;
  queuedAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  items: Pick<OrderItem, "id" | "name" | "quantity" | "options" | "note" | "diet">[];
};

/** Everything the kitchen board needs: open orders + the last few closed ones. */
export async function listBoardOrders(storeId: string): Promise<{ active: BoardOrder[]; recent: BoardOrder[] }> {
  const db = await dbReady();
  const active = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.storeId, storeId),
        inArray(orders.status, ACTIVE_STATUSES),
        // Unpaid online checkouts stay hidden until the payment succeeds.
        or(ne(orders.status, "awaiting_payment"), ne(orders.paymentMethod, "online")),
      ),
    )
    .orderBy(asc(orders.createdAt))
    .limit(200);
  const recent = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.storeId, storeId),
        inArray(orders.status, ["completed", "cancelled"]),
        gt(orders.createdAt, new Date(Date.now() - 12 * 3_600_000)),
      ),
    )
    .orderBy(desc(orders.createdAt))
    .limit(30);

  const all = [...active, ...recent];
  const items = all.length
    ? await db
        .select({
          id: orderItems.id,
          orderId: orderItems.orderId,
          name: orderItems.name,
          quantity: orderItems.quantity,
          options: orderItems.options,
          note: orderItems.note,
          diet: orderItems.diet,
        })
        .from(orderItems)
        .where(inArray(orderItems.orderId, all.map((o) => o.id)))
    : [];
  const grouped = new Map<string, BoardOrder["items"]>();
  for (const { orderId, ...rest } of items) {
    const list = grouped.get(orderId) ?? [];
    list.push(rest);
    grouped.set(orderId, list);
  }
  const toBoard = (o: Order): BoardOrder => ({
    ...o,
    createdAt: o.createdAt.toISOString(),
    queuedAt: o.queuedAt?.toISOString() ?? null,
    readyAt: o.readyAt?.toISOString() ?? null,
    completedAt: o.completedAt?.toISOString() ?? null,
    items: grouped.get(o.id) ?? [],
  });
  return { active: active.map(toBoard), recent: recent.map(toBoard) };
}

/* ---------- Changing orders ---------- */

/** A staff member acts on an order. Returns the updated order. */
export async function applyStaffAction(
  storeId: string,
  orderId: string,
  action: StaffAction,
  actorUserId: string,
  reason?: string,
): Promise<Order> {
  const db = await dbReady();
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
    .limit(1);
  if (!order) throw new OrderError("Order not found.", 404);
  const now = new Date();

  let patch: Partial<Order>;
  if (action === "mark_paid") {
    if (order.paymentStatus === "paid") return order;
    if (order.status === "cancelled") throw new OrderError("This order was cancelled.", 409);
    patch = {
      paymentStatus: "paid",
      paidAt: now,
      ...(order.status === "awaiting_payment" ? { status: "placed" as const, queuedAt: now } : {}),
    };
  } else {
    const rule = STAFF_ACTIONS[action];
    if (!rule) throw new OrderError("Unknown action.");
    if (!(rule.from as readonly string[]).includes(order.status))
      throw new OrderError("This order was already updated. The board will refresh.", 409);
    if (action === "complete" && order.paymentStatus !== "paid")
      throw new OrderError("Mark the payment as received before handing over.", 409);
    patch = { status: rule.to };
    if (action === "start") patch.preparingAt = now;
    if (action === "ready") patch.readyAt = now;
    if (action === "complete") patch.completedAt = now;
    if (action === "cancel") {
      patch.cancelledAt = now;
      patch.cancelReason = reason?.slice(0, 200) || null;
    }
  }

  // Only update if nobody else changed it in the meantime (two tablets, one order).
  const [updated] = await db
    .update(orders)
    .set(patch)
    .where(and(eq(orders.id, order.id), eq(orders.status, order.status)))
    .returning();
  if (!updated) throw new OrderError("This order was already updated. The board will refresh.", 409);
  await db.insert(orderEvents).values({ orderId: order.id, type: action, actorUserId, data: reason ? { reason } : null });
  return updated;
}

/** A payment gateway confirmed the money arrived. Safe to call more than once. */
export async function markPaidByGateway(orderId: string, paymentRef: string, provider: string) {
  const db = await dbReady();
  const now = new Date();
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) throw new OrderError("Order not found.", 404);
  if (order.paymentStatus === "paid") return order;
  const [updated] = await db
    .update(orders)
    .set({
      paymentStatus: "paid",
      paidAt: now,
      paymentRef,
      ...(order.status === "awaiting_payment" ? { status: "placed" as const, queuedAt: now } : {}),
    })
    .where(and(eq(orders.id, orderId), ne(orders.paymentStatus, "paid")))
    .returning();
  await db.insert(orderEvents).values({ orderId, type: "paid_online", data: { provider, paymentRef } });
  return updated ?? order;
}
