"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbReady } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { endSession, startSession } from "@/lib/auth/session";
import { createStore, findUserByEmail, storesForUser } from "@/lib/stores";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export type AuthState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> } | null;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(1, "Enter your password."),
});

export async function login(_prev: AuthState, form: FormData): Promise<AuthState> {
  const values = { email: String(form.get("email") ?? "") };
  if (!rateLimit(`login:${clientIp(await headers())}`, 10, 5 * 60_000))
    return { error: "Too many attempts. Please wait a few minutes.", values };
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };

  const user = await findUserByEmail(parsed.data.email);
  // Same message either way, so nobody can find out which emails have accounts.
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash)))
    return { error: "Email or password is incorrect.", values };

  await startSession(user.id);
  if (user.isPlatformAdmin) redirect("/admin");
  const mine = await storesForUser(user.id);
  redirect(mine.length === 1 ? `/dashboard/${mine[0].id}/orders` : "/dashboard");
}

const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(60),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters.").max(200),
  storeName: z.string().trim().min(2, "Enter your cafe's name.").max(60),
  city: z.string().trim().max(40).optional(),
});

export async function signup(_prev: AuthState, form: FormData): Promise<AuthState> {
  const raw = Object.fromEntries(form) as Record<string, string>;
  const values = { name: raw.name ?? "", email: raw.email ?? "", storeName: raw.storeName ?? "", city: raw.city ?? "" };
  if (!rateLimit(`signup:${clientIp(await headers())}`, 5, 60 * 60_000))
    return { error: "Too many sign-ups from this network. Please try later.", values };

  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors, values };
  }
  const input = parsed.data;
  if (await findUserByEmail(input.email))
    return { fieldErrors: { email: "An account with this email already exists. Sign in instead." }, values };

  const db = await dbReady();
  const [user] = await db
    .insert(users)
    .values({ email: input.email, name: input.name, passwordHash: await hashPassword(input.password) })
    .returning();
  const store = await createStore(db, user.id, { name: input.storeName, city: input.city });
  await startSession(user.id);
  redirect(`/dashboard/${store.id}?welcome=1`);
}

export async function logout() {
  await endSession();
  redirect("/login");
}
