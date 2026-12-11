import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicMenu } from "@/lib/stores";
import { getPaymentProvider } from "@/lib/payments";
import { Checkout } from "@/components/customer/Checkout";

export const metadata: Metadata = { title: "Your order" };

export default async function CheckoutPage(props: PageProps<"/s/[slug]/checkout">) {
  const { slug } = await props.params;
  const menu = await getPublicMenu(slug);
  if (!menu) notFound();
  const availability = Object.fromEntries(menu.items.map((i) => [i.id, i.isAvailable]));
  return <Checkout store={menu.store} availability={availability} onlineReady={!!getPaymentProvider()} />;
}
