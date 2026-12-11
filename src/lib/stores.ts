import { and, asc, eq, isNull, like } from "drizzle-orm";
import { dbReady, type DB } from "@/db";
import { categories, menuItems, storeMembers, stores, storeTables, users } from "@/db/schema";
import { slugify } from "@/lib/format";
import { shortCode } from "@/lib/ids";

export async function uniqueSlug(db: DB, name: string): Promise<string> {
  const base = slugify(name) || "cafe";
  const taken = await db.select({ slug: stores.slug }).from(stores).where(like(stores.slug, `${base}%`));
  const set = new Set(taken.map((t) => t.slug));
  if (!set.has(base)) return base;
  for (let i = 2; i < 1000; i++) if (!set.has(`${base}-${i}`)) return `${base}-${i}`;
  return `${base}-${shortCode(4)}`;
}

export async function createStore(db: DB, ownerId: string, input: { name: string; city?: string | null }) {
  const slug = await uniqueSlug(db, input.name);
  return db.transaction(async (tx) => {
    const [store] = await tx
      .insert(stores)
      .values({ name: input.name, city: input.city || null, slug })
      .returning();
    await tx.insert(storeMembers).values({ storeId: store.id, userId: ownerId, role: "owner" });
    await tx.insert(storeTables).values({ storeId: store.id, label: "Counter", code: shortCode(), sortOrder: 0 });
    return store;
  });
}

export async function storesForUser(userId: string) {
  const db = await dbReady();
  return db
    .select({ id: stores.id, name: stores.name, slug: stores.slug, role: storeMembers.role, status: stores.status })
    .from(storeMembers)
    .innerJoin(stores, eq(stores.id, storeMembers.storeId))
    .where(eq(storeMembers.userId, userId))
    .orderBy(asc(stores.name));
}

/** Everything the customer menu page needs, in one call. */
export async function getPublicMenu(slug: string) {
  const db = await dbReady();
  const [store] = await db.select().from(stores).where(eq(stores.slug, slug)).limit(1);
  if (!store) return null;
  const cats = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(eq(categories.storeId, store.id))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
  const items = await db
    .select({
      id: menuItems.id,
      categoryId: menuItems.categoryId,
      name: menuItems.name,
      description: menuItems.description,
      price: menuItems.price,
      imageUrl: menuItems.imageUrl,
      diet: menuItems.diet,
      ingredients: menuItems.ingredients,
      tags: menuItems.tags,
      spiceLevel: menuItems.spiceLevel,
      prepMinutes: menuItems.prepMinutes,
      optionGroups: menuItems.optionGroups,
      isAvailable: menuItems.isAvailable,
    })
    .from(menuItems)
    .where(and(eq(menuItems.storeId, store.id), isNull(menuItems.deletedAt)))
    .orderBy(asc(menuItems.sortOrder), asc(menuItems.name));
  return {
    store: {
      id: store.id,
      slug: store.slug,
      name: store.name,
      tagline: store.tagline,
      address: store.address,
      city: store.city,
      logoUrl: store.logoUrl,
      status: store.status,
      isOpen: store.isOpen,
      taxBps: store.taxBps,
      pricesIncludeTax: store.pricesIncludeTax,
      acceptCounter: store.acceptCounter,
      acceptUpi: store.acceptUpi && !!store.upiId,
      acceptOnline: store.acceptOnline,
      allowTakeaway: store.allowTakeaway,
      avgPrepMinutes: store.avgPrepMinutes,
    },
    categories: cats,
    items,
  };
}
export type PublicMenu = NonNullable<Awaited<ReturnType<typeof getPublicMenu>>>;
export type PublicMenuItem = PublicMenu["items"][number];

export async function getTableByCode(code: string) {
  const db = await dbReady();
  const [row] = await db
    .select({ code: storeTables.code, label: storeTables.label, isActive: storeTables.isActive, slug: stores.slug })
    .from(storeTables)
    .innerJoin(stores, eq(stores.id, storeTables.storeId))
    .where(eq(storeTables.code, code))
    .limit(1);
  return row ?? null;
}

export async function findUserByEmail(email: string) {
  const db = await dbReady();
  const [u] = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase())).limit(1);
  return u ?? null;
}
