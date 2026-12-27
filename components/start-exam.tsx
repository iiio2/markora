import { useRouter } from "next/router";
import { useState } from "react";
import { request, RequestError } from "@/lib/api-client";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { formatMarks, plural } from "@/lib/format";
import { examPath, goToLogin } from "@/lib/paths";
import type { listExams } from "@/lib/server/attempts";
import { Button } from "./button";
import { Dialog } from "./dialog";
import { Notice } from "./notice";

export type Exam = Awaited<ReturnType<typeof listExams>>["exams"][number];

/** Shows the rules first, because starting begins the timer and may use up today's free run. */
export const StartExam = ({ exam }: { exam: Exam }) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = EXAM_NAMES[exam.mode];

  const start = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const { id } = await request<{ id: string }>("/api/attempts", {
        method: "POST",
        body: { mode: exam.mode },
      });
      await router.push(examPath(id));
    } catch (cause) {
      if (!(cause instanceof RequestError)) throw cause;
      if (cause.code === "login_required") {
        await goToLogin(router);
        return;
      }
      setError(cause.message);
      setPending(false);
    }
  };

  return (
    <>
      <Button aria-label={`Start ${name}`} onClick={() => setOpen(true)}>
        Start
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Start ${name}?`}>
        <div className="flex flex-col gap-4">
          <ul className="flex list-disc flex-col gap-2 pl-5 text-lg">
            <li>
              {plural(exam.questionCount, "question")} in {plural(exam.durationMinutes, "minute")}
            </li>
            <li>
              Correct {formatMarks(exam.marksCorrect)}, wrong {formatMarks(exam.marksIncorrect)},
              skipped 0
            </li>
            <li>The timer keeps running if you close the page</li>
            {exam.runsLeftToday !== null && <li>This uses one of your free runs for today</li>}
          </ul>
          {error && <Notice kind="error">{error}</Notice>}
          <Button pending={pending} onClick={start}>
            {pending ? "Starting…" : "Start the timer"}
          </Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Not now
          </Button>
        </div>
      </Dialog>
    </>
  );
};
