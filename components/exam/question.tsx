import { languageOf } from "@/lib/language";
import type { OptionKey } from "@/lib/exam/scoring";
import { Button } from "../button";
import { FlagIcon } from "../icons";
import type { ExamQuestion } from "./load-exam";
import type { AnswerChange } from "./save-queue";
import type { Answer } from "./use-exam";

export const Question = ({
  question: { position, subject, question, options },
  total,
  answer: { selectedAnswer, markedForReview },
  onChange,
}: {
  question: ExamQuestion;
  total: number;
  answer: Answer;
  onChange: (change: AnswerChange) => void;
}) => (
  <div className="flex flex-col gap-5">
    <p aria-live="polite" className="flex flex-wrap justify-between gap-x-4 text-muted">
      <span className="font-semibold text-ink">
        Question {position} of {total}
      </span>
      <span lang={languageOf(subject)}>{subject}</span>
    </p>

    <fieldset className="min-w-0">
      <legend
        lang={languageOf(question)}
        className="mb-4 text-2xl font-semibold break-words whitespace-pre-line"
      >
        {question}
      </legend>
      <div className="flex flex-col gap-3">
        {(Object.entries(options) as [OptionKey, string][]).map(([key, text]) => (
          <label
            key={key}
            className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border border-outline bg-paper px-3 py-2 text-lg has-checked:border-ink has-checked:bg-tint has-checked:ring-1 has-checked:ring-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
          >
            <input
              type="radio"
              name={`question-${position}`}
              value={key}
              checked={selectedAnswer === key}
              onChange={() => onChange({ selectedAnswer: key })}
              className="peer sr-only"
            />
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-brand pt-0.5 font-semibold text-brand peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper">
              {key}
            </span>
            <span lang={languageOf(text)} className="min-w-0 break-words">
              {text}
            </span>
          </label>
        ))}
      </div>
    </fieldset>

    <div className="flex flex-wrap gap-3">
      <Button
        variant="secondary"
        className={markedForReview ? "border-review text-review" : ""}
        onClick={() => onChange({ markedForReview: !markedForReview })}
      >
        <FlagIcon />
        {markedForReview ? "Remove review mark" : "Mark for review"}
      </Button>
      {selectedAnswer && (
        <Button variant="secondary" onClick={() => onChange({ selectedAnswer: null })}>
          Clear answer
        </Button>
      )}
    </div>
  </div>
);
