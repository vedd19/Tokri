"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Banknote, BellRing, ChefHat, CircleCheck, Clock, CreditCard, HandPlatter, Smartphone, Volume2, VolumeX, WifiOff } from "lucide-react";
import type { BoardOrder } from "@/lib/orders/service";
import type { StaffAction } from "@/lib/orders/status";
import { clockTime, formatToken, rupees } from "@/lib/format";
import { Badge, Button, cn, DietMark, Spinner } from "@/components/ui";
import { Sheet } from "@/components/Sheet";
import { chime, unlockSound } from "@/components/sound";

type Column = { key: string; title: string; hint: string; match: (o: BoardOrder) => boolean; tone: string };
const COLUMNS: Column[] = [
  { key: "pay", title: "Confirm payment", hint: "Cash or UPI not yet received", match: (o) => o.status === "awaiting_payment", tone: "border-t-warn" },
  { key: "new", title: "New", hint: "Paid and waiting for the kitchen", match: (o) => o.status === "placed", tone: "border-t-brand" },
  { key: "prep", title: "Preparing", hint: "In the kitchen", match: (o) => o.status === "preparing", tone: "border-t-info" },
  { key: "ready", title: "Ready for pickup", hint: "Customer has been notified", match: (o) => o.status === "ready", tone: "border-t-success" },
];
const CANCEL_REASONS = ["Customer left", "Item not available", "Duplicate order", "Payment not received", "Other"];

export function OrdersBoard({ storeId, timezone, initial }: { storeId: string; timezone: string; initial: { active: BoardOrder[]; recent: BoardOrder[] } }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [offline, setOffline] = useState(false);
  const [sound, setSound] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("new");
  const [cancelling, setCancelling] = useState<BoardOrder | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(() => Date.now());
  const known = useRef(new Set(initial.active.map((o) => o.id)));
  const soundOn = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/stores/${storeId}/orders`, { cache: "no-store" });
      if (res.status === 401) return router.push("/login");
      if (!res.ok) throw new Error();
      const next = (await res.json()) as typeof initial;
      const arrived = next.active.filter((o) => !known.current.has(o.id));
      if (arrived.length) {
        arrived.forEach((o) => known.current.add(o.id));
        setFresh(new Set(arrived.map((o) => o.id)));
        if (soundOn.current) chime(2);
      }
      setData(next);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [storeId, router]);

  useEffect(() => {
    const poll = setInterval(load, 3000);
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [load]);

  // Show the waiting count in the browser tab title.
  useEffect(() => {
    const waiting = data.active.filter((o) => o.status === "placed" || o.status === "awaiting_payment").length;
    document.title = waiting ? `(${waiting}) Live orders · Tokri` : "Live orders · Tokri";
  }, [data]);

  async function act(order: BoardOrder, action: StaffAction, reason?: string) {
    setBusy(`${order.id}:${action}`);
    setError(null);
    try {
      const res = await fetch(`/api/stores/${storeId}/orders/${order.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const body = await res.json();
      if (!res.ok) setError(`${formatToken(order.token)}: ${body.error}`);
      await load();
    } catch {
      setError("No connection. Please check the internet and try again.");
    } finally {
      setBusy(null);
    }
  }

  const columns = COLUMNS.map((c) => ({ ...c, orders: data.active.filter(c.match) }));
  const counts = Object.fromEntries(columns.map((c) => [c.key, c.orders.length]));

  return (
    <div>
      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto font-display text-2xl font-bold sm:text-3xl">Live orders</h1>
        {offline && (
          <Badge tone="danger" className="py-1">
            <WifiOff className="size-3.5" aria-hidden /> Reconnecting…
          </Badge>
        )}
        <Button
          variant={sound ? "secondary" : "primary"}
          onClick={() => {
            const next = !sound && unlockSound();
            if (next) chime(1);
            soundOn.current = next;
            setSound(next);
          }}
          aria-pressed={sound}
        >
          {sound ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}
          {sound ? "Sound on" : "Turn on order sound"}
        </Button>
      </div>
      {!sound && <p className="mb-4 text-sm text-ink-3">Tap “Turn on order sound” once so this screen can ring when a new order comes in. Keep this page open on the counter tablet.</p>}
      {error && (
        <p role="alert" className="mb-4 rounded-xl bg-danger-soft px-4 py-3 font-semibold text-danger">
          {error}
        </p>
      )}

      {/* Phone: tabs */}
      <div role="tablist" aria-label="Order stages" className="no-scrollbar mb-4 flex gap-2 overflow-x-auto lg:hidden">
        {columns.map((c) => (
          <button
            key={c.key}
            role="tab"
            aria-selected={tab === c.key}
            onClick={() => setTab(c.key)}
            className={cn("inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 font-semibold", tab === c.key ? "bg-ink text-cream" : "bg-surface text-ink-2 ring-1 ring-line")}
          >
            {c.title}
            <span className={cn("rounded-full px-2 text-sm tabular", tab === c.key ? "bg-white/20" : "bg-muted")}>{counts[c.key]}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        {columns.map((c) => (
          <section key={c.key} aria-labelledby={`col-${c.key}`} className={cn("rounded-2xl border-t-4 bg-muted/60 p-3", c.tone, tab !== c.key && "hidden lg:block")}>
            <header className="mb-3 px-1">
              <h2 id={`col-${c.key}`} className="flex items-center justify-between font-bold">
                {c.title} <span className="rounded-full bg-surface px-2.5 text-sm tabular ring-1 ring-line">{c.orders.length}</span>
              </h2>
              <p className="text-xs text-ink-3">{c.hint}</p>
            </header>
            <div className="space-y-3">
              {c.orders.length === 0 && <p className="rounded-xl border border-dashed border-line-strong px-3 py-8 text-center text-sm text-ink-3">Nothing here</p>}
              {c.orders.map((o) => (
                <OrderCard key={o.id} order={o} now={now} timezone={timezone} fresh={fresh.has(o.id)} busy={busy} onAct={act} onCancel={() => setCancelling(o)} />
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Recently finished */}
      <details className="mt-8 rounded-2xl border border-line bg-surface">
        <summary className="flex min-h-12 items-center px-4 font-semibold">Finished in the last 12 hours ({data.recent.length})</summary>
        <ul className="divide-y divide-line border-t border-line">
          {data.recent.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
              <span className="w-14 font-bold tabular">{formatToken(o.token)}</span>
              <span className="text-ink-3 tabular">{clockTime(o.createdAt, timezone)}</span>
              <span className="min-w-0 flex-1 truncate">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</span>
              <span className="tabular">{rupees(o.total)}</span>
              {o.status === "cancelled" ? <Badge tone="danger">Cancelled</Badge> : <Badge tone="success">Done</Badge>}
            </li>
          ))}
          {data.recent.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-3">No finished orders yet.</li>}
        </ul>
      </details>

      <Sheet open={!!cancelling} onClose={() => setCancelling(null)} title={cancelling ? `Cancel order ${formatToken(cancelling.token)}?` : ""}>
        <p className="text-ink-2">The customer will see that the order was cancelled. {cancelling?.paymentStatus === "paid" && <strong>It was paid: remember to refund {rupees(cancelling.total)}.</strong>}</p>
        <p className="mt-4 mb-2 font-semibold">Why?</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {CANCEL_REASONS.map((r) => (
            <Button
              key={r}
              variant="danger"
              onClick={() => {
                const o = cancelling!;
                setCancelling(null);
                void act(o, "cancel", r);
              }}
            >
              {r}
            </Button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

function PaymentBadge({ o }: { o: BoardOrder }) {
  if (o.paymentStatus === "paid")
    return (
      <Badge tone="success">
        <CircleCheck className="size-3.5" aria-hidden /> Paid{o.paymentMethod === "online" ? " online" : o.paymentMethod === "upi" ? " · UPI" : " · cash"}
      </Badge>
    );
  if (o.paymentMethod === "upi")
    return (
      <Badge tone="warn">
        <Smartphone className="size-3.5" aria-hidden /> Check UPI: {rupees(o.total)}
      </Badge>
    );
  if (o.paymentMethod === "online")
    return (
      <Badge tone="warn">
        <CreditCard className="size-3.5" aria-hidden /> Payment pending
      </Badge>
    );
  return (
    <Badge tone="warn">
      <Banknote className="size-3.5" aria-hidden /> Collect {rupees(o.total)}
    </Badge>
  );
}

function OrderCard({
  order: o,
  now,
  timezone,
  fresh,
  busy,
  onAct,
  onCancel,
}: {
  order: BoardOrder;
  now: number;
  timezone: string;
  fresh: boolean;
  busy: string | null;
  onAct: (o: BoardOrder, a: StaffAction) => void;
  onCancel: () => void;
}) {
  const since = o.status === "ready" ? o.readyAt ?? o.createdAt : o.queuedAt ?? o.createdAt;
  const mins = Math.max(0, Math.floor((now - new Date(since).getTime()) / 60000));
  const late = o.status !== "ready" && mins >= 15;
  const unpaid = o.paymentStatus !== "paid";
  const isBusy = (a: string) => busy === `${o.id}:${a}`;
  const anyBusy = busy?.startsWith(o.id) ?? false;

  const btn = (action: StaffAction, label: string, variant: "primary" | "success" | "info" | "dark" | "secondary", Icon: typeof ChefHat) => (
    <Button variant={variant} block size="lg" disabled={anyBusy} onClick={() => onAct(o, action)}>
      {isBusy(action) ? <Spinner /> : <Icon className="size-5" aria-hidden />} {label}
    </Button>
  );

  return (
    <article className={cn("rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]", fresh && "animate-flash", late && "ring-2 ring-warn/60")} aria-label={`Order ${formatToken(o.token)}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-3xl leading-none font-bold tabular">{formatToken(o.token)}</p>
          <p className="mt-1 text-sm font-semibold text-ink-2">
            {o.tableLabel ?? (o.type === "takeaway" ? "Takeaway" : "Counter")}
            {o.tableLabel && o.type === "takeaway" ? " · takeaway" : ""}
            {o.customerName ? ` · ${o.customerName}` : ""}
          </p>
        </div>
        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-sm font-semibold tabular", late ? "bg-warn-soft text-warn" : "bg-muted text-ink-2")}>
          <Clock className="size-3.5" aria-hidden />
          {mins < 1 ? "now" : `${mins} min`}
        </span>
      </div>

      <div className="mt-2">
        <PaymentBadge o={o} />
      </div>

      <ul className="mt-3 space-y-1.5">
        {o.items.map((i) => (
          <li key={i.id} className="flex gap-2">
            <DietMark diet={i.diet} className="mt-1" />
            <div>
              <p className="leading-snug">
                <span className="font-bold">{i.quantity}×</span> {i.name}
              </p>
              {i.options.length > 0 && <p className="text-sm text-ink-3">{i.options.map((x) => x.optionName).join(", ")}</p>}
              {i.note && <p className="text-sm font-semibold text-brand-ink">“{i.note}”</p>}
            </div>
          </li>
        ))}
      </ul>
      {o.notes && <p className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm font-semibold text-brand-ink">Note: {o.notes}</p>}

      <div className="mt-4 space-y-2">
        {unpaid && btn("mark_paid", `Payment received · ${rupees(o.total)}`, o.status === "awaiting_payment" ? "success" : "secondary", Banknote)}
        {o.status === "placed" && btn("start", "Start preparing", "info", ChefHat)}
        {(o.status === "placed" || o.status === "preparing") && btn("ready", "Mark ready", o.status === "preparing" ? "success" : "secondary", BellRing)}
        {o.status === "ready" && !unpaid && btn("complete", "Handed over", "dark", HandPlatter)}
        <button onClick={onCancel} disabled={anyBusy} className="min-h-10 w-full rounded-lg text-sm font-semibold text-ink-3 hover:bg-danger-soft hover:text-danger">
          Cancel order
        </button>
      </div>
      <p className="mt-1 text-right text-xs text-ink-3">
        {rupees(o.total)} · {clockTime(o.createdAt, timezone)}
      </p>
    </article>
  );
}
