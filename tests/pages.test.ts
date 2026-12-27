import type { GetServerSideProps, GetServerSidePropsContext } from "next";
import { beforeAll, describe, expect, it } from "vitest";
import { seedContent } from "@/db/seed-database";
import {
  formatDuration,
  formatMarks,
  formatNumber,
  formatTime,
  readNumber,
  toLatinDigits,
} from "@/lib/format";
import { safeNextPath } from "@/lib/paths";
import { db } from "@/lib/server/db";
import { adminPage, guestPage, userPage } from "@/lib/server/page";
import { getServerSideProps as dashboard } from "@/pages/dashboard";
import { getServerSideProps as examPage } from "@/pages/exam/[id]";
import { getServerSideProps as practicePage } from "@/pages/practice";
import { getServerSideProps as practiceQuestionPage } from "@/pages/practice/questions";
import { getServerSideProps as resultsPage } from "@/pages/results/[id]";
import { getServerSideProps as vaultPage } from "@/pages/vault";
import { expire, session, start } from "./exam-session";
import { signUp, signUpAdmin, signUpPro } from "./sign-up";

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

describe("study pages", () => {
  beforeAll(() => seedContent(db));

  it("sends a practice question without its answer", async () => {
    const { cookie } = await signUp();
    const result = await practiceQuestionPage(visit({ cookie, query: { topicId: "" } }));
    expect(result).toMatchObject({ props: { data: { filter: {}, first: { remaining: 10 } } } });
    expect(JSON.stringify(result)).not.toMatch(/correctAnswer|explanation/);
  });

  it("filters the vault, and ignores a malformed filter", async () => {
    const { cookie } = await signUp();
    const { id } = (await start(cookie)).body;
    await session(cookie, id).submit();
    const open = (status: string) => vaultPage(visit({ cookie, query: { status } }));
    expect(await open("mastered")).toMatchObject({ props: { data: { entries: [] } } });
    expect(await open("made-up")).toMatchObject({
      props: { data: { status: "learning", entries: { length: 50 } } },
    });
  });

  it("shows a finished exam's result to its owner only", async () => {
    const [owner, other] = [await signUp(), await signUp()];
    const { id } = (await start(owner.cookie)).body;
    await session(owner.cookie, id).submit();
    const open = (cookie: string | undefined, attemptId: string) =>
      resultsPage({ ...visit({ cookie }), params: { id: attemptId } });

    expect(await open(owner.cookie, id)).toMatchObject({
      props: { data: { id, score: 0, unansweredCount: 50, questions: { length: 50 } } },
    });
    expect(await open(other.cookie, id)).toEqual({ notFound: true });
    expect(await open(owner.cookie, "made-up")).toEqual({ notFound: true });
  });

  it("closes the result of a running exam and of any earlier one", async () => {
    const { cookie } = await signUpPro();
    const first = (await start(cookie)).body;
    const open = (id: string) => resultsPage({ ...visit({ cookie }), params: { id } });
    const closed = { props: { data: null, user: expect.any(Object) } };
    expect(await open(first.id)).toEqual(closed);

    await session(cookie, first.id).submit();
    expect(await open(first.id)).toMatchObject({ props: { data: { id: first.id } } });

    await start(cookie);
    expect(await open(first.id)).toEqual(closed);
  });

  it.each([
    ["practice", practicePage],
    ["practice questions", practiceQuestionPage],
    ["vault", vaultPage],
  ])("closes %s during an exam", async (_name, page: GetServerSideProps) => {
    const { cookie } = await signUp();
    await start(cookie);
    expect(await page(visit({ cookie }))).toEqual({
      props: { data: null, user: expect.any(Object) },
    });
  });
});

describe("admin pages", () => {
  // Finds every admin page, so a new one cannot be added without a role check.
  const modules = (import.meta as any).glob("../pages/admin/**/*.tsx", { eager: true });
  const pages = Object.entries(modules as Record<string, { getServerSideProps: GetServerSideProps }>);

  it("covers all the admin pages", () => {
    expect(pages).toHaveLength(9);
  });

  it.each(pages)("hides %s from normal users", async (_path, { getServerSideProps }) => {
    const { cookie } = await signUp();
    const context = { ...visit({ cookie }), params: { id: "1" } };
    expect(await getServerSideProps(context)).toEqual({ notFound: true });
    expect(await getServerSideProps(visit({}))).toHaveProperty("redirect");
  });

  it("answers an unknown or malformed question id with a 404", async () => {
    const { cookie } = await signUpAdmin();
    const { getServerSideProps } = modules["../pages/admin/questions/[id].tsx"];
    for (const id of ["999999", "abc"]) {
      expect(await getServerSideProps({ ...visit({ cookie }), params: { id } })).toEqual({
        notFound: true,
      });
    }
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

  it("reads numbers from a form, telling empty from invalid", () => {
    const values = new FormData();
    for (const [name, text] of [["bangla", " ৫৫ "], ["empty", " "], ["text", "ten"]]) {
      values.set(name, text);
    }
    expect(["bangla", "empty", "missing", "text"].map((name) => readNumber(values, name))).toEqual([
      55,
      null,
      null,
      Number.NaN,
    ]);
  });
});
