/** Apply database migrations. In production run this once per deploy: npm run db:migrate */
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
async function main() {
  const { migrateServer, closeDb } = await import("../src/db");
  await migrateServer();
  await closeDb();
  console.log("✓ Database is up to date");
}
main().catch((err) => {
  console.error(err);
  process.exit(1);
});
