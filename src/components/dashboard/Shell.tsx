"use client";
import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartColumn,
  ExternalLink,
  ListChecks,
  LogOut,
  Menu as MenuIcon,
  QrCode,
  Receipt,
  Settings,
  Shield,
  Store,
  UtensilsCrossed,
  Users,
  X,
} from "lucide-react";
import { cn, Logo } from "@/components/ui";
import { logout } from "@/app/(auth)/actions";
import { setStoreOpen } from "@/app/dashboard/[storeId]/actions";

export type NavKey = "overview" | "orders" | "menu" | "availability" | "tables" | "staff" | "settings";

const NAV: Record<NavKey, { label: string; path: string; icon: typeof Receipt }> = {
  overview: { label: "Overview", path: "", icon: ChartColumn },
  orders: { label: "Live orders", path: "/orders", icon: Receipt },
  menu: { label: "Menu", path: "/menu", icon: UtensilsCrossed },
  availability: { label: "Sold out items", path: "/availability", icon: ListChecks },
  tables: { label: "Tables & QR", path: "/tables", icon: QrCode },
  staff: { label: "Staff", path: "/staff", icon: Users },
  settings: { label: "Settings", path: "/settings", icon: Settings },
};

export function DashboardShell(props: {
  storeId: string;
  storeName: string;
  storeSlug: string;
  isOpen: boolean;
  suspended: boolean;
  canToggleOpen: boolean;
  userName: string;
  role: string;
  isAdmin: boolean;
  nav: NavKey[];
  otherStores: { id: string; name: string }[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const base = `/dashboard/${props.storeId}`;
  const isActive = (path: string) => (path === "" ? pathname === base : pathname.startsWith(base + path));

  const links = (
    <nav aria-label="Dashboard" className="space-y-1">
      {props.nav.map((key) => {
        const item = NAV[key];
        const active = isActive(item.path);
        return (
          <Link
            key={key}
            href={base + item.path}
            onClick={() => setMenuOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold transition-colors",
              active ? "bg-brand text-white" : "text-cream/80 hover:bg-white/10 hover:text-cream",
            )}
          >
            <item.icon className="size-5" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="space-y-3 border-t border-white/10 pt-4">
      <a
        href={`/s/${props.storeSlug}`}
        target="_blank"
        rel="noreferrer"
        className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm text-cream/80 hover:bg-white/10"
      >
        <ExternalLink className="size-4" aria-hidden /> View customer menu
      </a>
      {props.isAdmin && (
        <Link href="/admin" className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm text-cream/80 hover:bg-white/10">
          <Shield className="size-4" aria-hidden /> Back to admin
        </Link>
      )}
      {props.otherStores.length > 0 && (
        <Link href="/dashboard" className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm text-cream/80 hover:bg-white/10">
          <Store className="size-4" aria-hidden /> Switch outlet
        </Link>
      )}
      <div className="flex items-center justify-between gap-2 px-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-cream">{props.userName}</p>
          <p className="text-xs text-cream/60 capitalize">{props.isAdmin ? "Platform admin" : props.role}</p>
        </div>
        <form action={logout}>
          <button type="submit" aria-label="Sign out" className="inline-flex size-10 items-center justify-center rounded-lg text-cream/80 hover:bg-white/10">
            <LogOut className="size-5" />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:pl-64 print:pl-0">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-6 bg-ink p-4 lg:flex">
        <Link href="/dashboard" className="px-2 pt-1">
          <Logo light />
        </Link>
        <StoreBadge {...props} />
        <div className="flex-1 overflow-y-auto">{links}</div>
        {footer}
      </aside>

      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 bg-ink px-3 py-2 lg:hidden">
        <button onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen} className="inline-flex size-11 items-center justify-center rounded-lg text-cream">
          <MenuIcon className="size-6" />
        </button>
        <p className="min-w-0 flex-1 truncate font-semibold text-cream">{props.storeName}</p>
        <OpenSwitch {...props} compact />
      </header>
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-ink/60" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-rise flex-col gap-6 bg-ink p-4">
            <div className="flex items-center justify-between">
              <Logo light />
              <button onClick={() => setMenuOpen(false)} aria-label="Close menu" className="inline-flex size-11 items-center justify-center text-cream">
                <X className="size-6" />
              </button>
            </div>
            <StoreBadge {...props} />
            <div className="flex-1 overflow-y-auto">{links}</div>
            {footer}
          </div>
        </div>
      )}

      {props.suspended && (
        <div role="alert" className="bg-danger px-4 py-2 text-center text-sm font-semibold text-white">
          This cafe is paused by Tokri support. Customers can&apos;t order. Please contact support.
        </div>
      )}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 print:max-w-none print:p-0">{props.children}</main>
    </div>
  );
}

function StoreBadge(props: { storeName: string; isOpen: boolean; canToggleOpen: boolean; storeId: string }) {
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <p className="truncate font-semibold text-cream">{props.storeName}</p>
      <OpenSwitch {...props} />
    </div>
  );
}

function OpenSwitch({ isOpen, canToggleOpen, storeId, compact }: { isOpen: boolean; canToggleOpen: boolean; storeId: string; compact?: boolean }) {
  const [pending, start] = useTransition();
  const label = isOpen ? "Taking orders" : "Not taking orders";
  if (!canToggleOpen)
    return (
      <p className={cn("mt-1 flex items-center gap-2 text-sm", isOpen ? "text-success-soft" : "text-warn-soft")}>
        <span className={cn("size-2 rounded-full", isOpen ? "bg-green-400" : "bg-amber-400")} aria-hidden /> {label}
      </p>
    );
  return (
    <button
      onClick={() => start(() => setStoreOpen(storeId, !isOpen))}
      disabled={pending}
      aria-pressed={isOpen}
      aria-label={`${label}. Tap to ${isOpen ? "pause" : "resume"} orders`}
      className={cn(
        "flex items-center gap-2 rounded-full text-sm font-semibold transition-opacity disabled:opacity-60",
        compact ? "min-h-10 px-3" : "mt-2 min-h-9 w-full px-3",
        isOpen ? "bg-green-500/15 text-green-300" : "bg-amber-500/15 text-amber-300",
      )}
    >
      <span className={cn("size-2.5 rounded-full", isOpen ? "bg-green-400" : "bg-amber-400")} aria-hidden />
      {compact ? (isOpen ? "Open" : "Paused") : label}
    </button>
  );
}
