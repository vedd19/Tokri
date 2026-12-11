import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicMenu, getTableByCode } from "@/lib/stores";
import { MenuView } from "@/components/customer/MenuView";

export async function generateMetadata(props: PageProps<"/s/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const menu = await getPublicMenu(slug);
  return { title: menu ? `${menu.store.name}: menu` : "Menu" };
}

export default async function StoreMenuPage(props: PageProps<"/s/[slug]">) {
  const { slug } = await props.params;
  const { t } = await props.searchParams;
  const menu = await getPublicMenu(slug);
  if (!menu) notFound();

  let table: { code: string; label: string } | null = null;
  if (typeof t === "string") {
    const row = await getTableByCode(t);
    if (row && row.slug === slug && row.isActive) table = { code: row.code, label: row.label };
  }
  return <MenuView menu={menu} table={table} />;
}
