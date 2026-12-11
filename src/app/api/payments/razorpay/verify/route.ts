import { and, eq } from "drizzle-orm";
import { dbReady } from "@/db";
import { orders } from "@/db/schema";
import { verifyRazorpayPayment } from "@/lib/payments";
import { markPaidByGateway } from "@/lib/orders/service";

/** Razorpay checkout success: check the signature, then mark the order paid. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    orderId?: string;
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  };
  const { orderId, razorpay_order_id: gw, razorpay_payment_id: pay, razorpay_signature: sig } = body;
  if (!orderId || !gw || !pay || !sig || !verifyRazorpayPayment(gw, pay, sig))
    return Response.json({ error: "Payment could not be verified." }, { status: 400 });

  const db = await dbReady();
  const [order] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.gatewayOrderId, gw)))
    .limit(1);
  if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
  await markPaidByGateway(order.id, pay, "razorpay");
  return Response.json({ ok: true });
}
