import { plural } from "@/lib/format";

/** Today's allowance. A null `remaining` means unlimited. */
export const PracticeLeft = ({ remaining, perDay }: { remaining: number | null; perDay: number }) => (
  <p className="text-lg text-muted">
    {remaining === null
      ? "Unlimited practice with Pro"
      : `${remaining} of ${plural(perDay, "free question")} left today`}
  </p>
);
