import { useState } from "react";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { Button } from "../button";
import { Dialog } from "../dialog";
import { Notice } from "../notice";
import { Countdown } from "./countdown";
import type { RunningExam } from "./load-exam";
import { countAnswers, Palette } from "./palette";
import { Question } from "./question";
import { SubmitDialog } from "./submit-dialog";
import { TimeUp } from "./time-up";
import { type Answer, useExam } from "./use-exam";

const SAVE_LABELS = { saved: "Saved", saving: "Saving…", waiting: "Not saved" };

const travel = {
  next: "motion-safe:animate-next",
  previous: "motion-safe:animate-previous",
};

export const ExamScreen = ({ exam, onEnded }: { exam: RunningExam; onEnded: () => void }) => {
  const { position, goTo, answers, change, saveStatus, refused, timeCheck, checkTime, ...state } =
    useExam(exam, onEnded);
  const [openDialog, setOpenDialog] = useState<"palette" | "submit" | null>(null);
  const [direction, setDirection] = useState<"next" | "previous" | null>(null);
  const total = exam.questions.length;
  const { answered, unanswered, marked } = countAnswers(answers);
  const closeDialog = () => setOpenDialog(null);
  const moveTo = (next: number) => {
    if (next !== position) setDirection(next > position ? "next" : "previous");
    goTo(next);
  };

  if (timeCheck !== "idle") return <TimeUp failed={timeCheck === "failed"} onRetry={checkTime} />;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 bg-ink text-paper">
        <div className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <Countdown deadline={state.deadline} onExpire={checkTime} />
          <h1 className="sr-only sm:not-sr-only sm:text-lg sm:font-semibold">
            {EXAM_NAMES[exam.mode]}
          </h1>
          <div className="flex items-center gap-3">
            <span className="text-paper/85">{SAVE_LABELS[saveStatus]}</span>
            <Button variant="secondary" onClick={() => setOpenDialog("submit")}>
              Submit
            </Button>
          </div>
        </div>
        {/* The platform edge fills up as questions are answered. The count is in the bar below. */}
        <div aria-hidden="true" className="h-2 bg-paper/20">
          <div
            className="h-full origin-left bg-edge transition-transform duration-300 motion-reduce:transition-none"
            style={{ transform: `scaleX(${answered / total})` }}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 gap-10 px-4 py-6 lg:grid lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-5">
          {saveStatus === "waiting" && (
            <Notice kind="error">
              Your answers are not reaching Markora. They are kept on this device and will be saved
              when the connection is back. The timer keeps running.
            </Notice>
          )}
          {refused.length > 0 && (
            <Notice kind="error">
              Your last change was not saved for question {refused.join(", ")}. Please make it
              again.
            </Notice>
          )}
          <div key={position} className={direction ? travel[direction] : ""}>
            <Question
              question={state.question}
              total={total}
              answer={answers.get(position) as Answer}
              onChange={change}
            />
          </div>
        </div>
        {/* Scrolls on its own, so a long exam never pushes the question off the screen. */}
        <aside
          aria-label="All questions"
          className="sticky top-24 hidden max-h-[calc(100dvh-12rem)] self-start overflow-y-auto rounded-lg border border-line bg-paper p-4 lg:block"
        >
          <Palette answers={answers} current={position} onSelect={moveTo} />
        </aside>
      </main>

      <nav
        aria-label="Exam"
        className="sticky bottom-0 z-10 border-t border-line bg-paper"
      >
        <div className="mx-auto grid max-w-5xl grid-cols-3 gap-2 px-4 py-2">
          <Button
            variant="secondary"
            aria-disabled={position === 1 || undefined}
            onClick={() => position > 1 && moveTo(position - 1)}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            aria-label={`${answered}/${total} answered, show all questions`}
            className="flex-col gap-0! py-0! leading-tight tabular-nums lg:invisible"
            onClick={() => setOpenDialog("palette")}
          >
            {answered}/{total}{" "}
            <span className="text-sm font-medium">answered</span>
          </Button>
          <Button
            onClick={() => (position < total ? moveTo(position + 1) : setOpenDialog("submit"))}
          >
            {position < total ? "Next" : "Finish"}
          </Button>
        </div>
      </nav>

      <Dialog open={openDialog === "palette"} onClose={closeDialog} title="All questions">
        <Palette
          answers={answers}
          current={position}
          onSelect={(next) => {
            closeDialog();
            moveTo(next);
          }}
        />
      </Dialog>
      <SubmitDialog
        open={openDialog === "submit"}
        onClose={closeDialog}
        unanswered={unanswered}
        marked={marked}
        onSubmit={state.submit}
      />
    </div>
  );
};
