import { loadEnv } from "./load-env";

loadEnv();

// Imported after the env files load, because the database client reads DATABASE_URL.
const { db } = await import("@/lib/server/db");
const { seedAdmin, seedContent } = await import("./seed-database");

const added = await seedContent(db);
console.log(`Questions added: ${added.official} official, ${added.sample} sample.`);

const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
if (email && password) {
  const result = await seedAdmin(db, { email, password });
  if (result === "not_admin") {
    console.error("ADMIN_EMAIL belongs to a normal account, which was left unchanged.");
    process.exitCode = 1;
  } else {
    console.log(result === "created" ? "Admin created." : "Admin already exists.");
  }
} else {
  console.log("Admin skipped: set ADMIN_EMAIL and ADMIN_PASSWORD to create one.");
}
