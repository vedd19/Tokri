import { CakeSlice, Coffee, CupSoda, IceCreamCone, Pizza, Salad, Sandwich, Soup, UtensilsCrossed } from "lucide-react";
import { cn } from "@/components/ui";

const RULES: [RegExp, typeof Coffee, string][] = [
  [/coffee|latte|cappuccino|americano|espresso|mocha|chai|tea/i, Coffee, "from-amber-100 to-orange-200"],
  [/shake|smoothie|soda|juice|cooler|lassi|mojito/i, CupSoda, "from-rose-100 to-orange-100"],
  [/sandwich|burger|toast|wrap|pav|roll/i, Sandwich, "from-yellow-100 to-amber-200"],
  [/pizza/i, Pizza, "from-orange-100 to-red-100"],
  [/brownie|cake|cheesecake|tiramisu|dessert|cookie|muffin/i, CakeSlice, "from-pink-100 to-amber-100"],
  [/ice cream|sundae|kulfi/i, IceCreamCone, "from-sky-100 to-pink-100"],
  [/soup|bowl|rice|biryani|curry|dosa|idli|poha/i, Soup, "from-lime-100 to-amber-100"],
  [/salad/i, Salad, "from-green-100 to-lime-100"],
];

/** Shows the dish photo, or a soft illustrated tile if the cafe hasn't added one yet. */
export function FoodImage({ src, name, className }: { src?: string | null; name: string; className?: string }) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- user uploads from our own storage
      <img src={src} alt={name} loading="lazy" decoding="async" className={cn("object-cover", className)} />
    );
  }
  const [, Icon, gradient] = RULES.find(([re]) => re.test(name)) ?? [null, UtensilsCrossed, "from-orange-50 to-amber-100"];
  return (
    <div aria-hidden className={cn("flex items-center justify-center bg-gradient-to-br", gradient, className)}>
      <Icon className="size-1/3 text-brand-ink/50" strokeWidth={1.5} />
    </div>
  );
}
