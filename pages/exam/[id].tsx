import type { InferGetServerSidePropsType } from "next";
import { useRouter } from "next/router";
import { useEffect, useEffectEvent, useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { ExamScreen } from "@/components/exam/exam-screen";
import { loadExam, type RunningExam } from "@/components/exam/load-exam";
import { clearExamStorage } from "@/components/exam/storage";
import { PublicLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";
import { RequestError } from "@/lib/api-client";
import { goToLogin, HOME_PATH, resultPath } from "@/lib/paths";
import { userPage } from "@/lib/server/page";

/** The questions are fetched by the browser, which also measures how far its clock is off. */
export const getServerSideProps = userPage(async ({ params }) => ({
  props: { id: String(params?.id) },
}));

const ExamSkeleton = () => (
  <output aria-label="Loading your exam" className="flex flex-col gap-4">
    <span className="h-8 w-2/3 animate-pulse rounded-md bg-tint motion-reduce:animate-none" />
    {["A", "B", "C", "D"].map((key) => (
      <span key={key} className="h-14 animate-pulse rounded-md bg-tint motion-reduce:animate-none" />
    ))}
  </output>
);

const Exam = ({ id, onRetry }: { id: string; onRetry: () => void }) => {
  const router = useRouter();
  const [exam, setExam] = useState<RunningExam | null>(null);
  const [error, setError] = useState<RequestError | null>(null);

  const leave = () => {
    clearExamStorage();
    void router.replace(resultPath(id));
  };

  const showExam = useEffectEvent((running: RunningExam | null) =>
    running ? setExam(running) : leave(),
  );
  const showError = useEffectEvent((cause: unknown) => {
    if (!(cause instanceof RequestError)) throw cause;
    if (cause.code === "login_required") void goToLogin(router);
    else setError(cause);
  });
  useEffect(() => {
    let mounted = true;
    loadExam(id).then(
      (running) => mounted && showExam(running),
      (cause) => mounted && showError(cause),
    );
    return () => {
      mounted = false;
    };
  }, [id]);

  if (exam) return <ExamScreen exam={exam} onEnded={leave} />;

  const notFound = error?.status === 404;
  return (
    <PublicLayout>
      {!error && <ExamSkeleton />}
      {error && (
        <EmptyState
          as="h1"
          title={notFound ? "Exam not found" : "Your exam could not load"}
          message={
            notFound
              ? "This exam does not exist, or it belongs to another account."
              : `${error.message} The timer keeps running.`
          }
        >
          {notFound ? (
            <ButtonLink href={HOME_PATH}>Go to the home page</ButtonLink>
          ) : (
            <Button onClick={onRetry}>Try again</Button>
          )}
        </EmptyState>
      )}
    </PublicLayout>
  );
};

export default function ExamPage({ id }: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const [tries, setTries] = useState(0);

  return (
    <>
      <PageHead title="Exam" />
      <Exam key={`${id}-${tries}`} id={id} onRetry={() => setTries(tries + 1)} />
    </>
  );
}
