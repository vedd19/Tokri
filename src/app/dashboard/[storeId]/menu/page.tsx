import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { requireStore } from "@/lib/auth/access";
import { getMenuForManager } from "@/lib/menu-admin";
import { ButtonLink, PageHeader } from "@/components/ui";
import { MenuManager } from "@/components/dashboard/MenuManager";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage(props: PageProps<"/dashboard/[storeId]/menu">) {
  const { storeId } = await props.params;
  const { store } = await requireStore(storeId, "menu");
  const menu = await getMenuForManager(store.id);
  return (
    <>
      <PageHeader
        title="Menu"
        description="Add dishes, prices, photos and choices. Switch off anything that runs out; it updates for customers instantly."
        actions={
          <ButtonLink href={`/dashboard/${store.id}/menu/new`}>
            <Plus className="size-5" aria-hidden /> Add dish
          </ButtonLink>
        }
      />
      <MenuManager storeId={store.id} categories={menu.categories} items={menu.items} mode="full" />
    </>
  );
}
