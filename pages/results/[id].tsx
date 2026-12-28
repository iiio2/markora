import type { InferGetServerSidePropsType } from "next";
import { Accordion } from "@/components/accordion";
import { ButtonLink } from "@/components/button";
import { ClosedDuringExam } from "@/components/closed-during-exam";
import { CheckIcon, CloseIcon } from "@/components/icons";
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

const FLAP_MS = 70;

/** The score on a departure board, each character turning over in turn. */
const FlapScore = ({ score }: { score: string }) => (
  <strong className="text-6xl leading-none font-extrabold font-stretch-75%">
    <span className="sr-only">{score}</span>
    <span aria-hidden="true">
      {[...score].map((character, index) => (
        <span
          // The characters never change places.
          // oxlint-disable-next-line react/no-array-index-key
          key={index}
          className="inline-block motion-safe:animate-flap"
          style={{ animationDelay: `${index * FLAP_MS}ms` }}
        >
          {character}
        </span>
      ))}
    </span>
  </strong>
);

const Score = ({ result }: { result: Result }) => {
  const score = formatNumber(result.score);
  const counts = [
    { label: "Correct", count: result.correctCount },
    { label: "Wrong", count: result.incorrectCount },
    { label: "Skipped", count: result.unansweredCount },
  ];

  return (
    <section aria-label="Score" className="overflow-hidden rounded-lg bg-ink text-paper">
      <div className="p-4 sm:p-5">
        <p className="text-paper/85">
          {EXAM_NAMES[result.mode]}, {formatDate(result.startedAt)}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="whitespace-nowrap tabular-nums">
            <FlapScore score={score} />{" "}
            <span className="text-xl text-paper/85">of {formatNumber(result.totalMarks)}</span>
          </p>
          <p
            className={`flex shrink-0 items-center gap-1.5 rounded-md bg-paper py-1.5 pr-3 pl-2 text-lg font-bold motion-safe:animate-choose ${
              result.passed ? "text-success" : "text-danger"
            }`}
            style={{ animationDelay: `${score.length * FLAP_MS + 200}ms` }}
          >
            {result.passed ? <CheckIcon /> : <CloseIcon />}
            {result.passed ? "Passed" : "Not passed"}
          </p>
        </div>
        <p className="mt-3 text-paper/85 tabular-nums">
          {formatNumber(result.percentage)}%, pass mark {formatNumber(result.passPercentage)}%
        </p>
      </div>
      <dl className="grid grid-cols-3 divide-x divide-paper/25 border-t border-paper/25 text-center">
        {counts.map(({ label, count }) => (
          <div key={label} className="flex flex-col-reverse px-1 py-3">
            <dt className="text-paper/85">{label}</dt>
            <dd className="text-2xl leading-tight font-extrabold font-stretch-80% tabular-nums">
              {count}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

const describeCounts = ({ correct, total, incorrect, unanswered }: Result["subjects"][number]) =>
  [
    `${correct} of ${total} correct`,
    incorrect > 0 && `${incorrect} wrong`,
    unanswered > 0 && `${unanswered} skipped`,
  ]
    .filter(Boolean)
    .join(", ");

const SubjectStop = ({
  subject,
  order,
  open,
}: {
  subject: Result["subjects"][number];
  order: number;
  open: boolean;
}) => {
  const lost = marksLost(subject);

  return (
    <Stop cleared={lost === 0} order={order}>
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
      <Accordion
        open={open}
        className="text-muted"
        summaryClassName="min-h-11 w-fit items-center gap-1 pr-2 font-semibold text-brand"
        summary={<span className="underline">{plural(subject.topics.length, "topic")}</span>}
      >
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
      </Accordion>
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

        <div className="mt-7">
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
                  order={index}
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
