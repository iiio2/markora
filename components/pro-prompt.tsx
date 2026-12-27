import type { ReactNode } from "react";
import { ButtonLink } from "./button";

/** Says what a Free user would get, with the way to get it. */
export const ProPrompt = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col items-start gap-3 rounded-lg bg-tint p-4 sm:flex-row sm:items-center sm:justify-between">
    <p className="text-lg">{children}</p>
    <ButtonLink href="/pricing" variant="secondary" className="shrink-0">
      Compare plans
    </ButtonLink>
  </div>
);
