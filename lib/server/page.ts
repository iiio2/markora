import type {
  GetServerSideProps,
  GetServerSidePropsContext,
  GetServerSidePropsResult,
} from "next";
import { authPath, safeNextPath } from "@/lib/paths";
import { type Serialized, serialize } from "@/lib/serialized";
import { getSessionUser, type SessionUser } from "./session";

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

    const result = await load(context, user);
    if (!("props" in result)) return result;
    return { props: serialize({ ...(await result.props), user }) };
  };

/** A page for admins. Others get a 404, so the page does not reveal that it exists. */
export const adminPage = <Props extends object>(load: Load<Props>) =>
  userPage<Props>(async (context, user) =>
    user.role === "admin" ? load(context, user) : { notFound: true },
  );

/** Login and registration. Someone already logged in goes straight on. */
export const guestPage: GetServerSideProps<{ next: string }> = async ({ req, query }) => {
  const next = safeNextPath(query.next);
  return (await getSessionUser(req)) ? redirectTo(next) : { props: { next } };
};
