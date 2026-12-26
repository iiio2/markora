import { and, eq } from "drizzle-orm";
import { aiExplanations, questions, vaultEntries } from "@/db/schema";
import { languageOf } from "@/lib/language";
import { ApiError } from "../api";
import { db } from "../db";
import { toQuestionView } from "../question-view";
import { askAi, type ReplySource } from "./index";
import type { ExplainInput } from "./types";

type Question = typeof questions.$inferSelect;

const toInput = (question: Question): ExplainInput => ({
  language: languageOf(question.question),
  ...toQuestionView(question),
  correctAnswer: question.correctAnswer,
  explanation: question.explanation,
});

/** Skips the save if an admin edited the question while the reply was being written. */
const cacheReply = (question: Question, input: ExplainInput, content: string) =>
  db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(questions)
      .where(eq(questions.id, question.id))
      .for("share");
    if (!current || JSON.stringify(toInput(current)) !== JSON.stringify(input)) return;
    await tx
      .insert(aiExplanations)
      .values({ questionId: question.id, language: input.language, content })
      .onConflictDoNothing();
  });

/** Every wrong answer is in the vault, so the vault shows which questions a user got wrong. */
const getMistake = async (userId: string, questionId: number) => {
  const [row] = await db
    .select({ question: questions })
    .from(vaultEntries)
    .innerJoin(questions, eq(questions.id, vaultEntries.questionId))
    .where(
      and(
        eq(vaultEntries.userId, userId),
        eq(vaultEntries.questionId, questionId),
        eq(vaultEntries.reason, "incorrect"),
      ),
    );
  if (!row) throw new ApiError(404, "You can only ask about questions you answered incorrectly");
  return row.question;
};

export const explainMistake = async (userId: string, questionId: number) => {
  const question = await getMistake(userId, questionId);
  const input = toInput(question);
  const { language } = input;

  const [cached] = await db
    .select({ content: aiExplanations.content })
    .from(aiExplanations)
    .where(and(eq(aiExplanations.questionId, questionId), eq(aiExplanations.language, language)));
  if (cached) return { language, content: cached.content, source: "ai" as ReplySource };

  const { reply, source } = await askAi((provider) => provider.explain(input));
  // Fallback replies are not cached, so the next request tries the model again.
  if (source === "ai") await cacheReply(question, input, reply);
  return { language, content: reply, source };
};
