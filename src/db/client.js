import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema.js";

// DATABASE_URL set   -> PostgreSQL (node-postgres pool)
// DATABASE_URL unset -> SQLite file at data/ovation.db
export const dialect = process.env.DATABASE_URL ? "pg" : "sqlite";

async function createConnection() {
  if (dialect === "pg") {
    const { default: pg } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
    return drizzle(pool, { schema });
  }

  const { default: Database } = await import("better-sqlite3");
  const { drizzle } = await import("drizzle-orm/better-sqlite3");
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const sqlite = new Database(path.join(dir, "ovation.db"));
  sqlite.pragma("journal_mode = WAL");
  return drizzle(sqlite, { schema });
}

// Reuse one connection across hot-reloads in dev.
const globalForDb = globalThis;
export const db = globalForDb.__ovationDb ?? (globalForDb.__ovationDb = await createConnection());
