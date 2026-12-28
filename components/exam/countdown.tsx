import { useEffect, useEffectEvent, useState } from "react";
import { formatDuration } from "@/lib/format";
import { ClockIcon } from "../icons";

const MINUTE_MS = 60_000;
const WARNINGS = [1, 5];

/** Counts down to a fixed moment, so a refresh, a locked phone or a slow tab cannot stretch it. */
export const Countdown = ({ deadline, onExpire }: { deadline: number; onExpire: () => void }) => {
  const [left, setLeft] = useState(() => Math.max(0, deadline - Date.now()));
  const expire = useEffectEvent(onExpire);

  useEffect(() => {
    const tick = () => {
      const remaining = Math.max(0, deadline - Date.now());
      setLeft(remaining);
      if (remaining > 0) return;
      clearInterval(timer);
      expire();
    };
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [deadline]);

  const warning = WARNINGS.find((minutes) => left <= minutes * MINUTE_MS);

  return (
    <div
      className={`flex items-center gap-2 rounded-md transition-colors duration-500 ${
        warning === 1
          ? "bg-danger px-3 py-1.5 text-paper"
          : warning
            ? "bg-edge px-3 py-1.5 text-ink"
            : ""
      }`}
    >
      <ClockIcon />
      <span role="timer" aria-label="Time left" className="text-3xl leading-none font-extrabold font-stretch-80% tabular-nums">
        {formatDuration(left)}
      </span>
      {/* Changes only when a warning starts, so screen readers do not read every second. */}
      <output className="sr-only">
        {warning && `Less than ${warning === 1 ? "1 minute" : `${warning} minutes`} left`}
      </output>
    </div>
  );
};
