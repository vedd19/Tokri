import { createOrder, OrderError } from "@/lib/orders/service";
import { getPaymentProvider } from "@/lib/payments";
import { startOnlinePayment } from "@/lib/payments/start";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/** Customer places an order. Public (no login), rate-limited per device/IP. */
export async function POST(request: Request) {
  if (!rateLimit(`order:${clientIp(request.headers)}`, 12, 60_000))
    return Response.json({ error: "Too many orders in a minute. Please wait a moment." }, { status: 429 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const order = await createOrder(body as never, { onlinePaymentsReady: !!getPaymentProvider() });
    const payment =
      order.paymentMethod === "online" && order.status === "awaiting_payment" && order.paymentStatus !== "paid"
        ? await startOnlinePayment(order)
        : null;
    return Response.json({ orderId: order.id, token: order.token, payment });
  } catch (err) {
    if (err instanceof OrderError) return Response.json({ error: err.message }, { status: err.status });
    console.error("[order] create failed", err);
    return Response.json({ error: "Something went wrong placing your order. Please try again." }, { status: 500 });
  }
}
