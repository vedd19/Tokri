"use client";
/**
 * The customer's cart, kept in the phone's local storage (one cart per cafe).
 * Prices here are only for display: the server recalculates everything.
 */
import { useSyncExternalStore } from "react";
import type { Diet } from "@/db/schema";

export type CartLine = {
  key: string;
  itemId: string;
  name: string;
  diet: Diet;
  unitPrice: number;
  quantity: number;
  optionIds: string[];
  optionNames: string[];
};

export type Cart = {
  lines: CartLine[];
  tableCode: string | null;
  tableLabel: string | null;
  tableSetAt: number;
};

const EMPTY: Cart = { lines: [], tableCode: null, tableLabel: null, tableSetAt: 0 };
const TABLE_TTL = 3 * 60 * 60 * 1000; // a scanned table is remembered for 3 hours

const cache = new Map<string, Cart>();
const listeners = new Set<() => void>();
const storageKey = (slug: string) => `tokri:cart:${slug}`;

function read(slug: string): Cart {
  if (cache.has(slug)) return cache.get(slug)!;
  let cart = EMPTY;
  try {
    const raw = localStorage.getItem(storageKey(slug));
    if (raw) cart = { ...EMPTY, ...JSON.parse(raw) };
  } catch {}
  if (cart.tableCode && Date.now() - cart.tableSetAt > TABLE_TTL) cart = { ...cart, tableCode: null, tableLabel: null };
  cache.set(slug, cart);
  return cart;
}

function write(slug: string, cart: Cart) {
  cache.set(slug, cart);
  try {
    localStorage.setItem(storageKey(slug), JSON.stringify(cart));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith("tokri:cart:")) {
      cache.clear();
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function lineKey(itemId: string, optionIds: string[]) {
  return `${itemId}|${[...optionIds].sort().join(",")}`;
}

export function useCart(slug: string) {
  const cart = useSyncExternalStore(subscribe, () => read(slug), () => EMPTY);
  const count = cart.lines.reduce((n, l) => n + l.quantity, 0);
  const subtotal = cart.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  return {
    cart,
    count,
    subtotal,
    add(line: Omit<CartLine, "key" | "quantity">, quantity = 1) {
      const c = read(slug);
      const key = lineKey(line.itemId, line.optionIds);
      const existing = c.lines.find((l) => l.key === key);
      const lines = existing
        ? c.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + quantity) } : l))
        : [...c.lines, { ...line, key, quantity }];
      write(slug, { ...c, lines });
    },
    setQuantity(key: string, quantity: number) {
      const c = read(slug);
      const lines = quantity <= 0 ? c.lines.filter((l) => l.key !== key) : c.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, quantity) } : l));
      write(slug, { ...c, lines });
    },
    /** Total quantity of an item across all option combinations. */
    quantityOf(itemId: string) {
      return cart.lines.filter((l) => l.itemId === itemId).reduce((n, l) => n + l.quantity, 0);
    },
    setTable(code: string | null, label: string | null) {
      const c = read(slug);
      if (c.tableCode === code && c.tableLabel === label) return;
      write(slug, { ...c, tableCode: code, tableLabel: label, tableSetAt: Date.now() });
    },
    clear() {
      const c = read(slug);
      write(slug, { ...c, lines: [] });
    },
  };
}

/* ---------- "My orders" on this phone ---------- */

export type RecentOrder = { id: string; slug: string; token: number; at: number };
const ORDERS_KEY = "tokri:orders";

export function rememberOrder(o: RecentOrder) {
  try {
    const list: RecentOrder[] = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
    const next = [o, ...list.filter((x) => x.id !== o.id)].slice(0, 10);
    localStorage.setItem(ORDERS_KEY, JSON.stringify(next));
  } catch {}
}

export function recentOrders(slug: string, withinMs = 6 * 3_600_000): RecentOrder[] {
  try {
    const list: RecentOrder[] = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
    return list.filter((o) => o.slug === slug && Date.now() - o.at < withinMs);
  } catch {
    return [];
  }
}
