import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { requireAdmin } from "@/lib/auth/access";
import { adminStoreRows, platformOverview } from "@/lib/analytics";
import { rupees, timeAgo } from "@/lib/format";
import { Badge, Card, cn, inputClass, PageHeader } from "@/components/ui";
import { StatTile } from "@/components/charts";
import { SalesChart } from "@/components/dashboard/SalesChart";

export const metadata: Metadata = { title: "Admin" };

/** No order in 3 days: worth a call to see if they need help. */
function isQuiet(lastOrderAt: string | null) {
  return !lastOrderAt || new Date(lastOrderAt).getTime() < Date.now() - 3 * 86_400_000;
}

export default async function AdminHome(props: PageProps<"/admin">) {
  await requireAdmin();
  const { q } = await props.searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 60) : "";
  const [{ stats, series }, stores] = await Promise.all([platformOverview(), adminStoreRows(search || undefined)]);

  return (
    <>
      <PageHeader title="Platform overview" description="Every cafe on Tokri, at a glance." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Cafes" value={String(stats.stores)} hint={`${stats.active} active · ${stats.suspended} paused · ${stats.new7d} new this week`} />
        <StatTile label="Cafes with orders today" value={String(stats.liveToday)} hint={`of ${stats.active} active`} />
        <StatTile label="Orders today" value={stats.ordersToday.toLocaleString("en-IN")} hint={`${stats.orders30d.toLocaleString("en-IN")} in 30 days`} />
        <StatTile label="Sales processed today" value={rupees(stats.gmvToday)} hint={`${rupees(stats.gmv30d)} in 30 days`} />
      </div>

      <Card className="mt-6 p-5">
        <SalesChart series={series} granularity="day" title="All cafes, last 30 days" />
      </Card>

      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <h2 className="font-bold">Cafes ({stores.length})</h2>
          <form className="relative w-full max-w-xs" role="search">
            <label htmlFor="q" className="sr-only">
              Search cafes
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink-3" aria-hidden />
            <input id="q" name="q" defaultValue={search} placeholder="Search name or city" className={cn(inputClass, "pl-10")} />
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-muted text-ink-2">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">Cafe</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Owner</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Status</th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">Today</th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">Orders 30d</th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">Sales 30d</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Last order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {stores.map((s) => (
                <tr key={s.id} className="hover:bg-muted/50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/stores/${s.id}`} className="font-semibold text-ink underline-offset-4 hover:text-brand hover:underline">
                      {s.name}
                    </Link>
                    <p className="text-ink-3">
                      {s.city ?? "—"} · {s.items} dishes · joined {timeAgo(s.created_at)}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-ink-2">{s.owner_email ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className="flex flex-wrap gap-1">
                      {s.status === "active" ? <Badge tone="success">Active</Badge> : <Badge tone="danger">Paused</Badge>}
                      <Badge className="capitalize">{s.plan}</Badge>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular">{s.orders_today}</td>
                  <td className="px-4 py-3 text-right tabular">{s.orders_30d.toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3 text-right tabular">{rupees(s.gmv_30d)}</td>
                  <td className={cn("px-4 py-3", isQuiet(s.last_order_at) ? "text-warn" : "text-ink-2")}>
                    {s.last_order_at ? timeAgo(s.last_order_at) : "Never"}
                  </td>
                </tr>
              ))}
              {stores.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-ink-3">
                    No cafes match “{search}”.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
