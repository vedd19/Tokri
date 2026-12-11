import { eq } from "drizzle-orm";
import { dbReady } from "@/db";
import { orders, stores, type Order } from "@/db/schema";
import { getPaymentProvider, type PaymentStart } from "./index";

/** Begin (or restart) online payment for an order that is waiting to be paid. */
export async function startOnlinePayment(order: Order): Promise<PaymentStart> {
  const provider = getPaymentProvider();
  if (!provider) throw new Error("Online payment is not set up.");
  if (order.paymentMethod !== "online" || order.paymentStatus === "paid" || order.status !== "awaiting_payment")
    throw new Error("This order doesn't need an online payment.");
  const db = await dbReady();
  const [store] = await db.select().from(stores).where(eq(stores.id, order.storeId)).limit(1);
  const { gatewayOrderId, start } = await provider.start(order, store);
  await db.update(orders).set({ gatewayOrderId }).where(eq(orders.id, order.id));
  return start;
}
