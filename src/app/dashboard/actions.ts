"use server";
import { redirect } from "next/navigation";
import { dbReady } from "@/db";
import { requireUser } from "@/lib/auth/access";
import { createStore } from "@/lib/stores";

/** Owners with more than one outlet (chains) add another store here. */
export async function createOutlet(_prev: { error?: string } | null, form: FormData) {
  const user = await requireUser();
  const name = String(form.get("name") ?? "").trim().slice(0, 60);
  const city = String(form.get("city") ?? "").trim().slice(0, 40);
  if (name.length < 2) return { error: "Enter the outlet's name." };
  const db = await dbReady();
  const store = await createStore(db, user.id, { name, city });
  redirect(`/dashboard/${store.id}?welcome=1`);
}
