import { useState } from "react";
import { plural } from "@/lib/format";
import { languageOf } from "@/lib/language";
import type { Serialized } from "@/lib/serialized";
import type { getResult } from "@/lib/server/attempts";
import { MarkedOptions } from "./choices";
import { ExplainSimply } from "./explain-simply";
import { CheckIcon, ChevronIcon, CloseIcon, MinusIcon } from "./icons";
import { Explanation } from "./question-try";

export type Result = Serialized<Awaited<ReturnType<typeof getResult>>>;
type Question = Result["questions"][number];

const OUTCOMES = {
  correct: { label: "Correct", color: "text-success", icon: CheckIcon },
  incorrect: { label: "Wrong", color: "text-danger", icon: CloseIcon },
  unanswered: { label: "Skipped", color: "text-muted", icon: MinusIcon },
};

const isMissed = ({ outcome }: Question) => outcome !== "correct";

const FILTERS = [
  { label: "Missed", matches: isMissed },
  { label: "Correct", matches: (question: Question) => !isMissed(question) },
  { label: "All", matches: () => true },
];

const ReviewedQuestion = ({
  question: { position, questionId, subject, question, options, outcome, ...answers },
  attemptId,
  isPro,
}: {
  question: Question;
  attemptId: string;
  isPro: boolean;
}) => {
  const { label, color, icon: Icon } = OUTCOMES[outcome];

  return (
    <li className="border-b border-line">
      <details className="group">
        <summary className="-mx-2 flex min-h-14 rounded-md px-2 cursor-pointer list-none items-start gap-3 py-4 hover:bg-tint [&::-webkit-details-marker]:hidden">
          <span className="w-8 shrink-0 text-xl font-extrabold font-stretch-80% tabular-nums">
            <span className="sr-only">Question </span>
            {position}
          </span>
          <span className="min-w-0 flex-1">
            <span
              lang={languageOf(question)}
              className="block text-lg font-semibold break-words whitespace-pre-line"
            >
              {question}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 text-muted">
              <span className={`flex items-center gap-1 font-semibold [&>svg]:size-5 ${color}`}>
                <Icon />
                {label}
              </span>
              <span lang={languageOf(subject)}>{subject}</span>
            </span>
          </span>
          <span className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none">
            <ChevronIcon />
          </span>
        </summary>
        <div className="flex flex-col gap-5 pb-6 sm:pl-11">
          <MarkedOptions
            options={options}
            correctAnswer={answers.correctAnswer}
            selectedAnswer={answers.selectedAnswer}
          />
          <Explanation>{answers.explanation}</Explanation>
          {outcome === "incorrect" && (
            <ExplainSimply questionId={questionId} attemptId={attemptId} isPro={isPro} />
          )}
        </div>
      </details>
    </li>
  );
};

/** Every question of a finished exam, starting with the ones that cost marks. */
export const ResultReview = ({ result, isPro }: { result: Result; isPro: boolean }) => {
  const filters = FILTERS.map((filter) => ({
    ...filter,
    questions: result.questions.filter(filter.matches),
  }));
  const [shown, setShown] = useState(filters[0].questions.length > 0 ? "Missed" : "Correct");
  const questions = filters.find(({ label }) => label === shown)?.questions ?? [];

  return (
    <>
      <fieldset className="mt-4 grid grid-cols-3 gap-2 sm:flex">
        <legend className="sr-only">Questions to show</legend>
        {filters.map(({ label, questions: { length } }) => (
          <button
            key={label}
            type="button"
            aria-pressed={label === shown}
            onClick={() => setShown(label)}
            className="min-h-11 rounded-lg border border-outline bg-paper px-1 font-semibold whitespace-nowrap tabular-nums transition-colors hover:bg-tint aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper sm:px-5"
          >
            {label} {length}
          </button>
        ))}
      </fieldset>
      <output className="sr-only">{plural(questions.length, "question")} shown</output>
      {questions.length > 0 ? (
        <ol className="mt-4 border-t border-line">
          {questions.map((question) => (
            <ReviewedQuestion
              key={question.position}
              question={question}
              attemptId={result.id}
              isPro={isPro}
            />
          ))}
        </ol>
      ) : (
        <p className="mt-6 text-lg text-muted">No questions here.</p>
      )}
    </>
  );
};
