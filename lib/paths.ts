export const HOME_PATH = "/dashboard";

const BASE = "http://internal";

/** Where to go after login. Anything that leads off this site is replaced by the dashboard. */
export const safeNextPath = (next: unknown) => {
  if (typeof next !== "string" || !next.startsWith("/") || !URL.canParse(next, BASE)) {
    return HOME_PATH;
  }
  // Parsed the way a browser would, so tricks like "/\evil.com" are caught too.
  const { origin, pathname, search, hash } = new URL(next, BASE);
  if (origin !== BASE || pathname.startsWith("//")) return HOME_PATH;
  return pathname + search + hash;
};

/** Links to login or registration, keeping the page the visitor was heading for. */
export const authPath = (page: "/login" | "/register", next: string) =>
  next === HOME_PATH ? page : `${page}?next=${encodeURIComponent(next)}`;
