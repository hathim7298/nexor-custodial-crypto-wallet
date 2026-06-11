import { defineConfig } from "drizzle-kit";

// This config targets the legacy MySQL schema (drizzle/schema.ts). It must use
// MYSQL_DATABASE_URL, kept separate from the PostgreSQL `DATABASE_URL` used by
// drizzle-pg.config.ts. See replit.md for the two-database split.
const connectionString = process.env.MYSQL_DATABASE_URL;
if (!connectionString) {
  throw new Error("MYSQL_DATABASE_URL is required to run MySQL drizzle commands");
}

export default defineConfig({
  schema: "./drizzle/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: {
    url: connectionString,
  },
});
