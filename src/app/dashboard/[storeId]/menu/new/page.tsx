import type { Metadata } from "next";
import Link from "next/link";
import { requireStore } from "@/lib/auth/access";
import { getMenuForManager } from "@/lib/menu-admin";
import { PageHeader } from "@/components/ui";
import { ItemEditor } from "@/components/dashboard/ItemEditor";

export const metadata: Metadata = { title: "Add dish" };

export default async function NewItemPage(props: PageProps<"/dashboard/[storeId]/menu/new">) {
  const { storeId } = await props.params;
  const { store } = await requireStore(storeId, "menu");
  const { categories } = await getMenuForManager(store.id);
  return (
    <>
      <Link href={`/dashboard/${store.id}/menu`} className="text-sm font-semibold text-brand">
        ← Menu
      </Link>
      <PageHeader title="Add a dish" />
      <ItemEditor storeId={store.id} categories={categories} />
    </>
  );
}
