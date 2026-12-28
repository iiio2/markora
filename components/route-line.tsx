import type { ReactNode } from "react";
import { CheckIcon } from "./icons";

/**
 * A list drawn as stops on a metro line. `continues` keeps the line going past the last stop on
 * phones, where a second list follows directly below. `scroll` draws the line as the page scrolls.
 */
export const RouteLine = ({
  continues = false,
  scroll = false,
  children,
}: {
  continues?: boolean;
  scroll?: boolean;
  children: ReactNode;
}) => (
  <ol
    data-continues={continues || undefined}
    data-scroll={scroll || undefined}
    className="group/line flex flex-col"
  >
    {children}
  </ol>
);

/** How long the line takes from one stop to the next. Matches the `line` animation. */
const STOP_MS = 90;

const linePosition =
  "absolute top-5.5 -bottom-5.5 left-2.25 w-2.5 group-last/stop:hidden max-sm:group-data-continues/line:block";

/**
 * The first line of `children` needs `py-2`, so it sits level with the stop. Give stops their
 * `order` from 0 to have the line run through them when the list appears. A stop lights up while an
 * accordion in it is open.
 */
export const Stop = ({
  cleared = false,
  order,
  children,
}: {
  cleared?: boolean;
  order?: number;
  children: ReactNode;
}) => {
  const timed = order !== undefined;
  const delay = timed ? { animationDelay: `${order * STOP_MS}ms` } : undefined;

  return (
    <li className="group/stop relative pb-2 pl-12">
      {/* The track the line is drawn over while scrolling. */}
      <span
        aria-hidden="true"
        className={`${linePosition} not-group-data-scroll/line:hidden bg-line`}
      />
      <span
        aria-hidden="true"
        style={delay}
        className={`${linePosition} origin-top bg-brand group-data-scroll/line:on-scroll group-data-scroll/line:[--on-scroll:line] ${
          timed ? "motion-safe:animate-line" : ""
        }`}
      />
      <span
        aria-hidden="true"
        style={delay}
        className={`absolute top-2 left-0 flex size-7 items-center justify-center rounded-full group-data-scroll/line:on-scroll group-data-scroll/line:[--on-scroll:stop] ${
          timed ? "motion-safe:animate-stop" : ""
        } ${
          cleared
            ? "bg-success text-paper [&>svg]:size-5"
            : "border-[0.375rem] border-ink bg-paper transition-colors duration-300 group-has-[[data-expanded]]/stop:bg-edge"
        }`}
      >
        {cleared && <CheckIcon />}
      </span>
      {children}
    </li>
  );
};
