import type { GetServerSidePropsContext } from "next";
import { describe, expect, it } from "vitest";
import { formatMarks, toLatinDigits } from "@/lib/format";
import { safeNextPath } from "@/lib/paths";
import { adminPage, guestPage, userPage } from "@/lib/server/page";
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

  it("reads Bangla digits", () => {
    expect(toLatinDigits("৪৭ and 50")).toBe("47 and 50");
  });
});
