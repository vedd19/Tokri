import type { Metadata } from "next";
import Link from "next/link";
import { and, count, eq, isNull } from "drizzle-orm";
import { CircleCheck, Circle, ExternalLink } from "lucide-react";
import { dbReady } from "@/db";
import { menuItems, orders } from "@/db/schema";
import { requireStore } from "@/lib/auth/access";
import { storeAnalytics, type RangeKey } from "@/lib/analytics";
import { rupees } from "@/lib/format";
import { Card, cn, PageHeader } from "@/components/ui";
import { StatTile } from "@/components/charts";
import { PaymentSplit, SalesChart, TopItems } from "@/components/dashboard/SalesChart";

export const metadata: Metadata = { title: "Overview" };

const RANGES: { key: RangeKey; label: string; prev: string }[] = [
  { key: "today", label: "Today", prev: "yesterday" },
  { key: "7d", label: "Last 7 days", prev: "previous 7 days" },
  { key: "30d", label: "Last 30 days", prev: "previous 30 days" },
];

const hourName = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;

export default async function OverviewPage(props: PageProps<"/dashboard/[storeId]">) {
  const { storeId } = await props.params;
  const sp = await props.searchParams;
  const { store } = await requireStore(storeId, "analytics");
  const range = (RANGES.find((r) => r.key === sp.range)?.key ?? "today") as RangeKey;
  const meta = RANGES.find((r) => r.key === range)!;

  const db = await dbReady();
  const [a, [items], [ordered]] = await Promise.all([
    storeAnalytics(store.id, store.timezone, range),
    db.select({ n: count() }).from(menuItems).where(and(eq(menuItems.storeId, store.id), isNull(menuItems.deletedAt))),
    db.select({ n: count() }).from(orders).where(eq(orders.storeId, store.id)),
  ]);

  const setup = [
    { done: items.n >= 3, label: "Add your menu", detail: `${items.n} dish${items.n === 1 ? "" : "es"} added`, href: `/dashboard/${store.id}/menu/new` },
    { done: store.acceptCounter || (store.acceptUpi && !!store.upiId), label: "Choose how customers pay", detail: "Counter, UPI or online", href: `/dashboard/${store.id}/settings` },
    { done: ordered.n > 0, label: "Print QR codes and place a test order", detail: "Scan one with your phone", href: `/dashboard/${store.id}/tables` },
  ];
  const showSetup = sp.welcome === "1" || setup.some((s) => !s.done);

  return (
    <>
      <PageHeader
        title={sp.welcome === "1" ? `Welcome, ${store.name}!` : "Overview"}
        description="How your cafe is doing. Numbers update with every order."
        actions={
          <a href={`/s/${store.slug}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 font-semibold hover:bg-muted">
            <ExternalLink className="size-4" aria-hidden /> Customer menu
          </a>
        }
      />

      {showSetup && (
        <Card className="mb-6 p-5">
          <h2 className="font-bold">Get ready for your first order</h2>
          <ol className="mt-3 grid gap-3 md:grid-cols-3">
            {setup.map((s, i) => (
              <li key={s.label}>
                <Link href={s.href} className={cn("flex h-full gap-3 rounded-xl border p-3 transition-colors hover:bg-muted", s.done ? "border-success/30 bg-success-soft/40" : "border-line")}>
                  {s.done ? <CircleCheck className="size-6 shrink-0 text-success" aria-label="Done" /> : <Circle className="size-6 shrink-0 text-ink-3" aria-label="To do" />}
                  <span>
                    <span className="block font-semibold">
                      {i + 1}. {s.label}
                    </span>
                    <span className="block text-sm text-ink-3">{s.detail}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {/* Range filter: one row above everything it scopes */}
      <nav aria-label="Date range" className="mb-5 flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <Link
            key={r.key}
            href={`/dashboard/${store.id}?range=${r.key}`}
            aria-current={r.key === range ? "page" : undefined}
            className={cn("inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold", r.key === range ? "bg-ink text-cream" : "bg-surface text-ink-2 ring-1 ring-line hover:bg-muted")}
          >
            {r.label}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Sales" value={rupees(a.kpi.revenue)} current={a.kpi.revenue} previous={a.kpi.prevRevenue} period={meta.prev} hint="Paid orders" />
        <StatTile label="Orders" value={String(a.kpi.orders)} current={a.kpi.orders} previous={a.kpi.prevOrders} period={meta.prev} />
        <StatTile label="Average order" value={rupees(a.kpi.avgOrderValue)} hint="Per paid order" />
        <StatTile label="Average prep time" value={a.kpi.avgPrepMinutes === null ? "–" : `${a.kpi.avgPrepMinutes} min`} hint={a.kpi.cancelled ? `${a.kpi.cancelled} cancelled` : "Order to ready"} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <SalesChart series={a.series} granularity={range === "today" ? "hour" : "day"} title={range === "today" ? "Today by hour" : `${meta.label} by day`} />
          {a.busiestHours.length > 0 && (
            <p className="mt-4 text-sm text-ink-2">
              Busiest hours: <strong className="text-ink">{a.busiestHours.map((h) => `${hourName(h.hour)}–${hourName((h.hour + 1) % 24)}`).join(", ")}</strong>. Plan staff and prep around these.
            </p>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 font-bold">Best sellers</h2>
          <TopItems items={a.topItems} />
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <h2 className="mb-4 font-bold">How customers paid</h2>
        <PaymentSplit rows={a.payments} />
      </Card>
    </>
  );
}
