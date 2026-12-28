import Link from "next/link";
import type { ReactNode } from "react";
import { PublicLayout } from "./layout";
import { PageHead } from "./page-head";

/** The shared frame of the login and registration pages. */
export const AuthPage = ({
  title,
  question,
  link,
  children,
}: {
  title: string;
  question: string;
  link: { href: string; label: string };
  children: ReactNode;
}) => (
  <PublicLayout>
    <PageHead title={title} />
    <div className="mx-auto max-w-md overflow-hidden rounded-lg border border-line bg-paper sm:mt-6">
      <h1 className="bg-ink px-4 py-4 text-3xl font-extrabold text-paper sm:px-8">
        {title}
      </h1>
      <div className="px-4 pt-6 pb-4 sm:px-8 sm:pb-6">
        {children}
        <p className="mt-6 flex flex-wrap items-center gap-x-2 text-lg">
          {question}
          <Link href={link.href} className="flex min-h-11 items-center font-semibold text-brand underline">
            {link.label}
          </Link>
        </p>
      </div>
    </div>
  </PublicLayout>
);
