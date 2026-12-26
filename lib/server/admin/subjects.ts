import { asc, count, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import { questions, subjects, topics } from "@/db/schema";
import type { createTopicSchema, nameInputSchema } from "@/lib/admin-validation";
import { ApiError } from "../api";
import { db } from "../db";
import { explainConflicts } from "../db-errors";

const DUPLICATE_SUBJECT = "A subject with this name already exists";
const DUPLICATE_TOPIC = "This subject already has a topic with this name";

const requireRow = <T>([row]: T[]) => {
  if (!row) throw new ApiError(404, "Not found");
  return row;
};

/** Includes empty subjects and topics, unlike the list users see. */
export const listSubjectsForAdmin = async () => {
  const [subjectRows, topicRows] = await Promise.all([
    db.select({ id: subjects.id, name: subjects.name }).from(subjects).orderBy(asc(subjects.id)),
    db
      .select({
        id: topics.id,
        subjectId: topics.subjectId,
        name: topics.name,
        questionCount: count(questions.id),
        activeCount: sql<number>`count(${questions.id}) filter (where ${questions.isActive})`.mapWith(
          Number,
        ),
      })
      .from(topics)
      .leftJoin(questions, eq(questions.topicId, topics.id))
      .groupBy(topics.id)
      .orderBy(asc(topics.name)),
  ]);
  return subjectRows.map((subject) => ({
    ...subject,
    topics: topicRows
      .filter((topic) => topic.subjectId === subject.id)
      .map(({ id, name, questionCount, activeCount }) => ({ id, name, questionCount, activeCount })),
  }));
};

const subjectColumns = { id: subjects.id, name: subjects.name };
const topicColumns = { id: topics.id, subjectId: topics.subjectId, name: topics.name };

export const createSubject = async (input: z.output<typeof nameInputSchema>) =>
  requireRow(
    await explainConflicts(db.insert(subjects).values(input).returning(subjectColumns), {
      duplicate: DUPLICATE_SUBJECT,
    }),
  );

export const renameSubject = async (id: number, { name }: z.output<typeof nameInputSchema>) =>
  requireRow(
    await explainConflicts(
      db.update(subjects).set({ name }).where(eq(subjects.id, id)).returning(subjectColumns),
      { duplicate: DUPLICATE_SUBJECT },
    ),
  );

export const deleteSubject = async (id: number) => {
  requireRow(
    await explainConflicts(
      db.delete(subjects).where(eq(subjects.id, id)).returning(subjectColumns),
      { reference: "Delete this subject's topics first" },
    ),
  );
};

export const createTopic = async (input: z.output<typeof createTopicSchema>) =>
  requireRow(
    await explainConflicts(db.insert(topics).values(input).returning(topicColumns), {
      duplicate: DUPLICATE_TOPIC,
      reference: "This subject does not exist",
    }),
  );

export const renameTopic = async (id: number, { name }: z.output<typeof nameInputSchema>) =>
  requireRow(
    await explainConflicts(
      db.update(topics).set({ name }).where(eq(topics.id, id)).returning(topicColumns),
      { duplicate: DUPLICATE_TOPIC },
    ),
  );

export const deleteTopic = async (id: number) => {
  requireRow(
    await explainConflicts(db.delete(topics).where(eq(topics.id, id)).returning(topicColumns), {
      reference: "This topic still has questions, including deleted ones that past results use",
    }),
  );
};
