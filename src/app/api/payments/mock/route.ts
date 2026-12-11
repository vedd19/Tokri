import { getPaymentProvider } from "@/lib/payments";
import { getOrderWithItems, markPaidByGateway } from "@/lib/orders/service";

/** Test gateway "success" callback. Disabled unless PAYMENT_PROVIDER=mock. */
export async function POST(request: Request) {
  if (getPaymentProvider()?.id !== "mock") return Response.json({ error: "Not available." }, { status: 404 });
  const { orderId } = (await request.json().catch(() => ({}))) as { orderId?: string };
  const found = orderId ? await getOrderWithItems(orderId) : null;
  if (!found || found.order.paymentMethod !== "online") return Response.json({ error: "Order not found." }, { status: 404 });
  await markPaidByGateway(found.order.id, `mock_pay_${Date.now()}`, "mock");
  return Response.json({ ok: true });
}
