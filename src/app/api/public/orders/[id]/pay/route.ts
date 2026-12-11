import { getOrderWithItems } from "@/lib/orders/service";
import { startOnlinePayment } from "@/lib/payments/start";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/** "Pay now" again, e.g. after closing the payment window. */
export async function POST(request: Request, ctx: RouteContext<"/api/public/orders/[id]/pay">) {
  if (!rateLimit(`pay:${clientIp(request.headers)}`, 10, 60_000))
    return Response.json({ error: "Please wait a moment and try again." }, { status: 429 });
  const { id } = await ctx.params;
  const found = await getOrderWithItems(id);
  if (!found) return Response.json({ error: "Order not found." }, { status: 404 });
  try {
    return Response.json({ payment: await startOnlinePayment(found.order) });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 409 });
  }
}
