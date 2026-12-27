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
    <div className="mx-auto max-w-md sm:rounded-lg sm:border sm:border-line sm:bg-paper sm:p-8">
      <h1 className="mb-6 text-3xl font-bold">{title}</h1>
      {children}
      <p className="mt-6 flex flex-wrap items-center gap-x-2 text-lg">
        {question}
        <Link href={link.href} className="flex min-h-11 items-center font-semibold text-brand underline">
          {link.label}
        </Link>
      </p>
    </div>
  </PublicLayout>
);
