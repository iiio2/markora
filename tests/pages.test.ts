import type { GetServerSidePropsContext } from "next";
import { beforeAll, describe, expect, it } from "vitest";
import { seedContent } from "@/db/seed-database";
import { formatDuration, formatMarks, formatNumber, formatTime, toLatinDigits } from "@/lib/format";
import { safeNextPath } from "@/lib/paths";
import { db } from "@/lib/server/db";
import { adminPage, guestPage, userPage } from "@/lib/server/page";
import { getServerSideProps as dashboard } from "@/pages/dashboard";
import { getServerSideProps as examPage } from "@/pages/exam/[id]";
import { expire, start } from "./exam-session";
import { signUp, signUpAdmin } from "./sign-up";

const visit = ({ cookie, url = "/vault?status=mastered", query = {} }: {
  cookie?: string;
  url?: string;
  query?: Record<string, string>;
}) =>
  ({
    req: { cookies: cookie ? { markora_session: cookie } : {} },
    resolvedUrl: url,
    query,
  }) as unknown as GetServerSidePropsContext;

const secret = async () => ({ props: { secret: "only for the right person" } });
const redirect = (destination: string) => ({ redirect: { destination, permanent: false } });

describe("page guards", () => {
  it("sends visitors to login and remembers where they were going", async () => {
    const login = redirect("/login?next=%2Fvault%3Fstatus%3Dmastered");
    expect(await userPage(secret)(visit({}))).toEqual(login);
    expect(await adminPage(secret)(visit({}))).toEqual(login);
    expect(await userPage(secret)(visit({ cookie: "made-up" }))).toEqual(login);
  });

  it("gives a logged-in user the page, without private account data", async () => {
    const { cookie, email } = await signUp();
    const result = await userPage(secret)(visit({ cookie }));
    expect(result).toMatchObject({ props: { secret: "only for the right person", user: { email } } });
    expect(JSON.stringify(result)).not.toMatch(/passwordHash|tokenHash/);
  });

  it("hides admin pages from normal users", async () => {
    const [user, admin] = [await signUp(), await signUpAdmin()];
    expect(await adminPage(secret)(visit({ cookie: user.cookie }))).toEqual({ notFound: true });
    expect(await adminPage(secret)(visit({ cookie: admin.cookie }))).toHaveProperty("props.secret");
  });

  it("skips login for someone already logged in", async () => {
    const { cookie } = await signUp();
    const query = { next: "/profile" };
    expect(await guestPage(visit({ query }))).toEqual({ props: { next: "/profile" } });
    expect(await guestPage(visit({ cookie, query }))).toEqual(redirect("/profile"));
  });
});

describe("exam pages", () => {
  beforeAll(() => seedContent(db));

  it("shows a running exam on the dashboard, then its result once time is up", async () => {
    const { cookie } = await signUp();
    const { id } = (await start(cookie)).body;
    expect(await dashboard(visit({ cookie }))).toMatchObject({
      props: { active: { id, expiresAt: expect.any(String) }, results: [] },
    });

    await expire(id);
    expect(await dashboard(visit({ cookie }))).toMatchObject({
      props: { active: null, results: [{ id, score: 0, passed: false }] },
    });
  });

  it("puts no answers or questions in the exam page's HTML", async () => {
    const { cookie } = await signUp();
    const { id } = (await start(cookie)).body;
    const context = { ...visit({ cookie }), params: { id } };
    const result = await examPage(context);
    expect(result).toEqual({ props: { id, user: expect.any(Object) } });
  });
});

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/vault?status=mastered#top")).toBe("/vault?status=mastered#top");
  });

  it.each([
    undefined,
    ["/a", "/b"],
    "",
    "profile",
    "https://evil.example",
    "javascript:alert(1)",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "//",
  ])("replaces %j with the dashboard", (next) => {
    expect(safeNextPath(next)).toBe("/dashboard");
  });
});

describe("formatting", () => {
  it("signs marks", () => {
    expect([1, -0.5, 0].map(formatMarks)).toEqual(["+1", "−0.5", "0"]);
  });

  it("shows negative scores with a minus sign", () => {
    expect(formatNumber(-12.5)).toBe("−12.5");
  });

  it("shows time left, reaching zero only at the end", () => {
    const shown = [3_600_000, 3_599_000, 61_000, 1, 0].map(formatDuration);
    expect(shown).toEqual(["1:00:00", "59:59", "01:01", "00:01", "00:00"]);
  });

  it("shows times in Dhaka", () => {
    expect(formatTime("2026-12-27T10:05:00Z")).toMatch(/^4:05 pm$/i);
  });

  it("reads Bangla digits", () => {
    expect(toLatinDigits("৪৭ and 50")).toBe("47 and 50");
  });
});
