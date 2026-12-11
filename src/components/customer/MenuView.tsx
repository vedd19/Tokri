"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Flame, MapPin, Minus, Plus, Search, ShoppingBag, X } from "lucide-react";
import type { PublicMenu, PublicMenuItem } from "@/lib/stores";
import { formatToken, rupees } from "@/lib/format";
import { Badge, Button, cn, DietMark } from "@/components/ui";
import { Sheet } from "@/components/Sheet";
import { FoodImage } from "./FoodImage";
import { recentOrders, useCart, type RecentOrder } from "./cart-store";

type Props = { menu: PublicMenu; table: { code: string; label: string } | null };

export function MenuView({ menu, table }: Props) {
  const { store } = menu;
  const cartApi = useCart(store.slug);
  const [query, setQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [openItem, setOpenItem] = useState<PublicMenuItem | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentOrder[]>([]);
  const navRef = useRef<HTMLDivElement>(null);

  // Remember which table was scanned.
  const { setTable } = cartApi;
  useEffect(() => {
    if (table) setTable(table.code, table.label);
  }, [table, setTable]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser storage after mount
  useEffect(() => setRecent(recentOrders(store.slug)), [store.slug]);

  const accepting = store.status === "active" && store.isOpen;

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (i: PublicMenuItem) =>
      (!vegOnly || i.diet === "veg") &&
      (!q ||
        i.name.toLowerCase().includes(q) ||
        i.description?.toLowerCase().includes(q) ||
        i.tags.some((t) => t.toLowerCase().includes(q)) ||
        i.ingredients.some((t) => t.toLowerCase().includes(q)));
    const list = menu.categories.map((c) => ({ id: c.id, name: c.name, items: menu.items.filter((i) => i.categoryId === c.id && match(i)) }));
    const loose = menu.items.filter((i) => !i.categoryId && match(i));
    if (loose.length) list.push({ id: "more", name: "More", items: loose });
    return list.filter((s) => s.items.length);
  }, [menu, query, vegOnly]);

  // Highlight the category currently on screen.
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(`cat-${s.id}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id.slice(4));
      },
      { rootMargin: "-120px 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  useEffect(() => {
    if (!active) return;
    navRef.current?.querySelector(`[data-cat="${active}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [active]);

  function quickAdd(item: PublicMenuItem) {
    if (item.optionGroups.length) return setOpenItem(item);
    cartApi.add({ itemId: item.id, name: item.name, diet: item.diet, unitPrice: item.price, optionIds: [], optionNames: [] });
  }

  function removeOne(item: PublicMenuItem) {
    const lines = cartApi.cart.lines.filter((l) => l.itemId === item.id);
    const last = lines[lines.length - 1];
    if (last) cartApi.setQuantity(last.key, last.quantity - 1);
  }

  return (
    <div className="mx-auto min-h-dvh max-w-2xl bg-cream pb-32">
      {/* Header */}
      <header className="px-5 pt-6 pb-4">
        <div className="flex items-start gap-4">
          {store.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.logoUrl} alt="" className="size-14 rounded-2xl border border-line object-cover" />
          ) : (
            <div aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand font-display text-2xl font-bold text-white">
              {store.name.charAt(0)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl leading-tight font-bold text-balance">{store.name}</h1>
            {store.tagline && <p className="text-ink-2">{store.tagline}</p>}
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-3">
              {(store.address || store.city) && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" aria-hidden />
                  {[store.address, store.city].filter(Boolean).join(", ")}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden />~{store.avgPrepMinutes} min
              </span>
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {cartApi.cart.tableLabel ? (
            <Badge tone="brand" className="px-3 py-1 text-sm">
              Ordering for {cartApi.cart.tableLabel}
            </Badge>
          ) : (
            <Badge className="px-3 py-1 text-sm">Pick up at the counter</Badge>
          )}
          <Badge tone="success" className="px-3 py-1 text-sm">
            No app or login needed
          </Badge>
        </div>

        {!accepting && (
          <div role="status" className="mt-4 rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3 font-semibold text-warn">
            {store.status !== "active" ? "This cafe isn't taking online orders." : "Not taking orders right now. You can still browse the menu."}
          </div>
        )}

        {recent.length > 0 && (
          <div className="mt-4 space-y-2">
            {recent.slice(0, 2).map((o) => (
              <Link
                key={o.id}
                href={`/o/${o.id}`}
                className="flex min-h-12 items-center justify-between rounded-2xl bg-ink px-4 py-2 text-cream transition-transform active:scale-[0.99]"
              >
                <span className="font-semibold">Track your order {formatToken(o.token)}</span>
                <ArrowRight className="size-5" aria-hidden />
              </Link>
            ))}
          </div>
        )}
      </header>

      {/* Search + filters + category nav */}
      <div className="sticky top-0 z-20 border-b border-line bg-cream/95 backdrop-blur">
        <div className="flex gap-2 px-5 pt-3">
          <label className="relative flex-1">
            <span className="sr-only">Search the menu</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink-3" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes, ingredients…"
              className="h-11 w-full rounded-xl border border-line-strong bg-surface pl-10 pr-10 text-base placeholder:text-ink-3 focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/20"
            />
            {query && (
              <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-1 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-ink-3">
                <X className="size-4" />
              </button>
            )}
          </label>
          <button
            onClick={() => setVegOnly((v) => !v)}
            aria-pressed={vegOnly}
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors",
              vegOnly ? "border-veg bg-success-soft text-veg" : "border-line-strong bg-surface text-ink-2",
            )}
          >
            <DietMark diet="veg" /> Veg only
          </button>
        </div>
        <nav ref={navRef} aria-label="Menu sections" className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3">
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#cat-${s.id}`}
              data-cat={s.id}
              aria-current={active === s.id ? "true" : undefined}
              className={cn(
                "inline-flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors",
                active === s.id ? "bg-ink text-cream" : "bg-surface text-ink-2 ring-1 ring-line",
              )}
            >
              {s.name}
            </a>
          ))}
        </nav>
      </div>

      {/* Menu */}
      <main className="px-5">
        {sections.length === 0 && (
          <p className="py-16 text-center text-ink-2">
            {menu.items.length === 0 ? "The menu is being set up. Please check back soon." : "No dishes match your search."}
          </p>
        )}
        {sections.map((s) => (
          <section key={s.id} id={`cat-${s.id}`} aria-labelledby={`h-${s.id}`} className="pt-6">
            <h2 id={`h-${s.id}`} className="mb-1 font-display text-xl font-bold">
              {s.name} <span className="font-sans text-base font-normal text-ink-3">({s.items.length})</span>
            </h2>
            <ul className="divide-y divide-line">
              {s.items.map((item) => (
                <MenuRow
                  key={item.id}
                  item={item}
                  qty={cartApi.quantityOf(item.id)}
                  canOrder={accepting}
                  onOpen={() => setOpenItem(item)}
                  onAdd={() => quickAdd(item)}
                  onRemove={() => removeOne(item)}
                />
              ))}
            </ul>
          </section>
        ))}
        <p className="py-10 text-center text-xs text-ink-3">
          {store.pricesIncludeTax ? "Prices include GST." : `GST of ${store.taxBps / 100}% is added at checkout.`} Powered by Tokri
        </p>
      </main>

      {/* Cart bar */}
      {cartApi.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Link
            href={`/s/${store.slug}/checkout`}
            className="mx-auto flex min-h-14 max-w-2xl animate-rise items-center justify-between rounded-2xl bg-brand px-5 text-white shadow-[var(--shadow-float)] transition-transform active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <ShoppingBag className="size-5" aria-hidden />
              <span className="font-semibold">
                {cartApi.count} item{cartApi.count > 1 ? "s" : ""} · <span className="tabular">{rupees(cartApi.subtotal)}</span>
              </span>
            </span>
            <span className="flex items-center gap-1 font-bold">
              View cart <ArrowRight className="size-5" aria-hidden />
            </span>
          </Link>
        </div>
      )}

      <ItemSheet item={openItem} onClose={() => setOpenItem(null)} canOrder={accepting} slug={store.slug} />
    </div>
  );
}

function MenuRow({
  item,
  qty,
  canOrder,
  onOpen,
  onAdd,
  onRemove,
}: {
  item: PublicMenuItem;
  qty: number;
  canOrder: boolean;
  onOpen: () => void;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const soldOut = !item.isAvailable;
  const highlight = item.tags.find((t) => /bestseller|chef|special|new|seasonal|favourite/i.test(t));
  return (
    <li className={cn("flex gap-4 py-5", soldOut && "opacity-60")}>
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className="flex items-center gap-2">
          <DietMark diet={item.diet} />
          {highlight && <Badge tone="gold">{highlight}</Badge>}
        </span>
        <span className="mt-1.5 block text-[17px] leading-snug font-bold text-ink">{item.name}</span>
        <span className="mt-0.5 flex items-center gap-2 font-semibold text-ink tabular">
          {rupees(item.price)}
          {item.spiceLevel > 0 && (
            <span className="inline-flex text-danger" aria-label={`Spice level ${item.spiceLevel} of 3`}>
              {Array.from({ length: item.spiceLevel }, (_, i) => (
                <Flame key={i} className="size-3.5" aria-hidden />
              ))}
            </span>
          )}
        </span>
        {item.description && <span className="mt-1 line-clamp-2 block text-[15px] text-ink-2">{item.description}</span>}
      </button>
      <div className="relative w-28 shrink-0 sm:w-32">
        <button onClick={onOpen} className="block w-full" tabIndex={-1} aria-hidden>
          <FoodImage src={item.imageUrl} name={item.name} className="aspect-square w-full rounded-2xl" />
        </button>
        <div className="absolute inset-x-2 -bottom-3">
          {soldOut ? (
            <span className="flex h-10 items-center justify-center rounded-xl border border-line bg-surface text-sm font-bold text-ink-3 shadow-sm">Sold out</span>
          ) : !canOrder ? null : qty > 0 ? (
            <div className="flex h-10 items-center justify-between rounded-xl bg-brand text-white shadow-md">
              <button onClick={onRemove} aria-label={`Remove one ${item.name}`} className="inline-flex h-10 w-10 items-center justify-center">
                <Minus className="size-4" />
              </button>
              <span className="font-bold tabular" aria-live="polite">
                {qty}
              </span>
              <button onClick={onAdd} aria-label={`Add one more ${item.name}`} className="inline-flex h-10 w-10 items-center justify-center">
                <Plus className="size-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onAdd}
              aria-label={`Add ${item.name}`}
              className="flex h-10 w-full items-center justify-center gap-1 rounded-xl border border-brand/40 bg-surface font-bold text-brand shadow-md transition-colors hover:bg-brand-soft"
            >
              ADD <Plus className="size-4" aria-hidden />
            </button>
          )}
        </div>
        {item.optionGroups.length > 0 && !soldOut && canOrder && (
          <p className="mt-4 text-center text-xs text-ink-3">Customisable</p>
        )}
      </div>
    </li>
  );
}

function ItemSheet({ item, onClose, canOrder, slug }: { item: PublicMenuItem | null; onClose: () => void; canOrder: boolean; slug: string }) {
  const cartApi = useCart(slug);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [error, setError] = useState<string | null>(null);

  // Pre-select the first option of required single-choice groups.
  useEffect(() => {
    if (!item) return;
    const init: Record<string, string[]> = {};
    for (const g of item.optionGroups) init[g.id] = g.min >= 1 && g.max === 1 && g.options[0] ? [g.options[0].id] : [];
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the form each time a new dish opens
    setSelected(init);
    setQty(1);
    setError(null);
  }, [item]);

  if (!item) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;

  const chosen = item.optionGroups.flatMap((g) => g.options.filter((o) => selected[g.id]?.includes(o.id)));
  const unit = item.price + chosen.reduce((s, o) => s + o.price, 0);

  function toggle(groupId: string, optionId: string, max: number) {
    setError(null);
    setSelected((prev) => {
      const cur = prev[groupId] ?? [];
      if (max === 1) return { ...prev, [groupId]: [optionId] };
      if (cur.includes(optionId)) return { ...prev, [groupId]: cur.filter((x) => x !== optionId) };
      if (cur.length >= max) return prev;
      return { ...prev, [groupId]: [...cur, optionId] };
    });
  }

  function add() {
    if (!item) return;
    for (const g of item.optionGroups) {
      if ((selected[g.id]?.length ?? 0) < g.min) return setError(`Please choose ${g.name.toLowerCase()}.`);
    }
    cartApi.add(
      { itemId: item.id, name: item.name, diet: item.diet, unitPrice: unit, optionIds: chosen.map((o) => o.id), optionNames: chosen.map((o) => o.name) },
      qty,
    );
    onClose();
  }

  return (
    <Sheet
      open={!!item}
      onClose={onClose}
      title={item.name}
      footer={
        canOrder && item.isAvailable ? (
          <div className="flex items-center gap-3">
            <div className="flex h-12 items-center rounded-xl border border-line-strong">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Fewer" className="inline-flex size-12 items-center justify-center">
                <Minus className="size-4" />
              </button>
              <span className="w-6 text-center font-bold tabular" aria-live="polite">
                {qty}
              </span>
              <button onClick={() => setQty((q) => Math.min(50, q + 1))} aria-label="More" className="inline-flex size-12 items-center justify-center">
                <Plus className="size-4" />
              </button>
            </div>
            <Button size="lg" block onClick={add}>
              Add · <span className="tabular">{rupees(unit * qty)}</span>
            </Button>
          </div>
        ) : (
          <p className="text-center font-semibold text-ink-3">{item.isAvailable ? "Not taking orders right now" : "Sold out for now"}</p>
        )
      }
    >
      <FoodImage src={item.imageUrl} name={item.name} className="-mx-5 -mt-4 mb-4 aspect-[16/9] w-[calc(100%+2.5rem)] max-w-none" />
      <div className="flex flex-wrap items-center gap-2">
        <DietMark diet={item.diet} />
        <span className="text-sm text-ink-2">{item.diet === "veg" ? "Vegetarian" : item.diet === "egg" ? "Contains egg" : "Non-vegetarian"}</span>
        {item.tags.map((t) => (
          <Badge key={t} tone={/bestseller|chef|special/i.test(t) ? "gold" : "neutral"}>
            {t}
          </Badge>
        ))}
      </div>
      <p className="mt-2 text-xl font-bold tabular">{rupees(item.price)}</p>
      {item.description && <p className="mt-2 text-ink-2">{item.description}</p>}
      {item.ingredients.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-bold tracking-wide text-ink-3 uppercase">Ingredients</h3>
          <p className="mt-1 text-ink-2">{item.ingredients.join(", ")}</p>
        </div>
      )}
      {item.prepMinutes && <p className="mt-3 text-sm text-ink-3">Takes about {item.prepMinutes} min</p>}

      {item.optionGroups.map((g) => (
        <fieldset key={g.id} className="mt-6">
          <legend className="flex w-full items-baseline justify-between">
            <span className="font-bold">{g.name}</span>
            <span className="text-sm text-ink-3">
              {g.min >= 1 ? (g.max === 1 ? "Required · pick 1" : `Pick ${g.min}–${g.max}`) : g.max === 1 ? "Optional" : `Optional · up to ${g.max}`}
            </span>
          </legend>
          <div className="mt-2 divide-y divide-line rounded-xl border border-line">
            {g.options.map((o) => {
              const on = selected[g.id]?.includes(o.id) ?? false;
              return (
                <label key={o.id} className="flex min-h-12 cursor-pointer items-center gap-3 px-4">
                  <input
                    type={g.max === 1 ? "radio" : "checkbox"}
                    name={`opt-${g.id}`}
                    checked={on}
                    onChange={() => toggle(g.id, o.id, g.max)}
                    className="size-5 accent-[var(--color-brand)]"
                  />
                  <span className="flex-1">{o.name}</span>
                  {o.price > 0 && <span className="text-ink-2 tabular">+{rupees(o.price)}</span>}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      {error && (
        <p role="alert" className="mt-4 font-semibold text-danger">
          {error}
        </p>
      )}
    </Sheet>
  );
}
