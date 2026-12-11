/**
 * Pure pricing rules (no database), so they are easy to test.
 * All amounts are integer paise.
 */
import type { OptionGroup, SelectedOption } from "@/db/schema";

export type PricedLine = { unitPrice: number; options: SelectedOption[] };

/** Check the customer's choices against the item's option groups and price the line. */
export function priceLine(
  item: { name: string; price: number; optionGroups: OptionGroup[] },
  optionIds: string[],
): PricedLine | { error: string } {
  const unique = new Set(optionIds);
  if (unique.size !== optionIds.length) return { error: `Duplicate choice on ${item.name}.` };

  const options: SelectedOption[] = [];
  const counts = new Map<string, number>();
  for (const optionId of optionIds) {
    let found: SelectedOption | null = null;
    for (const group of item.optionGroups) {
      const opt = group.options.find((o) => o.id === optionId);
      if (opt) {
        found = { groupId: group.id, groupName: group.name, optionId: opt.id, optionName: opt.name, price: opt.price };
        break;
      }
    }
    if (!found) return { error: `A choice on ${item.name} is no longer available. Please re-add it.` };
    options.push(found);
    counts.set(found.groupId, (counts.get(found.groupId) ?? 0) + 1);
  }

  for (const group of item.optionGroups) {
    const n = counts.get(group.id) ?? 0;
    if (n < group.min) return { error: `Please choose ${group.name.toLowerCase()} for ${item.name}.` };
    if (n > group.max) return { error: `Too many choices for ${group.name.toLowerCase()} on ${item.name}.` };
  }

  const unitPrice = item.price + options.reduce((sum, o) => sum + o.price, 0);
  return { unitPrice, options };
}

/**
 * GST. If menu prices already include tax (common in Indian cafes), the tax is the
 * part of the subtotal that is tax; otherwise it is added on top.
 */
export function computeTotals(subtotal: number, taxBps: number, pricesIncludeTax: boolean) {
  if (taxBps <= 0) return { subtotal, tax: 0, total: subtotal };
  if (pricesIncludeTax) {
    const tax = Math.round((subtotal * taxBps) / (10_000 + taxBps));
    return { subtotal, tax, total: subtotal };
  }
  const tax = Math.round((subtotal * taxBps) / 10_000);
  return { subtotal, tax, total: subtotal + tax };
}
