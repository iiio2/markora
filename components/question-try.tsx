import { type ReactNode, useId, useState } from "react";
import type { OptionKey } from "@/lib/exam/scoring";
import { languageOf } from "@/lib/language";
import { Button } from "./button";
import { Choices, MarkedOptions, type Options } from "./choices";
import { CheckIcon, CloseIcon } from "./icons";
import { Notice } from "./notice";
import { useAction } from "./use-action";
import { useFocusOnMount } from "./use-focus";

/** What the server says once a question has been answered. */
type Feedback = { isCorrect: boolean; correctAnswer: OptionKey; explanation: string };

export const Explanation = ({ children }: { children: string }) => (
  <div>
    <h3 className="text-lg font-bold">Explanation</h3>
    <p lang={languageOf(children)} className="text-lg break-words whitespace-pre-line">
      {children}
    </p>
  </div>
);

const Verdict = ({ isCorrect }: { isCorrect: boolean }) => {
  const ref = useFocusOnMount<HTMLHeadingElement>();
  return (
    <h2
      ref={ref}
      tabIndex={-1}
      className={`flex items-center gap-2 text-2xl font-bold outline-none motion-safe:[&_path]:animate-tick ${
        isCorrect ? "text-success" : "text-danger"
      }`}
    >
      {isCorrect ? <CheckIcon /> : <CloseIcon />}
      {isCorrect ? "Correct" : "Wrong"}
    </h2>
  );
};

/** One question to answer outside an exam. The answer arrives only after the user has responded. */
export const QuestionTry = <Reply extends Feedback>({
  question: { question, options },
  onAnswer,
  actions,
  children,
}: {
  question: { question: string; options: Options };
  onAnswer: (selectedAnswer: OptionKey) => Promise<Reply>;
  /** Shown next to the check button, for leaving the question unanswered. */
  actions: ReactNode;
  /** Shown below the explanation. */
  children: (reply: Reply) => ReactNode;
}) => {
  // Several questions can be open at once, and radio buttons with one name would share a choice.
  const name = useId();
  const [selected, setSelected] = useState<OptionKey | null>(null);
  const [nothingChosen, setNothingChosen] = useState(false);
  const [reply, setReply] = useState<Reply | null>(null);
  const { run, pending, error } = useAction(async (answer: OptionKey) =>
    setReply(await onAnswer(answer)),
  );

  if (reply) {
    return (
      <div className="flex flex-col gap-5">
        <Verdict isCorrect={reply.isCorrect} />
        <p lang={languageOf(question)} className="text-xl font-semibold break-words whitespace-pre-line">
          {question}
        </p>
        <MarkedOptions
          options={options}
          correctAnswer={reply.correctAnswer}
          selectedAnswer={selected}
        />
        <Explanation>{reply.explanation}</Explanation>
        {children(reply)}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Choices
        name={name}
        question={question}
        options={options}
        selected={selected}
        onSelect={(key) => {
          if (pending) return;
          setSelected(key);
          setNothingChosen(false);
        }}
      />
      {nothingChosen && <Notice kind="error">Choose an answer first</Notice>}
      {error && <Notice kind="error">{error.message}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button
          className="flex-1 sm:flex-none"
          pending={pending}
          onClick={() => (selected ? run(selected) : setNothingChosen(true))}
        >
          {pending ? "Checking…" : "Check answer"}
        </Button>
        {actions}
      </div>
    </div>
  );
};
