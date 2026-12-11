import Link from "next/link";
import { requireAdmin } from "@/lib/auth/access";
import { Logo } from "@/components/ui";
import { logout } from "@/app/(auth)/actions";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireAdmin();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 bg-ink">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2 sm:px-6 lg:px-8">
          <Link href="/admin" className="flex items-center gap-2">
            <Logo light />
            <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-bold tracking-wide text-cream uppercase">Admin</span>
          </Link>
          <nav aria-label="Admin" className="ml-4 hidden gap-1 sm:flex">
            <Link href="/admin" className="inline-flex min-h-10 items-center rounded-lg px-3 font-semibold text-cream/85 hover:bg-white/10">
              Overview
            </Link>
          </nav>
          <span className="ml-auto hidden text-sm text-cream/70 sm:inline">{user.email}</span>
          <form action={logout}>
            <button className="min-h-10 rounded-lg px-3 text-sm font-semibold text-cream hover:bg-white/10">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
