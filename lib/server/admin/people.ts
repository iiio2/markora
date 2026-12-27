import { and, count, desc, eq, gt, ilike, lte, max, or, sql } from "drizzle-orm";
import type { z } from "zod";
import { attempts, subscriptions, users } from "@/db/schema";
import type {
  attemptFilterSchema,
  subscriptionFilterSchema,
  userFilterSchema,
} from "@/lib/admin-validation";
import { finaliseExpiredAttempts, toSummary } from "../attempts";
import { db } from "../db";
import { containsPattern, offsetFor, PAGE_SIZE, toPage } from "./paging";

export const listUsers = async ({ page, search }: z.output<typeof userFilterSchema>) => {
  const pattern = search ? containsPattern(search) : undefined;
  const where = pattern
    ? or(ilike(users.name, pattern), ilike(users.email, pattern))
    : undefined;
  const attemptCount = db.$count(
    attempts,
    and(eq(attempts.userId, users.id), eq(attempts.status, "submitted")),
  );
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        targetBcsBatch: users.targetBcsBatch,
        createdAt: users.createdAt,
        proExpiresAt: max(subscriptions.expiresAt),
        attemptCount,
      })
      .from(users)
      .leftJoin(
        subscriptions,
        and(
          eq(subscriptions.userId, users.id),
          lte(subscriptions.startsAt, sql`now()`),
          gt(subscriptions.expiresAt, sql`now()`),
        ),
      )
      .where(where)
      .groupBy(users.id)
      .orderBy(desc(users.createdAt), users.id)
      .limit(PAGE_SIZE)
      .offset(offsetFor(page)),
    db.select({ total: count() }).from(users).where(where),
  ]);
  const items = rows.map((row) => ({ ...row, plan: row.proExpiresAt ? "pro" : "free" }));
  return toPage(items, total, page);
};

export const listSubscriptions = async ({
  page,
  isActive,
}: z.output<typeof subscriptionFilterSchema>) => {
  const active = sql<boolean>`${subscriptions.expiresAt} > now()`;
  const where =
    isActive === undefined ? undefined : isActive ? active : lte(subscriptions.expiresAt, sql`now()`);
  const [items, [{ total }]] = await Promise.all([
    db
      .select({
        id: subscriptions.id,
        userId: users.id,
        name: users.name,
        email: users.email,
        plan: subscriptions.plan,
        startsAt: subscriptions.startsAt,
        expiresAt: subscriptions.expiresAt,
        isActive: active,
      })
      .from(subscriptions)
      .innerJoin(users, eq(users.id, subscriptions.userId))
      .where(where)
      .orderBy(desc(subscriptions.createdAt), subscriptions.id)
      .limit(PAGE_SIZE)
      .offset(offsetFor(page)),
    db.select({ total: count() }).from(subscriptions).where(where),
  ]);
  return toPage(items, total, page);
};

export const listResults = async ({
  page,
  userId,
  mode,
}: z.output<typeof attemptFilterSchema>) => {
  const filter = and(
    userId === undefined ? undefined : eq(attempts.userId, userId),
    mode === undefined ? undefined : eq(attempts.mode, mode),
  );
  // Exams whose tab was closed would otherwise be missing until their owner returned.
  const unscored = await finaliseExpiredAttempts(filter);
  const where = and(eq(attempts.status, "submitted"), filter);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ attempt: attempts, name: users.name, email: users.email })
      .from(attempts)
      .innerJoin(users, eq(users.id, attempts.userId))
      .where(where)
      .orderBy(desc(attempts.submittedAt), attempts.id)
      .limit(PAGE_SIZE)
      .offset(offsetFor(page)),
    db.select({ total: count() }).from(attempts).where(where),
  ]);
  const items = rows.map(({ attempt, name, email }) => ({
    ...toSummary(attempt),
    userId: attempt.userId,
    name,
    email,
  }));
  /** Expired exams that are missing from this list. Loading it again scores more of them. */
  return { ...toPage(items, total, page), unscored };
};
