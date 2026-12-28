import { useRouter } from "next/router";
import { type ReactNode, useEffect, ViewTransition } from "react";

/** Pages from left to right, as in the navigation. Pages not listed come after these. */
const ORDER = ["/", "/login", "/register", "/dashboard", "/practice", "/vault", "/profile"];

const placeOf = (path: string) => {
  const place = ORDER.findIndex((page) => path === page || (page !== "/" && path.startsWith(`${page}/`)));
  return place === -1 ? ORDER.length : place;
};

/** Whether a page lies before another one, either to its left or above it. */
const isBefore = (path: string, other: string) =>
  placeOf(path) === placeOf(other)
    ? path.split("/").length < other.split("/").length
    : placeOf(path) < placeOf(other);

/**
 * Slides from page to page in the direction of travel. The header and navigation stay put, because
 * they have transition names of their own. The styles are in `globals.css`. Browsers without view
 * transitions change pages at once.
 */
export const PageTransition = ({ children }: { children: ReactNode }) => {
  const { events, pathname } = useRouter();

  useEffect(() => {
    const setDirection = (url: string) => {
      const back = isBefore(new URL(url, window.location.href).pathname, pathname);
      document.documentElement.dataset.travel = back ? "back" : "forward";
    };
    events.on("beforeHistoryChange", setDirection);
    return () => events.off("beforeHistoryChange", setDirection);
  }, [events, pathname]);

  return (
    <ViewTransition key={pathname} default="none" enter="page-in" exit="page-out">
      {children}
    </ViewTransition>
  );
};
