import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-12 text-cream lg:flex">
        <Link href="/">
          <Logo light />
        </Link>
        <div>
          <p className="font-display text-4xl leading-tight font-bold text-balance">
            Your customers order and pay from their table. Your team just cooks.
          </p>
          <ul className="mt-8 space-y-3 text-lg text-cream/85">
            {["No more queue at the counter", "No order mistakes from shouting", "Know your best sellers and busiest hours"].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <CircleCheck className="size-5 text-brand-soft" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-cream/60">Made for cafes and restaurants in India</p>
        <div aria-hidden className="absolute -right-24 -bottom-24 size-96 rounded-full bg-brand/25 blur-3xl" />
      </aside>
      <main className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-8 inline-block lg:hidden">
            <Logo />
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
