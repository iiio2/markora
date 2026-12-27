import { useRouter } from "next/router";
import { useRef, useState } from "react";
import { request } from "@/lib/api-client";
import { languageOf } from "@/lib/language";
import { refreshPage } from "@/lib/paths";
import type { Serialized } from "@/lib/serialized";
import type { listVault, retryVaultEntry } from "@/lib/server/vault";
import { Button } from "./button";
import { MarkedOptions } from "./choices";
import { ExplainSimply } from "./explain-simply";
import { Explanation, QuestionTry } from "./question-try";

type Entry = Serialized<Awaited<ReturnType<typeof listVault>>>["entries"][number];
type Retried = Awaited<ReturnType<typeof retryVaultEntry>>;

const describeProgress = ({ reason, correctStreak, masteredAt }: Entry, masteryStreak: number) => {
  if (masteredAt) return "Mastered";
  const cause = reason === "incorrect" ? "Answered wrongly" : "Skipped";
  return `${cause}, ${correctStreak} of ${masteryStreak} correct retries`;
};

const describeRetry = ({ isCorrect, mastered, correctStreak, masteryStreak }: Retried) => {
  if (mastered) return "You have mastered this question.";
  return isCorrect
    ? `${correctStreak} of ${masteryStreak} correct retries in a row.`
    : `Your count starts again. You need ${masteryStreak} correct retries in a row.`;
};

export const VaultEntry = ({
  entry,
  masteryStreak,
  isPro,
}: {
  entry: Entry;
  masteryStreak: number;
  isPro: boolean;
}) => {
  const router = useRouter();
  const ref = useRef<HTMLLIElement>(null);
  const [view, setView] = useState<"closed" | "answer" | "retry">("closed");

  /** Also loads the entry's new streak, or its new text if an admin has just edited it. */
  const endRetry = async () => {
    await refreshPage(router);
    setView("closed");
    ref.current?.focus();
  };

  return (
    <li ref={ref} tabIndex={-1} className="rounded-lg border border-line bg-paper p-4 outline-none">
      <p className="text-muted">
        <span lang={languageOf(entry.subject)}>{entry.subject}</span>
        {", "}
        <span lang={languageOf(entry.topic)}>{entry.topic}</span>
      </p>
      <p className="mb-3 font-semibold">{describeProgress(entry, masteryStreak)}</p>

      {view === "retry" ? (
        <QuestionTry
          question={entry}
          actions={
            <Button variant="secondary" onClick={endRetry}>
              Cancel
            </Button>
          }
          onAnswer={(selectedAnswer) =>
            request<Retried>(`/api/vault/${entry.id}/retry`, {
              method: "POST",
              body: {
                version: entry.version,
                correctStreak: entry.correctStreak,
                selectedAnswer,
              },
            })
          }
        >
          {(retried) => (
            <>
              <p className="text-lg font-semibold">{describeRetry(retried)}</p>
              {!retried.isCorrect && <ExplainSimply questionId={entry.questionId} isPro={isPro} />}
              <div>
                <Button onClick={endRetry}>Done</Button>
              </div>
            </>
          )}
        </QuestionTry>
      ) : (
        <div className="flex flex-col gap-4">
          <h2
            lang={languageOf(entry.question)}
            className="text-xl font-semibold break-words whitespace-pre-line"
          >
            {entry.question}
          </h2>
          {view === "answer" && (
            <>
              <MarkedOptions options={entry.options} correctAnswer={entry.correctAnswer} />
              <Explanation>{entry.explanation}</Explanation>
              {entry.reason === "incorrect" && (
                <ExplainSimply questionId={entry.questionId} isPro={isPro} />
              )}
            </>
          )}
          <div className="flex flex-wrap gap-3">
            {isPro && <Button onClick={() => setView("retry")}>Retry</Button>}
            <Button
              variant="secondary"
              aria-expanded={view === "answer"}
              onClick={() => setView(view === "answer" ? "closed" : "answer")}
            >
              {view === "answer" ? "Hide answer" : "Show answer"}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
};
