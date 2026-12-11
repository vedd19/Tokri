"use client";
import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import type { Diet, OptionGroup } from "@/db/schema";
import { rupees, toPaise } from "@/lib/format";
import { Badge, Button, Card, cn, DietMark, Field, inputClass, Spinner, Toggle } from "@/components/ui";
import { FoodImage } from "@/components/customer/FoodImage";
import { deleteMenuItem, saveMenuItem } from "@/app/dashboard/[storeId]/actions";

const TAG_SUGGESTIONS = ["Bestseller", "Chef's special", "New", "Spicy", "Jain", "Vegan", "Gluten-free", "Seasonal", "Kids love it", "Healthy"];
const rid = () => Math.random().toString(36).slice(2, 10);

type EditableGroup = { id: string; name: string; required: boolean; max: number; options: { id: string; name: string; price: string }[] };

export type EditorItem = {
  id?: string;
  name: string;
  description: string | null;
  price: number;
  categoryId: string | null;
  diet: Diet;
  ingredients: string[];
  tags: string[];
  spiceLevel: number;
  prepMinutes: number | null;
  imageUrl: string | null;
  isAvailable: boolean;
  optionGroups: OptionGroup[];
};

export function ItemEditor({ storeId, categories, item }: { storeId: string; categories: { id: string; name: string }[]; item?: EditorItem }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [price, setPrice] = useState(item ? String(item.price / 100) : "");
  const [categoryId, setCategoryId] = useState<string>(item?.categoryId ?? categories[0]?.id ?? "");
  const [diet, setDiet] = useState<Diet>(item?.diet ?? "veg");
  const [ingredients, setIngredients] = useState<string[]>(item?.ingredients ?? []);
  const [tags, setTags] = useState<string[]>(item?.tags ?? []);
  const [spice, setSpice] = useState(item?.spiceLevel ?? 0);
  const [prep, setPrep] = useState(item?.prepMinutes ? String(item.prepMinutes) : "");
  const [imageUrl, setImageUrl] = useState<string | null>(item?.imageUrl ?? null);
  const [available, setAvailable] = useState(item?.isAvailable ?? true);
  const [groups, setGroups] = useState<EditableGroup[]>(
    (item?.optionGroups ?? []).map((g) => ({ id: g.id, name: g.name, required: g.min > 0, max: g.max, options: g.options.map((o) => ({ id: o.id, name: o.name, price: String(o.price / 100) })) })),
  );
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setUploading(true);
    setErrors((e) => ({ ...e, imageUrl: "" }));
    const body = new FormData();
    body.append("file", file);
    try {
      const res = await fetch(`/api/stores/${storeId}/uploads`, { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setImageUrl(data.url);
    } catch (err) {
      setErrors((e) => ({ ...e, imageUrl: (err as Error).message || "Upload failed." }));
    } finally {
      setUploading(false);
    }
  }

  function save() {
    const errs: Record<string, string> = {};
    const paise = toPaise(price);
    if (!name.trim()) errs.name = "Enter the dish name.";
    if (price.trim() === "" || paise === null) errs.price = "Enter a price in rupees, e.g. 180.";
    const prepNum = prep.trim() ? Number(prep) : null;
    if (prepNum !== null && (!Number.isInteger(prepNum) || prepNum < 1 || prepNum > 180)) errs.prep = "Use whole minutes between 1 and 180.";

    const optionGroups: OptionGroup[] = [];
    groups.forEach((g, gi) => {
      if (!g.name.trim()) errs[`g${gi}`] = "Give this choice a name, e.g. Size.";
      const options = g.options.map((o) => ({ id: o.id, name: o.name.trim(), price: toPaise(o.price || "0") ?? -1 }));
      if (!options.length || options.some((o) => !o.name)) errs[`g${gi}`] ||= "Every option needs a name.";
      if (options.some((o) => o.price < 0)) errs[`g${gi}`] ||= "Check the extra prices.";
      const max = Math.max(1, Math.min(g.max, options.length));
      optionGroups.push({ id: g.id, name: g.name.trim(), min: g.required ? 1 : 0, max, options });
    });

    setErrors(errs);
    if (Object.values(errs).some(Boolean)) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setFormError(null);
    start(async () => {
      const res = await saveMenuItem(storeId, {
        id: item?.id,
        name: name.trim(),
        description: description.trim(),
        price: paise!,
        categoryId: categoryId || null,
        diet,
        ingredients,
        tags,
        spiceLevel: spice,
        prepMinutes: prepNum,
        imageUrl,
        isAvailable: available,
        optionGroups,
      });
      if (!res.ok) {
        setFormError(res.error);
        if (res.fieldErrors) setErrors(res.fieldErrors);
        return;
      }
      router.push(`/dashboard/${storeId}/menu`);
    });
  }

  const previewPrice = toPaise(price) ?? 0;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <Card className="space-y-5 p-5">
          <h2 className="text-lg font-bold">Basics</h2>
          {/* Photo */}
          <div>
            <p className="mb-1.5 text-sm font-semibold">Photo</p>
            <div className="flex items-center gap-4">
              <FoodImage src={imageUrl} name={name || "Dish"} className="size-28 rounded-2xl border border-line" />
              <div className="space-y-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  id="photo"
                  onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
                />
                <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  {uploading ? <Spinner /> : <ImagePlus className="size-5" aria-hidden />} {imageUrl ? "Change photo" : "Upload photo"}
                </Button>
                {imageUrl && (
                  <Button variant="ghost" size="sm" onClick={() => setImageUrl(null)}>
                    Remove photo
                  </Button>
                )}
                <p className="text-sm text-ink-3">JPG, PNG or WebP, up to 3 MB. Dishes with photos sell more.</p>
                {errors.imageUrl && <p role="alert" className="text-sm font-semibold text-danger">{errors.imageUrl}</p>}
              </div>
            </div>
          </div>

          <Field label="Dish name" htmlFor="name" error={errors.name} required>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={inputClass} aria-invalid={!!errors.name} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Price (₹)" htmlFor="price" error={errors.price} hint="The base price, before any add-ons." required>
              <input id="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="180" className={cn(inputClass, "tabular")} aria-invalid={!!errors.price} />
            </Field>
            <Field label="Category" htmlFor="category">
              <select id="category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputClass}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value="">No category</option>
              </select>
            </Field>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">Food type</legend>
            <div className="grid grid-cols-3 gap-2">
              {(["veg", "egg", "nonveg"] as const).map((d) => (
                <label key={d} className={cn("flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 font-semibold", diet === d ? "border-brand bg-brand-soft/60" : "border-line")}>
                  <input type="radio" name="diet" value={d} checked={diet === d} onChange={() => setDiet(d)} className="sr-only" />
                  <DietMark diet={d} /> {d === "veg" ? "Veg" : d === "egg" ? "Egg" : "Non-veg"}
                </label>
              ))}
            </div>
          </fieldset>

          <Field label="Description" htmlFor="desc" hint={`${description.length}/500. What makes it special? Taste, portion size.`}>
            <textarea id="desc" rows={3} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} className={cn(inputClass, "py-2")} />
          </Field>
        </Card>

        <Card className="space-y-5 p-5">
          <h2 className="text-lg font-bold">Ingredients & tags</h2>
          <ChipInput id="ingredients" label="Ingredients" hint="Type and press Enter. Helps customers with allergies or preferences." values={ingredients} onChange={setIngredients} max={30} />
          <ChipInput id="tags" label="Tags" hint="Shown as badges. “Bestseller” and “Chef's special” are highlighted." values={tags} onChange={setTags} max={10} suggestions={TAG_SUGGESTIONS} />
          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">Spice level</legend>
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1">
                {["None", "Mild", "Medium", "Hot"].map((l, i) => (
                  <label key={l} className={cn("flex min-h-10 cursor-pointer items-center justify-center rounded-lg text-sm font-semibold", spice === i ? "bg-surface shadow-sm" : "text-ink-2")}>
                    <input type="radio" name="spice" checked={spice === i} onChange={() => setSpice(i)} className="sr-only" />
                    {l}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Prep time (minutes)" htmlFor="prep" error={errors.prep} hint="Optional.">
              <input id="prep" inputMode="numeric" value={prep} onChange={(e) => setPrep(e.target.value)} placeholder="10" className={inputClass} />
            </Field>
          </div>
          <Toggle label="Available to order" description="Turn off when it runs out. You can switch it back anytime." checked={available} onChange={setAvailable} />
        </Card>

        <Card className="space-y-4 p-5">
          <div>
            <h2 className="text-lg font-bold">Choices & add-ons</h2>
            <p className="text-sm text-ink-3">For sizes, milk options, extra toppings. Leave empty if there are no choices.</p>
          </div>
          {groups.map((g, gi) => (
            <div key={g.id} className="rounded-xl border border-line p-4">
              <div className="flex flex-wrap items-end gap-3">
                <Field label="Choice name" htmlFor={`g-${g.id}`} className="min-w-40 flex-1" error={errors[`g${gi}`]}>
                  <input id={`g-${g.id}`} value={g.name} onChange={(e) => setGroups(groups.map((x) => (x.id === g.id ? { ...x, name: e.target.value } : x)))} placeholder="e.g. Size" className={inputClass} />
                </Field>
                <Field label="Customer can pick" htmlFor={`m-${g.id}`} className="w-40">
                  <select id={`m-${g.id}`} value={g.max} onChange={(e) => setGroups(groups.map((x) => (x.id === g.id ? { ...x, max: Number(e.target.value) } : x)))} className={inputClass}>
                    {Array.from({ length: Math.max(1, g.options.length) }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n === 1 ? "Only one" : `Up to ${n}`}
                      </option>
                    ))}
                  </select>
                </Field>
                <Button variant="ghost" aria-label={`Remove ${g.name || "choice"}`} onClick={() => setGroups(groups.filter((x) => x.id !== g.id))}>
                  <Trash2 className="size-5" />
                </Button>
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={g.required} onChange={(e) => setGroups(groups.map((x) => (x.id === g.id ? { ...x, required: e.target.checked } : x)))} className="size-5 accent-[var(--color-brand)]" />
                Customer must choose
              </label>
              <ul className="mt-3 space-y-2">
                {g.options.map((o) => (
                  <li key={o.id} className="flex items-center gap-2">
                    <label className="sr-only" htmlFor={`on-${o.id}`}>Option name</label>
                    <input id={`on-${o.id}`} value={o.name} placeholder="Option, e.g. Large" onChange={(e) => setGroups(groups.map((x) => (x.id === g.id ? { ...x, options: x.options.map((y) => (y.id === o.id ? { ...y, name: e.target.value } : y)) } : x)))} className={cn(inputClass, "flex-1")} />
                    <label className="sr-only" htmlFor={`op-${o.id}`}>Extra price in rupees</label>
                    <div className="relative w-28">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3">+₹</span>
                      <input id={`op-${o.id}`} inputMode="decimal" value={o.price} placeholder="0" onChange={(e) => setGroups(groups.map((x) => (x.id === g.id ? { ...x, options: x.options.map((y) => (y.id === o.id ? { ...y, price: e.target.value } : y)) } : x)))} className={cn(inputClass, "pl-9 tabular")} />
                    </div>
                    <button aria-label="Remove option" onClick={() => setGroups(groups.map((x) => (x.id === g.id ? { ...x, options: x.options.filter((y) => y.id !== o.id) } : x)))} className="inline-flex size-11 items-center justify-center rounded-lg text-ink-3 hover:bg-muted">
                      <X className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
              <Button variant="ghost" size="sm" className="mt-2" onClick={() => setGroups(groups.map((x) => (x.id === g.id ? { ...x, options: [...x.options, { id: rid(), name: "", price: "" }] } : x)))}>
                <Plus className="size-4" aria-hidden /> Add option
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setGroups([...groups, { id: rid(), name: "Size", required: true, max: 1, options: [{ id: rid(), name: "Regular", price: "0" }, { id: rid(), name: "Large", price: "40" }] }])}>
              <Plus className="size-4" aria-hidden /> Size choice
            </Button>
            <Button variant="secondary" onClick={() => setGroups([...groups, { id: rid(), name: "Add-ons", required: false, max: 3, options: [{ id: rid(), name: "Extra cheese", price: "30" }] }])}>
              <Plus className="size-4" aria-hidden /> Add-ons
            </Button>
            <Button variant="ghost" onClick={() => setGroups([...groups, { id: rid(), name: "", required: false, max: 1, options: [{ id: rid(), name: "", price: "" }] }])}>
              <Plus className="size-4" aria-hidden /> Blank choice
            </Button>
          </div>
        </Card>

        {/* Actions */}
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-cream/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
          {formError && (
            <p role="alert" className="w-full text-sm font-semibold text-danger">
              {formError}
            </p>
          )}
          <Button size="lg" onClick={save} disabled={pending || uploading}>
            {pending && <Spinner />} {item?.id ? "Save changes" : "Add to menu"}
          </Button>
          <Button size="lg" variant="ghost" onClick={() => router.push(`/dashboard/${storeId}/menu`)}>
            Cancel
          </Button>
          {item?.id &&
            (confirmDelete ? (
              <span className="ml-auto flex items-center gap-2">
                <span className="text-sm">Remove from menu?</span>
                <Button
                  variant="danger"
                  onClick={() =>
                    start(async () => {
                      await deleteMenuItem(storeId, item.id!);
                      router.push(`/dashboard/${storeId}/menu`);
                    })
                  }
                >
                  Yes, delete
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                  No
                </Button>
              </span>
            ) : (
              <Button variant="danger" className="ml-auto" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" aria-hidden /> Delete dish
              </Button>
            ))}
        </div>
      </div>

      {/* Live preview */}
      <aside className="hidden xl:block">
        <div className="sticky top-6">
          <p className="mb-2 text-sm font-semibold text-ink-3">Customer preview</p>
          <div className="rounded-3xl border border-line bg-cream p-4 shadow-[var(--shadow-card)]">
            <div className={cn("flex gap-3", !available && "opacity-60")}>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <DietMark diet={diet} />
                  {tags.find((t) => /bestseller|chef|special|new|seasonal/i.test(t)) && <Badge tone="gold">{tags.find((t) => /bestseller|chef|special|new|seasonal/i.test(t))}</Badge>}
                </div>
                <p className="mt-1 font-bold">{name || "Dish name"}</p>
                <p className="font-semibold tabular">{rupees(previewPrice)}</p>
                <p className="mt-1 line-clamp-3 text-sm text-ink-2">{description || "Your description appears here."}</p>
              </div>
              <div className="relative w-24 shrink-0">
                <FoodImage src={imageUrl} name={name || "Dish"} className="aspect-square w-full rounded-2xl" />
                <span className="absolute inset-x-1.5 -bottom-2.5 flex h-8 items-center justify-center rounded-lg border border-brand/40 bg-surface text-sm font-bold text-brand shadow">
                  {available ? "ADD +" : "Sold out"}
                </span>
              </div>
            </div>
            {groups.length > 0 && <p className="mt-5 text-right text-xs text-ink-3">Customisable</p>}
          </div>
        </div>
      </aside>
    </div>
  );
}

function ChipInput({
  id,
  label,
  hint,
  values,
  onChange,
  max,
  suggestions = [],
}: {
  id: string;
  label: string;
  hint: string;
  values: string[];
  onChange: (v: string[]) => void;
  max: number;
  suggestions?: string[];
}) {
  const [text, setText] = useState("");
  const add = (raw: string) => {
    const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
    const next = [...values];
    for (const p of parts) if (next.length < max && !next.some((v) => v.toLowerCase() === p.toLowerCase())) next.push(p.slice(0, 40));
    onChange(next);
    setText("");
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(text);
    } else if (e.key === "Backspace" && !text && values.length) onChange(values.slice(0, -1));
  };
  const remaining = suggestions.filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()));
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-2 py-1.5 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/20">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-full bg-muted py-1 pr-1 pl-3 text-sm font-medium">
            {v}
            <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))} className="inline-flex size-6 items-center justify-center rounded-full hover:bg-line">
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        <input id={id} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} onBlur={() => text && add(text)} className="min-w-32 flex-1 bg-transparent px-1 py-1 text-base outline-none" placeholder={values.length ? "" : "Type and press Enter"} />
      </div>
      {remaining.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {remaining.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="min-h-8 rounded-full border border-dashed border-line-strong px-3 text-sm text-ink-2 hover:border-brand hover:text-brand">
              + {s}
            </button>
          ))}
        </div>
      )}
    </Field>
  );
}
