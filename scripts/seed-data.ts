/** Demo cafes, menus and 30 days of order history so the dashboards have something to show. */
import { sql } from "drizzle-orm";
import type { DB } from "../src/db";
import {
  categories,
  menuItems,
  orderItems,
  orders,
  storeMembers,
  stores,
  storeTables,
  tokenCounters,
  users,
  type OptionGroup,
} from "../src/db/schema";
import { hashPassword } from "../src/lib/auth/password";
import { businessDate } from "../src/lib/format";
import { shortCode } from "../src/lib/ids";

type Diet = "veg" | "nonveg" | "egg";
type SeedItem = {
  name: string;
  price: number; // rupees
  diet: Diet;
  description: string;
  ingredients?: string[];
  tags?: string[];
  spice?: number;
  options?: OptionGroup[];
  available?: boolean;
};

const size = (large = 40): OptionGroup => ({
  id: "size",
  name: "Size",
  min: 1,
  max: 1,
  options: [
    { id: "regular", name: "Regular", price: 0 },
    { id: "large", name: "Large", price: large * 100 },
  ],
});
const milk: OptionGroup = {
  id: "milk",
  name: "Milk",
  min: 1,
  max: 1,
  options: [
    { id: "dairy", name: "Regular milk", price: 0 },
    { id: "oat", name: "Oat milk", price: 5000 },
    { id: "almond", name: "Almond milk", price: 5000 },
  ],
};
const coffeeAddOns: OptionGroup = {
  id: "addons",
  name: "Add-ons",
  min: 0,
  max: 3,
  options: [
    { id: "shot", name: "Extra shot", price: 4000 },
    { id: "hazelnut", name: "Hazelnut syrup", price: 3000 },
    { id: "cream", name: "Whipped cream", price: 3000 },
  ],
};

const BREW_MENU: Record<string, SeedItem[]> = {
  Coffee: [
    { name: "Cappuccino", price: 160, diet: "veg", description: "Double espresso with velvety steamed milk and a thick layer of foam.", ingredients: ["Espresso", "Steamed milk", "Milk foam"], tags: ["Bestseller"], options: [size(), milk, coffeeAddOns] },
    { name: "Café Latte", price: 170, diet: "veg", description: "Smooth espresso with lots of steamed milk. Mild and creamy.", ingredients: ["Espresso", "Steamed milk"], options: [size(), milk, coffeeAddOns] },
    { name: "Cold Coffee", price: 180, diet: "veg", description: "Thick, chilled and blended with a scoop of vanilla ice cream.", ingredients: ["Espresso", "Milk", "Vanilla ice cream", "Sugar"], tags: ["Bestseller"], options: [size(50), coffeeAddOns] },
    { name: "Americano", price: 130, diet: "veg", description: "Espresso lengthened with hot water. Bold, no milk.", ingredients: ["Espresso", "Hot water"], options: [size(30)] },
    { name: "Masala Chai", price: 70, diet: "veg", description: "Strong tea brewed with ginger, cardamom and our house masala.", ingredients: ["Assam tea", "Milk", "Ginger", "Cardamom", "Clove"], tags: ["Local favourite"] },
  ],
  "Shakes & Coolers": [
    { name: "Oreo Shake", price: 190, diet: "veg", description: "Crushed Oreo cookies blended with ice cream and milk.", ingredients: ["Oreo", "Vanilla ice cream", "Milk"], tags: ["Kids love it"] },
    { name: "Mango Smoothie", price: 200, diet: "veg", description: "Alphonso mango pulp, yoghurt and a little honey.", ingredients: ["Alphonso mango", "Yoghurt", "Honey"], tags: ["Seasonal"] },
    { name: "Fresh Lime Soda", price: 90, diet: "veg", description: "Freshly squeezed lime with chilled soda.", ingredients: ["Lime", "Soda", "Mint"], options: [{ id: "style", name: "Style", min: 1, max: 1, options: [{ id: "sweet", name: "Sweet", price: 0 }, { id: "salted", name: "Salted", price: 0 }, { id: "mixed", name: "Sweet & salted", price: 0 }] }] },
  ],
  "Sandwiches & Breakfast": [
    { name: "Paneer Tikka Sandwich", price: 210, diet: "veg", description: "Tandoori paneer, onions and mint mayo, grilled in multigrain bread.", ingredients: ["Paneer", "Onion", "Capsicum", "Mint mayo", "Multigrain bread"], tags: ["Bestseller", "Spicy"], spice: 2 },
    { name: "Veg Grilled Sandwich", price: 160, diet: "veg", description: "Classic Bombay-style grilled sandwich with green chutney.", ingredients: ["Potato", "Cucumber", "Tomato", "Green chutney", "Cheese"], spice: 1, options: [{ id: "cheese", name: "Extra", min: 0, max: 1, options: [{ id: "cheese", name: "Extra cheese", price: 3000 }] }] },
    { name: "Chicken Club Sandwich", price: 260, diet: "nonveg", description: "Triple-decker with grilled chicken, egg, lettuce and cheese.", ingredients: ["Chicken", "Egg", "Lettuce", "Cheese", "White bread"] },
    { name: "Masala Omelette Toast", price: 150, diet: "egg", description: "Two-egg masala omelette with buttered toast.", ingredients: ["Egg", "Onion", "Green chilli", "Coriander", "Bread"], spice: 1 },
  ],
  "Bowls & Mains": [
    { name: "Chicken Tikka Rice Bowl", price: 320, diet: "nonveg", description: "Smoky chicken tikka on jeera rice with salad and raita.", ingredients: ["Chicken", "Jeera rice", "Onion salad", "Raita"], tags: ["Chef's special"], spice: 2 },
    { name: "Penne Arrabbiata", price: 280, diet: "veg", description: "Penne in a garlicky, chilli-tomato sauce with parmesan.", ingredients: ["Penne", "Tomato", "Garlic", "Chilli flakes", "Parmesan"], spice: 1, options: [{ id: "protein", name: "Add protein", min: 0, max: 1, options: [{ id: "paneer", name: "Paneer", price: 6000 }, { id: "chicken", name: "Chicken", price: 8000 }] }] },
    { name: "Margherita Pizza", price: 299, diet: "veg", description: "Hand-stretched 8\" base, tomato sauce, mozzarella and basil.", ingredients: ["Pizza dough", "Tomato sauce", "Mozzarella", "Basil"], options: [size(150)] },
    { name: "Peri Peri Fries", price: 150, diet: "veg", description: "Crispy fries tossed in our peri peri spice.", ingredients: ["Potato", "Peri peri spice"], tags: ["Bestseller", "Spicy"], spice: 2 },
  ],
  Desserts: [
    { name: "Chocolate Brownie", price: 140, diet: "egg", description: "Warm, fudgy brownie with a crackly top.", ingredients: ["Dark chocolate", "Butter", "Egg", "Flour"], options: [{ id: "scoop", name: "Make it better", min: 0, max: 1, options: [{ id: "icecream", name: "Add vanilla ice cream", price: 6000 }] }] },
    { name: "Blueberry Cheesecake", price: 220, diet: "veg", description: "Baked New York-style cheesecake with blueberry compote.", ingredients: ["Cream cheese", "Biscuit base", "Blueberry"], tags: ["New"] },
    { name: "Tiramisu", price: 240, diet: "egg", description: "Coffee-soaked sponge layered with mascarpone cream.", ingredients: ["Mascarpone", "Espresso", "Sponge", "Cocoa"], available: false },
  ],
};

const CHAI_MENU: Record<string, SeedItem[]> = {
  Chai: [
    { name: "Cutting Chai", price: 30, diet: "veg", description: "Half glass of strong, sweet tea.", ingredients: ["Tea", "Milk", "Sugar"], tags: ["Bestseller"] },
    { name: "Adrak Elaichi Chai", price: 50, diet: "veg", description: "Ginger and cardamom chai.", ingredients: ["Tea", "Ginger", "Cardamom", "Milk"] },
  ],
  Snacks: [
    { name: "Vada Pav", price: 40, diet: "veg", description: "Spiced potato fritter in a soft pav with chutneys.", ingredients: ["Potato", "Gram flour", "Pav", "Garlic chutney"], tags: ["Bestseller"], spice: 2 },
    { name: "Bun Maska", price: 45, diet: "veg", description: "Soft bun with lots of butter.", ingredients: ["Bun", "Butter"] },
    { name: "Poha", price: 60, diet: "veg", description: "Flattened rice with peanuts, curry leaves and lemon.", ingredients: ["Poha", "Peanuts", "Curry leaves", "Lemon"] },
    { name: "Egg Bhurji Pav", price: 90, diet: "egg", description: "Spicy scrambled eggs with two pavs.", ingredients: ["Egg", "Onion", "Tomato", "Pav"], spice: 2 },
  ],
};

const DOSA_MENU: Record<string, SeedItem[]> = {
  Dosa: [
    { name: "Masala Dosa", price: 110, diet: "veg", description: "Crisp dosa with potato masala, sambar and chutney.", ingredients: ["Rice batter", "Potato", "Sambar", "Coconut chutney"], tags: ["Bestseller"] },
    { name: "Ghee Roast", price: 140, diet: "veg", description: "Paper-thin dosa roasted in ghee.", ingredients: ["Rice batter", "Ghee"] },
    { name: "Mysore Masala Dosa", price: 130, diet: "veg", description: "With spicy red chutney inside.", ingredients: ["Rice batter", "Red chutney", "Potato"], spice: 2 },
  ],
  "Idli & Vada": [
    { name: "Idli Vada Combo", price: 90, diet: "veg", description: "Two idlis and one medu vada.", ingredients: ["Idli", "Medu vada", "Sambar", "Chutney"] },
    { name: "Filter Coffee", price: 50, diet: "veg", description: "South Indian filter coffee in a davara.", ingredients: ["Coffee decoction", "Milk", "Chicory"], tags: ["Bestseller"] },
  ],
};

/* ---------- deterministic random ---------- */
let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const between = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const NAMES = ["Aarav", "Diya", "Rohan", "Ananya", "Kabir", "Meera", "Arjun", "Isha", "Vihaan", "Sara", "Aditya", "Nisha", "Karan", "Priya", "Rahul", "Zoya"];

/** A moment `daysAgo` days back at hour:minute IST. */
function istDate(daysAgo: number, hour: number, minute: number) {
  const [y, m, d] = businessDate("Asia/Kolkata").split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - daysAgo, hour, minute) - 330 * 60_000);
}

function weightedHour() {
  const weights = [0, 0, 0, 0, 0, 0, 0, 0, 2, 4, 4, 5, 8, 9, 7, 4, 4, 6, 8, 9, 7, 5, 2, 0];
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let h = 0; h < 24; h++) if ((r -= weights[h]) < 0) return h;
  return 13;
}

type CreatedItem = { id: string; name: string; price: number; diet: Diet; options: OptionGroup[] };

async function makeStore(
  db: DB,
  owner: { id: string },
  info: { name: string; slug: string; tagline: string; address: string; city: string; upi?: string },
  menu: Record<string, SeedItem[]>,
  tables: number,
) {
  const [store] = await db
    .insert(stores)
    .values({
      name: info.name,
      slug: info.slug,
      tagline: info.tagline,
      address: info.address,
      city: info.city,
      phone: "98450 00000",
      acceptCounter: true,
      acceptUpi: !!info.upi,
      upiId: info.upi ?? null,
      upiName: info.name,
      acceptOnline: true,
      plan: "growth",
    })
    .returning();
  await db.insert(storeMembers).values({ storeId: store.id, userId: owner.id, role: "owner" });
  await db.insert(storeTables).values([
    { storeId: store.id, label: "Counter", code: info.slug === "brew-and-bite" ? "demo0001" : shortCode(), sortOrder: 0 },
    ...Array.from({ length: tables }, (_, i) => ({
      storeId: store.id,
      label: `Table ${i + 1}`,
      code: info.slug === "brew-and-bite" ? `demo${String(i + 2).padStart(4, "0")}` : shortCode(),
      sortOrder: i + 1,
    })),
  ]);

  const created: CreatedItem[] = [];
  let catOrder = 0;
  for (const [catName, items] of Object.entries(menu)) {
    const [cat] = await db.insert(categories).values({ storeId: store.id, name: catName, sortOrder: catOrder++ }).returning();
    let i = 0;
    for (const it of items) {
      const [row] = await db
        .insert(menuItems)
        .values({
          storeId: store.id,
          categoryId: cat.id,
          name: it.name,
          description: it.description,
          price: it.price * 100,
          diet: it.diet,
          ingredients: it.ingredients ?? [],
          tags: it.tags ?? [],
          spiceLevel: it.spice ?? 0,
          optionGroups: it.options ?? [],
          isAvailable: it.available ?? true,
          sortOrder: i++,
        })
        .returning();
      created.push({ id: row.id, name: row.name, price: row.price, diet: row.diet, options: row.optionGroups });
    }
  }
  return { store, items: created };
}

async function addHistory(
  db: DB,
  storeId: string,
  items: CreatedItem[],
  perDay: [number, number],
  live: boolean,
) {
  const tokens = new Map<string, number>();
  const nowIst = istDate(0, 0, 0);
  const minutesNow = Math.floor((Date.now() - nowIst.getTime()) / 60_000);
  const popular = items.filter((_, i) => i % 3 !== 2); // some items sell more

  type Line = typeof orderItems.$inferInsert;
  const orderRows: (typeof orders.$inferInsert)[] = [];
  const lineRows: Line[] = [];

  for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
    const weekend = [0, 6].includes(new Date(istDate(daysAgo, 12, 0)).getUTCDay());
    const count = Math.round(between(perDay[0], perDay[1]) * (weekend ? 1.3 : 1) * (0.85 + (29 - daysAgo) / 120));
    const times = Array.from({ length: count }, () => [weightedHour(), between(0, 59)] as const)
      .filter(([h, m]) => daysAgo > 0 || h * 60 + m < minutesNow - 25)
      .sort((a, b) => a[0] * 60 + a[1] - (b[0] * 60 + b[1]));

    for (const [h, m] of times) {
      const created = istDate(daysAgo, h, m);
      const day = businessDate("Asia/Kolkata", created);
      const token = (tokens.get(day) ?? 0) + 1;
      tokens.set(day, token);
      const id = crypto.randomUUID();
      let subtotal = 0;
      const n = between(1, 3);
      for (let k = 0; k < n; k++) {
        const it = rand() < 0.7 ? pick(popular) : pick(items);
        const qty = rand() < 0.8 ? 1 : 2;
        const opts = it.options.filter((g) => g.min > 0).map((g) => ({ groupId: g.id, groupName: g.name, optionId: g.options[0].id, optionName: g.options[0].name, price: g.options[0].price }));
        const unit = it.price + opts.reduce((s, o) => s + o.price, 0);
        subtotal += unit * qty;
        lineRows.push({ orderId: id, menuItemId: it.id, name: it.name, diet: it.diet, unitPrice: unit, quantity: qty, options: opts, lineTotal: unit * qty });
      }
      const cancelled = rand() < 0.03;
      const method = rand() < 0.45 ? "counter" : rand() < 0.6 ? "upi" : "online";
      const queued = new Date(created.getTime() + between(0, 3) * 60_000);
      const ready = new Date(queued.getTime() + between(6, 22) * 60_000);
      orderRows.push({
        id,
        storeId,
        token,
        businessDate: day,
        type: rand() < 0.7 ? "dine_in" : "takeaway",
        status: cancelled ? "cancelled" : "completed",
        paymentMethod: method,
        paymentStatus: cancelled ? "pending" : "paid",
        customerName: rand() < 0.7 ? pick(NAMES) : null,
        subtotal,
        tax: Math.round((subtotal * 500) / 10500),
        total: subtotal,
        idempotencyKey: `seed-${id}`,
        createdAt: created,
        paidAt: cancelled ? null : queued,
        queuedAt: cancelled ? null : queued,
        preparingAt: cancelled ? null : new Date(queued.getTime() + 60_000),
        readyAt: cancelled ? null : ready,
        completedAt: cancelled ? null : new Date(ready.getTime() + between(1, 6) * 60_000),
        cancelledAt: cancelled ? queued : null,
        cancelReason: cancelled ? "Customer left" : null,
      });
    }
  }

  // A few orders in progress right now, so the kitchen board isn't empty.
  if (live) {
    const today = businessDate("Asia/Kolkata");
    const liveStates = [
      ["awaiting_payment", "counter", "pending"],
      ["awaiting_payment", "upi", "pending"],
      ["placed", "online", "paid"],
      ["placed", "counter", "paid"],
      ["placed", "upi", "paid"],
      ["preparing", "online", "paid"],
      ["preparing", "counter", "paid"],
      ["ready", "upi", "paid"],
    ] as const;
    liveStates.forEach(([status, method, pay], i) => {
      const token = (tokens.get(today) ?? 0) + 1;
      tokens.set(today, token);
      const id = crypto.randomUUID();
      const created = new Date(Date.now() - (20 - i * 2) * 60_000);
      const it = items[(i * 5) % items.length];
      const opts = it.options.filter((g) => g.min > 0).map((g) => ({ groupId: g.id, groupName: g.name, optionId: g.options[0].id, optionName: g.options[0].name, price: g.options[0].price }));
      const unit = it.price + opts.reduce((s, o) => s + o.price, 0);
      const qty = i % 3 === 0 ? 2 : 1;
      lineRows.push({ orderId: id, menuItemId: it.id, name: it.name, diet: it.diet, unitPrice: unit, quantity: qty, options: opts, lineTotal: unit * qty, note: i === 3 ? "Less sugar please" : null });
      const second = items[(i * 7 + 3) % items.length];
      const secondOpts = second.options.filter((g) => g.min > 0).map((g) => ({ groupId: g.id, groupName: g.name, optionId: g.options[0].id, optionName: g.options[0].name, price: g.options[0].price }));
      const secondUnit = second.price + secondOpts.reduce((s, o) => s + o.price, 0);
      lineRows.push({ orderId: id, menuItemId: second.id, name: second.name, diet: second.diet, unitPrice: secondUnit, quantity: 1, options: secondOpts, lineTotal: secondUnit });
      const subtotal = unit * qty + secondUnit;
      orderRows.push({
        id,
        storeId,
        token,
        businessDate: today,
        tableLabel: i % 2 === 0 ? `Table ${i + 1}` : null,
        type: i % 2 === 0 ? "dine_in" : "takeaway",
        status,
        paymentMethod: method,
        paymentStatus: pay,
        customerName: pick(NAMES),
        customerPhone: "98765" + String(10000 + i * 1111).slice(0, 5),
        subtotal,
        tax: Math.round((subtotal * 500) / 10500),
        total: subtotal,
        idempotencyKey: `seed-${id}`,
        createdAt: created,
        paidAt: pay === "paid" ? created : null,
        queuedAt: status === "awaiting_payment" ? null : created,
        preparingAt: status === "preparing" || status === "ready" ? new Date(created.getTime() + 60_000) : null,
        readyAt: status === "ready" ? new Date(created.getTime() + 8 * 60_000) : null,
      });
    });
  }

  for (let i = 0; i < orderRows.length; i += 300) await db.insert(orders).values(orderRows.slice(i, i + 300));
  for (let i = 0; i < lineRows.length; i += 500) await db.insert(orderItems).values(lineRows.slice(i, i + 500));
  for (const [day, last] of tokens) await db.insert(tokenCounters).values({ storeId, businessDate: day, lastToken: last });
  return orderRows.length;
}

export type SeedOptions = {
  /** Platform admin sign-in. On a public site these must come from private settings. */
  adminEmail?: string;
  adminPassword?: string;
  /** Add half-finished orders to the demo café's live board (handy locally; stale on a public site). */
  liveOrders?: boolean;
};

export async function seedDemo(db: DB, opts: SeedOptions = {}): Promise<boolean> {
  const { adminEmail = "admin@tokri.local", adminPassword = "admin12345", liveOrders = true } = opts;
  const existing = await db.execute(sql`select count(*)::int as n from users`);
  if ((existing as unknown as { rows: { n: number }[] }).rows[0].n > 0) return false;

  const demoPw = await hashPassword("demo12345");
  const [, owner, kitchen, chaiOwner, dosaOwner] = await db
    .insert(users)
    .values([
      { email: adminEmail.toLowerCase(), name: "Platform Admin", passwordHash: await hashPassword(adminPassword), isPlatformAdmin: true },
      { email: "owner@brewbite.local", name: "Neha Kapoor", passwordHash: demoPw },
      { email: "kitchen@brewbite.local", name: "Ravi (Kitchen)", passwordHash: demoPw },
      { email: "owner@chaiwala.local", name: "Sameer Joshi", passwordHash: demoPw },
      { email: "owner@dosaden.local", name: "Lakshmi Iyer", passwordHash: demoPw },
    ])
    .returning();

  const brew = await makeStore(
    db,
    owner,
    { name: "Brew & Bite Café", slug: "brew-and-bite", tagline: "Coffee, comfort food & good company", address: "12th Main, Indiranagar", city: "Bengaluru", upi: "brewbite@okaxis" },
    BREW_MENU,
    8,
  );
  await db.insert(storeMembers).values({ storeId: brew.store.id, userId: kitchen.id, role: "staff" });
  const chai = await makeStore(
    db,
    chaiOwner,
    { name: "Chaiwala Junction", slug: "chaiwala-junction", tagline: "Chai & snacks since 2015", address: "FC Road", city: "Pune", upi: "chaiwala@ybl" },
    CHAI_MENU,
    4,
  );
  const dosa = await makeStore(
    db,
    dosaOwner,
    { name: "The Dosa Den", slug: "dosa-den", tagline: "Crisp dosas, strong coffee", address: "T. Nagar", city: "Chennai" },
    DOSA_MENU,
    6,
  );

  await addHistory(db, brew.store.id, brew.items, [28, 48], liveOrders);
  await addHistory(db, chai.store.id, chai.items, [35, 60], false);
  await addHistory(db, dosa.store.id, dosa.items, [12, 25], false);
  return true;
}
