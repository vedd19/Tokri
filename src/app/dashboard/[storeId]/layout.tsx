import { requireStore, can } from "@/lib/auth/access";
import { storesForUser } from "@/lib/stores";
import { DashboardShell, type NavKey } from "@/components/dashboard/Shell";

export default async function StoreLayout(props: LayoutProps<"/dashboard/[storeId]">) {
  const { storeId } = await props.params;
  const { user, store, role } = await requireStore(storeId, "orders");
  const stores = user.isPlatformAdmin ? [] : await storesForUser(user.id);
  const nav: NavKey[] = ["orders"];
  if (can(role, "analytics")) nav.unshift("overview");
  if (can(role, "menu")) nav.push("menu");
  else nav.push("availability");
  if (can(role, "tables")) nav.push("tables");
  if (can(role, "staff")) nav.push("staff");
  if (can(role, "settings")) nav.push("settings");

  return (
    <DashboardShell
      storeId={store.id}
      storeName={store.name}
      storeSlug={store.slug}
      isOpen={store.isOpen}
      suspended={store.status === "suspended"}
      canToggleOpen={can(role, "settings")}
      userName={user.name}
      role={role}
      isAdmin={user.isPlatformAdmin}
      nav={nav}
      otherStores={stores.filter((s) => s.id !== store.id).map((s) => ({ id: s.id, name: s.name }))}
    >
      {props.children}
    </DashboardShell>
  );
}
