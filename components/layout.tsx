import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { HOME_PATH } from "@/lib/paths";
import { BookIcon, HomeIcon, PencilIcon, UserIcon } from "./icons";
import { PageHead } from "./page-head";

const Frame = ({
  homeHref,
  actions,
  footer,
  children,
}: {
  homeHref: string;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) => (
  <div className="flex min-h-dvh flex-col">
    <a
      href="#content"
      className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-paper focus:p-3 focus:font-semibold"
    >
      Skip to content
    </a>
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex min-h-14 w-full max-w-4xl items-center justify-between px-4">
        <Link
          href={homeHref}
          className="flex min-h-11 items-center gap-2 text-2xl font-extrabold"
        >
          <span aria-hidden="true" className="size-5 rounded-full border-2 border-brand bg-ink" />
          Markora
        </Link>
        {actions}
      </div>
    </header>
    <main id="content" tabIndex={-1} className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 outline-none">
      {children}
    </main>
    {footer}
  </div>
);

/** For visitors who have not logged in. */
export const PublicLayout = ({ action, children }: { action?: ReactNode; children: ReactNode }) => (
  <Frame homeHref="/" actions={action}>
    {children}
  </Frame>
);

const destinations = [
  { href: HOME_PATH, label: "Home", icon: HomeIcon },
  { href: "/practice", label: "Practice", icon: PencilIcon },
  { href: "/vault", label: "Vault", icon: BookIcon },
  { href: "/profile", label: "Profile", icon: UserIcon },
];

/** Marks a section's link on its inner pages too. */
const currentIf = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined;

/** For logged-in users. The navigation is in the header on wide screens and at the bottom on phones. */
export const AppLayout = ({ children }: { children: ReactNode }) => {
  const { pathname } = useRouter();
  const links = destinations.map(({ href, label, icon: Icon }) => (
    <li key={href} className="flex-1">
      <Link
        href={href}
        aria-current={currentIf(pathname, href)}
        className="flex min-h-14 flex-col items-center justify-center border-t-4 border-transparent px-2 font-medium text-muted hover:text-ink aria-[current=page]:border-brand aria-[current=page]:font-bold aria-[current=page]:text-ink sm:flex-row sm:gap-2 sm:px-4 sm:border-t-0 sm:border-b-4"
      >
        <Icon />
        {label}
      </Link>
    </li>
  ));

  return (
    <Frame
      homeHref={HOME_PATH}
      actions={
        <nav aria-label="Main" className="hidden sm:block">
          <ul className="flex">{links}</ul>
        </nav>
      }
      footer={
        <nav aria-label="Main" className="sticky bottom-0 border-t border-line bg-paper sm:hidden">
          <ul className="flex">{links}</ul>
        </nav>
      }
    >
      {children}
    </Frame>
  );
};

const adminSections = [
  { href: "/admin/questions", label: "Questions" },
  { href: "/admin/subjects", label: "Subjects" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/subscriptions", label: "Subscriptions" },
  { href: "/admin/results", label: "Results" },
];

export const AdminLayout = ({ title, children }: { title: string; children: ReactNode }) => {
  const { pathname } = useRouter();

  return (
    <Frame
      homeHref={HOME_PATH}
      actions={
        <Link href={HOME_PATH} className="flex min-h-11 items-center font-semibold text-brand underline">
          Leave admin
        </Link>
      }
    >
      <PageHead title={`${title}, admin`} />
      <nav aria-label="Admin" className="-mt-4 mb-8">
        <ul className="grid grid-cols-3 border-b border-line sm:grid-cols-6">
          {adminSections.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={currentIf(pathname, href)}
                className="flex min-h-11 items-center justify-center border-b-4 border-transparent font-medium text-muted hover:text-ink aria-[current=page]:border-brand aria-[current=page]:font-bold aria-[current=page]:text-ink"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <h1 className="mb-6 text-3xl font-bold">{title}</h1>
      {children}
    </Frame>
  );
};
