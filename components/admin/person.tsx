import type { ReactNode } from "react";

/** A list row about one user. `children` is the detail on the right, or below on phones. */
export const Person = ({
  name,
  email,
  children,
}: {
  name: string;
  email: string;
  children: ReactNode;
}) => (
  <li className="flex flex-col gap-1 border-b border-line py-4 sm:flex-row sm:justify-between sm:gap-6">
    <div className="min-w-0">
      <h2 className="text-lg font-semibold break-words">{name}</h2>
      <p className="break-words text-muted">{email}</p>
    </div>
    <div className="shrink-0 sm:text-right">{children}</div>
  </li>
);
