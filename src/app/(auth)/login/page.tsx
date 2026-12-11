import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.isPlatformAdmin ? "/admin" : "/dashboard");
  return (
    <>
      <h1 className="font-display text-3xl font-bold">Welcome back</h1>
      <p className="mt-1 text-ink-2">Sign in to see your orders and menu.</p>
      <LoginForm />
      <p className="mt-6 text-center text-ink-2">
        New to Tokri?{" "}
        <Link href="/signup" className="font-semibold text-brand underline-offset-4 hover:underline">
          Set up your cafe for free
        </Link>
      </p>
    </>
  );
}
