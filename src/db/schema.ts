/**
 * Database schema (PostgreSQL).
 *
 * Multi-tenant by `store_id`: every row that belongs to a cafe carries its
 * store id, and every query in the app is scoped by it. Money is always stored
 * as integer paise (₹1 = 100) so there are no rounding errors.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ---------- Enums ---------- */

export const storeStatus = pgEnum("store_status", ["active", "suspended"]);
export const storePlan = pgEnum("store_plan", ["trial", "starter", "growth", "pro"]);
export const memberRole = pgEnum("member_role", ["owner", "manager", "staff"]);
export const diet = pgEnum("diet", ["veg", "nonveg", "egg"]);
export const orderType = pgEnum("order_type", ["dine_in", "takeaway"]);
export const orderStatus = pgEnum("order_status", [
  "awaiting_payment", // created, waiting for cash/UPI confirmation or online payment
  "placed", // in the kitchen queue ("New")
  "preparing",
  "ready", // customer notified
  "completed", // handed over
  "cancelled",
]);
export const paymentMethod = pgEnum("payment_method", ["counter", "upi", "online"]);
export const paymentStatus = pgEnum("payment_status", ["pending", "paid", "failed", "refunded"]);

/* ---------- JSON shapes ---------- */

/** A choice group on a menu item, e.g. "Size" (pick 1) or "Add-ons" (pick up to 3). */
export type OptionGroup = {
  id: string;
  name: string;
  min: number; // 0 = optional, 1+ = required
  max: number;
  options: { id: string; name: string; price: number /* paise added */ }[];
};

/** What the customer picked, frozen at order time. */
export type SelectedOption = {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  price: number;
};

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
};

/* ---------- People & access ---------- */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(), // always lower-case
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  isPlatformAdmin: boolean("is_platform_admin").notNull().default(false),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...timestamps,
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // sha-256 of the cookie token; the raw token is never stored
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/* ---------- Stores ---------- */

export const stores = pgTable("stores", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline"),
  address: text("address"),
  city: text("city"),
  phone: text("phone"),
  logoUrl: text("logo_url"),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  status: storeStatus("status").notNull().default("active"),
  plan: storePlan("plan").notNull().default("trial"),
  isOpen: boolean("is_open").notNull().default(true),
  /** GST in basis points: 500 = 5% */
  taxBps: integer("tax_bps").notNull().default(500),
  pricesIncludeTax: boolean("prices_include_tax").notNull().default(true),
  acceptCounter: boolean("accept_counter").notNull().default(true),
  acceptUpi: boolean("accept_upi").notNull().default(false),
  upiId: text("upi_id"),
  upiName: text("upi_name"),
  acceptOnline: boolean("accept_online").notNull().default(false),
  /** If true, cash/UPI orders go to the kitchen before staff confirm payment. */
  prepBeforePayment: boolean("prep_before_payment").notNull().default(false),
  allowTakeaway: boolean("allow_takeaway").notNull().default(true),
  avgPrepMinutes: integer("avg_prep_minutes").notNull().default(15),
  ...timestamps,
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const storeMembers = pgTable(
  "store_members",
  {
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: memberRole("role").notNull(),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.storeId, t.userId] }), index("store_members_user_idx").on(t.userId)],
);

/** Physical tables (or "Counter"). Each has a short code printed in its QR. */
export const storeTables = pgTable(
  "store_tables",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    code: text("code").notNull().unique(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("store_tables_store_idx").on(t.storeId)],
);

/* ---------- Menu ---------- */

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("categories_store_idx").on(t.storeId)],
);

export const menuItems = pgTable(
  "menu_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    description: text("description"),
    price: integer("price").notNull(), // paise
    imageUrl: text("image_url"),
    diet: diet("diet").notNull().default("veg"),
    ingredients: text("ingredients")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    tags: text("tags")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    spiceLevel: integer("spice_level").notNull().default(0), // 0-3
    prepMinutes: integer("prep_minutes"),
    optionGroups: jsonb("option_groups").$type<OptionGroup[]>().notNull().default([]),
    isAvailable: boolean("is_available").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    /** Soft delete: old orders and reports keep working. */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps,
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("menu_items_store_idx").on(t.storeId, t.categoryId)],
);

/* ---------- Orders ---------- */

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(), // also the customer's private tracking link
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    tableId: uuid("table_id").references(() => storeTables.id, { onDelete: "set null" }),
    tableLabel: text("table_label"),
    /** Token shown to the customer, restarts at 1 every business day. */
    token: integer("token").notNull(),
    businessDate: date("business_date").notNull(),
    type: orderType("type").notNull(),
    status: orderStatus("status").notNull(),
    paymentMethod: paymentMethod("payment_method").notNull(),
    paymentStatus: paymentStatus("payment_status").notNull().default("pending"),
    paymentRef: text("payment_ref"),
    gatewayOrderId: text("gateway_order_id"),
    customerName: text("customer_name"),
    customerPhone: text("customer_phone"),
    notes: text("notes"),
    subtotal: integer("subtotal").notNull(),
    tax: integer("tax").notNull(),
    total: integer("total").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    ...timestamps,
    paidAt: timestamp("paid_at", { withTimezone: true }),
    queuedAt: timestamp("queued_at", { withTimezone: true }),
    preparingAt: timestamp("preparing_at", { withTimezone: true }),
    readyAt: timestamp("ready_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelReason: text("cancel_reason"),
  },
  (t) => [
    index("orders_store_created_idx").on(t.storeId, t.createdAt),
    index("orders_store_status_idx").on(t.storeId, t.status),
    uniqueIndex("orders_store_idem_uq").on(t.storeId, t.idempotencyKey),
    uniqueIndex("orders_store_token_uq").on(t.storeId, t.businessDate, t.token),
    index("orders_gateway_idx").on(t.gatewayOrderId),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    menuItemId: uuid("menu_item_id").references(() => menuItems.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    diet: diet("diet").notNull(),
    unitPrice: integer("unit_price").notNull(), // base + options, paise
    quantity: integer("quantity").notNull(),
    options: jsonb("options").$type<SelectedOption[]>().notNull().default([]),
    lineTotal: integer("line_total").notNull(),
    note: text("note"),
  },
  (t) => [index("order_items_order_idx").on(t.orderId), index("order_items_menu_item_idx").on(t.menuItemId)],
);

/** Audit trail: who changed what, when. Useful for disputes and support. */
export const orderEvents = pgTable(
  "order_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    data: jsonb("data").$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

/** Hands out token numbers atomically, one counter per store per day. */
export const tokenCounters = pgTable(
  "token_counters",
  {
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    businessDate: date("business_date").notNull(),
    lastToken: integer("last_token").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.businessDate] })],
);

/** Browser push subscriptions a customer created for "tell me when it's ready". */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    ...timestamps,
  },
  (t) => [uniqueIndex("push_order_endpoint_uq").on(t.orderId, t.endpoint)],
);

export type Store = typeof stores.$inferSelect;
export type User = typeof users.$inferSelect;
export type MenuItem = typeof menuItems.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type StoreTable = typeof storeTables.$inferSelect;
export type MemberRole = (typeof memberRole.enumValues)[number];
export type OrderStatus = (typeof orderStatus.enumValues)[number];
export type PaymentMethod = (typeof paymentMethod.enumValues)[number];
export type Diet = (typeof diet.enumValues)[number];
