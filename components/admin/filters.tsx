import Link from "next/link";
import { useRouter } from "next/router";
import type { FormEvent, ReactNode } from "react";
import { plural } from "@/lib/format";
import { Button, ButtonLink } from "../button";

/** Keeps the filters in the URL, so a filtered list can be reloaded, shared and gone back to. */
export const Filters = ({ children }: { children: ReactNode }) => {
  const router = useRouter();

  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const filled = [...new FormData(event.currentTarget)].filter(([, value]) => value !== "");
    void router.push({ pathname: router.pathname, query: Object.fromEntries(filled) as Record<string, string> });
  };

  return (
    // The key resets the fields when the filters change some other way, such as the back button.
    <form
      key={router.asPath}
      onSubmit={apply}
      className="mb-6 grid items-end gap-4 rounded-lg border border-line bg-paper p-4 grid-cols-2 sm:grid-cols-4 *:first:col-span-full"
    >
      {children}
      <div className="col-span-full flex gap-3">
        <Button type="submit">Apply</Button>
        <ButtonLink href={router.pathname} variant="secondary">
          Clear
        </ButtonLink>
      </div>
    </form>
  );
};

type Page = { total: number; page: number; pageSize: number };

export const Pager = ({ total, page, pageSize }: Page) => {
  const { pathname, query } = useRouter();
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const linkTo = (target: number, label: string) => (
    <Link
      href={{ pathname, query: { ...query, page: target } }}
      className="flex min-h-11 min-w-11 items-center justify-center font-semibold text-brand underline"
    >
      {label}
    </Link>
  );

  if (lastPage === 1 && page === 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-4">
      <div className="w-20">{page > 1 && linkTo(Math.min(page - 1, lastPage), "Previous")}</div>
      <p className="tabular-nums">
        Page {page} of {lastPage}
      </p>
      <div className="flex w-20 justify-end">{page < lastPage && linkTo(page + 1, "Next")}</div>
    </nav>
  );
};

/** A filtered list with its total and page links. */
export const ResultPage = ({
  noun,
  page,
  children,
}: {
  noun: string;
  page: Page;
  children: ReactNode;
}) => (
  <section aria-label="Results">
    <p className="mb-3 text-lg font-semibold">
      {page.total === 0 ? `No ${noun}s found` : plural(page.total, noun)}
    </p>
    <ul className="border-line not-empty:border-t">{children}</ul>
    <Pager {...page} />
  </section>
);
