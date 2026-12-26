import { and, desc, eq, gt, sql } from "drizzle-orm";
import { subscriptions } from "@/db/schema";
import { db } from "./db";
import { getAppSettings } from "./settings";
import { lockUser } from "./user-lock";

export const getPlans = async () => {
  const settings = await getAppSettings(db);
  return {
    free: {
      practicePerDay: settings.freePracticePerDay,
      quickRunsPerDay: settings.freeQuickRunsPerDay,
    },
    pro: { durationDays: settings.proDurationDays },
  };
};

/**
 * A simulated checkout: no payment is taken. Someone who is already Pro keeps their current
 * subscription, so a double click cannot add a second one.
 */
export const checkOut = async (userId: string) =>
  db.transaction(async (tx) => {
    await lockUser(tx, userId);
    // Checks only the expiry. now() is fixed when a transaction begins, so after waiting for the
    // lock, a subscription added meanwhile looks as if it starts in the future.
    const [current] = await tx
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, userId), gt(subscriptions.expiresAt, sql`now()`)))
      .orderBy(desc(subscriptions.expiresAt))
      .limit(1);

    const { proDurationDays } = await getAppSettings(tx);
    const [subscription] = current
      ? [current]
      : await tx
          .insert(subscriptions)
          .values({
            userId,
            startsAt: sql`now()`,
            expiresAt: sql`now() + ${proDurationDays}::integer * interval '1 day'`,
          })
          .returning();
    const { plan, startsAt, expiresAt } = subscription;
    return { simulated: true, alreadyActive: Boolean(current), plan, startsAt, expiresAt };
  });
