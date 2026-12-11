/**
 * Payment providers behind one interface, so switching gateway (Razorpay, Cashfree,
 * PhonePe PG...) means adding one file, not changing the order flow.
 *
 * PAYMENT_PROVIDER=mock      – fake checkout page for demos and development
 * PAYMENT_PROVIDER=razorpay  – real payments (needs RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)
 * (unset)                    – online payment hidden; counter and UPI still work
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Order, Store } from "@/db/schema";

export type PaymentStart =
  | { kind: "redirect"; url: string }
  | {
      kind: "razorpay";
      keyId: string;
      gatewayOrderId: string;
      amount: number;
      currency: "INR";
      name: string;
      description: string;
      prefill: { name?: string; contact?: string };
    };

export interface PaymentProvider {
  id: "mock" | "razorpay";
  start(order: Order, store: Store): Promise<{ gatewayOrderId: string; start: PaymentStart }>;
}

const mock: PaymentProvider = {
  id: "mock",
  async start(order) {
    return {
      gatewayOrderId: `mock_${order.id.slice(0, 8)}`,
      start: { kind: "redirect", url: `/pay/mock/${order.id}` },
    };
  },
};

const razorpay: PaymentProvider = {
  id: "razorpay",
  async start(order, store) {
    const keyId = process.env.RAZORPAY_KEY_ID!;
    const secret = process.env.RAZORPAY_KEY_SECRET!;
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: order.total,
        currency: "INR",
        receipt: order.id.slice(0, 40),
        notes: { orderId: order.id, storeId: store.id },
      }),
    });
    if (!res.ok) throw new Error(`Razorpay order failed (${res.status})`);
    const data = (await res.json()) as { id: string };
    return {
      gatewayOrderId: data.id,
      start: {
        kind: "razorpay",
        keyId,
        gatewayOrderId: data.id,
        amount: order.total,
        currency: "INR",
        name: store.name,
        description: `Order #${order.token}`,
        prefill: { name: order.customerName ?? undefined, contact: order.customerPhone ?? undefined },
      },
    };
  },
};

export function getPaymentProvider(): PaymentProvider | null {
  const p = process.env.PAYMENT_PROVIDER;
  if (p === "mock") return mock;
  if (p === "razorpay" && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) return razorpay;
  return null;
}

function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checkout success callback: signature = HMAC(order_id|payment_id, key_secret). */
export function verifyRazorpayPayment(gatewayOrderId: string, paymentId: string, signature: string) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = createHmac("sha256", secret).update(`${gatewayOrderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Webhook: signature = HMAC(raw body, webhook secret). */
export function verifyRazorpayWebhook(rawBody: string, signature: string) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
