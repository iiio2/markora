import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { rateLimits, sessions, subscriptions, users } from "@/db/schema";
import { apiRoute } from "@/lib/server/api";
import { db } from "@/lib/server/db";
import { requireAdmin, requirePro } from "@/lib/server/session";
import login from "@/pages/api/auth/login";
import logout from "@/pages/api/auth/logout";
import register from "@/pages/api/auth/register";
import me from "@/pages/api/me";
import { callApi } from "./call-api";

const password = "correct horse";
const adminOnly = apiRoute({
  GET: async (req, res) => {
    await requireAdmin(req);
    res.status(200).json({ ok: true });
  },
});
const proOnly = apiRoute({
  GET: async (req, res) => {
    await requirePro(req);
    res.status(200).json({ ok: true });
  },
});

let nextUser = 0;
/** Registers a fresh user from its own IP address, so rate limits do not leak between tests. */
const signUp = async (overrides: Record<string, unknown> = {}) => {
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
const logIn = (email: string, attempt = password, ip = "10.1.0.1") =>
  callApi(login, {
    method: "POST",
    headers: { "x-real-ip": ip },
    body: { email, password: attempt },
  });

describe("registration", () => {
  it("creates a logged-in normal user on the free plan", async () => {
    const { status, cookie, email } = await signUp({ targetBcsBatch: 50 });
    expect(status).toBe(201);
    const profile = await callApi(me, { cookie });
    expect(profile.body.user).toMatchObject({
      email,
      role: "user",
      plan: "free",
      proExpiresAt: null,
      targetBcsBatch: 50,
    });
    expect(profile.body.user).not.toHaveProperty("passwordHash");
  });

  it("stores hashes, never the password or session token", async () => {
    const { user, cookie } = await signUp();
    expect(user.passwordHash).toMatch(/^\$2[aby]\$/);
    const [session] = await db.select().from(sessions).where(eq(sessions.userId, user.id));
    expect(session.tokenHash).not.toBe(cookie);
  });

  it("rejects an attempt to choose a role", async () => {
    const { status, user } = await signUp({ role: "admin" });
    expect(status).toBe(400);
    expect(user).toBeUndefined();
  });

  it("rejects a duplicate email in any letter case", async () => {
    const { email } = await signUp();
    expect((await signUp({ email: ` ${email.toUpperCase()} ` })).status).toBe(409);
  });

  it("reports invalid fields", async () => {
    const { status, body } = await signUp({ email: "nope", password: "short" });
    expect(status).toBe(400);
    expect(Object.keys(body.fields).toSorted()).toEqual(["email", "password"]);
  });

  it("rejects a password longer than bcrypt can hash", async () => {
    // 25 Bangla letters are 75 bytes.
    expect((await signUp({ password: "ক".repeat(25) })).status).toBe(400);
  });
});

describe("login and logout", () => {
  it("logs in, then ends the session on the server at logout", async () => {
    const { email } = await signUp();
    const { status, cookie } = await logIn(email.toUpperCase());
    expect(status).toBe(200);
    expect((await callApi(me, { cookie })).status).toBe(200);

    expect((await callApi(logout, { method: "POST", cookie })).cookie).toBe("");
    expect((await callApi(me, { cookie })).status).toBe(401);
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const { email } = await signUp();
    const wrong = await logIn(email, "wrong password");
    const unknown = await logIn("nobody@example.com");
    expect(wrong.status).toBe(401);
    expect(unknown).toMatchObject({ status: 401, body: wrong.body });
  });

  it("sets a protected cookie", async () => {
    const { headers } = await signUp();
    expect(headers.get("set-cookie")).toMatch(/HttpOnly; SameSite=Lax/);
    vi.stubEnv("NODE_ENV", "production");
    const production = await signUp();
    vi.unstubAllEnvs();
    expect(production.headers.get("set-cookie")).toMatch(/; Secure$/);
  });

  it("rejects an expired session", async () => {
    const { cookie, user } = await signUp();
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(sessions.userId, user.id));
    expect((await callApi(me, { cookie })).status).toBe(401);
  });

  it("limits repeated failures per address without locking out others", async () => {
    const { email } = await signUp();
    for (let i = 0; i < 10; i += 1) {
      expect((await logIn(email, "wrong password", "10.2.0.1")).status).toBe(401);
    }
    const blocked = await logIn(email, password, "10.2.0.1");
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await logIn(email, password, "10.2.0.2")).status).toBe(200);

    await db.update(rateLimits).set({ resetAt: new Date(Date.now() - 1000) });
    expect((await logIn(email, password, "10.2.0.1")).status).toBe(200);
  });
});

describe("profile", () => {
  it("updates only the allowed fields", async () => {
    const { cookie } = await signUp();
    const updated = await callApi(me, {
      method: "PATCH",
      cookie,
      body: { name: "রহিম", targetBcsBatch: 51 },
    });
    expect(updated.body.user).toMatchObject({ name: "রহিম", targetBcsBatch: 51 });
    expect((await callApi(me, { cookie })).body).toEqual(updated.body);

    const forbidden = await callApi(me, { method: "PATCH", cookie, body: { role: "admin" } });
    expect(forbidden.status).toBe(400);
    expect((await callApi(me, { method: "PATCH", cookie, body: {} })).status).toBe(400);
  });
});

describe("access", () => {
  it("allows only admins on admin routes, and applies role changes at once", async () => {
    const { cookie, user } = await signUp();
    expect((await callApi(adminOnly)).status).toBe(401);
    expect((await callApi(adminOnly, { cookie })).status).toBe(403);
    await db.update(users).set({ role: "admin" }).where(eq(users.id, user.id));
    expect((await callApi(adminOnly, { cookie })).status).toBe(200);
  });

  it("treats a user as Pro only until the subscription expires", async () => {
    const { cookie, user } = await signUp();
    expect((await callApi(proOnly, { cookie })).status).toBe(403);

    const expiresAt = new Date(Date.now() + 60_000);
    await db.insert(subscriptions).values({ userId: user.id, expiresAt });
    expect((await callApi(proOnly, { cookie })).status).toBe(200);
    expect((await callApi(me, { cookie })).body.user).toMatchObject({
      plan: "pro",
      proExpiresAt: expiresAt.toISOString(),
    });

    await db.update(subscriptions).set({
      startsAt: new Date(Date.now() - 60_000),
      expiresAt: new Date(Date.now() - 1000),
    });
    expect((await callApi(proOnly, { cookie })).status).toBe(403);
  });
});

describe("API wrapper", () => {
  it("rejects unsupported methods", async () => {
    const { status, headers } = await callApi(login);
    expect(status).toBe(405);
    expect(headers.get("allow")).toBe("POST");
  });

  it("blocks changes sent from another site", async () => {
    const send = (origin: string) => callApi(logout, { method: "POST", headers: { origin } });
    expect((await send("https://evil.example")).status).toBe(403);
    expect((await send("null")).status).toBe(403);
    expect((await send("http://localhost:3000")).status).toBe(200);
  });

  it("hides internal error details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = apiRoute({
      GET: () => {
        throw new Error("secret detail");
      },
    });
    const { status, body } = await callApi(broken);
    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("secret");
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
