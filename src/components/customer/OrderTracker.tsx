"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote, Bell, BellRing, ChefHat, CircleCheck, Copy, CreditCard, PackageCheck, Receipt, Smartphone, XCircle } from "lucide-react";
import type { PublicOrder } from "@/lib/orders/service";
import { STATUS_LABEL } from "@/lib/orders/status";
import { clockTime, formatToken, rupees } from "@/lib/format";
import { upiLink } from "@/lib/payments/upi";
import { Button, cn, DietMark, Spinner } from "@/components/ui";
import { chime, unlockSound, vibrate } from "@/components/sound";
import { runPayment } from "./payment-client";

const STEPS = [
  { key: "placed", label: "Received", icon: Receipt },
  { key: "preparing", label: "Preparing", icon: ChefHat },
  { key: "ready", label: "Ready", icon: PackageCheck },
  { key: "completed", label: "Collected", icon: CircleCheck },
] as const;
const ORDER = ["awaiting_payment", "placed", "preparing", "ready", "completed"];

export function OrderTracker({ initial, vapidKey }: { initial: PublicOrder; vapidKey: string | null }) {
  const router = useRouter();
  const [order, setOrder] = useState(initial);
  const [alerts, setAlerts] = useState<"off" | "sound" | "push">("off");
  const [alertError, setAlertError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const prevStatus = useRef(initial.status);
  const [now, setNow] = useState(() => Date.now());
  const finished = order.status === "completed" || order.status === "cancelled";

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/public/orders/${initial.id}`, { cache: "no-store" });
      if (res.ok) setOrder(await res.json());
      setNow(Date.now());
    } catch {}
  }, [initial.id]);

  // Check for updates every 4 seconds, and immediately when the screen is reopened.
  useEffect(() => {
    if (finished) return;
    const id = setInterval(refresh, 4000);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [finished, refresh]);

  // The big moment: food is ready.
  useEffect(() => {
    if (order.status === "ready" && prevStatus.current !== "ready") {
      chime(3);
      vibrate();
      if ("Notification" in window && Notification.permission === "granted" && document.visibilityState !== "visible") {
        navigator.serviceWorker?.ready
          .then((reg) => reg.showNotification(`${order.store.name}: order ready`, { body: `Token ${formatToken(order.token)}. Please collect it from the counter.`, icon: "/icon.svg", tag: order.id }))
          .catch(() => {});
      }
    }
    prevStatus.current = order.status;
  }, [order]);

  async function enableAlerts() {
    setAlertError(null);
    unlockSound();
    chime(1);
    setAlerts("sound");
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !window.isSecureContext) return;
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return;
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      if (vapidKey && "PushManager" in window) {
        const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKey }));
        await fetch(`/api/public/orders/${order.id}/push`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      }
      setAlerts("push");
    } catch {
      setAlertError("Notifications couldn't be turned on, but sound and vibration will still work while this page is open.");
    }
  }

  async function payOnline() {
    setPaying(true);
    setPayError(null);
    try {
      const res = await fetch(`/api/public/orders/${order.id}/pay`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await runPayment(data.payment, order.id, (url) => (url === `/o/${order.id}` ? refresh() : router.push(url)));
    } catch (err) {
      setPayError((err as Error).message || "Payment couldn't start. Please try again.");
    } finally {
      setPaying(false);
    }
  }

  const stepIndex = ORDER.indexOf(order.status);
  const isReady = order.status === "ready";
  const unpaid = order.paymentStatus !== "paid";
  // Rough wait: what's left of the usual prep time, but never less than ~2 min per order still ahead.
  const elapsedMin = Math.round((now - new Date(order.createdAt).getTime()) / 60000);
  const eta = Math.max(2 + order.ahead * 2, order.store.avgPrepMinutes - elapsedMin);

  return (
    <div className="mx-auto min-h-dvh max-w-lg px-5 pt-6 pb-16">
      <p className="text-center text-sm font-semibold text-ink-3">{order.store.name}</p>

      {/* Token card */}
      <section
        aria-live="polite"
        className={cn(
          "mt-3 rounded-3xl p-6 text-center transition-colors duration-500",
          isReady ? "animate-pop animate-pulse-ring bg-success text-white" : order.status === "cancelled" ? "bg-danger-soft text-danger" : "bg-ink text-cream",
        )}
      >
        <p className="text-sm font-semibold tracking-widest uppercase opacity-80">Your token</p>
        <p className="font-display text-7xl leading-none font-bold tabular">{formatToken(order.token)}</p>
        <p className="mt-3 text-xl font-bold">{isReady ? "Your order is ready!" : STATUS_LABEL[order.status]}</p>
        <p className="mt-1 opacity-90">
          {isReady
            ? "Please collect it from the counter."
            : order.status === "awaiting_payment"
              ? "Complete payment to send it to the kitchen."
              : order.status === "cancelled"
                ? "This order was cancelled. Please speak to the staff."
                : order.status === "completed"
                  ? "Enjoy your meal!"
                  : order.ahead > 0
                    ? `${order.ahead} order${order.ahead > 1 ? "s" : ""} ahead of you · about ${eta} min`
                    : `You're next · about ${eta} min`}
        </p>
        {order.tableLabel && <p className="mt-2 text-sm opacity-80">{order.tableLabel}</p>}
      </section>

      {/* Payment instructions */}
      {order.status !== "cancelled" && unpaid && (
        <section className="mt-4 rounded-2xl border-2 border-brand/30 bg-surface p-5">
          {order.paymentMethod === "counter" && (
            <div className="flex gap-3">
              <Banknote className="mt-0.5 size-6 shrink-0 text-brand" aria-hidden />
              <div>
                <p className="font-bold">Pay {rupees(order.total)} at the counter</p>
                <p className="text-ink-2">
                  Show token <strong>{formatToken(order.token)}</strong> at the counter.{" "}
                  {order.status === "awaiting_payment" ? "Your food is made as soon as you pay." : "You can pay when you collect."}
                </p>
              </div>
            </div>
          )}
          {order.paymentMethod === "upi" && order.store.upiId && (
            <div>
              <div className="flex gap-3">
                <Smartphone className="mt-0.5 size-6 shrink-0 text-brand" aria-hidden />
                <div>
                  <p className="font-bold">Pay {rupees(order.total)} by UPI</p>
                  <p className="text-ink-2">After paying, staff will confirm it and your order moves to the kitchen.</p>
                </div>
              </div>
              <a
                href={upiLink({ upiId: order.store.upiId, payeeName: order.store.upiName, amountPaise: order.total, note: `Token ${order.token}` })}
                className="mt-4 flex min-h-13 items-center justify-center rounded-2xl bg-brand px-6 font-bold text-white"
              >
                Open UPI app · {rupees(order.total)}
              </a>
              <div className="mt-3 flex items-center justify-between rounded-xl bg-muted px-3 py-2 text-sm">
                <span>
                  UPI ID: <strong className="select-all">{order.store.upiId}</strong>
                </span>
                <button
                  onClick={() => navigator.clipboard?.writeText(order.store.upiId!).then(() => setCopied(true))}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 font-semibold text-brand"
                >
                  <Copy className="size-4" aria-hidden /> {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          )}
          {order.paymentMethod === "online" && (
            <div>
              <div className="flex gap-3">
                <CreditCard className="mt-0.5 size-6 shrink-0 text-brand" aria-hidden />
                <div>
                  <p className="font-bold">Payment not completed yet</p>
                  <p className="text-ink-2">Your order goes to the kitchen as soon as the payment succeeds.</p>
                </div>
              </div>
              <Button size="lg" block className="mt-4" onClick={payOnline} disabled={paying}>
                {paying ? <Spinner /> : null} Pay {rupees(order.total)}
              </Button>
              {payError && (
                <p role="alert" className="mt-2 text-sm font-semibold text-danger">
                  {payError}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Progress */}
      {order.status !== "cancelled" && (
        <ol className="mt-6 grid grid-cols-4 gap-1" aria-label="Order progress">
          {STEPS.map((s, i) => {
            const done = stepIndex >= ORDER.indexOf(s.key);
            const current = order.status === s.key;
            return (
              <li key={s.key} className="flex flex-col items-center text-center" aria-current={current ? "step" : undefined}>
                <span className={cn("flex size-11 items-center justify-center rounded-full transition-colors", done ? (s.key === "ready" || s.key === "completed" ? "bg-success text-white" : "bg-brand text-white") : "bg-muted text-ink-3")}>
                  <s.icon className="size-5" aria-hidden />
                </span>
                <span className={cn("mt-1.5 text-xs font-semibold", done ? "text-ink" : "text-ink-3")}>{s.label}</span>
                {i < 3 && <span className="sr-only">{done ? "done" : "pending"}</span>}
              </li>
            );
          })}
        </ol>
      )}

      {/* Alerts */}
      {!finished && !isReady && (
        <section className="mt-6 rounded-2xl border border-line bg-surface p-4">
          {alerts === "off" ? (
            <>
              <p className="font-semibold">Want an alert when it&apos;s ready?</p>
              <p className="text-sm text-ink-2">We&apos;ll ring and vibrate your phone. Keep this page open.</p>
              <Button variant="dark" block className="mt-3" onClick={enableAlerts}>
                <Bell className="size-5" aria-hidden /> Turn on alerts
              </Button>
            </>
          ) : (
            <p className="flex items-center gap-2 font-semibold text-success">
              <BellRing className="size-5" aria-hidden />
              {alerts === "push" ? "Alerts on. We'll notify you even if you switch apps." : "Sound on. Keep this page open."}
            </p>
          )}
          {alertError && <p className="mt-2 text-sm text-ink-2">{alertError}</p>}
        </section>
      )}

      {/* Items */}
      <section className="mt-6 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-bold">Order details</h2>
          <span className="text-sm text-ink-3">{clockTime(order.createdAt, order.store.timezone)}</span>
        </div>
        <ul className="mt-2 divide-y divide-line">
          {order.items.map((i) => (
            <li key={i.id} className="flex gap-3 py-2">
              <DietMark diet={i.diet} className="mt-1" />
              <div className="flex-1">
                <p>
                  <span className="font-semibold">{i.quantity} ×</span> {i.name}
                </p>
                {i.options.length > 0 && <p className="text-sm text-ink-3">{i.options.join(", ")}</p>}
              </div>
              <span className="tabular">{rupees(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        {order.notes && <p className="mt-2 rounded-lg bg-muted px-3 py-2 text-sm">Note: {order.notes}</p>}
        <div className="mt-3 flex justify-between border-t border-line pt-3 text-lg font-bold">
          <span>Total</span>
          <span className="tabular">{rupees(order.total)}</span>
        </div>
        <p className="mt-1 text-sm text-ink-3">
          {order.paymentStatus === "paid" ? "Paid" : order.status === "cancelled" ? "Not charged" : "Payment pending"}
          {order.tax > 0 && ` · includes GST ${rupees(order.tax)}`}
        </p>
      </section>

      {order.status === "cancelled" && (
        <p className="mt-4 flex items-center justify-center gap-2 text-danger">
          <XCircle className="size-5" aria-hidden /> Cancelled
        </p>
      )}

      <Link href={`/s/${order.store.slug}`} className="mt-6 flex min-h-11 items-center justify-center rounded-xl font-semibold text-brand hover:bg-brand-soft">
        Order something else
      </Link>
    </div>
  );
}
