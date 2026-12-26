import { eq } from "drizzle-orm";
import { subscriptions, users } from "@/db/schema";
import { db } from "@/lib/server/db";
import register from "@/pages/api/auth/register";
import { callApi } from "./call-api";

export const password = "correct horse";

let nextUser = 0;
/** Registers a fresh user from its own IP address, so rate limits do not leak between tests. */
export const signUp = async (overrides: Record<string, unknown> = {}) => {
  nextUser += 1;
  const email = `user${nextUser}@example.com`;
  const response = await callApi(register, {
    method: "POST",
    headers: { "x-real-ip": `10.0.0.${nextUser}` },
    body: { name: "Test User", email, password, ...overrides },
  });
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return { ...response, email, user };
};

export const signUpAdmin = async () => {
  const account = await signUp();
  await db.update(users).set({ role: "admin" }).where(eq(users.id, account.user.id));
  return account;
};

export const signUpPro = async () => {
  const account = await signUp();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await db.insert(subscriptions).values({ userId: account.user.id, expiresAt });
  return account;
};
