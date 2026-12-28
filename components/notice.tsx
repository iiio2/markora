import type { ReactNode } from "react";
import { AlertIcon, CheckIcon } from "./icons";

/** A short message about something that just happened, announced to screen readers. */
export const Notice = ({ kind, children }: { kind: "error" | "success"; children: ReactNode }) => (
  <p
    role={kind === "error" ? "alert" : "status"}
    className={`flex gap-2 motion-safe:animate-appear rounded-md border bg-paper p-3 font-medium ${
      kind === "error" ? "border-danger text-danger" : "border-success text-success"
    }`}
  >
    {kind === "error" ? <AlertIcon /> : <CheckIcon />}
    <span className="min-w-0 break-words">{children}</span>
  </p>
);
