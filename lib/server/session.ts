import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lte, sql } from "drizzle-orm";
import type { NextApiResponse } from "next";
import { sessions, subscriptions, users } from "@/db/schema";
import { ApiError } from "./api";
import { db } from "./db";

export const SESSION_COOKIE = "markora_session";
const SESSION_DAYS = 30;
const DAY_SECONDS = 24 * 60 * 60;

/** Satisfied by both API requests and `getServerSideProps` requests. */
type RequestWithCookies = { cookies: Partial<Record<string, string>> };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const setSessionCookie = (res: NextApiResponse, token: string, maxAge: number) => {
  // Plain HTTP is only used in local development, where Secure cookies may be dropped.
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`,
  );
};

export const startSession = async (res: NextApiResponse, userId: string) => {
  const token = randomBytes(32).toString("base64url");
  const maxAge = SESSION_DAYS * DAY_SECONDS;
  await db
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), lte(sessions.expiresAt, sql`now()`)));
  await db.insert(sessions).values({
    tokenHash: hashToken(token),
    userId,
    expiresAt: new Date(Date.now() + maxAge * 1000),
  });
  setSessionCookie(res, token, maxAge);
};

export const endSession = async (req: RequestWithCookies, res: NextApiResponse) => {
  const token = req.cookies[SESSION_COOKIE];
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  setSessionCookie(res, "", 0);
};

/** Role and plan are read on every request, so changes to either take effect at once. */
export const getSessionUser = async (req: RequestWithCookies) => {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) return null;

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      targetBcsBatch: users.targetBcsBatch,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, sql`now()`)));
  if (!user) return null;

  const [subscription] = await db
    .select({ expiresAt: sql<Date>`max(${subscriptions.expiresAt})`.mapWith(subscriptions.expiresAt) })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.userId, user.id),
        lte(subscriptions.startsAt, sql`now()`),
        gt(subscriptions.expiresAt, sql`now()`),
      ),
    );
  const proExpiresAt: Date | null = subscription.expiresAt;

  return {
    ...user,
    plan: proExpiresAt ? ("pro" as const) : ("free" as const),
    proExpiresAt: proExpiresAt?.toISOString() ?? null,
  };
};

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;

export const requireUser = async (req: RequestWithCookies) => {
  const user = await getSessionUser(req);
  if (!user) throw new ApiError(401, "Please log in to continue");
  return user;
};

export const requireAdmin = async (req: RequestWithCookies) => {
  const user = await requireUser(req);
  if (user.role !== "admin") throw new ApiError(403, "Admin access is required");
  return user;
};

export const requirePro = async (req: RequestWithCookies) => {
  const user = await requireUser(req);
  if (user.plan !== "pro") throw new ApiError(403, "This feature needs a Pro plan");
  return user;
};
