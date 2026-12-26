import { Pool } from "@neondatabase/serverless";
import { attachDatabasePool } from "@vercel/functions";
import type { ExtractTablesWithRelations } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";

/** Any Postgres driver or open transaction, so tests can run on PGlite. */
export type Database = PgDatabase<
  PgQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

const createPool = () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set. See .env.example.");

  // Idle sockets must close before Vercel suspends the function.
  const pool = new Pool({ connectionString, idleTimeoutMillis: 5_000 });
  // Without a listener, a dropped idle socket would crash the process.
  pool.on("error", (error: Error) => console.error("Idle database client error:", error.message));
  attachDatabasePool(pool);
  return pool;
};

// Hot reload re-runs this module in development, so keep one pool across reloads.
const globalForDb = globalThis as typeof globalThis & { dbPool?: Pool };
const pool = globalForDb.dbPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.dbPool = pool;

export const db: Database = drizzle({ client: pool, schema });
