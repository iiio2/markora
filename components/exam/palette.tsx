import { plural } from "@/lib/format";
import { FlagIcon } from "../icons";
import type { Answer } from "./use-exam";

export const countAnswers = (answers: Map<number, Answer>) => {
  const all = [...answers.values()];
  const answered = all.filter(({ selectedAnswer }) => selectedAnswer).length;
  const marked = all.filter(({ markedForReview }) => markedForReview).length;
  return { answered, unanswered: all.length - answered, marked };
};

const filled = "border-ink bg-ink text-paper";
const hollow = "border-outline bg-paper text-ink";

const ReviewFlag = () => (
  <span className="absolute -top-1.5 -right-1.5 rounded-full border border-paper bg-review p-0.5 text-paper [&>svg]:size-3">
    <FlagIcon />
  </span>
);

/** Every question at a glance, drawn as stops: solid once answered. */
export const Palette = ({
  answers,
  current,
  onSelect,
}: {
  answers: Map<number, Answer>;
  current: number;
  onSelect: (position: number) => void;
}) => {
  const { answered, unanswered, marked } = countAnswers(answers);

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-wrap gap-x-5 gap-y-2">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className={`size-5 rounded-full border-2 ${filled}`} />
          {answered} answered
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className={`size-5 rounded-full border-2 ${hollow}`} />
          {unanswered} unanswered
        </li>
        <li className="flex items-center gap-2 text-review [&>svg]:size-5">
          <FlagIcon />
          {marked} marked for review
        </li>
      </ul>
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
        {[...answers].map(([position, { selectedAnswer, markedForReview }]) => (
          <li key={position}>
            <button
              type="button"
              aria-current={position === current || undefined}
              aria-label={[
                `Question ${position}`,
                selectedAnswer ? "answered" : "unanswered",
                markedForReview && "marked for review",
              ]
                .filter(Boolean)
                .join(", ")}
              onClick={() => onSelect(position)}
              className={`relative flex size-11 items-center justify-center rounded-full border-2 font-semibold tabular-nums transition-colors hover:border-brand aria-[current]:ring-3 aria-[current]:ring-offset-2 aria-[current]:ring-brand ${
                selectedAnswer ? filled : hollow
              }`}
            >
              {position}
              {markedForReview && <ReviewFlag />}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
};

export const describeUnanswered = (unanswered: number) =>
  unanswered === 0
    ? "You have answered every question."
    : `${plural(unanswered, "question")} ${unanswered === 1 ? "is" : "are"} unanswered.`;
