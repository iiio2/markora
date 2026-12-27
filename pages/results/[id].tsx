import type { InferGetServerSidePropsType } from "next";
import { ButtonLink } from "@/components/button";
import { ClosedDuringExam } from "@/components/closed-during-exam";
import { AppLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";
import { type Result, ResultReview } from "@/components/result-review";
import { RouteLine, Stop } from "@/components/route-line";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { marksLost, mostLostFirst } from "@/lib/exam/weakness";
import { formatDate, formatNumber, plural } from "@/lib/format";
import { languageOf } from "@/lib/language";
import { ApiError } from "@/lib/server/api";
import { getResult } from "@/lib/server/attempts";
import { studyPage } from "@/lib/server/page";
import { attemptPathSchema } from "@/lib/validation";

export const getServerSideProps = studyPage(async ({ params }, user) => {
  const parsed = attemptPathSchema.safeParse(params);
  if (!parsed.success) throw new ApiError(404, "Not found");
  return getResult(user.id, parsed.data.id);
});

const Score = ({ result }: { result: Result }) => (
  <section aria-label="Score" className="border-b border-line pb-5">
    <p className="text-muted">
      {EXAM_NAMES[result.mode]}, {formatDate(result.startedAt)}
    </p>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <p className="whitespace-nowrap tabular-nums">
        <strong className="text-5xl leading-none font-extrabold font-stretch-75%">
          {formatNumber(result.score)}
        </strong>{" "}
        <span className="text-xl text-muted">of {formatNumber(result.totalMarks)}</span>
      </p>
      <p
        className={`shrink-0 rounded-md px-3 py-1.5 font-bold text-paper ${
          result.passed ? "bg-success" : "bg-danger"
        }`}
      >
        {result.passed ? "Passed" : "Not passed"}
      </p>
    </div>
    <p className="mt-2 text-muted tabular-nums">
      {formatNumber(result.percentage)}%, pass mark {formatNumber(result.passPercentage)}%
    </p>
    <p className="font-medium tabular-nums">
      {result.correctCount} correct, {result.incorrectCount} wrong, {result.unansweredCount} skipped
    </p>
  </section>
);

const describeCounts = ({ correct, total, incorrect, unanswered }: Result["subjects"][number]) =>
  [
    `${correct} of ${total} correct`,
    incorrect > 0 && `${incorrect} wrong`,
    unanswered > 0 && `${unanswered} skipped`,
  ]
    .filter(Boolean)
    .join(", ");

const SubjectStop = ({ subject, open }: { subject: Result["subjects"][number]; open: boolean }) => {
  const lost = marksLost(subject);

  return (
    <Stop cleared={lost === 0}>
      <div className="flex items-start justify-between gap-3 py-2">
        <h2
          lang={languageOf(subject.subject)}
          className="min-w-0 text-lg leading-7 font-bold break-words"
        >
          {subject.subject}
        </h2>
        <p className={`shrink-0 leading-7 font-bold tabular-nums ${lost > 0 ? "text-danger" : "text-success"}`}>
          {lost > 0 ? `−${lost}` : "Full marks"}
          {lost > 0 && <span className="sr-only"> marks lost</span>}
        </p>
      </div>
      <p className="-mt-1 text-muted">{describeCounts(subject)}</p>
      <details open={open} className="text-muted">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-brand underline">
          {plural(subject.topics.length, "topic")}
        </summary>
        <ul className="mb-3 border-t border-line">
          {mostLostFirst(subject.topics).map((topic) => (
            <li key={topic.topic} className="flex justify-between gap-3 border-b border-line py-2">
              <span lang={languageOf(topic.topic)} className="min-w-0 break-words text-ink">
                {topic.topic}
              </span>
              <span className="shrink-0 tabular-nums">
                {topic.correct} of {topic.total} correct
              </span>
            </li>
          ))}
        </ul>
      </details>
    </Stop>
  );
};

export default function ResultsPage({
  data: result,
  user,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  if (!result) return <ClosedDuringExam title="Your result" />;
  const missed = result.questions.filter(({ outcome }) => outcome !== "correct").length;

  return (
    <AppLayout>
      <PageHead title={`${EXAM_NAMES[result.mode]} result`} />
      <div className="mx-auto max-w-2xl">
        <Score result={result} />

        <div className="mt-6">
          <h1 className="text-3xl font-extrabold">
            {missed > 0 ? "Where you lost marks" : "You lost no marks"}
          </h1>
          {missed > 0 && (
            <p className="mt-1 text-muted">
              Marks short of full in each subject, including marks taken off for wrong answers
            </p>
          )}
          <div className="mt-4">
            <RouteLine>
              {mostLostFirst(result.subjects).map((subject, index) => (
                <SubjectStop
                  key={subject.subject}
                  subject={subject}
                  open={index === 0 && missed > 0}
                />
              ))}
            </RouteLine>
          </div>
          {missed > 0 && (
            // Stays above the navigation while the subjects are on screen.
            <div className="sticky bottom-14 z-10 bg-paper py-3 sm:static">
              <ButtonLink href="#review" className="w-full sm:w-auto">
                Review {plural(missed, "missed question")}
              </ButtonLink>
            </div>
          )}
        </div>

        <section className="mt-10">
          <h2 id="review" className="text-2xl font-bold">
            Question review
          </h2>
          <ResultReview result={result} isPro={user.plan === "pro"} />
        </section>

        {missed > 0 && (
          <section className="mt-10 flex flex-col items-start gap-3 rounded-lg bg-tint p-5">
            <h2 className="text-xl font-bold">Your missed questions are in the Mistake Vault</h2>
            <ButtonLink href="/vault">Open Mistake Vault</ButtonLink>
          </section>
        )}
      </div>
    </AppLayout>
  );
}
