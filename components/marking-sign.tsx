import { formatMarks } from "@/lib/format";
import { exitPlate } from "./choices";

const LETTERS = ["A", "B", "C", "D"];

/** Shows how answers are marked, on a board like the ones in a metro station. */
export const MarkingSign = ({
  marksCorrect,
  marksIncorrect,
}: {
  marksCorrect: number;
  marksIncorrect: number;
}) => {
  const rows = [
    { outcome: "Correct", marks: marksCorrect, chosen: "B" },
    { outcome: "Wrong", marks: marksIncorrect, chosen: "D" },
    { outcome: "Skipped", marks: 0, chosen: null },
  ];

  return (
    <figure className="overflow-hidden rounded-lg bg-paper text-ink">
      <figcaption className="px-4 pt-4 pb-3 text-xl font-bold font-stretch-80%">
        How each answer is marked
      </figcaption>
      <ul>
        {rows.map(({ outcome, marks, chosen }, index) => (
          <li key={outcome} className="flex items-center gap-3 border-t border-line px-4 py-3">
            <span aria-hidden="true" className="flex gap-1.5">
              {LETTERS.map((letter) => (
                <span key={letter} className={`${exitPlate} relative size-8 border-ink`}>
                  {letter}
                  {letter === chosen && (
                    <span
                      className="absolute -inset-0.5 flex animate-choose items-center justify-center rounded-md border-2 border-ink bg-edge motion-reduce:animate-none"
                      style={{ animationDelay: `${300 + index * 250}ms` }}
                    >
                      {letter}
                    </span>
                  )}
                </span>
              ))}
            </span>
            <span className="ml-auto font-medium">{outcome}</span>
            <strong className="w-12 text-right text-2xl font-extrabold font-stretch-80% tabular-nums">
              {formatMarks(marks)}
            </strong>
          </li>
        ))}
      </ul>
    </figure>
  );
};
