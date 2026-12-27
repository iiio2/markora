import { and, asc, count, eq, gte, sql } from "drizzle-orm";
import type { z } from "zod";
import { practiceAnswers, questions, subjects, topics } from "@/db/schema";
import { remainingToday, startOfDhakaDay } from "@/lib/exam/timing";
import type { practiceAnswerSchema, practiceFilterSchema } from "@/lib/validation";
import { ApiError } from "./api";
import { type Database, db } from "./db";
import { requireSameVersion, toQuestionView, versionOf } from "./question-view";
import type { SessionUser } from "./session";
import { getAppSettings } from "./settings";
import { lockUserOutsideExam } from "./user-lock";
import { addToVault } from "./vault";

/** Practice questions left today. Null means unlimited. */
export const practiceLeft = async (user: SessionUser, tx: Database = db) => {
  if (user.plan === "pro") return null;
  const { freePracticePerDay } = await getAppSettings(tx);
  const [{ used }] = await tx
    .select({ used: count() })
    .from(practiceAnswers)
    .where(
      and(eq(practiceAnswers.userId, user.id), gte(practiceAnswers.createdAt, startOfDhakaDay())),
    );
  return remainingToday(freePracticePerDay, used);
};

/** Picks at random among the questions this user has practised least. */
export const getPracticeQuestion = async (
  user: SessionUser,
  { subjectId, topicId }: z.output<typeof practiceFilterSchema>,
) => {
  const remaining = await practiceLeft(user);
  if (remaining === 0) return { question: null, remaining };

  const [row] = await db
    .select({ question: questions, topic: topics.name, subject: subjects.name })
    .from(questions)
    .innerJoin(topics, eq(topics.id, questions.topicId))
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .leftJoin(
      practiceAnswers,
      and(eq(practiceAnswers.questionId, questions.id), eq(practiceAnswers.userId, user.id)),
    )
    .where(
      and(
        eq(questions.isActive, true),
        subjectId === undefined ? undefined : eq(subjects.id, subjectId),
        topicId === undefined ? undefined : eq(topics.id, topicId),
      ),
    )
    .groupBy(questions.id, topics.name, subjects.name)
    .orderBy(asc(count(practiceAnswers.id)), sql`random()`)
    .limit(1);
  if (!row) return { question: null, remaining };
  const { question, topic, subject } = row;
  return {
    question: {
      id: question.id,
      version: versionOf(question),
      subject,
      topic,
      ...toQuestionView(question),
    },
    remaining,
  };
};

export const answerPracticeQuestion = async (
  user: SessionUser,
  { questionId, version, selectedAnswer }: z.output<typeof practiceAnswerSchema>,
) =>
  db.transaction(async (tx) => {
    await lockUserOutsideExam(tx, user.id);
    const remaining = await practiceLeft(user, tx);
    if (remaining === 0) {
      throw new ApiError(403, "You have used today's free practice. It resets at midnight.", {
        code: "daily_limit",
      });
    }
    const [question] = await tx
      .select()
      .from(questions)
      .where(and(eq(questions.id, questionId), eq(questions.isActive, true)));
    if (!question) throw new ApiError(404, "Not found");
    requireSameVersion(question, version);

    const isCorrect = selectedAnswer === question.correctAnswer;
    await tx
      .insert(practiceAnswers)
      .values({ userId: user.id, questionId, selectedAnswer, isCorrect });
    if (!isCorrect) await addToVault(tx, user.id, { incorrect: [questionId], skipped: [] });
    return {
      isCorrect,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      remaining: remaining === null ? null : remaining - 1,
    };
  });

/** Subjects and topics that have active questions, for the practice filter. */
export const listSubjects = async () => {
  const rows = await db
    .select({
      subjectId: subjects.id,
      subject: subjects.name,
      topicId: topics.id,
      topic: topics.name,
      questionCount: count(),
    })
    .from(questions)
    .innerJoin(topics, eq(topics.id, questions.topicId))
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .where(eq(questions.isActive, true))
    .groupBy(subjects.id, topics.id)
    .orderBy(asc(subjects.id), asc(topics.name));

  type Topic = { id: number; name: string; questionCount: number };
  const result = new Map<number, { id: number; name: string; questionCount: number; topics: Topic[] }>();
  for (const { subjectId, subject, topicId, topic, questionCount } of rows) {
    const entry = result.get(subjectId) ?? { id: subjectId, name: subject, questionCount: 0, topics: [] };
    entry.questionCount += questionCount;
    entry.topics.push({ id: topicId, name: topic, questionCount });
    result.set(subjectId, entry);
  }
  return [...result.values()];
};
