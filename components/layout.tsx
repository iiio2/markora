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
  fullWidth = false,
  children,
}: {
  homeHref: string;
  actions?: ReactNode;
  footer?: ReactNode;
  /** For pages that draw their own full-width sections and platform edge. */
  fullWidth?: boolean;
  children: ReactNode;
}) => (
  <div className="flex min-h-dvh flex-col">
    <a
      href="#content"
      className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-paper focus:p-3 focus:font-semibold focus:text-ink"
    >
      Skip to content
    </a>
    <header className="bg-ink text-paper [view-transition-name:site-header]">
      <div className="mx-auto flex min-h-14 w-full max-w-4xl items-center justify-between px-4">
        <Link
          href={homeHref}
          className="flex min-h-11 items-center gap-2 text-2xl font-extrabold font-stretch-85%"
        >
          <span aria-hidden="true" className="size-5 rounded-full border-4 border-paper" />
          Markora
        </Link>
        {actions}
      </div>
      {!fullWidth && <div aria-hidden="true" className="h-2 bg-edge" />}
    </header>
    <main
      id="content"
      tabIndex={-1}
      className={`flex-1 outline-none ${fullWidth ? "" : "mx-auto w-full max-w-4xl px-4 py-7"}`}
    >
      {children}
    </main>
    {footer}
  </div>
);

/** For visitors who have not logged in. */
export const PublicLayout = ({
  action,
  fullWidth,
  children,
}: {
  action?: ReactNode;
  fullWidth?: boolean;
  children: ReactNode;
}) => (
  <Frame homeHref="/" actions={action} fullWidth={fullWidth}>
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

const MainLinks = ({ className }: { className: string }) => {
  const { pathname } = useRouter();
  return (
    <ul className="flex">
      {destinations.map(({ href, label, icon: Icon }) => (
        <li key={href} className="flex-1">
          <Link
            href={href}
            aria-current={currentIf(pathname, href)}
            className={`flex min-h-14 items-center justify-center font-medium aria-[current=page]:font-bold ${className}`}
          >
            <Icon />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
};

/** For logged-in users. The navigation is in the header on wide screens and at the bottom on phones. */
export const AppLayout = ({ children }: { children: ReactNode }) => (
  <Frame
    homeHref={HOME_PATH}
    actions={
      <nav aria-label="Main" className="hidden sm:block">
        {/* The current tab runs into the platform edge below it. */}
        <MainLinks className="gap-2 px-4 text-paper/85 transition-colors hover:text-paper aria-[current=page]:bg-edge aria-[current=page]:text-ink" />
      </nav>
    }
    footer={
      <nav aria-label="Main" className="sticky bottom-0 z-20 border-t border-line bg-paper [view-transition-name:site-nav] sm:hidden">
        <MainLinks className="relative flex-col px-2 pt-1 text-muted transition-colors before:absolute before:inset-x-0 before:top-0 before:hidden before:h-1 before:bg-edge before:[view-transition-name:current-tab] active:bg-tint aria-[current=page]:text-ink aria-[current=page]:before:block" />
      </nav>
    }
  >
    {children}
  </Frame>
);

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
        <Link href={HOME_PATH} className="flex min-h-11 items-center font-semibold underline">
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
