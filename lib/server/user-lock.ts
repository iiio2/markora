import { and, eq, gt, sql } from "drizzle-orm";
import { attempts, users } from "@/db/schema";
import { ApiError } from "./api";
import type { Database } from "./db";

/**
 * Makes a user's limit checks run one at a time until the transaction ends, so parallel requests
 * cannot all pass the same check. `no key update` still lets other transactions insert rows that
 * reference the user, which avoids a deadlock with exam submission.
 */
export const lockUser = async (tx: Database, userId: string) => {
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("no key update");
};

export const examInProgress = () =>
  new ApiError(409, "Finish your current exam first", { code: "exam_in_progress" });

/**
 * For transactions that grade an answer and reveal the correct one. Starting an exam takes the same
 * lock, so none can start between this check and the end of the transaction.
 */
export const lockUserOutsideExam = async (tx: Database, userId: string) => {
  await lockUser(tx, userId);
  const [running] = await tx
    .select({ id: attempts.id })
    .from(attempts)
    .where(
      and(
        eq(attempts.userId, userId),
        eq(attempts.status, "in_progress"),
        gt(attempts.expiresAt, sql`now()`),
      ),
    );
  if (running) throw examInProgress();
};
