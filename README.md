# Tokri: QR ordering for cafés

**Live:** https://tokri-zeta.vercel.app (customer demo: https://tokri-zeta.vercel.app/t/demo0002)

Customers scan a QR on the table, order and pay from their phone, and get told when their food is ready.
The café sees every order on a live board, and the owner sees sales and best sellers.
You (the platform admin) see every café on one page.

| Who | Where | What they do |
|---|---|---|
| Customer | scans a QR → `/t/<code>` | menu, cart, pay (online / UPI app / at counter), live token screen |
| Café owner & staff | `/login` → dashboard | live orders board, menu & sold-out switches, tables & QR codes, staff, settings, analytics |
| You (admin) | `/admin` | all cafés, orders and sales per café, pause/re-activate, plan |

## Run it on your laptop

You need Node.js 20 or newer. In a terminal, inside this folder:

```bash
npm install          # once: downloads the building blocks
npm run setup        # once: creates settings (.env.local), the local database and demo cafés
npm run build        # after any code change
npm start            # starts the site at http://localhost:3000
```

Stop it with `Ctrl + C`.

### Demo logins (local demo data only)

| Role | Email | Password |
|---|---|---|
| Platform admin (you) | admin@tokri.local | admin12345 |
| Café owner, Brew & Bite | owner@brewbite.local | demo12345 |
| Kitchen staff, Brew & Bite | kitchen@brewbite.local | demo12345 |
| Owners of the other 2 demo cafés | owner@chaiwala.local, owner@dosaden.local | demo12345 |

Customer menu without a QR: http://localhost:3000/t/demo0002 (Table 1 at Brew & Bite).

### Fresh demo data before a pitch

The demo "live orders" are created at the moment you run setup, so a day later they all look 20 hours late.
**Right before a meeting**, stop the site (`Ctrl + C`) and run:

```bash
npm run setup -- --reset
npm start
```

It wipes only the local demo database and builds fresh data (about a minute).

## Showing it on a phone (the real "scan a QR" moment)

1. Connect your phone and laptop to the **same Wi-Fi**, or turn on your phone's hotspot and connect the laptop to it.
2. Find the laptop's address: in a terminal, run `ipconfig` and look for **IPv4 Address**, e.g. `192.168.1.23` (on a phone hotspot it often looks like `172.20.10.x`).
3. Start the site (`npm start`). The first time, Windows may ask whether Node.js can use the network: allow **Private networks**.
4. On the laptop, open the dashboard at `http://<that address>:3000` (not `localhost`) → **Tables & QR**.
   The QR codes now point at your laptop, and the phone's camera can open them.
5. Scan a table QR with the phone, order, and watch it appear on the laptop's **Live orders** board.
   Mark it **Ready**, and the phone's token screen turns green, rings and vibrates (after the customer taps "Turn on alerts").

**Quick "scan to try" page:** run `npm run demo:qr`, then open `demo-qr/index.html`. It shows big QR codes for the customer menu
and the café dashboard, using the laptop's current Wi-Fi address (PNGs to print or share are in the same folder).
Re-run it after joining a different Wi-Fi. Once the site is online, run `npm run demo:qr -- https://your-address` instead.

Notes for the demo:
- Online payment is a **test page** ("Test mode · no real money"). No real money moves.
- Notifications while the page is *closed* (web push) need a real `https://` address, so on a laptop demo the
  ready alert works while the order page is open. Once the site is online with https, push works too.
- `INSECURE_COOKIES=1` in `.env.local` lets staff stay signed in over plain `http://` Wi-Fi. Remove it for the real site.

## Checks

```bash
npm test           # ordering rules: prices, tokens, payment rules, café isolation, analytics
npm run lint
npm run typecheck
```

## The live site (Vercel)

Hosted on Vercel (project `tokri`, servers in Singapore), with a Neon Postgres database and Vercel Blob for photos.
Each deploy runs `scripts/deploy-db.ts` first: it updates the database and, the first time (`SEED_DEMO=1`), adds the demo cafés.
The platform admin signs in as `admin@tokri.local` with the `ADMIN_PASSWORD` kept in Vercel's settings (and in your private `.env.local`).

To publish changes: `npx vercel@latest deploy --prod`. Local-only files are kept out by `.vercelignore`.

## Going further (needs your decision: these cost money or create accounts)

1. **Database**: create a hosted Postgres (e.g. Neon or Supabase, both have free tiers), put its address in
   `DATABASE_URL`, then run `npm run db:migrate`.
2. **Hosting**: a small server with a disk (Railway, Render, or a ₹500–1,000/month VPS) runs this as is.
   Vercel also works once photos move to object storage (see `docs/ARCHITECTURE.md`).
3. **Domain** with https, then set `APP_URL=https://...` so printed QR codes use it.
4. **Payments**: at the start, use **UPI to the café's own UPI ID** plus **pay at counter**. Money goes straight to the
   café and you never touch it. Card/gateway payments need Razorpay with a per-café setup (see the architecture doc) before they go live.

More: `docs/ARCHITECTURE.md` (how it's built and how it scales) and `docs/GO_TO_MARKET.md` (pricing, pitch, roadmap).
