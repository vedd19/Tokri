import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./SignupForm";

export const metadata: Metadata = { title: "Set up your cafe" };

export default function SignupPage() {
  return (
    <>
      <h1 className="font-display text-3xl font-bold">Set up your cafe</h1>
      <p className="mt-1 text-ink-2">Takes 2 minutes. Add your menu, print your QR codes, start taking orders.</p>
      <SignupForm />
      <p className="mt-6 text-center text-ink-2">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
