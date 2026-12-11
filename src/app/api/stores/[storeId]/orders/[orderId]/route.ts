import { after } from "next/server";
import { z } from "zod";
import { storeAccessForApi } from "@/lib/auth/access";
import { applyStaffAction, OrderError } from "@/lib/orders/service";
import { notifyOrderReady } from "@/lib/notifications";

const schema = z.object({
  action: z.enum(["mark_paid", "start", "ready", "complete", "cancel"]),
  reason: z.string().max(200).optional(),
});

/** Staff tap a button on an order card. */
export async function POST(request: Request, ctx: RouteContext<"/api/stores/[storeId]/orders/[orderId]">) {
  const { storeId, orderId } = await ctx.params;
  const access = await storeAccessForApi(storeId, "orders");
  if (access instanceof Response) return access;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid action." }, { status: 400 });

  try {
    const order = await applyStaffAction(storeId, orderId, parsed.data.action, access.user.id, parsed.data.reason);
    // Notify the customer after responding, so the kitchen tablet never waits on it.
    if (parsed.data.action === "ready") after(() => notifyOrderReady(order.id).catch((e) => console.error("[notify]", e)));
    return Response.json({ ok: true, status: order.status, paymentStatus: order.paymentStatus });
  } catch (err) {
    if (err instanceof OrderError) return Response.json({ error: err.message }, { status: err.status });
    console.error("[order] action failed", err);
    return Response.json({ error: "Couldn't update the order. Please try again." }, { status: 500 });
  }
}
