import type { Metadata } from "next";
import { requireStore } from "@/lib/auth/access";
import { getMenuForManager } from "@/lib/menu-admin";
import { PageHeader } from "@/components/ui";
import { MenuManager } from "@/components/dashboard/MenuManager";

export const metadata: Metadata = { title: "Sold out items" };

/** Kitchen staff: mark dishes sold out / back in stock. */
export default async function AvailabilityPage(props: PageProps<"/dashboard/[storeId]/availability">) {
  const { storeId } = await props.params;
  const { store } = await requireStore(storeId, "availability");
  const menu = await getMenuForManager(store.id);
  return (
    <>
      <PageHeader title="Sold out items" description="Ran out of something? Switch it off and customers can't order it." />
      <MenuManager storeId={store.id} categories={menu.categories} items={menu.items} mode="availability" />
    </>
  );
}
