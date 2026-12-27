import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { HOME_PATH } from "@/lib/paths";
import { HomeIcon, UserIcon } from "./icons";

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
  { href: "/profile", label: "Profile", icon: UserIcon },
];

/** For logged-in users. The navigation is in the header on wide screens and at the bottom on phones. */
export const AppLayout = ({ children }: { children: ReactNode }) => {
  const { pathname } = useRouter();
  const links = destinations.map(({ href, label, icon: Icon }) => (
    <li key={href} className="flex-1">
      <Link
        href={href}
        aria-current={pathname === href ? "page" : undefined}
        className="flex min-h-14 flex-col items-center justify-center border-t-4 border-transparent px-4 font-medium text-muted hover:text-ink aria-[current=page]:border-brand aria-[current=page]:font-bold aria-[current=page]:text-ink sm:flex-row sm:gap-2 sm:border-t-0 sm:border-b-4"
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
