"use client";
import type { PaymentStart } from "@/lib/payments";

type RazorpayResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type RazorpayCtor = new (opts: Record<string, unknown>) => { open: () => void };

function loadRazorpay(): Promise<RazorpayCtor> {
  const w = window as unknown as { Razorpay?: RazorpayCtor };
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => (w.Razorpay ? resolve(w.Razorpay) : reject(new Error("Payment window failed to load.")));
    s.onerror = () => reject(new Error("Payment window failed to load. Check your internet."));
    document.head.appendChild(s);
  });
}

/** Opens the right payment screen. Always ends on the order's tracking page. */
export async function runPayment(start: PaymentStart, orderId: string, goTo: (url: string) => void) {
  if (start.kind === "redirect") return goTo(start.url);
  const Razorpay = await loadRazorpay();
  new Razorpay({
    key: start.keyId,
    order_id: start.gatewayOrderId,
    amount: start.amount,
    currency: start.currency,
    name: start.name,
    description: start.description,
    prefill: start.prefill,
    theme: { color: "#c2410c" },
    handler: async (res: RazorpayResponse) => {
      await fetch("/api/payments/razorpay/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, ...res }),
      }).catch(() => null);
      goTo(`/o/${orderId}`);
    },
    modal: { ondismiss: () => goTo(`/o/${orderId}`) },
  }).open();
}
