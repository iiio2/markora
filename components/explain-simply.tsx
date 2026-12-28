import Link from "next/link";
import { useState } from "react";
import { AI_TIMEOUT_MS, request } from "@/lib/api-client";
import type { explainMistake } from "@/lib/server/ai/explanations";
import { AiSource } from "./ai-source";
import { Button } from "./button";
import { Notice } from "./notice";
import { useAction } from "./use-action";
import { useFocusOnMount } from "./use-focus";
import { Waiting } from "./waiting";

type Explanation = Awaited<ReturnType<typeof explainMistake>>;

const Reply = ({ explanation: { content, language, source } }: { explanation: Explanation }) => {
  const ref = useFocusOnMount<HTMLElement>();
  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label="Simple explanation"
      className="flex flex-col gap-2 rounded-md bg-tint p-4 outline-none motion-safe:animate-appear"
    >
      <h3 className="text-lg font-bold">Explained simply</h3>
      <p lang={language} className="text-lg break-words whitespace-pre-line">
        {content}
      </p>
      <AiSource source={source} builtFrom="the stored explanation" />
    </section>
  );
};

/** For questions the user answered incorrectly. The server refuses any others. */
export const ExplainSimply = ({
  questionId,
  attemptId,
  isPro,
}: {
  questionId: number;
  /** For past exams, so the question is explained as it was then. */
  attemptId?: string;
  isPro: boolean;
}) => {
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const { run, pending, error } = useAction(async () =>
    setExplanation(
      await request<Explanation>("/api/ai/explain", {
        method: "POST",
        body: { questionId, attemptId },
        timeoutMs: AI_TIMEOUT_MS,
      }),
    ),
  );

  if (!isPro) {
    return (
      <p>
        Still unclear? Pro can{" "}
        <Link href="/pricing" className="inline-flex min-h-11 items-center font-semibold text-brand underline">
          Explain Simply with AI
        </Link>
      </p>
    );
  }
  if (explanation) return <Reply explanation={explanation} />;
  return (
    <div className="flex flex-col items-start gap-3">
      {error && <Notice kind="error">{error.message}</Notice>}
      <Button variant="secondary" pending={pending} onClick={() => run()}>
        {pending ? "Explaining…" : "Explain Simply with AI"}
      </Button>
      <Waiting pending={pending} />
    </div>
  );
};
