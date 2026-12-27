import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { z } from "zod";
import { questions, subjects, topics, vaultEntries } from "@/db/schema";
import type { vaultFilterSchema, vaultRetrySchema } from "@/lib/validation";
import { ApiError } from "./api";
import { type Database, db } from "./db";
import { requireSameVersion, toQuestionView, versionOf } from "./question-view";
import { getAppSettings } from "./settings";
import { lockUserOutsideExam } from "./user-lock";

type Mistakes = { incorrect: number[]; skipped: number[] };

/**
 * Adds mistakes once per user and question. Getting a question wrong again restarts its progress;
 * skipping one that is already in the vault changes nothing.
 */
export const addToVault = async (tx: Database, userId: string, mistakes: Mistakes) => {
  if (mistakes.incorrect.length > 0) {
    await tx
      .insert(vaultEntries)
      .values(
        mistakes.incorrect.map((questionId) => ({
          userId,
          questionId,
          reason: "incorrect" as const,
        })),
      )
      .onConflictDoUpdate({
        target: [vaultEntries.userId, vaultEntries.questionId],
        set: { reason: "incorrect", correctStreak: 0, masteredAt: null },
      });
  }
  if (mistakes.skipped.length > 0) {
    await tx
      .insert(vaultEntries)
      .values(
        mistakes.skipped.map((questionId) => ({ userId, questionId, reason: "skipped" as const })),
      )
      .onConflictDoNothing();
  }
};

export const listVault = async (
  userId: string,
  { status }: z.output<typeof vaultFilterSchema>,
) => {
  const [rows, { masteryStreak }] = await Promise.all([
    db
      .select({ entry: vaultEntries, question: questions, topic: topics.name, subject: subjects.name })
      .from(vaultEntries)
      .innerJoin(questions, eq(questions.id, vaultEntries.questionId))
      .innerJoin(topics, eq(topics.id, questions.topicId))
      .innerJoin(subjects, eq(subjects.id, topics.subjectId))
      .where(
        and(
          eq(vaultEntries.userId, userId),
          eq(questions.isActive, true),
          status === "mastered"
            ? isNotNull(vaultEntries.masteredAt)
            : isNull(vaultEntries.masteredAt),
        ),
      )
      .orderBy(desc(vaultEntries.createdAt), vaultEntries.questionId),
    getAppSettings(db),
  ]);
  return {
    masteryStreak,
    entries: rows.map(({ entry, question, topic, subject }) => ({
      id: entry.id,
      questionId: question.id,
      version: versionOf(question),
      reason: entry.reason,
      correctStreak: entry.correctStreak,
      masteredAt: entry.masteredAt,
      subject,
      topic,
      ...toQuestionView(question),
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
    })),
  };
};

export const retryVaultEntry = async (
  userId: string,
  entryId: string,
  { version, selectedAnswer, correctStreak }: z.output<typeof vaultRetrySchema>,
) =>
  db.transaction(async (tx) => {
    await lockUserOutsideExam(tx, userId);
    const [row] = await tx
      .select({ entry: vaultEntries, question: questions })
      .from(vaultEntries)
      .innerJoin(questions, eq(questions.id, vaultEntries.questionId))
      .where(
        and(
          eq(vaultEntries.id, entryId),
          eq(vaultEntries.userId, userId),
          eq(questions.isActive, true),
        ),
      )
      .for("update", { of: vaultEntries });
    if (!row) throw new ApiError(404, "Not found");
    if (row.entry.correctStreak !== correctStreak) {
      throw new ApiError(409, "This retry was already recorded. Refresh to continue.");
    }
    requireSameVersion(row.question, version);

    const { masteryStreak } = await getAppSettings(tx);
    const isCorrect = selectedAnswer === row.question.correctAnswer;
    const streak = isCorrect ? correctStreak + 1 : 0;
    const mastered = streak >= masteryStreak;
    await tx
      .update(vaultEntries)
      .set({
        // A skipped question that is now answered wrongly counts as a wrong answer.
        reason: isCorrect ? row.entry.reason : "incorrect",
        correctStreak: streak,
        masteredAt: mastered ? (row.entry.masteredAt ?? sql`now()`) : null,
        lastRetriedAt: sql`now()`,
      })
      .where(eq(vaultEntries.id, entryId));
    return {
      isCorrect,
      correctAnswer: row.question.correctAnswer,
      explanation: row.question.explanation,
      correctStreak: streak,
      masteryStreak,
      mastered,
    };
  });
