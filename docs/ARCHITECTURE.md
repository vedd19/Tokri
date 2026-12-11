# Tokri architecture

## Shape

One Next.js 16 app (App Router) serves all three surfaces and the API. Postgres holds the data, through Drizzle ORM.

```
 Customer phone ──► /t/[code] → /s/[slug] (menu) → /s/[slug]/checkout → /o/[id] (token screen, polls every 4 s)
                        │                                   │
                        ▼                                   ▼
                 /api/public/orders  ──►  lib/orders/service.ts  ──►  Postgres
                                                ▲
 Café tablet  ──► /dashboard/[storeId]/orders (polls every 3 s) → /api/stores/[storeId]/orders/[orderId]
 Owner        ──► dashboard pages + server actions (menu, tables, staff, settings, analytics)
 Admin        ──► /admin (platform overview, per-café detail)
```

- **Local / demo**: the database is PGlite (real Postgres compiled to WebAssembly) stored in `./data/pglite`. No install needed.
- **Production**: set `DATABASE_URL=postgres://...` and the same code uses a normal Postgres connection pool.
  The migrations in `./drizzle` are plain SQL.

## Code map

| Folder | Holds |
|---|---|
| `src/db/schema.ts` | every table. Multi-tenant: every row belongs to a `store_id` |
| `src/lib/orders/` | pricing (server-side only), order creation, the status machine, staff actions |
| `src/lib/payments/` | provider interface (`mock`, `razorpay`), UPI links, signature checks |
| `src/lib/notifications/` | web push, plus the `callCustomer` stub for automated calls |
| `src/lib/auth/` | password hashing (scrypt), database sessions, roles & permissions |
| `src/lib/analytics.ts` | café and platform reports (SQL, in the café's time zone) |
| `src/app/` | pages and API routes, grouped by surface |
| `src/components/` | UI: `customer/`, `dashboard/`, shared `ui.tsx` and `charts.tsx` |
| `scripts/` | setup, seed data, migrations |
| `tests/` | ordering rules, isolation between cafés, analytics |

## Rules that keep money and orders correct

- **Prices are never trusted from the phone.** The server reloads each dish and option and recomputes the total. GST can be inclusive or added on.
- **No double orders.** Each checkout carries an idempotency key, unique per café, so a double tap or a bad network retry returns the same order.
- **Token numbers** come from an atomic per-café, per-day counter (`token_counters`, upsert + returning). They are safe under concurrent orders.
- **Status changes are compare-and-set** (`update … where status = <expected>`), so two staff tapping at once can't skip a step.
  Every change is written to `order_events` (an audit log).
- **Order lines are snapshots** (name, price, options at the time), so editing the menu later never changes old bills.
- **Online orders don't reach the kitchen until paid.** Gateway confirmation (verify + webhook, HMAC-checked) moves them to `placed`.
  Counter/UPI orders go straight to the kitchen when the café allows "prepare before payment", and can't be handed over until marked paid.
- **Café isolation**: every dashboard query and API call checks membership of that `store_id`. Staff roles limit what each person can change.
- **Customer privacy**: the public order page never returns the phone number. Admin views mask it.
- Login and order creation are rate-limited. Sessions are httpOnly cookies, and only a hash of the session token is stored.

## Scaling path (do these as you grow, not before)

| When | Change |
|---|---|
| First paying cafés | Hosted Postgres (`DATABASE_URL`), https domain, `APP_URL`, daily DB backups |
| Hosting on Vercel / several servers | Move photo uploads from `./data/uploads` to object storage (S3, Cloudflare R2 or Supabase Storage). Only `src/lib/storage.ts` changes. Move the rate limiter to Redis/Upstash |
| ~100+ busy cafés | Replace polling with server-sent events driven by Postgres `LISTEN/NOTIFY` (or a hosted realtime service). The board and token screens already refetch one endpoint, so only the transport changes |
| Notifications grow (WhatsApp, calls) | Send them from a job queue (e.g. a `jobs` table + worker, or Inngest/QStash) with retries, instead of `after()` in the request |
| Reports get slow | Nightly roll-up table (orders and sales per café per day) for the 30-day charts. Indexes on `(store_id, business_date)` already exist |
| Card payments for many cafés | **Razorpay Route** (or each café's own Razorpay keys stored encrypted per store), so money settles to the café. Today the gateway uses one platform key, which is fine for demos but not for real merchant money |

## Adding the automated "your order is ready" call

`src/lib/notifications/index.ts` → `callCustomer()` is already called when an order is marked ready (if the customer left a phone number).
To switch it on: pick a voice provider (Exotel or Twilio), add its keys to `.env.local`, set `VOICE_PROVIDER`, and fill in that one function.
Calls cost per minute, so make it a per-café setting or a paid add-on.
