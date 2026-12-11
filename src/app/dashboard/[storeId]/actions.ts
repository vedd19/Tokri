"use server";
/**
 * Every change a merchant makes. Each action re-checks the user's role for this
 * store: the browser is never trusted to say what someone may do.
 */
import { revalidatePath } from "next/cache";
import { and, asc, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { dbReady } from "@/db";
import { categories, menuItems, storeMembers, stores, storeTables, users } from "@/db/schema";
import { requireStore } from "@/lib/auth/access";
import { hashPassword } from "@/lib/auth/password";
import { shortCode } from "@/lib/ids";
import { findUserByEmail } from "@/lib/stores";
import { isValidUpiId } from "@/lib/payments/upi";

export type ActionResult = { ok: true; id?: string; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

const refresh = (storeId: string) => revalidatePath(`/dashboard/${storeId}`, "layout");
const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult => ({ ok: false, error, fieldErrors });

/* ---------- Store open / closed ---------- */

export async function setStoreOpen(storeId: string, open: boolean) {
  await requireStore(storeId, "settings");
  const db = await dbReady();
  await db.update(stores).set({ isOpen: open, updatedAt: new Date() }).where(eq(stores.id, storeId));
  refresh(storeId);
}

/* ---------- Availability (staff can do this) ---------- */

export async function setItemAvailability(storeId: string, itemId: string, available: boolean) {
  await requireStore(storeId, "availability");
  const db = await dbReady();
  await db
    .update(menuItems)
    .set({ isAvailable: available, updatedAt: new Date() })
    .where(and(eq(menuItems.id, itemId), eq(menuItems.storeId, storeId)));
  refresh(storeId);
}

/* ---------- Categories ---------- */

export async function saveCategory(storeId: string, input: { id?: string; name: string }): Promise<ActionResult> {
  await requireStore(storeId, "menu");
  const name = input.name.trim().slice(0, 40);
  if (!name) return fail("Enter a category name.");
  const db = await dbReady();
  if (input.id) {
    await db.update(categories).set({ name }).where(and(eq(categories.id, input.id), eq(categories.storeId, storeId)));
    refresh(storeId);
    return { ok: true, id: input.id };
  }
  const existing = await db.select({ n: categories.sortOrder }).from(categories).where(eq(categories.storeId, storeId));
  const [row] = await db
    .insert(categories)
    .values({ storeId, name, sortOrder: existing.reduce((m, c) => Math.max(m, c.n + 1), 0) })
    .returning();
  refresh(storeId);
  return { ok: true, id: row.id };
}

export async function deleteCategory(storeId: string, id: string): Promise<ActionResult> {
  await requireStore(storeId, "menu");
  const db = await dbReady();
  // Items in it are kept and shown under "More" until moved.
  await db.delete(categories).where(and(eq(categories.id, id), eq(categories.storeId, storeId)));
  refresh(storeId);
  return { ok: true };
}

export async function moveCategory(storeId: string, id: string, direction: -1 | 1): Promise<ActionResult> {
  await requireStore(storeId, "menu");
  const db = await dbReady();
  const list = await db.select().from(categories).where(eq(categories.storeId, storeId)).orderBy(asc(categories.sortOrder), asc(categories.name));
  const i = list.findIndex((c) => c.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= list.length) return { ok: true };
  [list[i], list[j]] = [list[j], list[i]];
  await db.transaction(async (tx) => {
    for (const [index, c] of list.entries()) await tx.update(categories).set({ sortOrder: index }).where(eq(categories.id, c.id));
  });
  refresh(storeId);
  return { ok: true };
}

/* ---------- Menu items ---------- */

const optionGroupSchema = z
  .object({
    id: z.string().min(1).max(40),
    name: z.string().trim().min(1, "Name every choice group.").max(40),
    min: z.number().int().min(0).max(10),
    max: z.number().int().min(1).max(20),
    options: z
      .array(
        z.object({
          id: z.string().min(1).max(40),
          name: z.string().trim().min(1, "Name every option.").max(40),
          price: z.number().int().min(0).max(10_000_00),
        }),
      )
      .min(1, "Each choice group needs at least one option.")
      .max(20),
  })
  .refine((g) => g.min <= g.max, "Minimum choices can't be more than maximum.")
  .refine((g) => g.min <= g.options.length, "Required choices can't be more than the options available.");

const itemSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Enter the dish name.").max(80),
  description: z.string().trim().max(500).optional().default(""),
  price: z.number({ error: "Enter a price." }).int().min(0, "Price can't be negative.").max(1_000_000, "That price looks too high."),
  categoryId: z.string().uuid().nullable(),
  diet: z.enum(["veg", "nonveg", "egg"]),
  ingredients: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  tags: z.array(z.string().trim().min(1).max(24)).max(10).default([]),
  spiceLevel: z.number().int().min(0).max(3).default(0),
  prepMinutes: z.number().int().min(1).max(180).nullable().default(null),
  imageUrl: z
    .string()
    .max(500)
    .refine((v) => v.startsWith("/uploads/") || v.startsWith("https://"), "Invalid image.")
    .nullable()
    .default(null),
  isAvailable: z.boolean().default(true),
  optionGroups: z.array(optionGroupSchema).max(10).default([]),
});
export type MenuItemInput = z.input<typeof itemSchema>;

export async function saveMenuItem(storeId: string, input: MenuItemInput): Promise<ActionResult> {
  await requireStore(storeId, "menu");
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return fail(parsed.error.issues[0].message, fieldErrors);
  }
  const { id, ...data } = parsed.data;
  const dedupe = (arr: string[]) => [...new Map(arr.map((s) => [s.toLowerCase(), s])).values()];
  const values = { ...data, ingredients: dedupe(data.ingredients), tags: dedupe(data.tags), description: data.description || null };
  const db = await dbReady();

  if (values.categoryId) {
    const [cat] = await db.select({ id: categories.id }).from(categories).where(and(eq(categories.id, values.categoryId), eq(categories.storeId, storeId))).limit(1);
    if (!cat) return fail("Choose a category from this menu.");
  }

  if (id) {
    const [row] = await db
      .update(menuItems)
      .set({ ...values, updatedAt: new Date() })
      .where(and(eq(menuItems.id, id), eq(menuItems.storeId, storeId), isNull(menuItems.deletedAt)))
      .returning({ id: menuItems.id });
    if (!row) return fail("This dish no longer exists.");
  } else {
    const [row] = await db.insert(menuItems).values({ ...values, storeId }).returning({ id: menuItems.id });
    refresh(storeId);
    return { ok: true, id: row.id };
  }
  refresh(storeId);
  return { ok: true, id };
}

export async function deleteMenuItem(storeId: string, itemId: string): Promise<ActionResult> {
  await requireStore(storeId, "menu");
  const db = await dbReady();
  await db
    .update(menuItems)
    .set({ deletedAt: new Date() })
    .where(and(eq(menuItems.id, itemId), eq(menuItems.storeId, storeId)));
  refresh(storeId);
  return { ok: true };
}

/* ---------- Tables & QR codes ---------- */

export async function addTables(storeId: string, input: { prefix: string; from: number; to: number }): Promise<ActionResult> {
  await requireStore(storeId, "tables");
  const prefix = input.prefix.trim().slice(0, 20) || "Table";
  const from = Math.max(0, Math.floor(input.from));
  const to = Math.floor(input.to);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return fail("Check the numbers: 'to' must be at least 'from'.");
  if (to - from > 99) return fail("Add up to 100 tables at a time.");
  const db = await dbReady();
  const existing = await db.select({ label: storeTables.label, sortOrder: storeTables.sortOrder }).from(storeTables).where(eq(storeTables.storeId, storeId));
  const taken = new Set(existing.map((t) => t.label.toLowerCase()));
  let order = existing.reduce((m, t) => Math.max(m, t.sortOrder + 1), 0);
  const rows = [];
  for (let n = from; n <= to; n++) {
    const label = `${prefix} ${n}`;
    if (!taken.has(label.toLowerCase())) rows.push({ storeId, label, code: shortCode(), sortOrder: order++ });
  }
  if (!rows.length) return fail("Those tables already exist.");
  await db.insert(storeTables).values(rows);
  refresh(storeId);
  return { ok: true, message: `Added ${rows.length} table${rows.length > 1 ? "s" : ""}.` };
}

export async function updateTable(storeId: string, tableId: string, patch: { label?: string; isActive?: boolean; newCode?: boolean }): Promise<ActionResult> {
  await requireStore(storeId, "tables");
  const set: Partial<typeof storeTables.$inferInsert> = {};
  if (patch.label !== undefined) {
    const label = patch.label.trim().slice(0, 30);
    if (!label) return fail("Enter a table name.");
    set.label = label;
  }
  if (patch.isActive !== undefined) set.isActive = patch.isActive;
  if (patch.newCode) set.code = shortCode(); // old printed QR stops working
  const db = await dbReady();
  await db.update(storeTables).set(set).where(and(eq(storeTables.id, tableId), eq(storeTables.storeId, storeId)));
  refresh(storeId);
  return { ok: true };
}

export async function deleteTable(storeId: string, tableId: string): Promise<ActionResult> {
  await requireStore(storeId, "tables");
  const db = await dbReady();
  await db.delete(storeTables).where(and(eq(storeTables.id, tableId), eq(storeTables.storeId, storeId)));
  refresh(storeId);
  return { ok: true };
}

/* ---------- Settings ---------- */

const settingsSchema = z.object({
  name: z.string().trim().min(2, "Enter the cafe name.").max(60),
  tagline: z.string().trim().max(80),
  address: z.string().trim().max(120),
  city: z.string().trim().max(40),
  phone: z.string().trim().max(20),
  logoUrl: z.string().max(500).refine((v) => v === "" || v.startsWith("/uploads/") || v.startsWith("https://"), "Invalid logo."),
  taxPercent: z.coerce.number().min(0, "GST can't be negative.").max(28, "GST above 28% isn't valid."),
  pricesIncludeTax: z.boolean(),
  acceptCounter: z.boolean(),
  acceptUpi: z.boolean(),
  upiId: z.string().trim().max(100),
  upiName: z.string().trim().max(40),
  acceptOnline: z.boolean(),
  prepBeforePayment: z.boolean(),
  allowTakeaway: z.boolean(),
  avgPrepMinutes: z.coerce.number().int().min(1).max(120),
});

export async function saveSettings(storeId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireStore(storeId, "settings");
  const raw = Object.fromEntries(form);
  const bool = (k: string) => raw[k] === "on";
  const parsed = settingsSchema.safeParse({
    ...raw,
    logoUrl: raw.logoUrl ?? "",
    pricesIncludeTax: bool("pricesIncludeTax"),
    acceptCounter: bool("acceptCounter"),
    acceptUpi: bool("acceptUpi"),
    acceptOnline: bool("acceptOnline"),
    prepBeforePayment: bool("prepBeforePayment"),
    allowTakeaway: bool("allowTakeaway"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return fail("Please fix the highlighted fields.", fieldErrors);
  }
  const s = parsed.data;
  if (s.acceptUpi && !isValidUpiId(s.upiId)) return fail("Please fix the highlighted fields.", { upiId: "Enter a valid UPI ID, like cafename@okaxis." });
  if (!s.acceptCounter && !s.acceptUpi && !s.acceptOnline) return fail("Turn on at least one way to pay.");

  const db = await dbReady();
  await db
    .update(stores)
    .set({
      name: s.name,
      tagline: s.tagline || null,
      address: s.address || null,
      city: s.city || null,
      phone: s.phone || null,
      logoUrl: s.logoUrl || null,
      taxBps: Math.round(s.taxPercent * 100),
      pricesIncludeTax: s.pricesIncludeTax,
      acceptCounter: s.acceptCounter,
      acceptUpi: s.acceptUpi,
      upiId: s.upiId || null,
      upiName: s.upiName || null,
      acceptOnline: s.acceptOnline,
      prepBeforePayment: s.prepBeforePayment,
      allowTakeaway: s.allowTakeaway,
      avgPrepMinutes: s.avgPrepMinutes,
      updatedAt: new Date(),
    })
    .where(eq(stores.id, storeId));
  refresh(storeId);
  return { ok: true, message: "Settings saved." };
}

/* ---------- Staff ---------- */

const staffSchema = z.object({
  name: z.string().trim().min(2, "Enter their name.").max(60),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().max(200).optional(),
  role: z.enum(["manager", "staff"]),
});

export async function addStaff(storeId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireStore(storeId, "staff");
  const parsed = staffSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return fail("Please fix the highlighted fields.", fieldErrors);
  }
  const { name, email, password, role } = parsed.data;
  const db = await dbReady();
  let user = await findUserByEmail(email);
  if (!user) {
    if (!password || password.length < 8) return fail("Please fix the highlighted fields.", { password: "Set a password of at least 8 characters for them." });
    [user] = await db.insert(users).values({ email, name, passwordHash: await hashPassword(password) }).returning();
  }
  const [already] = await db.select().from(storeMembers).where(and(eq(storeMembers.storeId, storeId), eq(storeMembers.userId, user.id))).limit(1);
  if (already) return fail("This person already has access.", { email: "Already on your team." });
  await db.insert(storeMembers).values({ storeId, userId: user.id, role });
  refresh(storeId);
  return { ok: true, message: `${name} can now sign in with ${email}.` };
}

export async function removeStaff(storeId: string, userId: string): Promise<ActionResult> {
  const { user } = await requireStore(storeId, "staff");
  if (userId === user.id) return fail("You can't remove yourself.");
  const db = await dbReady();
  await db.delete(storeMembers).where(and(eq(storeMembers.storeId, storeId), eq(storeMembers.userId, userId), ne(storeMembers.role, "owner")));
  refresh(storeId);
  return { ok: true };
}
