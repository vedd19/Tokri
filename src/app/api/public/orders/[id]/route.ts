import { getPublicOrder } from "@/lib/orders/service";

/** The tracking page checks this every few seconds. */
export async function GET(_req: Request, ctx: RouteContext<"/api/public/orders/[id]">) {
  const { id } = await ctx.params;
  const order = await getPublicOrder(id);
  if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
  return Response.json(order, { headers: { "Cache-Control": "no-store" } });
}
