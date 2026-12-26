import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { attemptQuestions, attempts } from "@/db/schema";
import { rankTopics, weakTopics } from "@/lib/exam/weakness";
import type { Language } from "@/lib/language";
import { ApiError } from "../api";
import { getActiveAttempt } from "../attempts";
import { db } from "../db";
import { askAi } from "./index";

/** Recent exams only, so the plan follows the user's current level. */
const RECENT_EXAMS = 10;
const TOPICS_SHOWN = 5;

const countWhere = (condition: ReturnType<typeof isNull>) =>
  sql<number>`count(*) filter (where ${condition})`.mapWith(Number);

export const createStudyPlan = async (userId: string, language: Language) => {
  // Scores an exam whose time ran out, so the plan includes it.
  await getActiveAttempt(userId);
  const recent = await db
    .select({ id: attempts.id })
    .from(attempts)
    .where(and(eq(attempts.userId, userId), eq(attempts.status, "submitted")))
    .orderBy(desc(attempts.submittedAt))
    .limit(RECENT_EXAMS);
  if (recent.length === 0) throw new ApiError(409, "Finish an exam first to get a study plan");

  const { selectedAnswer, correctAnswer, subjectName, topicName } = attemptQuestions;
  const stats = await db
    .select({
      subject: subjectName,
      topic: topicName,
      correct: countWhere(eq(selectedAnswer, correctAnswer)),
      incorrect: countWhere(sql`${selectedAnswer} <> ${correctAnswer}`),
      unanswered: countWhere(isNull(selectedAnswer)),
    })
    .from(attemptQuestions)
    .where(
      inArray(
        attemptQuestions.attemptId,
        recent.map((attempt) => attempt.id),
      ),
    )
    .groupBy(subjectName, topicName)
    .orderBy(subjectName, topicName);

  const topics = rankTopics(stats);
  const { reply, source } = await askAi((provider) =>
    provider.planStudy({ language, examCount: recent.length, topics }),
  );
  return {
    language,
    source,
    examCount: recent.length,
    weakTopics: weakTopics(topics).slice(0, TOPICS_SHOWN),
    ...reply,
  };
};
