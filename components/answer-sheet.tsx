import { formatMarks } from "@/lib/format";

const LETTERS = ["A", "B", "C", "D"];

/** Shows how answers are marked, drawn like the answer sheet candidates fill in on exam day. */
export const AnswerSheet = ({
  marksCorrect,
  marksIncorrect,
}: {
  marksCorrect: number;
  marksIncorrect: number;
}) => {
  const rows = [
    { outcome: "Correct", marks: marksCorrect, filled: "B" },
    { outcome: "Wrong", marks: marksIncorrect, filled: "D" },
    { outcome: "Skipped", marks: 0, filled: null },
  ];

  return (
    <figure className="overflow-hidden rounded-lg border-2 border-brand bg-paper">
      <figcaption className="bg-brand px-4 py-2 text-lg font-bold text-paper">
        How each answer is marked
      </figcaption>
      <ul>
        {rows.map(({ outcome, marks, filled }, index) => (
          <li
            key={outcome}
            className="flex items-center gap-3 border-line px-4 py-3 not-first:border-t odd:bg-tint"
          >
            <span aria-hidden="true" className="w-4 font-semibold text-brand tabular-nums">
              {index + 1}
            </span>
            <span aria-hidden="true" className="flex gap-1.5">
              {LETTERS.map((letter) => (
                <span
                  key={letter}
                  className={`flex size-7 items-center justify-center rounded-full border-2 pt-0.5 text-sm font-semibold ${
                    letter === filled
                      ? "border-ink bg-ink text-ink"
                      : "border-brand bg-paper text-brand"
                  }`}
                >
                  {letter}
                </span>
              ))}
            </span>
            <span className="ml-auto font-medium">{outcome}</span>
            <strong className="w-10 text-right text-xl tabular-nums">{formatMarks(marks)}</strong>
          </li>
        ))}
      </ul>
    </figure>
  );
};
