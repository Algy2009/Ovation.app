import { defineConfig } from "drizzle-kit";

// drizzle-kit does not read .env.local on its own.
try {
  process.loadEnvFile(".env.local");
} catch {}

const url = process.env.DATABASE_URL;

export default defineConfig(
  url
    ? {
        schema: "./src/db/schema.pg.js",
        out: "./drizzle/pg",
        dialect: "postgresql",
        dbCredentials: { url },
      }
    : {
        schema: "./src/db/schema.sqlite.js",
        out: "./drizzle/sqlite",
        dialect: "sqlite",
        dbCredentials: { url: "./data/ovation.db" },
      }
);
