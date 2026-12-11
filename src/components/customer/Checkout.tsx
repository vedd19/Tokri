"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Banknote, CreditCard, Minus, Plus, Smartphone, Store as StoreIcon, UtensilsCrossed } from "lucide-react";
import type { PublicMenu } from "@/lib/stores";
import { rupees } from "@/lib/format";
import { Button, cn, DietMark, Field, inputClass, Spinner } from "@/components/ui";
import { rememberOrder, useCart } from "./cart-store";
import { runPayment } from "./payment-client";

type Method = "online" | "upi" | "counter";
const PROFILE_KEY = "tokri:profile";

export function Checkout({
  store,
  availability,
  onlineReady,
}: {
  store: PublicMenu["store"];
  availability: Record<string, boolean>;
  onlineReady: boolean;
}) {
  const router = useRouter();
  const cartApi = useCart(store.slug);
  const { cart, subtotal, count } = cartApi;

  const methods = useMemo(() => {
    const list: { id: Method; title: string; detail: string; icon: typeof CreditCard }[] = [];
    if (store.acceptOnline && onlineReady) list.push({ id: "online", title: "Pay online now", detail: "UPI, cards or wallets. Confirmed instantly.", icon: CreditCard });
    if (store.acceptUpi) list.push({ id: "upi", title: "Pay with your UPI app", detail: "GPay, PhonePe, Paytm. Staff confirm on receipt.", icon: Smartphone });
    if (store.acceptCounter) list.push({ id: "counter", title: "Pay at the counter", detail: "Cash or card when you collect.", icon: Banknote });
    return list;
  }, [store, onlineReady]);

  const [method, setMethod] = useState<Method | null>(null);
  const [type, setType] = useState<"dine_in" | "takeaway">("dine_in");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [seed] = useState(() => crypto.randomUUID());

  /* eslint-disable react-hooks/set-state-in-effect -- restore saved details from this phone after mount */
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
      if (p.name) setName(p.name);
      if (p.phone) setPhone(p.phone);
    } catch {}
  }, []);
  useEffect(() => {
    if (!method && methods[0]) setMethod(methods[0].id);
  }, [methods, method]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const unavailable = cart.lines.filter((l) => availability[l.itemId] === false || !(l.itemId in availability));
  const tax = store.taxBps > 0 ? (store.pricesIncludeTax ? Math.round((subtotal * store.taxBps) / (10_000 + store.taxBps)) : Math.round((subtotal * store.taxBps) / 10_000)) : 0;
  const total = store.pricesIncludeTax ? subtotal : subtotal + tax;
  const accepting = store.status === "active" && store.isOpen;
  // Same cart + same visit = same key, so a double tap or retry never creates two orders.
  const cartFingerprint = hash(cart.lines.map((l) => `${l.key}x${l.quantity}`).join(";"));
  const orderType = store.allowTakeaway ? type : "dine_in";

  function validPhone(v: string) {
    const d = v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");
    return d === "" || /^[6-9]\d{9}$/.test(d);
  }

  async function placeOrder() {
    setError(null);
    if (!method) return setError("Please choose how you'd like to pay.");
    if (!validPhone(phone)) return setPhoneError("Enter a 10-digit mobile number, or leave it empty.");
    setBusy(true);
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: name.trim(), phone: phone.trim() }));
    } catch {}
    try {
      const res = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug: store.slug,
          tableCode: cart.tableCode,
          type: orderType,
          paymentMethod: method,
          customerName: name.trim() || null,
          customerPhone: phone.trim() || null,
          notes: notes.trim() || null,
          idempotencyKey: `${seed}-${cartFingerprint}`,
          items: cart.lines.map((l) => ({ menuItemId: l.itemId, quantity: l.quantity, optionIds: l.optionIds })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't place your order. Please try again.");
      rememberOrder({ id: data.orderId, slug: store.slug, token: data.token, at: Date.now() });
      cartApi.clear();
      if (data.payment) await runPayment(data.payment, data.orderId, (url) => router.push(url));
      else router.push(`/o/${data.orderId}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (count === 0) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center px-6 text-center">
        <UtensilsCrossed className="size-10 text-ink-3" aria-hidden />
        <h1 className="mt-4 font-display text-2xl font-bold">Your cart is empty</h1>
        <p className="mt-1 text-ink-2">Add something tasty from the menu.</p>
        <Link href={`/s/${store.slug}`} className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-white">
          Back to menu
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-dvh max-w-2xl pb-36">
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-cream/95 px-2 py-2 backdrop-blur">
        <Link href={`/s/${store.slug}`} aria-label="Back to menu" className="inline-flex size-11 items-center justify-center rounded-full hover:bg-muted">
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-lg leading-tight font-bold">Your order</h1>
          <p className="text-sm text-ink-3">{store.name}</p>
        </div>
      </header>

      <main className="space-y-5 px-5 pt-5">
        {/* Where */}
        <section aria-labelledby="where-h" className="rounded-2xl border border-line bg-surface p-4">
          <h2 id="where-h" className="sr-only">
            Dine in or take away
          </h2>
          {cart.tableLabel && (
            <p className="mb-3 flex items-center gap-2 font-semibold">
              <StoreIcon className="size-4 text-brand" aria-hidden /> {cart.tableLabel}
            </p>
          )}
          {store.allowTakeaway ? (
            <div role="radiogroup" aria-label="Dine in or take away" className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
              {(["dine_in", "takeaway"] as const).map((t) => (
                <button
                  key={t}
                  role="radio"
                  aria-checked={type === t}
                  onClick={() => setType(t)}
                  className={cn("min-h-11 rounded-lg font-semibold transition-colors", type === t ? "bg-surface text-ink shadow-sm" : "text-ink-2")}
                >
                  {t === "dine_in" ? "Eat here" : "Take away"}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-ink-2">Dine-in only</p>
          )}
          <p className="mt-2 text-sm text-ink-3">You&apos;ll get a token number. We&apos;ll tell you on this screen when it&apos;s ready to collect.</p>
        </section>

        {/* Items */}
        <section aria-labelledby="items-h" className="rounded-2xl border border-line bg-surface">
          <h2 id="items-h" className="px-4 pt-4 font-bold">
            Items
          </h2>
          <ul className="divide-y divide-line">
            {cart.lines.map((l) => {
              const gone = unavailable.includes(l);
              return (
                <li key={l.key} className="flex items-start gap-3 px-4 py-3">
                  <DietMark diet={l.diet} className="mt-1" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{l.name}</p>
                    {l.optionNames.length > 0 && <p className="text-sm text-ink-3">{l.optionNames.join(", ")}</p>}
                    {gone && <p className="text-sm font-semibold text-danger">Sold out. Please remove.</p>}
                    <p className="mt-1 font-semibold tabular">{rupees(l.unitPrice * l.quantity)}</p>
                  </div>
                  <div className="flex h-10 items-center rounded-xl border border-brand/40 text-brand">
                    <button onClick={() => cartApi.setQuantity(l.key, l.quantity - 1)} aria-label={`Remove one ${l.name}`} className="inline-flex size-10 items-center justify-center">
                      <Minus className="size-4" />
                    </button>
                    <span className="w-5 text-center font-bold tabular">{l.quantity}</span>
                    <button onClick={() => cartApi.setQuantity(l.key, l.quantity + 1)} aria-label={`Add one ${l.name}`} className="inline-flex size-10 items-center justify-center">
                      <Plus className="size-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-line px-4 py-3">
            <label htmlFor="notes" className="text-sm font-semibold">
              Note for the kitchen
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={200}
              rows={2}
              placeholder="e.g. less sugar, no onion"
              className={cn(inputClass, "mt-1 py-2")}
            />
          </div>
        </section>

        {/* Details */}
        <section aria-labelledby="you-h" className="space-y-4 rounded-2xl border border-line bg-surface p-4">
          <h2 id="you-h" className="font-bold">
            Your details <span className="font-normal text-ink-3">(optional)</span>
          </h2>
          <Field label="Name" htmlFor="name" hint="So staff can call out your name.">
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={40} className={inputClass} />
          </Field>
          <Field label="Mobile number" htmlFor="phone" hint="Only used to tell you about this order." error={phoneError}>
            <input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setPhoneError(null);
              }}
              onBlur={() => !validPhone(phone) && setPhoneError("Enter a 10-digit mobile number, or leave it empty.")}
              aria-invalid={!!phoneError}
              aria-describedby={phoneError ? "phone-error" : "phone-hint"}
              placeholder="98765 43210"
              className={inputClass}
            />
          </Field>
        </section>

        {/* Payment */}
        <section aria-labelledby="pay-h" className="rounded-2xl border border-line bg-surface p-4">
          <h2 id="pay-h" className="mb-3 font-bold">
            Payment
          </h2>
          {methods.length === 0 ? (
            <p className="text-ink-2">This cafe hasn&apos;t set up payments yet. Please order at the counter.</p>
          ) : (
            <div role="radiogroup" aria-labelledby="pay-h" className="space-y-2">
              {methods.map((m) => (
                <button
                  key={m.id}
                  role="radio"
                  aria-checked={method === m.id}
                  onClick={() => setMethod(m.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition-colors",
                    method === m.id ? "border-brand bg-brand-soft/60" : "border-line hover:border-line-strong",
                  )}
                >
                  <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-full", method === m.id ? "bg-brand text-white" : "bg-muted text-ink-2")}>
                    <m.icon className="size-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-semibold">{m.title}</span>
                    <span className="block text-sm text-ink-3">{m.detail}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Bill */}
        <section aria-labelledby="bill-h" className="rounded-2xl border border-line bg-surface p-4">
          <h2 id="bill-h" className="mb-2 font-bold">
            Bill
          </h2>
          <dl className="space-y-1 text-ink-2">
            <div className="flex justify-between">
              <dt>Item total</dt>
              <dd className="tabular">{rupees(subtotal)}</dd>
            </div>
            {tax > 0 && (
              <div className="flex justify-between text-sm">
                <dt>GST {store.taxBps / 100}%{store.pricesIncludeTax ? " (included)" : ""}</dt>
                <dd className="tabular">{rupees(tax)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-2 text-lg font-bold text-ink">
              <dt>To pay</dt>
              <dd className="tabular">{rupees(total)}</dd>
            </div>
          </dl>
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto max-w-2xl">
          {error && (
            <p role="alert" className="mb-2 rounded-lg bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">
              {error}
            </p>
          )}
          {!accepting && <p className="mb-2 text-center text-sm font-semibold text-warn">{store.name} isn&apos;t taking orders right now.</p>}
          <Button size="lg" block onClick={placeOrder} disabled={busy || !accepting || unavailable.length > 0 || methods.length === 0}>
            {busy ? (
              <>
                <Spinner /> Placing order…
              </>
            ) : (
              <>
                {method === "online" ? "Pay" : "Place order"} · <span className="tabular">{rupees(total)}</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Short, stable fingerprint of the cart for the idempotency key. */
function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
