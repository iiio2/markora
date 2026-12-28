import Link from "next/link";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { formatDate, formatNumber } from "@/lib/format";
import { resultPath } from "@/lib/paths";
import type { Serialized } from "@/lib/serialized";
import type { listAttempts } from "@/lib/server/attempts";
import { OutcomeBar } from "./outcome-bar";

type Result = Serialized<Awaited<ReturnType<typeof listAttempts>>>["attempts"][number];

export const ResultList = ({ results }: { results: Result[] }) => (
  <ul className="border-t border-line">
    {results.map((result) => (
      <li key={result.id} className="relative flex flex-col gap-2 border-b border-line py-4 transition-colors hover:bg-tint">
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-lg font-bold">
              {/* The link covers the whole row. */}
              <Link
                href={resultPath(result.id)}
                className="text-brand underline after:absolute after:inset-0"
              >
                {EXAM_NAMES[result.mode]}
              </Link>
            </h3>
            <strong className="text-xl whitespace-nowrap tabular-nums">
              {formatNumber(result.score)} of {formatNumber(result.totalMarks)}
            </strong>
          </div>
          <div className="flex flex-wrap justify-between gap-x-3">
            <p className="text-muted">{formatDate(result.startedAt)}</p>
            <p className={`font-medium ${result.passed ? "text-success" : "text-danger"}`}>
              {result.passed ? "Passed" : "Not passed"}, {formatNumber(result.percentage)}%
            </p>
          </div>
        </div>
        <OutcomeBar {...result} />
        <p className="text-muted tabular-nums">
          {result.correctCount} correct, {result.incorrectCount} wrong, {result.unansweredCount}{" "}
          skipped
        </p>
      </li>
    ))}
  </ul>
);
