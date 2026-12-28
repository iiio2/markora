import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import type { NextApiRequest, NextApiResponse } from "next";
import { rateLimits } from "@/db/schema";
import { ApiError } from "./api";
import { db } from "./db";

type Limit = { name: string; id: string; max: number; windowMinutes: number };

/** Hashed, so the table holds no emails or IP addresses in plain text. */
const keyFor = ({ name, id }: Pick<Limit, "name" | "id">) =>
  createHash("sha256").update(`${name}:${id}`).digest("hex");

/** Vercel overwrites these headers, so clients cannot forge them there. */
export const clientIp = (req: NextApiRequest) => {
  const forwarded = req.headers["x-real-ip"] ?? req.headers["x-forwarded-for"];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return value?.split(",")[0].trim() || req.socket?.remoteAddress || "unknown";
};

/** Counts one use. A single upsert keeps this race-free. */
export const countUse = async (limit: Limit) => {
  const nextReset = sql`now() + ${limit.windowMinutes} * interval '1 minute'`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key: keyFor(limit), count: 1, resetAt: nextReset })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetAt} <= now() then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${rateLimits.resetAt} <= now() then ${nextReset} else ${rateLimits.resetAt} end`,
      },
    })
    .returning();
  return { allowed: row.count <= limit.max, resetAt: row.resetAt };
};

/** Counts one use and rejects it once the limit is passed. */
export const enforceRateLimit = async (res: NextApiResponse, limit: Limit) => {
  const { allowed, resetAt } = await countUse(limit);
  if (!allowed) {
    const seconds = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000));
    res.setHeader("Retry-After", seconds);
    throw new ApiError(429, "Too many attempts. Please wait and try again.");
  }
};

export const clearRateLimit = async (limit: Pick<Limit, "name" | "id">) => {
  await db.delete(rateLimits).where(eq(rateLimits.key, keyFor(limit)));
};
