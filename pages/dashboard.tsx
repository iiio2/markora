import type { InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { AppLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";
import { type Exam, StartExam } from "@/components/start-exam";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { formatDate, formatNumber, formatTime, plural } from "@/lib/format";
import { examPath } from "@/lib/paths";
import { listAttempts, listExams } from "@/lib/server/attempts";
import { userPage } from "@/lib/server/page";

const RECENT_RESULTS = 5;

export const getServerSideProps = userPage(async (_context, user) => {
  // In this order, so an exam that just ran out of time is scored before the results are listed.
  const { active, exams } = await listExams(user);
  const { attempts } = await listAttempts(user.id);
  return { props: { active, exams, results: attempts.slice(0, RECENT_RESULTS) } };
});

type Props = InferGetServerSidePropsType<typeof getServerSideProps>;

const PricingLink = ({ children }: { children: string }) => (
  <Link href="/pricing" className="inline-flex min-h-11 items-center font-semibold text-brand underline">
    {children}
  </Link>
);

const ExamAction = ({ exam }: { exam: Exam }) => {
  if (exam.needsPro) return <PricingLink>Get Pro to take this exam</PricingLink>;
  if (exam.questionCount === 0) return <p className="text-muted">No questions available yet</p>;
  if (exam.runsLeftToday === 0) {
    return (
      <div>
        <p className="text-muted">You have used today’s free run. It resets at midnight.</p>
        <PricingLink>Get Pro for unlimited runs</PricingLink>
      </div>
    );
  }
  return <StartExam exam={exam} />;
};

const ResultList = ({ results }: { results: Props["results"] }) => (
  <ul className="border-t border-line">
    {results.map((result) => (
      <li key={result.id} className="flex items-center justify-between gap-4 border-b border-line py-4">
        <div>
          <h3 className="text-lg font-semibold">{EXAM_NAMES[result.mode]}</h3>
          <p className="text-muted">{formatDate(result.startedAt)}</p>
        </div>
        <p className="text-right">
          <strong className="text-xl whitespace-nowrap tabular-nums">
            {formatNumber(result.score)} / {result.totalMarks}
          </strong>
          <span className={`block font-medium ${result.passed ? "text-success" : "text-danger"}`}>
            {result.passed ? "Passed" : "Not passed"}
          </span>
        </p>
      </li>
    ))}
  </ul>
);

export default function DashboardPage({ user, active, exams, results }: Props) {
  return (
    <AppLayout>
      <PageHead title="Home" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-3xl font-bold break-words">Welcome, {user.name}</h1>
        {user.role === "admin" && (
          <ButtonLink href="/admin/questions" variant="secondary">
            Admin area
          </ButtonLink>
        )}
      </div>

      {active && (
        <section className="mt-6 flex flex-col gap-3 rounded-lg border-2 border-brand bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold">Your {EXAM_NAMES[active.mode]} is running</h2>
            <p className="text-muted">Time runs out at {formatTime(active.expiresAt)}</p>
          </div>
          <ButtonLink href={examPath(active.id)}>Resume exam</ButtonLink>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-2xl font-bold">Exams</h2>
        <ul className="mt-3 grid gap-4 sm:grid-cols-2">
          {exams.map((exam) => (
            <li
              key={exam.mode}
              className="flex flex-col gap-3 rounded-lg border border-line bg-paper p-4"
            >
              <h3 className="text-xl font-semibold">{EXAM_NAMES[exam.mode]}</h3>
              <p className="flex-1 text-lg text-muted">
                {plural(exam.questionCount, "question")}, {plural(exam.durationMinutes, "minute")},{" "}
                {plural(exam.totalMarks, "mark")}. Pass mark {exam.passPercentage}%.
              </p>
              {active ? (
                <p className="text-muted">Finish your running exam first</p>
              ) : (
                <ExamAction exam={exam} />
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 flex flex-col gap-3 rounded-lg border border-line bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold">Study plan</h2>
          <p className="text-lg text-muted">
            See your weakest topics and what to study each day
          </p>
        </div>
        <ButtonLink href="/study-plan" variant="secondary" className="shrink-0">
          Open study plan
        </ButtonLink>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-2xl font-bold">Recent results</h2>
        {results.length > 0 ? (
          <ResultList results={results} />
        ) : (
          <EmptyState
            as="h3"
            title="No results yet"
            message="Finish an exam and your score will appear here."
          />
        )}
      </section>
    </AppLayout>
  );
}
