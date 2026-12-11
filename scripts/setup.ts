/**
 * One-time setup for a laptop / demo:
 *   npm run setup          – create .env.local, build the database, add demo data (if empty)
 *   npm run setup -- --reset   – wipe the local database and start fresh
 *
 * Stop the app (npm run dev / npm start) before running this.
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { generateVAPIDKeys } from "web-push";

const root = process.cwd();
const envPath = path.join(root, ".env.local");

if (!existsSync(envPath)) {
  const keys = generateVAPIDKeys();
  writeFileSync(
    envPath,
    [
      "# Local settings. This file is private: never commit it.",
      "",
      "# Online payment: mock = test checkout page for demos; razorpay = real (add keys below)",
      "PAYMENT_PROVIDER=mock",
      "# RAZORPAY_KEY_ID=",
      "# RAZORPAY_KEY_SECRET=",
      "# RAZORPAY_WEBHOOK_SECRET=",
      "",
      "# Push notifications (generated for you)",
      `NEXT_PUBLIC_VAPID_PUBLIC_KEY=${keys.publicKey}`,
      `VAPID_PRIVATE_KEY=${keys.privateKey}`,
      "VAPID_SUBJECT=mailto:support@example.com",
      "",
      "# Production database (leave empty to use the built-in local database)",
      "# DATABASE_URL=postgres://user:password@host:5432/db",
      "",
      "# Public address used in printed QR codes, e.g. https://order.yourbrand.in",
      "# APP_URL=",
      "",
      "# Local demo over Wi-Fi (http://192.168.x.x:3000) only: lets sign-in work without https.",
      "# Delete this line once the site runs on a real https address.",
      "INSECURE_COOKIES=1",
      "",
    ].join("\n"),
  );
  console.log("✓ Created .env.local");
}
process.loadEnvFile(envPath);

const reset = process.argv.includes("--reset");
const usingServer = /^postgres(ql)?:\/\//.test(process.env.DATABASE_URL ?? "");
if (reset) {
  if (usingServer) {
    console.error("--reset only works on the local database. Refusing to touch DATABASE_URL.");
    process.exit(1);
  }
  rmSync(path.join(root, "data", "pglite"), { recursive: true, force: true });
  console.log("✓ Local database wiped");
}

async function main() {
const { migrateServer, dbReady, closeDb } = await import("../src/db");
const { seedDemo } = await import("./seed-data");

await migrateServer();
console.log("✓ Database ready");
const db = await dbReady();
const created = await seedDemo(db);
console.log(created ? "✓ Demo data added" : "• Demo data already present (use --reset to start over)");
await closeDb();

console.log(`
Sign-in details for the demo
  Admin (you)        admin@tokri.local      / admin12345
  Cafe owner         owner@brewbite.local   / demo12345
  Kitchen staff      kitchen@brewbite.local / demo12345

Next: npm run build, then npm start, then open http://localhost:3000
`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
