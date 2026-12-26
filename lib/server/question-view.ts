import type { questions } from "@/db/schema";

type QuestionText = Pick<
  typeof questions.$inferSelect,
  "question" | "optionA" | "optionB" | "optionC" | "optionD"
>;

/** The parts of a question that are safe to show before it is answered. */
export const toQuestionView = (row: QuestionText) => ({
  question: row.question,
  options: { A: row.optionA, B: row.optionB, C: row.optionC, D: row.optionD },
});
