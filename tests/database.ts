import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/db/schema";

/** Runs the real migration files, so the tests also cover them. */
export const createTestDatabase = async () => {
  const db = drizzle({ client: new PGlite(), schema });
  await migrate(db, { migrationsFolder: "db/migrations" });
  return db;
};
