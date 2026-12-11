import { z } from "zod";
import { getOrderWithItems } from "@/lib/orders/service";
import { savePushSubscription } from "@/lib/notifications";

const schema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});

/** Customer tapped "Notify me": store their browser's push address for this order. */
export async function POST(request: Request, ctx: RouteContext<"/api/public/orders/[id]/push">) {
  const { id } = await ctx.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid subscription." }, { status: 400 });
  const found = await getOrderWithItems(id);
  if (!found || ["completed", "cancelled"].includes(found.order.status))
    return Response.json({ error: "Order not found." }, { status: 404 });
  await savePushSubscription(id, parsed.data);
  return Response.json({ ok: true });
}
