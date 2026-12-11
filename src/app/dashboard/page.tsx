import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth/access";
import { storesForUser } from "@/lib/stores";
import { Badge, Card, Logo } from "@/components/ui";
import { logout } from "@/app/(auth)/actions";
import { NewOutletForm } from "./NewOutletForm";

export const metadata: Metadata = { title: "Your outlets" };

export default async function DashboardHome() {
  const user = await requireUser();
  const stores = await storesForUser(user.id);
  if (stores.length === 0 && user.isPlatformAdmin) redirect("/admin");
  if (stores.length === 1) redirect(`/dashboard/${stores[0].id}${stores[0].role === "staff" ? "/orders" : ""}`);

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <form action={logout}>
          <button className="min-h-11 rounded-xl px-3 font-semibold text-ink-2 hover:bg-muted">Sign out</button>
        </form>
      </div>
      <h1 className="font-display text-3xl font-bold">Hi {user.name.split(" ")[0]}</h1>
      <p className="mt-1 text-ink-2">{stores.length ? "Choose an outlet." : "You don't have access to any cafe yet. Ask the owner to add you, or create one below."}</p>
      <ul className="mt-6 space-y-3">
        {stores.map((s) => (
          <li key={s.id}>
            <Link href={`/dashboard/${s.id}${s.role === "staff" ? "/orders" : ""}`} className="flex min-h-16 items-center justify-between rounded-2xl border border-line bg-surface px-5 shadow-[var(--shadow-card)] hover:border-brand">
              <span>
                <span className="block font-bold">{s.name}</span>
                <span className="text-sm text-ink-3 capitalize">{s.role}</span>
              </span>
              <span className="flex items-center gap-3">
                {s.status === "suspended" && <Badge tone="danger">Paused</Badge>}
                <ArrowRight className="size-5 text-ink-3" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Card className="mt-8 p-5">
        <h2 className="font-bold">Add another outlet</h2>
        <p className="text-sm text-ink-3">Each outlet has its own menu, QR codes, staff and reports.</p>
        <NewOutletForm />
      </Card>
    </div>
  );
}
