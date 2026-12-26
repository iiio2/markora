import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import type { Database } from "./db";

/**
 * Makes a user's limit checks run one at a time until the transaction ends, so parallel requests
 * cannot all pass the same check. `no key update` still lets other transactions insert rows that
 * reference the user, which avoids a deadlock with exam submission.
 */
export const lockUser = async (tx: Database, userId: string) => {
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("no key update");
};
