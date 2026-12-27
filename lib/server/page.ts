import type { ParsedUrlQuery } from "node:querystring";
import type {
  GetServerSideProps,
  GetServerSidePropsContext,
  GetServerSidePropsResult,
} from "next";
import type { z } from "zod";
import { authPath, safeNextPath } from "@/lib/paths";
import { type Serialized, serialize } from "@/lib/serialized";
import { ApiError } from "./api";
import { outsideExam } from "./attempts";
import { getSessionUser, type SessionUser } from "./session";

/** Filters from the page's URL. Empty ones are left out, and a malformed URL applies none. */
export const readQuery = <T extends z.ZodType>(query: ParsedUrlQuery, schema: T): z.output<T> => {
  const filled = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ""));
  const result = schema.safeParse(filled);
  return result.success ? result.data : schema.parse({});
};

type Load<Props> = (
  context: GetServerSidePropsContext,
  user: SessionUser,
) => Promise<GetServerSidePropsResult<Props>>;

const redirectTo = (destination: string) => ({ redirect: { destination, permanent: false } });

/** A page for logged-in users. The page also receives the user as a prop, and dates as text. */
export const userPage =
  <Props extends object>(load: Load<Props>): GetServerSideProps<Serialized<Props & { user: SessionUser }>> =>
  async (context) => {
    const user = await getSessionUser(context.req);
    if (!user) return redirectTo(authPath("/login", safeNextPath(context.resolvedUrl)));

    const result = await load(context, user).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) return { notFound: true as const };
      throw error;
    });
    if (!("props" in result)) return result;
    return { props: serialize({ ...(await result.props), user }) };
  };

/** A page for admins. Others get a 404, so the page does not reveal that it exists. */
export const adminPage = <Props extends object>(load: Load<Props>) =>
  userPage<Props>(async (context, user) =>
    user.role === "admin" ? load(context, user) : { notFound: true },
  );

/** A page that helps with answers, so it is closed during an exam. `data` is null while one runs. */
export const studyPage = <Data extends object>(
  load: (context: GetServerSidePropsContext, user: SessionUser) => Promise<Data>,
) =>
  userPage<{ data: Data | null }>(async (context, user) => {
    try {
      return { props: { data: await outsideExam(user.id, () => load(context, user)) } };
    } catch (error) {
      const examRunning = error instanceof ApiError && error.details.code === "exam_in_progress";
      if (!examRunning) throw error;
      return { props: { data: null } };
    }
  });

/** Login and registration. Someone already logged in goes straight on. */
export const guestPage: GetServerSideProps<{ next: string }> = async ({ req, query }) => {
  const next = safeNextPath(query.next);
  return (await getSessionUser(req)) ? redirectTo(next) : { props: { next } };
};
