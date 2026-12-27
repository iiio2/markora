import type { ReactNode } from "react";

/** Fills a page or section that has nothing to show. `children` holds the way forward. */
export const EmptyState = ({
  title,
  message,
  as: Heading = "h2",
  children,
}: {
  title: string;
  message: string;
  as?: "h1" | "h2" | "h3";
  children?: ReactNode;
}) => (
  <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-outline p-5">
    <Heading className="text-2xl font-bold">{title}</Heading>
    <p className="max-w-prose text-muted">{message}</p>
    {children}
  </div>
);
