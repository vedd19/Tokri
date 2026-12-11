/**
 * Database connection.
 *
 * - Production: set DATABASE_URL=postgres://... (Neon, Supabase, RDS, any Postgres).
 * - Local/demo: no setup needed. An embedded Postgres (PGlite) stores data in ./data/pglite.
 *
 * The connection is created lazily on the first query, and kept on globalThis so
 * hot reloads in development reuse it instead of opening a second copy.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;

type Holder = { db: DB; ready: Promise<void>; close: () => Promise<void> };
const g = globalThis as unknown as { __tokriDb?: Holder };

const MIGRATIONS = path.join(process.cwd(), "drizzle");

function usingPostgresServer() {
  const url = process.env.DATABASE_URL;
  return !!url && /^postgres(ql)?:\/\//.test(url);
}

function create(): Holder {
  if (usingPostgresServer()) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // Serverless (Vercel) runs many small copies: keep each one's pool small.
      max: Number(process.env.DATABASE_POOL_MAX ?? (process.env.VERCEL ? 3 : 10)),
    });
    const db = drizzlePg(pool, { schema });
    // Production migrations run in the deploy step (npm run db:migrate), not on boot.
    return { db, ready: Promise.resolve(), close: () => pool.end() };
  }
  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Connect a Postgres database (e.g. Neon) to this Vercel project.");
  }
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), "data", "pglite");
  if (!dir.startsWith("memory://")) mkdirSync(path.dirname(dir), { recursive: true });
  const client = new PGlite(dir);
  const db = drizzlePglite(client, { schema });
  const ready = migratePglite(db, { migrationsFolder: MIGRATIONS });
  return { db: db as unknown as DB, ready, close: () => client.close() };
}

function holder(): Holder {
  if (!g.__tokriDb) g.__tokriDb = create();
  return g.__tokriDb;
}

/** Wait until the database is migrated and reachable. */
export async function dbReady(): Promise<DB> {
  const h = holder();
  await h.ready;
  return h.db;
}

export async function closeDb() {
  if (g.__tokriDb) {
    await g.__tokriDb.close();
    g.__tokriDb = undefined;
  }
}

/** Run migrations against a Postgres server (used by scripts). */
export async function migrateServer() {
  const h = holder();
  if (usingPostgresServer()) await migratePg(h.db, { migrationsFolder: MIGRATIONS });
  else await h.ready;
}

export { schema };
