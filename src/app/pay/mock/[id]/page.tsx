import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicOrder } from "@/lib/orders/service";
import { getPaymentProvider } from "@/lib/payments";
import { MockCheckout } from "./MockCheckout";

export const metadata: Metadata = { title: "Test payment", robots: { index: false } };

/** Stand-in for a real payment gateway, for demos. Only exists when PAYMENT_PROVIDER=mock. */
export default async function MockPayPage(props: PageProps<"/pay/mock/[id]">) {
  if (getPaymentProvider()?.id !== "mock") notFound();
  const order = await getPublicOrder((await props.params).id);
  if (!order) notFound();
  return <MockCheckout orderId={order.id} storeName={order.store.name} total={order.total} token={order.token} />;
}
