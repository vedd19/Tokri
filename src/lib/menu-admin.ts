import { and, asc, eq, isNull } from "drizzle-orm";
import { dbReady } from "@/db";
import { categories, menuItems } from "@/db/schema";

/** Menu data for the merchant's own screens (includes sold-out items). */
export async function getMenuForManager(storeId: string) {
  const db = await dbReady();
  const cats = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(eq(categories.storeId, storeId))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
  const items = await db
    .select({
      id: menuItems.id,
      name: menuItems.name,
      price: menuItems.price,
      diet: menuItems.diet,
      categoryId: menuItems.categoryId,
      isAvailable: menuItems.isAvailable,
      imageUrl: menuItems.imageUrl,
      tags: menuItems.tags,
    })
    .from(menuItems)
    .where(and(eq(menuItems.storeId, storeId), isNull(menuItems.deletedAt)))
    .orderBy(asc(menuItems.sortOrder), asc(menuItems.name));
  return { categories: cats, items };
}

export async function getMenuItem(storeId: string, itemId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(itemId)) return null;
  const db = await dbReady();
  const [item] = await db
    .select()
    .from(menuItems)
    .where(and(eq(menuItems.id, itemId), eq(menuItems.storeId, storeId), isNull(menuItems.deletedAt)))
    .limit(1);
  return item ?? null;
}
