import Link from "next/link";
import {
  BellRing,
  ChartColumn,
  ChefHat,
  CircleCheck,
  IndianRupee,
  ListChecks,
  QrCode,
  ScanLine,
  Smartphone,
  Timer,
  Utensils,
} from "lucide-react";
import { ButtonLink, Logo } from "@/components/ui";

const STEPS = [
  { icon: ScanLine, title: "Scan", text: "Customer scans the QR on the table. The menu opens in their browser. No app, no login." },
  { icon: Smartphone, title: "Order & pay", text: "They pick dishes, add choices, and pay by UPI or at the counter. They get a token number." },
  { icon: BellRing, title: "Get notified", text: "Kitchen taps “Ready”. The customer's phone rings and vibrates. They walk up and collect." },
];

const BENEFITS = [
  { icon: Timer, title: "Serve more people at peak hours", text: "No queue at the counter. Your staff cook instead of taking orders." },
  { icon: ListChecks, title: "No wrong orders", text: "Customers type their own order, with sizes, add-ons and notes. Nothing is misheard." },
  { icon: IndianRupee, title: "Zero-fee UPI", text: "Money goes straight to your UPI ID. Online gateway optional." },
  { icon: Utensils, title: "Change the menu in seconds", text: "New prices, photos, ingredients, tags. Mark items sold out instantly." },
  { icon: ChartColumn, title: "Know your numbers", text: "Daily sales, best sellers, busiest hours, payment split. On your phone." },
  { icon: ChefHat, title: "Simple kitchen screen", text: "Any tablet or phone. Big buttons. Rings for every new order." },
];

export default function Home() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl px-4 font-semibold text-ink-2 hover:bg-muted">
            Sign in
          </Link>
          <ButtonLink href="/signup">Start free</ButtonLink>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 lg:grid-cols-[1.15fr_1fr] lg:pt-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand-ink">
              <QrCode className="size-4" aria-hidden /> QR ordering for cafes & restaurants
            </p>
            <h1 className="mt-5 font-display text-4xl leading-[1.1] font-bold text-balance sm:text-5xl lg:text-6xl">
              Customers order and pay from the table. Your staff just cook.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-2">
              No more queue at the counter, shouting order numbers, or wrong orders in the rush. Set up in 10 minutes with the phone you already have.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/signup" size="lg">
                Set up your cafe free
              </ButtonLink>
              <ButtonLink href="/t/demo0002" size="lg" variant="secondary">
                Try the demo menu
              </ButtonLink>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-ink-2">
              {["No app for customers", "Works on any phone", "UPI or cash"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CircleCheck className="size-5 text-success" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Phone mock-up */}
          <div aria-hidden className="relative mx-auto w-full max-w-xs">
            <div className="absolute -inset-10 -z-10 rounded-full bg-brand/15 blur-3xl" />
            <div className="rounded-[2.5rem] border-8 border-ink bg-cream p-4 shadow-[var(--shadow-float)]">
              <p className="text-center text-xs font-semibold text-ink-3">Brew & Bite Café</p>
              <div className="mt-3 rounded-3xl bg-success p-5 text-center text-white">
                <p className="text-xs font-semibold tracking-widest uppercase opacity-80">Your token</p>
                <p className="font-display text-6xl leading-none font-bold">#042</p>
                <p className="mt-2 text-lg font-bold">Your order is ready!</p>
                <p className="text-sm opacity-90">Please collect it from the counter.</p>
              </div>
              <div className="mt-4 space-y-2 rounded-2xl bg-surface p-3 text-sm">
                <p className="flex justify-between">
                  <span>1 × Cappuccino</span>
                  <span>₹160</span>
                </p>
                <p className="flex justify-between">
                  <span>1 × Paneer Tikka Sandwich</span>
                  <span>₹210</span>
                </p>
                <p className="flex justify-between border-t border-line pt-2 font-bold">
                  <span>Paid by UPI</span>
                  <span>₹370</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section aria-labelledby="how" className="bg-surface py-20">
          <div className="mx-auto max-w-6xl px-5">
            <h2 id="how" className="font-display text-3xl font-bold sm:text-4xl">
              How it works
            </h2>
            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-3xl border border-line bg-cream p-6">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-brand text-white">
                    <s.icon className="size-6" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-xl font-bold">
                    {i + 1}. {s.title}
                  </h3>
                  <p className="mt-2 text-ink-2">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Benefits */}
        <section aria-labelledby="why" className="mx-auto max-w-6xl px-5 py-20">
          <h2 id="why" className="font-display text-3xl font-bold sm:text-4xl">
            Built for busy counters
          </h2>
          <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map((b) => (
              <div key={b.title} className="flex gap-4">
                <b.icon className="size-7 shrink-0 text-brand" aria-hidden />
                <div>
                  <h3 className="text-lg font-bold">{b.title}</h3>
                  <p className="mt-1 text-ink-2">{b.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-5 pb-20">
          <div className="rounded-[2rem] bg-ink px-6 py-14 text-center text-cream sm:px-12">
            <h2 className="font-display text-3xl font-bold text-balance sm:text-4xl">Ready for a calmer rush hour?</h2>
            <p className="mx-auto mt-3 max-w-xl text-cream/80">Add your menu, print your QR codes, and take your first order today.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/signup" size="lg">
                Set up your cafe free
              </ButtonLink>
              <ButtonLink href="/t/demo0002" size="lg" variant="secondary">
                See the customer view
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8 text-center text-sm text-ink-3">© {new Date().getFullYear()} Tokri · Made in India</footer>
    </div>
  );
}
