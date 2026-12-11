import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { dbReady } from "@/db";
import { storeMembers, stores, type MemberRole, type Store } from "@/db/schema";
import { getCurrentUser, type SessionUser } from "./session";

/**
 * What each role may do inside a store.
 * owner   – everything, including settings, staff and analytics
 * manager – orders, menu, tables, analytics
 * staff   – live orders board and marking items sold out
 */
export const PERMISSIONS = {
  orders: ["owner", "manager", "staff"],
  availability: ["owner", "manager", "staff"],
  menu: ["owner", "manager"],
  tables: ["owner", "manager"],
  analytics: ["owner", "manager"],
  settings: ["owner"],
  staff: ["owner"],
} as const satisfies Record<string, readonly MemberRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: MemberRole, permission: Permission) {
  return (PERMISSIONS[permission] as readonly MemberRole[]).includes(role);
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (!user.isPlatformAdmin) notFound();
  return user;
}

export type StoreContext = { user: SessionUser; store: Store; role: MemberRole };

/** Look up the user's role in a store. Platform admins act as owners. */
export async function getStoreAccess(storeId: string, user: SessionUser): Promise<StoreContext | null> {
  if (!/^[0-9a-f-]{36}$/i.test(storeId)) return null;
  const db = await dbReady();
  const [store] = await db.select().from(stores).where(eq(stores.id, storeId)).limit(1);
  if (!store) return null;
  if (user.isPlatformAdmin) return { user, store, role: "owner" };
  const [member] = await db
    .select({ role: storeMembers.role })
    .from(storeMembers)
    .where(and(eq(storeMembers.storeId, storeId), eq(storeMembers.userId, user.id)))
    .limit(1);
  return member ? { user, store, role: member.role } : null;
}

/** For pages and server actions: redirects/404s instead of returning null. */
export async function requireStore(storeId: string, permission: Permission): Promise<StoreContext> {
  const user = await requireUser();
  const ctx = await getStoreAccess(storeId, user);
  if (!ctx) notFound();
  if (!can(ctx.role, permission)) redirect(`/dashboard/${storeId}/orders`);
  return ctx;
}

/** For route handlers: returns an error Response instead of redirecting. */
export async function storeAccessForApi(
  storeId: string,
  permission: Permission,
): Promise<StoreContext | Response> {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const ctx = await getStoreAccess(storeId, user);
  if (!ctx || !can(ctx.role, permission)) return Response.json({ error: "Not allowed." }, { status: 403 });
  return ctx;
}
