import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { dbReady } from "@/db";
import { storeMembers, users } from "@/db/schema";
import { requireStore } from "@/lib/auth/access";
import { Card, PageHeader } from "@/components/ui";
import { StaffManager } from "@/components/dashboard/StaffManager";

export const metadata: Metadata = { title: "Staff" };

export default async function StaffPage(props: PageProps<"/dashboard/[storeId]/staff">) {
  const { storeId } = await props.params;
  const { store, user } = await requireStore(storeId, "staff");
  const db = await dbReady();
  const members = await db
    .select({ id: users.id, name: users.name, email: users.email, role: storeMembers.role, lastLoginAt: users.lastLoginAt })
    .from(storeMembers)
    .innerJoin(users, eq(users.id, storeMembers.userId))
    .where(eq(storeMembers.storeId, store.id))
    .orderBy(asc(storeMembers.createdAt));
  return (
    <>
      <PageHeader title="Staff" description="Give your team their own login. Kitchen staff only see live orders and sold-out switches." />
      <StaffManager storeId={store.id} currentUserId={user.id} members={members.map((m) => ({ ...m, lastLoginAt: m.lastLoginAt?.toISOString() ?? null }))} />
      <Card className="mt-6 max-w-3xl p-5 text-sm text-ink-2">
        <p className="font-bold text-ink">What each role can do</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><strong>Owner</strong>: everything, including settings, staff and sales reports.</li>
          <li><strong>Manager</strong>: orders, menu, tables & QR codes and sales reports.</li>
          <li><strong>Staff</strong>: the live orders board and marking items sold out.</li>
        </ul>
      </Card>
    </>
  );
}
