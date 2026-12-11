import type { Metadata } from "next";
import { requireStore } from "@/lib/auth/access";
import { listBoardOrders } from "@/lib/orders/service";
import { OrdersBoard } from "@/components/dashboard/OrdersBoard";

export const metadata: Metadata = { title: "Live orders" };

export default async function OrdersPage(props: PageProps<"/dashboard/[storeId]/orders">) {
  const { storeId } = await props.params;
  const { store } = await requireStore(storeId, "orders");
  const initial = await listBoardOrders(store.id);
  return <OrdersBoard storeId={store.id} timezone={store.timezone} initial={initial} />;
}
