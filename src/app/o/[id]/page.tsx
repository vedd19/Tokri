import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicOrder } from "@/lib/orders/service";
import { OrderTracker } from "@/components/customer/OrderTracker";
import { formatToken } from "@/lib/format";

export async function generateMetadata(props: PageProps<"/o/[id]">): Promise<Metadata> {
  const order = await getPublicOrder((await props.params).id);
  return { title: order ? `Order ${formatToken(order.token)}` : "Order", robots: { index: false } };
}

export default async function OrderPage(props: PageProps<"/o/[id]">) {
  const { id } = await props.params;
  const order = await getPublicOrder(id);
  if (!order) notFound();
  return <OrderTracker initial={order} vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null} />;
}
