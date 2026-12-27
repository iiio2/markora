import type { GetServerSideProps, InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { AnswerSheet } from "@/components/answer-sheet";
import { ButtonLink } from "@/components/button";
import { PublicLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { plural } from "@/lib/format";
import { HOME_PATH } from "@/lib/paths";
import { listExamFormats } from "@/lib/server/attempts";
import { getSessionUser } from "@/lib/server/session";
import { getPlans } from "@/lib/server/subscriptions";

export const getServerSideProps = (async ({ req }) => {
  if (await getSessionUser(req)) {
    return { redirect: { destination: HOME_PATH, permanent: false } };
  }
  const [exams, plans] = await Promise.all([listExamFormats(), getPlans()]);
  return { props: { exams, plans } };
}) satisfies GetServerSideProps;

export default function LandingPage({
  exams,
  plans: { free, pro },
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const planDetails = [
    {
      name: "Free",
      features: [
        `${plural(free.practicePerDay, "practice question")} a day`,
        `${plural(free.quickRunsPerDay, EXAM_NAMES.quick_commute)} a day`,
        "Every mistake saved for review",
      ],
    },
    {
      name: `Pro, ${plural(pro.durationDays, "day")}`,
      features: [
        `${EXAM_NAMES.full_mock} exams`,
        `Unlimited practice and ${EXAM_NAMES.quick_commute}s`,
        "Retry your mistakes until you master them",
        "AI explanations and a study plan",
      ],
    },
  ];

  return (
    <PublicLayout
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

      <section className="grid items-center gap-8 md:grid-cols-2">
        <div className="flex flex-col items-start gap-4">
          <h1 className="text-4xl leading-tight font-extrabold text-balance sm:text-5xl">
            Sit the BCS Preliminary before exam day
          </h1>
          <p className="text-xl text-muted">
            Timed mock exams in Bangla and English, with marks taken off for wrong answers. Find out
            which subjects need more work.
          </p>
          <ButtonLink href="/register" className="w-full sm:w-auto">
            Create a free account
          </ButtonLink>
        </div>
        {exams[0] && <AnswerSheet {...exams[0]} />}
      </section>

      <section className="mt-14">
        <h2 className="text-3xl font-bold">Two ways to test yourself</h2>
        <ul className="mt-4 border-t border-line">
          {exams.map((exam) => (
            <li
              key={exam.mode}
              className="flex flex-col gap-1 border-b border-line py-4 sm:flex-row sm:items-baseline sm:justify-between"
            >
              <h3 className="text-xl font-semibold">{EXAM_NAMES[exam.mode]}</h3>
              <p className="text-lg text-muted">
                {plural(exam.questionCount, "question")}, {plural(exam.durationMinutes, "minute")},{" "}
                {plural(exam.totalMarks, "mark")}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="text-3xl font-bold">Start free, upgrade when you need to</h2>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          {planDetails.map(({ name, features }) => (
            <div key={name} className="border-l-4 border-brand pl-4">
              <h3 className="text-xl font-semibold">{name}</h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-lg text-muted">
                {features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-6 text-muted">
          Checkout is simulated. It takes no payment and never asks for card details.
        </p>
      </section>
    </PublicLayout>
  );
}
