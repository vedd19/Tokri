import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { ExternalLink, LayoutDashboard } from "lucide-react";
import { dbReady } from "@/db";
import { orders, storeMembers, stores, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/access";
import { storeAnalytics } from "@/lib/analytics";
import { STATUS_LABEL } from "@/lib/orders/status";
import { clockTime, formatToken, maskPhone, rupees, shortDate, timeAgo } from "@/lib/format";
import { Badge, Button, ButtonLink, Card, PageHeader } from "@/components/ui";
import { StatTile } from "@/components/charts";
import { setStorePlan, setStoreStatus } from "../../actions";

export const metadata: Metadata = { title: "Cafe · Admin" };

export default async function AdminStorePage(props: PageProps<"/admin/stores/[id]">) {
  await requireAdmin();
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await dbReady();
  const [store] = await db.select().from(stores).where(eq(stores.id, id)).limit(1);
  if (!store) notFound();

  const [a, members, recent] = await Promise.all([
    storeAnalytics(store.id, store.timezone, "30d"),
    db
      .select({ name: users.name, email: users.email, role: storeMembers.role, lastLoginAt: users.lastLoginAt })
      .from(storeMembers)
      .innerJoin(users, eq(users.id, storeMembers.userId))
      .where(eq(storeMembers.storeId, store.id))
      .orderBy(asc(storeMembers.createdAt)),
    db.select().from(orders).where(eq(orders.storeId, store.id)).orderBy(desc(orders.createdAt)).limit(15),
  ]);

  const suspend = setStoreStatus.bind(null, store.id, store.status === "active" ? "suspended" : "active");
  const changePlan = setStorePlan.bind(null, store.id);

  return (
    <>
      <Link href="/admin" className="text-sm font-semibold text-brand">
        ← All cafes
      </Link>
      <PageHeader
        title={store.name}
        description={[store.address, store.city].filter(Boolean).join(", ") || "No address yet"}
        actions={
          <>
            <ButtonLink href={`/dashboard/${store.id}`} variant="secondary">
              <LayoutDashboard className="size-5" aria-hidden /> Open their dashboard
            </ButtonLink>
            <a href={`/s/${store.slug}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 font-semibold text-ink-2 hover:bg-muted">
              <ExternalLink className="size-4" aria-hidden /> Menu
            </a>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Sales, 30 days" value={rupees(a.kpi.revenue)} current={a.kpi.revenue} previous={a.kpi.prevRevenue} period="previous 30 days" />
        <StatTile label="Orders, 30 days" value={String(a.kpi.orders)} current={a.kpi.orders} previous={a.kpi.prevOrders} period="previous 30 days" />
        <StatTile label="Average order" value={rupees(a.kpi.avgOrderValue)} />
        <StatTile label="Average prep time" value={a.kpi.avgPrepMinutes === null ? "–" : `${a.kpi.avgPrepMinutes} min`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-5">
          <h2 className="font-bold">Account</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-ink-3">Status</dt>
              <dd>{store.status === "active" ? <Badge tone="success">Active</Badge> : <Badge tone="danger">Paused</Badge>}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-3">Taking orders now</dt>
              <dd>{store.isOpen ? "Yes" : "No"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-3">Joined</dt>
              <dd>{shortDate(store.createdAt)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-3">Payments</dt>
              <dd className="text-right">{[store.acceptCounter && "Counter", store.acceptUpi && "UPI", store.acceptOnline && "Online"].filter(Boolean).join(", ")}</dd>
            </div>
          </dl>
          <form action={changePlan} className="flex items-end gap-2">
            <label className="flex-1 text-sm font-semibold">
              Plan
              <select name="plan" defaultValue={store.plan} className="mt-1 block min-h-11 w-full rounded-xl border border-line-strong bg-surface px-3 capitalize">
                {["trial", "starter", "growth", "pro"].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" variant="secondary">
              Save
            </Button>
          </form>
          <form action={suspend}>
            <Button type="submit" variant={store.status === "active" ? "danger" : "success"} block>
              {store.status === "active" ? "Pause this cafe (stop orders)" : "Re-activate this cafe"}
            </Button>
          </form>
        </Card>

        <Card className="p-5">
          <h2 className="font-bold">Team</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {members.map((m) => (
              <li key={m.email}>
                <p className="font-semibold">
                  {m.name} <Badge className="ml-1 capitalize">{m.role}</Badge>
                </p>
                <p className="text-ink-3">
                  {m.email} · {m.lastLoginAt ? `seen ${timeAgo(m.lastLoginAt)}` : "never signed in"}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="font-bold">Best sellers, 30 days</h2>
          <ol className="mt-3 space-y-1.5 text-sm">
            {a.topItems.slice(0, 6).map((i, n) => (
              <li key={i.name} className="flex justify-between gap-2">
                <span>
                  {n + 1}. {i.name}
                </span>
                <span className="text-ink-2 tabular">{i.qty} sold</span>
              </li>
            ))}
            {a.topItems.length === 0 && <li className="text-ink-3">No orders yet.</li>}
          </ol>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <h2 className="border-b border-line p-4 font-bold">Latest orders</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-muted text-ink-2">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">Token</th>
                <th scope="col" className="px-4 py-2 font-semibold">When</th>
                <th scope="col" className="px-4 py-2 font-semibold">Status</th>
                <th scope="col" className="px-4 py-2 font-semibold">Payment</th>
                <th scope="col" className="px-4 py-2 font-semibold">Customer</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {recent.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-2 font-semibold tabular">{formatToken(o.token)}</td>
                  <td className="px-4 py-2 text-ink-2">
                    {shortDate(o.createdAt, store.timezone)}, {clockTime(o.createdAt, store.timezone)}
                  </td>
                  <td className="px-4 py-2">{STATUS_LABEL[o.status]}</td>
                  <td className="px-4 py-2 capitalize">
                    {o.paymentMethod} · {o.paymentStatus}
                  </td>
                  <td className="px-4 py-2 text-ink-2">{[o.customerName, maskPhone(o.customerPhone)].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="px-4 py-2 text-right tabular">{rupees(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
