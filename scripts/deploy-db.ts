/**
 * Runs on every Vercel deploy (see "vercel-build" in package.json), before the site is built:
 *   1. applies database migrations to DATABASE_URL
 *   2. if SEED_DEMO=1 and the database is empty, adds the demo cafés
 *
 * The platform admin on a public site signs in with ADMIN_EMAIL / ADMIN_PASSWORD (private settings).
 */
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

async function main() {
  // Migrations: use the direct (non-pooled) connection when the host provides one (Neon does).
  if (process.env.DATABASE_URL_UNPOOLED) process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
  const url = process.env.DATABASE_URL ?? "";
  if (!/^postgres(ql)?:\/\//.test(url)) {
    if (process.env.VERCEL) {
      throw new Error("DATABASE_URL is missing. Connect a Postgres database (e.g. Neon) to this Vercel project.");
    }
    console.log("No DATABASE_URL: skipping (the local database migrates itself).");
    return;
  }

  const { migrateServer, dbReady, closeDb } = await import("../src/db");
  await migrateServer();
  console.log("✓ Database is up to date");

  if (process.env.SEED_DEMO === "1") {
    const adminPassword = process.env.ADMIN_PASSWORD ?? "";
    if (adminPassword.length < 12) {
      console.warn("! SEED_DEMO=1 but ADMIN_PASSWORD is missing or shorter than 12 characters: demo data not added.");
    } else {
      const { seedDemo } = await import("./seed-data");
      const added = await seedDemo(await dbReady(), {
        adminEmail: process.env.ADMIN_EMAIL || "admin@tokri.local",
        adminPassword,
        liveOrders: false,
      });
      console.log(added ? "✓ Demo cafés added" : "✓ Demo data already present");
    }
  }
  await closeDb();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
