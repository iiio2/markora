import type { GetServerSideProps, InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { ExamFacts } from "@/components/exam-facts";
import { CheckIcon } from "@/components/icons";
import { PublicLayout } from "@/components/layout";
import { MarkingSign } from "@/components/marking-sign";
import { PageHead } from "@/components/page-head";
import { RouteLine, Stop } from "@/components/route-line";
import { Train } from "@/components/train";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { plural } from "@/lib/format";
import { languageOf } from "@/lib/language";
import { HOME_PATH } from "@/lib/paths";
import { listExamFormats } from "@/lib/server/attempts";
import { listSubjects } from "@/lib/server/practice";
import { getSessionUser } from "@/lib/server/session";
import { getPlans } from "@/lib/server/subscriptions";

export const getServerSideProps = (async ({ req }) => {
  if (await getSessionUser(req)) {
    return { redirect: { destination: HOME_PATH, permanent: false } };
  }
  const [exams, plans, subjects] = await Promise.all([
    listExamFormats(),
    getPlans(),
    listSubjects(),
  ]);
  return {
    props: {
      exams,
      plans,
      subjects: subjects.map(({ id, name, questionCount }) => ({ id, name, questionCount })),
    },
  };
}) satisfies GetServerSideProps;

export default function LandingPage({
  exams,
  plans: { free, pro },
  subjects,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const planDetails = [
    {
      name: "Free",
      className: "border-line",
      features: [
        `${plural(free.practicePerDay, "practice question")} a day`,
        `${plural(free.quickRunsPerDay, EXAM_NAMES.quick_commute)} a day`,
        "Every mistake saved for review",
      ],
    },
    {
      name: `Pro, ${plural(pro.durationDays, "day")}`,
      className: "border-ink bg-ink text-paper",
      features: [
        `${EXAM_NAMES.full_mock} exams`,
        `Unlimited practice and ${EXAM_NAMES.quick_commute}s`,
        "Retry your mistakes until you master them",
        "AI explanations and a study plan",
      ],
    },
  ];

  const half = Math.ceil(subjects.length / 2);
  const lines = [subjects.slice(0, half), subjects.slice(half)].filter((line) => line.length > 0);

  return (
    <PublicLayout
      fullWidth
      action={
        <Link href="/login" className="flex min-h-11 items-center px-2 text-lg font-semibold">
          Log in
        </Link>
      }
    >
      <PageHead
        title="BCS Preliminary mock exams"
        description="Timed BCS Preliminary mock exams in Bangla and English, with negative marking and results by subject."
      />

      <section className="bg-ink text-paper">
        <div className="mx-auto grid max-w-4xl items-center gap-10 px-4 pt-8 pb-10 md:grid-cols-[1.1fr_1fr] md:pt-14">
          <div className="flex flex-col items-start gap-5">
            <h1 className="text-5xl leading-[1.05] font-extrabold font-stretch-75% sm:text-6xl">
              Sit the BCS Preliminary before exam day
            </h1>
            <p className="text-xl text-paper/85">
              Timed mock exams in Bangla and English, with marks taken off for wrong answers. Find
              out which subjects need more work.
            </p>
            <ButtonLink href="/register" variant="signal" className="w-full sm:w-auto">
              Create a free account
            </ButtonLink>
          </div>
          {exams[0] && <MarkingSign {...exams[0]} />}
        </div>
        <Train />
        <div aria-hidden="true" className="h-3 bg-edge" />
      </section>

      <div className="mx-auto flex max-w-4xl flex-col gap-16 px-4 py-14">
        <section>
          <h2 className="text-3xl font-extrabold">Two ways to test yourself</h2>
          <ul className="mt-4 border-t border-line">
            {exams.map((exam) => (
              <li
                key={exam.mode}
                className="grid items-center gap-3 border-b border-line py-5 sm:grid-cols-2"
              >
                <h3 className="text-xl font-bold">{EXAM_NAMES[exam.mode]}</h3>
                <ExamFacts exam={exam} />
              </li>
            ))}
          </ul>
        </section>

        {subjects.length > 0 && (
          <section>
            <h2 className="text-3xl font-extrabold">
              Practise {plural(subjects.length, "subject")}, one stop at a time
            </h2>
            <div className="mt-5 grid sm:grid-cols-2 sm:gap-x-10">
              {lines.map((line, index) => (
                <RouteLine key={line[0].id} scroll continues={index < lines.length - 1}>
                  {line.map((subject) => (
                    <Stop key={subject.id}>
                      <div className="py-2">
                        <h3 lang={languageOf(subject.name)} className="text-lg leading-7 font-bold">
                          {subject.name}
                        </h3>
                        <p className="text-muted">{plural(subject.questionCount, "question")}</p>
                      </div>
                    </Stop>
                  ))}
                </RouteLine>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="text-3xl font-extrabold">Start free, upgrade when you need to</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {planDetails.map(({ name, className, features }) => (
              <div key={name} className={`rounded-lg border p-5 ${className}`}>
                <h3 className="text-xl font-bold">{name}</h3>
                <ul className="mt-3 flex flex-col gap-2 text-lg">
                  {features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <CheckIcon />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 text-muted">
            Checkout is simulated. It takes no payment and never asks for card details.
          </p>
        </section>
      </div>

      <section className="bg-ink text-paper">
        <div aria-hidden="true" className="h-3 bg-edge" />
        <div className="mx-auto flex max-w-4xl flex-col items-start gap-5 px-4 py-12 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-3xl font-extrabold">Find out where you stand today</h2>
          <ButtonLink href="/register" variant="signal" className="w-full sm:w-auto">
            Create a free account
          </ButtonLink>
        </div>
      </section>
    </PublicLayout>
  );
}
