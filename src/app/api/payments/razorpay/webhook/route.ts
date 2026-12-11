import { eq } from "drizzle-orm";
import { dbReady } from "@/db";
import { orders } from "@/db/schema";
import { verifyRazorpayWebhook } from "@/lib/payments";
import { markPaidByGateway } from "@/lib/orders/service";

/**
 * Razorpay → us, server to server. Catches payments even if the customer closed
 * their browser before returning. Set the URL in Razorpay dashboard → Webhooks,
 * events: order.paid, payment.captured.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyRazorpayWebhook(raw, request.headers.get("x-razorpay-signature") ?? ""))
    return Response.json({ error: "Bad signature" }, { status: 400 });

  const event = JSON.parse(raw) as {
    event: string;
    payload: { payment?: { entity: { id: string; order_id: string } }; order?: { entity: { id: string } } };
  };
  if (event.event !== "order.paid" && event.event !== "payment.captured") return Response.json({ ok: true });

  const gatewayOrderId = event.payload.order?.entity.id ?? event.payload.payment?.entity.order_id;
  const paymentId = event.payload.payment?.entity.id ?? "webhook";
  if (!gatewayOrderId) return Response.json({ ok: true });

  const db = await dbReady();
  const [order] = await db.select({ id: orders.id }).from(orders).where(eq(orders.gatewayOrderId, gatewayOrderId)).limit(1);
  if (order) await markPaidByGateway(order.id, paymentId, "razorpay");
  return Response.json({ ok: true });
}
