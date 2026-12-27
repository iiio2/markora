import { languageOf } from "@/lib/language";
import { Button } from "../button";
import { Choices } from "../choices";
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

    <Choices
      name={`question-${position}`}
      question={question}
      options={options}
      selected={selectedAnswer}
      onSelect={(key) => onChange({ selectedAnswer: key })}
    />

    {/* Two fixed columns, so nothing moves when "Clear answer" appears. */}
    <div className="grid grid-cols-[auto_1fr] gap-2 sm:flex sm:gap-3">
      <Button
        variant="secondary"
        className={`gap-1.5! px-2! whitespace-nowrap max-[22.4rem]:text-base! sm:px-5! [&>svg]:size-5 ${markedForReview ? "border-review text-review [&>svg]:fill-current" : ""}`}
        onClick={() => onChange({ markedForReview: !markedForReview })}
      >
        <FlagIcon />
        {markedForReview ? "Remove mark" : "Mark for review"}
      </Button>
      {selectedAnswer && (
        <Button
          variant="secondary"
          className="px-2! whitespace-nowrap max-[22.4rem]:text-base! sm:px-5!"
          onClick={() => onChange({ selectedAnswer: null })}
        >
          Clear answer
        </Button>
      )}
    </div>
  </div>
);
