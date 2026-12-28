import { useRouter } from "next/router";
import { useEffect, useEffectEvent, useState } from "react";
import { request, RequestError } from "@/lib/api-client";
import type { OptionKey } from "@/lib/exam/scoring";
import { goToLogin } from "@/lib/paths";
import { loadExam, type RunningExam } from "./load-exam";
import { type AnswerChange, SaveQueue, type SaveStatus } from "./save-queue";
import { readPosition, readUnsaved, writePosition, writeUnsaved } from "./storage";

export type Answer = { selectedAnswer: OptionKey | null; markedForReview: boolean };

/** The state of a running exam: answers, saving, the deadline and submission. */
export const useExam = (exam: RunningExam, onEnded: () => void) => {
  const router = useRouter();
  const url = `/api/attempts/${exam.id}`;

  const [position, setPosition] = useState(() => readPosition(exam.id, exam.questions.length));
  const [answers, setAnswers] = useState(() => {
    const unsaved = readUnsaved(exam.id);
    return new Map<number, Answer>(
      exam.questions.map(({ position: at, selectedAnswer, markedForReview }) => [
        at,
        { selectedAnswer, markedForReview, ...unsaved[at] },
      ]),
    );
  });
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  /** Questions whose last change the server refused, until they are changed again. */
  const [refused, setRefused] = useState<number[]>([]);
  const [deadline, setDeadline] = useState(exam.deadline);
  const [timeCheck, setTimeCheck] = useState<"idle" | "checking" | "failed">("idle");
  const [queue] = useState(
    () =>
      new SaveQueue({
        unsaved: readUnsaved(exam.id),
        send: (at, change) =>
          request(`${url}/answers`, { method: "PATCH", body: { position: at, ...change } }),
        onUnsaved: (changes) => writeUnsaved(exam.id, changes),
        onStatus: setSaveStatus,
      }),
  );

  /** The server decides whether the exam is over. If this device was early, the timer goes on. */
  const checkTime = async () => {
    setTimeCheck("checking");
    try {
      const running = await loadExam(exam.id);
      if (!running) {
        onEnded();
        return;
      }
      setDeadline(running.deadline);
      setTimeCheck("idle");
    } catch (error) {
      if (error instanceof RequestError && error.code === "login_required") await goToLogin(router);
      else setTimeCheck("failed");
    }
  };

  const handleStopped = useEffectEvent((error: RequestError) => {
    if (error.code === "exam_ended") void checkTime();
    else void goToLogin(router);
  });
  /** Shows what the server has, so the screen never counts an answer that will not be scored. */
  const handleRefused = useEffectEvent((at: number, saved: AnswerChange) => {
    const question = exam.questions.find((other) => other.position === at);
    if (!question) return;
    const { selectedAnswer, markedForReview } = question;
    setAnswers((current) =>
      new Map(current).set(at, { selectedAnswer, markedForReview, ...saved }),
    );
    setRefused((current) => [...current.filter((other) => other !== at), at]);
  });
  useEffect(() => {
    const flush = () => void queue.flush();
    queue.start({
      onStopped: (error) => handleStopped(error),
      onRefused: (at, saved) => handleRefused(at, saved),
    });
    window.addEventListener("online", flush);
    return () => {
      window.removeEventListener("online", flush);
      queue.pause();
    };
  }, [queue]);

  const change = (changes: AnswerChange) => {
    setAnswers((current) => {
      const answer = current.get(position) as Answer;
      return new Map(current).set(position, { ...answer, ...changes });
    });
    setRefused((current) => current.filter((at) => at !== position));
    queue.add(position, changes);
  };

  const goTo = (next: number) => {
    setPosition(next);
    writePosition(exam.id, next);
    window.scrollTo(0, 0);
  };

  const submit = async () => {
    if (!(await queue.flush())) {
      throw new RequestError(0, {
        error: "Some answers are not saved. Check your answers and your connection, then try again.",
      });
    }
    await request(`${url}/submit`, { method: "POST" });
    onEnded();
  };

  return {
    position,
    goTo,
    question: exam.questions[position - 1],
    answers,
    change,
    saveStatus,
    refused,
    deadline,
    timeCheck,
    checkTime,
    submit,
  };
};
