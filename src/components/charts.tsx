"use client";
/**
 * Lightweight, dependency-free charts (HTML + CSS, so they stay sharp and
 * responsive). Follows the dataviz rules: one series = one hue (brand orange,
 * validated), columns ≤ 24px with 4px rounded tops and a square baseline,
 * hairline recessive gridlines, the peak directly labelled, a tooltip on hover
 * AND keyboard focus, and a table view so no value is hover-only.
 */
import { useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/components/ui";

function niceStep(max: number, ticks = 4) {
  if (max <= 0) return 1;
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
}

export type ColumnDatum = { key: string; label: string; tick: string; value: number };

export function ColumnChart({
  data,
  format,
  axisFormat,
  title,
  summary,
  valueName,
  tickEvery,
}: {
  data: ColumnDatum[];
  format: (v: number) => string;
  axisFormat: (v: number) => string;
  title: string;
  summary: string;
  valueName: string;
  tickEvery: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const step = niceStep(max);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const peak = data.findIndex((d) => d.value === max && max > 0);
  const empty = max === 0;

  return (
    <figure>
      <figcaption className="sr-only">
        {title}. {summary}
      </figcaption>
      <div className="relative flex h-56 gap-2" aria-hidden={empty}>
        {/* Y axis */}
        <div className="relative w-12 shrink-0 text-right text-xs text-ink-3 tabular">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
              {axisFormat(t)}
            </span>
          ))}
        </div>
        {/* Plot */}
        <div className="relative flex-1">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 h-px bg-line" style={{ bottom: `${(t / top) * 100}%` }} />
          ))}
          {empty && <p className="absolute inset-0 flex items-center justify-center text-sm text-ink-3">No orders in this period yet</p>}
          <div className="absolute inset-0 flex items-end gap-0.5">
            {data.map((d, i) => {
              const h = (d.value / top) * 100;
              const active = hover === i;
              return (
                <button
                  key={d.key}
                  type="button"
                  className="group relative flex h-full min-w-0 flex-1 cursor-default items-end justify-center focus-visible:outline-none"
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  aria-label={`${d.label}: ${format(d.value)} ${valueName}`}
                >
                  <span
                    className={cn("block w-full max-w-6 rounded-t-[4px] transition-[filter]", active ? "brightness-110" : "", d.value > 0 ? "bg-brand" : "")}
                    style={{ height: d.value > 0 ? `max(${h}%, 2px)` : 0 }}
                  />
                  {i === peak && !active && (
                    <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-full pb-1 text-xs font-semibold whitespace-nowrap text-ink tabular" style={{ bottom: `${h}%` }}>
                      {format(d.value)}
                    </span>
                  )}
                  {active && (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute z-10 -translate-y-full rounded-lg bg-ink px-2.5 py-1.5 text-left whitespace-nowrap shadow-lg"
                      style={{ bottom: `calc(${h}% + 6px)`, left: i > data.length / 2 ? "auto" : "50%", right: i > data.length / 2 ? "50%" : "auto" }}
                    >
                      <span className="block text-sm font-bold text-cream tabular">{format(d.value)}</span>
                      <span className="block text-xs text-cream/75">
                        {valueName} · {d.label}
                      </span>
                    </span>
                  )}
                  {active && <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-ink/10" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {/* X axis */}
      <div className="mt-2 flex gap-2 pl-14 text-xs text-ink-3">
        <div className="flex flex-1 gap-0.5">
          {data.map((d, i) => (
            <span key={d.key} className="min-w-0 flex-1 text-center whitespace-nowrap">
              {i % tickEvery === 0 ? d.tick : ""}
            </span>
          ))}
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-9 items-center font-semibold text-ink-2">View as table</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-line">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-muted text-ink-2">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Period
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  {valueName}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((d) => (
                <tr key={d.key}>
                  <td className="px-3 py-1.5">{d.label}</td>
                  <td className="px-3 py-1.5 text-right tabular">{format(d.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** Ranked list with a thin magnitude bar under each row (single hue). */
export function RankedBars({ rows, format }: { rows: { label: string; value: number; detail?: string }[]; format: (v: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-6 text-center text-sm text-ink-3">No data for this period yet.</p>;
  return (
    <ol className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate">
              <span className="mr-2 text-ink-3 tabular">{i + 1}.</span>
              <span className="font-semibold">{r.label}</span>
            </span>
            <span className="shrink-0 text-ink-2 tabular">
              <span className="font-semibold text-ink">{format(r.value)}</span>
              {r.detail && <span className="text-ink-3"> · {r.detail}</span>}
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-brand-soft" aria-hidden>
            <div className="h-2 rounded-full bg-brand" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Stat tile: label · value · signed delta vs a named period (icon + words, not colour alone). */
export function StatTile({ label, value, current, previous, period, upIsGood = true, hint }: { label: string; value: string; current?: number; previous?: number; period?: string; upIsGood?: boolean; hint?: string }) {
  let delta: { text: string; good: boolean; up: boolean } | null = null;
  if (current !== undefined && previous !== undefined && previous > 0) {
    const pct = Math.round(((current - previous) / previous) * 100);
    const up = pct >= 0;
    delta = { text: `${up ? "+" : "−"}${Math.abs(pct)}% vs ${period}`, up, good: up === upIsGood };
  }
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <p className="text-sm font-semibold text-ink-2">{label}</p>
      <p className="mt-1 text-3xl font-bold text-ink">{value}</p>
      {delta ? (
        <p className={cn("mt-1 flex items-center gap-1 text-sm font-semibold", delta.good ? "text-success" : "text-danger")}>
          {delta.up ? <TrendingUp className="size-4" aria-hidden /> : <TrendingDown className="size-4" aria-hidden />}
          {delta.text}
        </p>
      ) : (
        <p className="mt-1 text-sm text-ink-3">{hint ?? " "}</p>
      )}
    </div>
  );
}
