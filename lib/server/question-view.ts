import type { questions } from "@/db/schema";
import { ApiError } from "./api";

type Question = typeof questions.$inferSelect;
type QuestionText = Pick<Question, "question" | "optionA" | "optionB" | "optionC" | "optionD">;

/** The parts of a question that are safe to show before it is answered. */
export const toQuestionView = (row: QuestionText) => ({
  question: row.question,
  options: { A: row.optionA, B: row.optionB, C: row.optionC, D: row.optionD },
});

/** Sent with a question and returned with its answer. A time, so it gives nothing away. */
export const versionOf = ({ updatedAt }: Pick<Question, "updatedAt">) => updatedAt.toISOString();

/** Stops an answer being graded against a question that was edited after the user saw it. */
export const requireSameVersion = (question: Question, version: string) => {
  if (versionOf(question) !== version) {
    throw new ApiError(409, "This question was just updated. Load it again to answer.", {
      code: "question_changed",
    });
  }
};
