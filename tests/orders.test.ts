/**
 * Order engine tests. Run with: npm test
 * Uses a throwaway in-memory database, so your demo data is never touched.
 */
process.env.PGLITE_DIR = "memory://";
delete process.env.DATABASE_URL;

import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { and, eq } from "drizzle-orm";
import type { DB } from "../src/db";
import type { OptionGroup } from "../src/db/schema";

const sizeGroup: OptionGroup = {
  id: "size",
  name: "Size",
  min: 1,
  max: 1,
  options: [
    { id: "regular", name: "Regular", price: 0 },
    { id: "large", name: "Large", price: 4000 },
  ],
};

describe("pricing", async () => {
  const { priceLine, computeTotals } = await import("../src/lib/orders/pricing");
  const item = { name: "Latte", price: 16000, optionGroups: [sizeGroup] };

  test("requires a choice in a required group", () => {
    assert.deepEqual(priceLine(item, []), { error: "Please choose size for Latte." });
  });
  test("adds option prices", () => {
    const r = priceLine(item, ["large"]);
    assert.ok(!("error" in r));
    assert.equal(r.unitPrice, 20000);
  });
  test("rejects unknown and duplicate options", () => {
    assert.ok("error" in priceLine(item, ["xl"]));
    assert.ok("error" in priceLine(item, ["large", "large"]));
    assert.ok("error" in priceLine(item, ["large", "regular"]));
  });
  test("GST inclusive vs added on top", () => {
    assert.deepEqual(computeTotals(10500, 500, true), { subtotal: 10500, tax: 500, total: 10500 });
    assert.deepEqual(computeTotals(10000, 500, false), { subtotal: 10000, tax: 500, total: 10500 });
  });
});

describe("order lifecycle", () => {
  let db: DB;
  let storeId: string;
  let latteId: string;
  let soldOutId: string;
  let ownerId: string;
  let svc: typeof import("../src/lib/orders/service");
  let schema: typeof import("../src/db/schema");

  before(async () => {
    const mod = await import("../src/db");
    svc = await import("../src/lib/orders/service");
    schema = await import("../src/db/schema");
    db = await mod.dbReady();
    const [owner] = await db
      .insert(schema.users)
      .values({ email: "o@test.local", name: "Owner", passwordHash: "x" })
      .returning();
    ownerId = owner.id;
    const [store] = await db
      .insert(schema.stores)
      .values({ name: "Test Cafe", slug: "test-cafe", acceptUpi: true, upiId: "test@upi", taxBps: 500 })
      .returning();
    storeId = store.id;
    const [latte, gone] = await db
      .insert(schema.menuItems)
      .values([
        { storeId, name: "Latte", price: 16000, optionGroups: [sizeGroup] },
        { storeId, name: "Gone", price: 5000, isAvailable: false },
      ])
      .returning();
    latteId = latte.id;
    soldOutId = gone.id;
  });

  after(async () => {
    const mod = await import("../src/db");
    await mod.closeDb();
  });

  const base = () => ({
    storeSlug: "test-cafe",
    type: "takeaway" as const,
    paymentMethod: "counter" as const,
    idempotencyKey: crypto.randomUUID(),
    items: [{ menuItemId: latteId, quantity: 2, optionIds: ["large"] }],
  });

  test("prices come from the database and tokens count up", async () => {
    const a = await svc.createOrder(base(), { onlinePaymentsReady: false });
    const b = await svc.createOrder(base(), { onlinePaymentsReady: false });
    assert.equal(a.total, 40000); // 2 × (160 + 40)
    assert.equal(a.tax, Math.round((40000 * 500) / 10500));
    assert.equal(b.token, a.token + 1);
    assert.equal(a.status, "awaiting_payment");
  });

  test("the same request twice creates one order", async () => {
    const input = base();
    const [a, b] = await Promise.all([
      svc.createOrder(input, { onlinePaymentsReady: false }),
      svc.createOrder(input, { onlinePaymentsReady: false }),
    ]);
    assert.equal(a.id, b.id);
  });

  test("sold-out items and disabled payment methods are refused", async () => {
    await assert.rejects(
      svc.createOrder({ ...base(), items: [{ menuItemId: soldOutId, quantity: 1, optionIds: [] }] }, { onlinePaymentsReady: false }),
      /sold out/,
    );
    await assert.rejects(svc.createOrder({ ...base(), paymentMethod: "online" }, { onlinePaymentsReady: false }), /isn't available/);
  });

  test("closed store refuses orders", async () => {
    await db.update(schema.stores).set({ isOpen: false }).where(eq(schema.stores.id, storeId));
    await assert.rejects(svc.createOrder(base(), { onlinePaymentsReady: false }), /not taking orders/);
    await db.update(schema.stores).set({ isOpen: true }).where(eq(schema.stores.id, storeId));
  });

  test("staff move an order through the kitchen", async () => {
    const o = await svc.createOrder(base(), { onlinePaymentsReady: false });
    await assert.rejects(svc.applyStaffAction(storeId, o.id, "start", ownerId), /already updated/);
    const paid = await svc.applyStaffAction(storeId, o.id, "mark_paid", ownerId);
    assert.equal(paid.status, "placed");
    assert.equal(paid.paymentStatus, "paid");
    assert.equal((await svc.applyStaffAction(storeId, o.id, "start", ownerId)).status, "preparing");
    assert.equal((await svc.applyStaffAction(storeId, o.id, "ready", ownerId)).status, "ready");
    assert.equal((await svc.applyStaffAction(storeId, o.id, "complete", ownerId)).status, "completed");
    await assert.rejects(svc.applyStaffAction(storeId, o.id, "cancel", ownerId), /already updated/);
  });

  test("with prep-before-payment, food can't be handed over unpaid", async () => {
    await db.update(schema.stores).set({ prepBeforePayment: true }).where(eq(schema.stores.id, storeId));
    const o = await svc.createOrder(base(), { onlinePaymentsReady: false });
    assert.equal(o.status, "placed");
    await svc.applyStaffAction(storeId, o.id, "ready", ownerId);
    await assert.rejects(svc.applyStaffAction(storeId, o.id, "complete", ownerId), /payment/);
    await svc.applyStaffAction(storeId, o.id, "mark_paid", ownerId);
    assert.equal((await svc.applyStaffAction(storeId, o.id, "complete", ownerId)).status, "completed");
    await db.update(schema.stores).set({ prepBeforePayment: false }).where(eq(schema.stores.id, storeId));
  });

  test("another store cannot touch this store's orders", async () => {
    const o = await svc.createOrder(base(), { onlinePaymentsReady: false });
    await assert.rejects(svc.applyStaffAction(crypto.randomUUID(), o.id, "mark_paid", ownerId), /not found/);
  });

  test("public order view hides the phone number", async () => {
    const o = await svc.createOrder({ ...base(), customerPhone: "+91 98765 43210" }, { onlinePaymentsReady: false });
    const [row] = await db.select().from(schema.orders).where(and(eq(schema.orders.id, o.id))).limit(1);
    assert.equal(row.customerPhone, "9876543210");
    const pub = await svc.getPublicOrder(o.id);
    assert.ok(pub && !JSON.stringify(pub).includes("9876543210"));
  });

  test("online payment confirmation moves the order to the kitchen once", async () => {
    await db.update(schema.stores).set({ acceptOnline: true }).where(eq(schema.stores.id, storeId));
    const o = await svc.createOrder({ ...base(), paymentMethod: "online" }, { onlinePaymentsReady: true });
    assert.equal(o.status, "awaiting_payment");
    const board1 = await svc.listBoardOrders(storeId);
    assert.ok(!board1.active.some((x) => x.id === o.id), "unpaid online orders stay off the board");
    const p1 = await svc.markPaidByGateway(o.id, "pay_1", "mock");
    const p2 = await svc.markPaidByGateway(o.id, "pay_1", "mock");
    assert.equal(p1.status, "placed");
    assert.equal(p2.status, "placed");
    const board2 = await svc.listBoardOrders(storeId);
    assert.ok(board2.active.some((x) => x.id === o.id));
  });

  test("analytics queries run and count orders", async () => {
    const { storeAnalytics, platformOverview, adminStoreRows } = await import("../src/lib/analytics");
    const a = await storeAnalytics(storeId, "Asia/Kolkata", "today");
    assert.equal(a.series.length, 24);
    assert.ok(a.kpi.orders >= 3);
    assert.ok(a.kpi.revenue > 0);
    const week = await storeAnalytics(storeId, "Asia/Kolkata", "7d");
    assert.equal(week.series.length, 7);
    const p = await platformOverview();
    assert.equal(p.series.length, 30);
    assert.equal(p.stats.stores, 1);
    assert.equal((await adminStoreRows()).length, 1);
  });
});
