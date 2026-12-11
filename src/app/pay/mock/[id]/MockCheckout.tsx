"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { formatToken, rupees } from "@/lib/format";
import { Button, Spinner } from "@/components/ui";

export function MockCheckout({ orderId, storeName, total, token }: { orderId: string; storeName: string; total: number; token: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"pay" | "cancel" | null>(null);

  async function pay() {
    setBusy("pay");
    await new Promise((r) => setTimeout(r, 900)); // feels like a real gateway
    await fetch("/api/payments/mock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId }) });
    router.replace(`/o/${orderId}`);
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#0b1736] px-5">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
        <p className="rounded-lg bg-warn-soft px-3 py-1.5 text-center text-xs font-bold tracking-wide text-warn uppercase">Test mode · no real money</p>
        <p className="mt-5 text-sm text-ink-3">Paying</p>
        <p className="text-lg font-bold">{storeName}</p>
        <p className="text-sm text-ink-3">Order {formatToken(token)}</p>
        <p className="mt-4 font-display text-4xl font-bold tabular">{rupees(total)}</p>
        <div className="mt-6 space-y-2">
          <Button size="lg" block onClick={pay} disabled={!!busy} className="bg-[#2563eb] hover:bg-[#1d4ed8]">
            {busy === "pay" ? (
              <>
                <Spinner /> Processing…
              </>
            ) : (
              "Pay with UPI (test)"
            )}
          </Button>
          <Button
            variant="ghost"
            block
            disabled={!!busy}
            onClick={() => {
              setBusy("cancel");
              router.replace(`/o/${orderId}`);
            }}
          >
            Cancel payment
          </Button>
        </div>
        <p className="mt-5 flex items-center justify-center gap-1 text-xs text-ink-3">
          <ShieldCheck className="size-4" aria-hidden /> Razorpay / Cashfree checkout appears here when live
        </p>
      </div>
    </div>
  );
}
