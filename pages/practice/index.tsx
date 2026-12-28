import type { InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { Accordion } from "@/components/accordion";
import { ButtonLink } from "@/components/button";
import { ClosedDuringExam } from "@/components/closed-during-exam";
import { EmptyState } from "@/components/empty-state";
import { AppLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";
import { PracticeLeft } from "@/components/practice-left";
import { ProPrompt } from "@/components/pro-prompt";
import { RouteLine, Stop } from "@/components/route-line";
import { plural } from "@/lib/format";
import { languageOf } from "@/lib/language";
import { studyPage } from "@/lib/server/page";
import { listSubjects, practiceLeft } from "@/lib/server/practice";
import { getPlans } from "@/lib/server/subscriptions";

export const getServerSideProps = studyPage(async (_context, user) => {
  const [subjects, remaining, { free }] = await Promise.all([
    listSubjects(),
    practiceLeft(user),
    getPlans(),
  ]);
  return { subjects, remaining, perDay: free.practicePerDay };
});

const TopicLink = ({ href, name, count }: { href: string; name: string; count: number }) => (
  <li>
    <Link
      href={href}
      className="group flex min-h-12 items-center gap-3 rounded-md px-3 py-2 text-lg transition-colors hover:bg-tint"
    >
      {/* A small stop on the subject's branch */}
      <span
        aria-hidden="true"
        className="size-3.5 shrink-0 rounded-full border-3 border-brand bg-paper transition-colors group-hover:bg-brand"
      />
      <span lang={languageOf(name)} className="min-w-0 flex-1 break-words text-brand underline">
        {name}
      </span>
      <span className="shrink-0 text-muted tabular-nums">{plural(count, "question")}</span>
    </Link>
  </li>
);

export default function PracticePage({
  data,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  if (!data) return <ClosedDuringExam title="Practice" />;
  const { subjects, remaining, perDay } = data;

  return (
    <AppLayout>
      <PageHead title="Practice" />
      <h1 className="text-3xl font-bold">Practice</h1>
      <PracticeLeft remaining={remaining} perDay={perDay} />

      {subjects.length === 0 && (
        <div className="mt-6">
          <EmptyState title="No questions yet" message="Questions will appear here once they are added." />
        </div>
      )}
      {remaining === 0 && (
        <div className="mt-6">
          <ProPrompt>
            You have used today’s free questions. They reset at midnight. Pro has no daily limit.
          </ProPrompt>
        </div>
      )}

      {subjects.length > 0 && remaining !== 0 && (
        <>
          <ButtonLink href="/practice/questions" className="mt-6 w-full sm:w-auto">
            Practise all subjects
          </ButtonLink>
          <h2 className="mt-8 mb-3 text-2xl font-bold">Choose a subject or topic</h2>
          <RouteLine>
            {subjects.map((subject) => (
              <Stop key={subject.id}>
                <Accordion
                  summaryClassName="min-h-11 items-start gap-3 rounded-md py-2 text-lg leading-7 font-bold transition-colors hover:text-brand"
                  summary={
                    <span lang={languageOf(subject.name)} className="min-w-0 flex-1 break-words">
                      {subject.name}
                    </span>
                  }
                >
                  <ul className="-ml-3 pb-2">
                    <TopicLink
                      href={`/practice/questions?subjectId=${subject.id}`}
                      name="All topics"
                      count={subject.questionCount}
                    />
                    {subject.topics.map((topic) => (
                      <TopicLink
                        key={topic.id}
                        href={`/practice/questions?topicId=${topic.id}`}
                        name={topic.name}
                        count={topic.questionCount}
                      />
                    ))}
                  </ul>
                </Accordion>
              </Stop>
            ))}
          </RouteLine>
        </>
      )}
    </AppLayout>
  );
}
