import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStore } from "@/lib/auth/access";
import { getMenuForManager, getMenuItem } from "@/lib/menu-admin";
import { PageHeader } from "@/components/ui";
import { ItemEditor } from "@/components/dashboard/ItemEditor";

export const metadata: Metadata = { title: "Edit dish" };

export default async function EditItemPage(props: PageProps<"/dashboard/[storeId]/menu/[itemId]">) {
  const { storeId, itemId } = await props.params;
  const { store } = await requireStore(storeId, "menu");
  const [item, { categories }] = await Promise.all([getMenuItem(store.id, itemId), getMenuForManager(store.id)]);
  if (!item) notFound();
  return (
    <>
      <Link href={`/dashboard/${store.id}/menu`} className="text-sm font-semibold text-brand">
        ← Menu
      </Link>
      <PageHeader title={`Edit ${item.name}`} />
      <ItemEditor storeId={store.id} categories={categories} item={item} />
    </>
  );
}
