"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { rupees } from "@/lib/format";
import type { Diet } from "@/db/schema";
import { Badge, ButtonLink, Button, Card, cn, DietMark, EmptyState, inputClass, Toggle } from "@/components/ui";
import { FoodImage } from "@/components/customer/FoodImage";
import { deleteCategory, moveCategory, saveCategory, setItemAvailability } from "@/app/dashboard/[storeId]/actions";

export type ManagerItem = { id: string; name: string; price: number; diet: Diet; categoryId: string | null; isAvailable: boolean; imageUrl: string | null; tags: string[] };
export type ManagerCategory = { id: string; name: string };

export function MenuManager({
  storeId,
  categories,
  items,
  mode,
}: {
  storeId: string;
  categories: ManagerCategory[];
  items: ManagerItem[];
  mode: "full" | "availability";
}) {
  const [query, setQuery] = useState("");
  const [onlySoldOut, setOnlySoldOut] = useState(false);
  const [, start] = useTransition();
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});
  const full = mode === "full";

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const avail = (i: ManagerItem) => optimistic[i.id] ?? i.isAvailable;
    const keep = (i: ManagerItem) => (!q || i.name.toLowerCase().includes(q)) && (!onlySoldOut || !avail(i));
    const list = categories.map((c) => ({ id: c.id, name: c.name, items: items.filter((i) => i.categoryId === c.id && keep(i)) }));
    const loose = items.filter((i) => !i.categoryId && keep(i));
    if (loose.length) list.push({ id: "", name: "No category", items: loose });
    return list;
  }, [categories, items, query, onlySoldOut, optimistic]);

  const soldOut = items.filter((i) => !(optimistic[i.id] ?? i.isAvailable)).length;

  function toggle(item: ManagerItem, value: boolean) {
    setOptimistic((o) => ({ ...o, [item.id]: value }));
    start(() => setItemAvailability(storeId, item.id, value));
  }

  if (items.length === 0 && full) {
    return (
      <div className="space-y-6">
        {full && <CategoryEditor storeId={storeId} categories={categories} />}
        <EmptyState
          icon={<Plus className="size-8" />}
          title="Add your first dish"
          action={
            <ButtonLink href={`/dashboard/${storeId}/menu/new`}>
              <Plus className="size-5" aria-hidden /> Add a dish
            </ButtonLink>
          }
        >
          Add name, price, photo, ingredients and tags. Customers see it the moment you save.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-56 flex-1">
            <span className="sr-only">Search dishes</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink-3" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search dishes" className={cn(inputClass, "pl-10")} />
          </label>
          <button
            onClick={() => setOnlySoldOut((v) => !v)}
            aria-pressed={onlySoldOut}
            className={cn("min-h-11 rounded-xl border px-4 font-semibold", onlySoldOut ? "border-danger bg-danger-soft text-danger" : "border-line-strong bg-surface text-ink-2")}
          >
            Sold out ({soldOut})
          </button>
        </div>

        {groups.map((g) =>
          g.items.length === 0 && (query || onlySoldOut) ? null : (
            <Card key={g.id || "none"} className="overflow-hidden">
              <h2 className="border-b border-line bg-muted/50 px-4 py-2.5 font-bold">
                {g.name} <span className="font-normal text-ink-3">· {g.items.length}</span>
              </h2>
              {g.items.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-ink-3">No dishes in this category yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {g.items.map((i) => {
                    const available = optimistic[i.id] ?? i.isAvailable;
                    return (
                      <li key={i.id} className={cn("flex items-center gap-3 px-4 py-3", !available && "bg-danger-soft/30")}>
                        <FoodImage src={i.imageUrl} name={i.name} className="size-14 shrink-0 rounded-xl" />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-2 font-semibold">
                            <DietMark diet={i.diet} /> <span className="truncate">{i.name}</span>
                          </p>
                          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
                            <span className="tabular">{rupees(i.price)}</span>
                            {i.tags.slice(0, 2).map((t) => (
                              <Badge key={t}>{t}</Badge>
                            ))}
                            {!available && <Badge tone="danger">Sold out</Badge>}
                          </p>
                        </div>
                        <div className="w-36 shrink-0">
                          <Toggle label={available ? "Available" : "Sold out"} checked={available} onChange={(v) => toggle(i, v)} />
                        </div>
                        {full && (
                          <Link href={`/dashboard/${storeId}/menu/${i.id}`} aria-label={`Edit ${i.name}`} className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-2 hover:bg-muted">
                            <Pencil className="size-5" />
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          ),
        )}
      </div>

      {full && (
        <aside className="space-y-4">
          <CategoryEditor storeId={storeId} categories={categories} />
        </aside>
      )}
    </div>
  );
}

function CategoryEditor({ storeId, categories }: { storeId: string; categories: ManagerCategory[] }) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: string } | void>) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (res && !res.ok) setError(res.error ?? "Something went wrong.");
    });

  return (
    <Card className="p-4">
      <h2 className="font-bold">Categories</h2>
      <p className="text-sm text-ink-3">Customers see them in this order.</p>
      <ul className="mt-3 space-y-1">
        {categories.map((c, i) => (
          <li key={c.id} className="flex items-center gap-1 rounded-xl px-1 hover:bg-muted/60">
            {editing?.id === c.id ? (
              <form
                className="flex flex-1 items-center gap-1 py-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(() => saveCategory(storeId, editing));
                  setEditing(null);
                }}
              >
                <label className="sr-only" htmlFor={`cat-${c.id}`}>
                  Category name
                </label>
                <input id={`cat-${c.id}`} autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={cn(inputClass, "min-h-10")} />
                <button type="submit" aria-label="Save" className="inline-flex size-10 items-center justify-center rounded-lg text-success">
                  <Check className="size-5" />
                </button>
                <button type="button" onClick={() => setEditing(null)} aria-label="Cancel" className="inline-flex size-10 items-center justify-center rounded-lg text-ink-3">
                  <X className="size-5" />
                </button>
              </form>
            ) : confirmDelete === c.id ? (
              <div className="flex flex-1 items-center justify-between gap-2 py-1.5 text-sm">
                <span>Delete “{c.name}”? Dishes stay, under “No category”.</span>
                <Button size="sm" variant="danger" onClick={() => run(() => deleteCategory(storeId, c.id))}>
                  Delete
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>
                  Keep
                </Button>
              </div>
            ) : (
              <>
                <span className="min-w-0 flex-1 truncate py-2 pl-2 font-medium">{c.name}</span>
                <button disabled={i === 0 || pending} onClick={() => run(() => moveCategory(storeId, c.id, -1))} aria-label={`Move ${c.name} up`} className="inline-flex size-9 items-center justify-center rounded-lg text-ink-3 hover:bg-surface disabled:opacity-30">
                  <ArrowUp className="size-4" />
                </button>
                <button disabled={i === categories.length - 1 || pending} onClick={() => run(() => moveCategory(storeId, c.id, 1))} aria-label={`Move ${c.name} down`} className="inline-flex size-9 items-center justify-center rounded-lg text-ink-3 hover:bg-surface disabled:opacity-30">
                  <ArrowDown className="size-4" />
                </button>
                <button onClick={() => setEditing({ id: c.id, name: c.name })} aria-label={`Rename ${c.name}`} className="inline-flex size-9 items-center justify-center rounded-lg text-ink-3 hover:bg-surface">
                  <Pencil className="size-4" />
                </button>
                <button onClick={() => setConfirmDelete(c.id)} aria-label={`Delete ${c.name}`} className="inline-flex size-9 items-center justify-center rounded-lg text-ink-3 hover:bg-danger-soft hover:text-danger">
                  <Trash2 className="size-4" />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const n = name;
          setName("");
          run(() => saveCategory(storeId, { name: n }));
        }}
      >
        <label htmlFor="new-cat" className="sr-only">
          New category
        </label>
        <input id="new-cat" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Coffee, Desserts" className={inputClass} />
        <Button type="submit" variant="secondary" disabled={pending}>
          Add
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
