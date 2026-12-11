import type { OrderStatus, PaymentMethod } from "@/db/schema";

/** Customer-facing wording for each status. */
export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: "Waiting for payment",
  placed: "Order received",
  preparing: "Being prepared",
  ready: "Ready to collect",
  completed: "Collected",
  cancelled: "Cancelled",
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  counter: "Pay at counter",
  upi: "UPI",
  online: "Paid online",
};

/** Actions staff can take on an order, and which statuses allow them. */
export const STAFF_ACTIONS = {
  start: { from: ["placed"], to: "preparing" },
  ready: { from: ["placed", "preparing"], to: "ready" },
  complete: { from: ["ready"], to: "completed" },
  cancel: { from: ["awaiting_payment", "placed", "preparing", "ready"], to: "cancelled" },
} as const satisfies Record<string, { from: readonly OrderStatus[]; to: OrderStatus }>;

export type StaffAction = keyof typeof STAFF_ACTIONS | "mark_paid";

export const ACTIVE_STATUSES: OrderStatus[] = ["awaiting_payment", "placed", "preparing", "ready"];
