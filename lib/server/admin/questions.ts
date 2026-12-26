import { and, count, desc, eq, ilike, type SQL } from "drizzle-orm";
import type { z } from "zod";
import { aiExplanations, questions, subjects, topics } from "@/db/schema";
import type {
  createQuestionSchema,
  questionFilterSchema,
  updateQuestionSchema,
} from "@/lib/admin-validation";
import { ApiError } from "../api";
import { db } from "../db";
import { explainConflicts } from "../db-errors";
import { containsPattern, offsetFor, PAGE_SIZE, toPage } from "./paging";

const NO_TOPIC = "This topic does not exist";

type Options = Record<"optionA" | "optionB" | "optionC" | "optionD", string>;

const requireDistinctOptions = ({ optionA, optionB, optionC, optionD }: Options) => {
  if (new Set([optionA, optionB, optionC, optionD]).size < 4) {
    throw new ApiError(400, "All four options must be different");
  }
};

const selectQuestions = (where: SQL | undefined) =>
  db
    .select({
      id: questions.id,
      source: questions.source,
      subjectId: subjects.id,
      subject: subjects.name,
      topicId: topics.id,
      topic: topics.name,
      question: questions.question,
      optionA: questions.optionA,
      optionB: questions.optionB,
      optionC: questions.optionC,
      optionD: questions.optionD,
      correctAnswer: questions.correctAnswer,
      explanation: questions.explanation,
      isActive: questions.isActive,
      updatedAt: questions.updatedAt,
    })
    .from(questions)
    .innerJoin(topics, eq(topics.id, questions.topicId))
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .where(where);

export const listQuestions = async (filter: z.output<typeof questionFilterSchema>) => {
  const { page, search, subjectId, topicId, source, isActive } = filter;
  const where = and(
    search ? ilike(questions.question, containsPattern(search)) : undefined,
    subjectId === undefined ? undefined : eq(topics.subjectId, subjectId),
    topicId === undefined ? undefined : eq(questions.topicId, topicId),
    source === undefined ? undefined : eq(questions.source, source),
    isActive === undefined ? undefined : eq(questions.isActive, isActive),
  );
  const [items, [{ total }]] = await Promise.all([
    selectQuestions(where).orderBy(desc(questions.id)).limit(PAGE_SIZE).offset(offsetFor(page)),
    db
      .select({ total: count() })
      .from(questions)
      .innerJoin(topics, eq(topics.id, questions.topicId))
      .where(where),
  ]);
  return toPage(items, total, page);
};

export const getQuestion = async (id: number) => {
  const [question] = await selectQuestions(eq(questions.id, id));
  if (!question) throw new ApiError(404, "Not found");
  return question;
};

export const createQuestion = async (input: z.output<typeof createQuestionSchema>) => {
  requireDistinctOptions(input);
  const [{ id }] = await explainConflicts(
    db.insert(questions).values({ ...input, source: "admin" }).returning({ id: questions.id }),
    { reference: NO_TOPIC },
  );
  return getQuestion(id);
};

/** Exams already started keep their own copy, so only new exams see the change. */
export const updateQuestion = async (
  id: number,
  changes: z.output<typeof updateQuestionSchema>,
) => {
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(questions).where(eq(questions.id, id)).for("update");
    if (!current) throw new ApiError(404, "Not found");
    requireDistinctOptions({ ...current, ...changes });
    await explainConflicts(tx.update(questions).set(changes).where(eq(questions.id, id)), {
      reference: NO_TOPIC,
    });
    // The cached AI explanations describe the old text.
    await tx.delete(aiExplanations).where(eq(aiExplanations.questionId, id));
  });
  return getQuestion(id);
};

/** Hides the question from new exams and practice. Past results still need the row. */
export const deactivateQuestion = async (id: number) => {
  const updated = await db
    .update(questions)
    .set({ isActive: false })
    .where(eq(questions.id, id))
    .returning({ id: questions.id });
  if (updated.length === 0) throw new ApiError(404, "Not found");
};
