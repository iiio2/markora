import type { InferGetServerSidePropsType } from "next";
import { useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { ClosedDuringExam } from "@/components/closed-during-exam";
import { EmptyState } from "@/components/empty-state";
import { ExplainSimply } from "@/components/explain-simply";
import { AppLayout } from "@/components/layout";
import { Notice } from "@/components/notice";
import { PageHead } from "@/components/page-head";
import { PracticeLeft } from "@/components/practice-left";
import { ProPrompt } from "@/components/pro-prompt";
import { QuestionTry } from "@/components/question-try";
import { useAction } from "@/components/use-action";
import { request } from "@/lib/api-client";
import { languageOf } from "@/lib/language";
import type { Serialized } from "@/lib/serialized";
import { readQuery, studyPage } from "@/lib/server/page";
import {
  type answerPracticeQuestion,
  getPracticeQuestion,
} from "@/lib/server/practice";
import { getPlans } from "@/lib/server/subscriptions";
import { practiceFilterSchema } from "@/lib/validation";

export const getServerSideProps = studyPage(async ({ query }, user) => {
  const filter = readQuery(query, practiceFilterSchema);
  const [first, { free }] = await Promise.all([getPracticeQuestion(user, filter), getPlans()]);
  return { first, filter, perDay: free.practicePerDay };
});

type Props = InferGetServerSidePropsType<typeof getServerSideProps>;
type Practice = Serialized<Awaited<ReturnType<typeof getPracticeQuestion>>>;
type Answered = Awaited<ReturnType<typeof answerPracticeQuestion>>;

const Session = ({
  first,
  filter,
  perDay,
  isPro,
}: NonNullable<Props["data"]> & { isPro: boolean }) => {
  const regionRef = useRef<HTMLDivElement>(null);
  const [{ question, remaining }, setPractice] = useState<Practice>(first);
  // The same question can come round again in a small topic, so its id is not a unique key.
  const [round, setRound] = useState(1);

  const next = useAction(async () => {
    const search = new URLSearchParams(
      Object.entries(filter).map(([name, id]) => [name, String(id)]),
    );
    setPractice(await request<Practice>(`/api/practice?${search}`));
    setRound(round + 1);
    regionRef.current?.focus();
  });

  const nextButton = (label: string, variant?: "secondary") => (
    <Button variant={variant} pending={next.pending} onClick={() => next.run()}>
      {next.pending ? "Loading…" : label}
    </Button>
  );

  return (
    <>
      <PracticeLeft remaining={remaining} perDay={perDay} />
      <div ref={regionRef} tabIndex={-1} className="mt-6 flex flex-col gap-5 outline-none">
        {question && (
          <>
            <p className="font-semibold text-muted">
              <span lang={languageOf(question.subject)}>{question.subject}</span>
              {", "}
              <span lang={languageOf(question.topic)}>{question.topic}</span>
            </p>
            <QuestionTry
              key={round}
              question={question}
              actions={nextButton("Skip", "secondary")}
              onAnswer={async (selectedAnswer) => {
                const answered = await request<Answered>("/api/practice", {
                  method: "POST",
                  body: { questionId: question.id, version: question.version, selectedAnswer },
                });
                setPractice({ question, remaining: answered.remaining });
                return answered;
              }}
            >
              {({ isCorrect }) => (
                <>
                  {!isCorrect && (
                    <>
                      <p className="text-muted">Saved to your Mistake Vault</p>
                      <ExplainSimply questionId={question.id} isPro={isPro} />
                    </>
                  )}
                  {remaining !== 0 && <div>{nextButton("Next question")}</div>}
                </>
              )}
            </QuestionTry>
          </>
        )}
        {next.error && <Notice kind="error">{next.error.message}</Notice>}
        {remaining === 0 && (
          <ProPrompt>
            You have used today’s free questions. They reset at midnight. Pro has no daily limit.
          </ProPrompt>
        )}
        {!question && remaining !== 0 && (
          <EmptyState
            title="No questions here"
            message="This topic has no questions at the moment. Choose another one."
          >
            <ButtonLink href="/practice">Choose a topic</ButtonLink>
          </EmptyState>
        )}
      </div>
    </>
  );
};

export default function PracticeQuestionsPage({ data, user }: Props) {
  if (!data) return <ClosedDuringExam title="Practice" />;

  return (
    <AppLayout>
      <PageHead title="Practice" />
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold">Practice</h1>
          <ButtonLink href="/practice" variant="secondary">
            Change topic
          </ButtonLink>
        </div>
        <Session {...data} isPro={user.plan === "pro"} />
      </div>
    </AppLayout>
  );
}
