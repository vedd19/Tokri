"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { dbReady } from "@/db";
import { stores } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/access";

export async function setStoreStatus(storeId: string, status: "active" | "suspended") {
  await requireAdmin();
  const db = await dbReady();
  await db.update(stores).set({ status, updatedAt: new Date() }).where(eq(stores.id, storeId));
  revalidatePath("/admin", "layout");
}

export async function setStorePlan(storeId: string, form: FormData) {
  await requireAdmin();
  const plan = String(form.get("plan"));
  if (!["trial", "starter", "growth", "pro"].includes(plan)) return;
  const db = await dbReady();
  await db
    .update(stores)
    .set({ plan: plan as "trial", updatedAt: new Date() })
    .where(eq(stores.id, storeId));
  revalidatePath("/admin", "layout");
}
