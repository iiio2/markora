import type { InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { ExamFacts } from "@/components/exam-facts";
import { AppLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";
import { ResultList } from "@/components/result-list";
import { type Exam, StartExam } from "@/components/start-exam";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { formatTime, plural } from "@/lib/format";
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

const ExamAction = ({ exam }: { exam: Exam }) => {
  if (exam.needsPro) {
    return (
      <ButtonLink href="/pricing" variant="secondary">
        Get Pro to take this exam
      </ButtonLink>
    );
  }
  if (exam.questionCount === 0) return <p className="text-muted">No questions available yet</p>;
  if (exam.runsLeftToday === 0) {
    return (
      <>
        <p className="text-muted">You have used today’s free run. It resets at midnight.</p>
        <ButtonLink href="/pricing" variant="secondary">
          Get Pro for unlimited runs
        </ButtonLink>
      </>
    );
  }
  return (
    <>
      {exam.runsLeftToday !== null && (
        <p className="text-muted">{plural(exam.runsLeftToday, "free run")} left today</p>
      )}
      <StartExam exam={exam} />
    </>
  );
};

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
        <section className="mt-6 flex flex-col gap-3 rounded-lg bg-edge p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold">Your {EXAM_NAMES[active.mode]} is running</h2>
            <p>Time runs out at {formatTime(active.expiresAt)}</p>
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
              className="flex flex-col overflow-hidden rounded-lg border border-line bg-paper"
            >
              <div className="flex min-h-13 items-center justify-between gap-3 bg-ink px-4 text-paper">
                <h3 className="text-xl font-bold font-stretch-85%">{EXAM_NAMES[exam.mode]}</h3>
                {exam.needsPro && (
                  <span className="rounded-md bg-edge px-2 py-0.5 font-bold text-ink">Pro</span>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex-1">
                  <ExamFacts exam={exam} />
                </div>
                {active ? (
                  <p className="text-muted">Finish your running exam first</p>
                ) : (
                  <ExamAction exam={exam} />
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 flex flex-col gap-3 rounded-lg bg-tint p-4 sm:flex-row sm:items-center sm:justify-between">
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
          <>
            <ResultList results={results} />
            <Link
              href="/vault"
              className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand underline"
            >
              Review your mistakes
            </Link>
          </>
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
