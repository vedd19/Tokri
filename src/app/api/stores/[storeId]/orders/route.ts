import { storeAccessForApi } from "@/lib/auth/access";
import { listBoardOrders } from "@/lib/orders/service";

/** The kitchen board refreshes from here every few seconds. */
export async function GET(_req: Request, ctx: RouteContext<"/api/stores/[storeId]/orders">) {
  const { storeId } = await ctx.params;
  const access = await storeAccessForApi(storeId, "orders");
  if (access instanceof Response) return access;
  const data = await listBoardOrders(storeId);
  return Response.json({ ...data, isOpen: access.store.isOpen, serverTime: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
