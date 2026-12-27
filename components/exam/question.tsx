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
