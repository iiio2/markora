import type { ReactNode } from "react";
import { CheckIcon } from "./icons";

/**
 * A list drawn as stops on a metro line. `continues` keeps the line going past the last stop on
 * phones, where a second list follows directly below.
 */
export const RouteLine = ({
  continues = false,
  children,
}: {
  continues?: boolean;
  children: ReactNode;
}) => (
  <ol data-continues={continues || undefined} className="group/line flex flex-col">
    {children}
  </ol>
);

/** The first line of `children` needs `py-2`, so it sits level with the stop. */
export const Stop = ({ cleared = false, children }: { cleared?: boolean; children: ReactNode }) => (
  <li className="group/stop relative pb-2 pl-12">
    <span
      aria-hidden="true"
      className="absolute top-5.5 -bottom-5.5 left-2.25 w-2.5 bg-brand group-last/stop:hidden max-sm:group-data-continues/line:block"
    />
    <span
      aria-hidden="true"
      className={`absolute top-2 left-0 flex size-7 items-center justify-center rounded-full ${
        cleared
          ? "bg-success text-paper [&>svg]:size-5"
          : "border-[0.375rem] border-ink bg-paper"
      }`}
    >
      {cleared && <CheckIcon />}
    </span>
    {children}
  </li>
);
