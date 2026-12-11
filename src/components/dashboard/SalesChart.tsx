"use client";
import { useState } from "react";
import { ColumnChart, RankedBars } from "@/components/charts";
import { rupees } from "@/lib/format";
import { cn } from "@/components/ui";

const compact = (n: number) => new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(n);
const dayLabel = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const hourLabel = (h: string) => {
  const n = Number(h);
  return `${n % 12 === 0 ? 12 : n % 12} ${n < 12 ? "am" : "pm"}`;
};

export function SalesChart({ series, granularity, title }: { series: { label: string; orders: number; revenue: number }[]; granularity: "hour" | "day"; title: string }) {
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const data = series.map((s) => ({
    key: s.label,
    label: granularity === "hour" ? `${hourLabel(s.label)}–${hourLabel(String((Number(s.label) + 1) % 24))}` : dayLabel(s.label),
    tick: granularity === "hour" ? hourLabel(s.label).replace(" ", "") : dayLabel(s.label).split(" ")[0],
    value: s[metric],
  }));
  const total = data.reduce((a, d) => a + d.value, 0);
  const fmt = metric === "revenue" ? (v: number) => rupees(v) : (v: number) => String(v);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold">{title}</h2>
        <div role="radiogroup" aria-label="Show" className="inline-flex rounded-xl bg-muted p-1">
          {(["revenue", "orders"] as const).map((m) => (
            <button key={m} role="radio" aria-checked={metric === m} onClick={() => setMetric(m)} className={cn("min-h-9 rounded-lg px-3 text-sm font-semibold capitalize", metric === m ? "bg-surface shadow-sm" : "text-ink-2")}>
              {m === "revenue" ? "Sales (₹)" : "Orders"}
            </button>
          ))}
        </div>
      </div>
      <ColumnChart
        data={data}
        format={fmt}
        axisFormat={metric === "revenue" ? (v) => `₹${compact(v / 100)}` : (v) => compact(v)}
        title={title}
        summary={`Total ${fmt(total)} across ${data.length} ${granularity === "hour" ? "hours" : "days"}.`}
        valueName={metric === "revenue" ? "Sales" : "Orders"}
        tickEvery={granularity === "hour" ? 3 : data.length > 10 ? 5 : 1}
      />
    </div>
  );
}

export function TopItems({ items }: { items: { name: string; qty: number; revenue: number }[] }) {
  return <RankedBars rows={items.map((i) => ({ label: i.name, value: i.qty, detail: rupees(i.revenue) }))} format={(v) => `${v} sold`} />;
}

export function PaymentSplit({ rows }: { rows: { method: string; orders: number; revenue: number }[] }) {
  const total = rows.reduce((a, r) => a + r.revenue, 0) || 1;
  const names: Record<string, string> = { counter: "Cash / card at counter", upi: "UPI (direct)", online: "Online gateway" };
  return <RankedBars rows={rows.map((r) => ({ label: names[r.method] ?? r.method, value: r.revenue, detail: `${Math.round((r.revenue / total) * 100)}%` }))} format={(v) => rupees(v)} />;
}
