import { readFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "csv-parse/sync";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/password";
import { emailSchema } from "@/lib/validation";
import { appSettings, examSettings, questions, subjects, topics, users } from "./schema";

const FILES = {
  official: "MARKORA_BCS_50_MCQ_Dataset.csv",
  sample: "sample_questions.csv",
} as const;

type SeedSource = keyof typeof FILES;

const requiredText = z.string().min(1);
const rowSchema = z.object({
  id: z.coerce.number().int().positive(),
  subject: requiredText,
  topic: requiredText,
  question: requiredText,
  option_a: requiredText,
  option_b: requiredText,
  option_c: requiredText,
  option_d: requiredText,
  correct_answer: z.enum(["A", "B", "C", "D"]),
  explanation: requiredText,
});

/** Text is kept exactly as written: Bangla relies on invisible joiner characters. */
export const readQuestionFile = async (source: SeedSource) => {
  const csv = await readFile(path.join(process.cwd(), "db", FILES[source]), "utf8");
  return z.array(rowSchema).parse(parse(csv, { bom: true, columns: true, skip_empty_lines: true }));
};

const seedSettings = async (db: Database) => {
  await db
    .insert(examSettings)
    .values([
      {
        mode: "full_mock",
        questionCount: 100,
        durationMinutes: 60,
        marksCorrect: "1",
        marksIncorrect: "-0.5",
        passPercentage: "40",
      },
      {
        mode: "quick_commute",
        questionCount: 50,
        durationMinutes: 30,
        marksCorrect: "1",
        marksIncorrect: "-0.5",
        passPercentage: "40",
      },
    ])
    .onConflictDoNothing();
  await db.insert(appSettings).values({ id: 1 }).onConflictDoNothing();
};

const topicKey = (subject: string, topic: string) => JSON.stringify([subject, topic]);

/** Creates any missing subjects and topics in bulk, and returns topic ids by `topicKey`. */
const ensureTopics = async (db: Database, rows: { subject: string; topic: string }[]) => {
  const subjectNames = [...new Set(rows.map((row) => row.subject))];
  await db
    .insert(subjects)
    .values(subjectNames.map((name) => ({ name })))
    .onConflictDoNothing();
  const subjectRows = await db.select().from(subjects).where(inArray(subjects.name, subjectNames));
  const subjectIds = new Map(subjectRows.map((subject) => [subject.name, subject.id]));

  const uniqueTopics = new Map(rows.map((row) => [topicKey(row.subject, row.topic), row]));
  await db
    .insert(topics)
    .values(
      [...uniqueTopics.values()].map(({ subject, topic }) => ({
        subjectId: subjectIds.get(subject)!,
        name: topic,
      })),
    )
    .onConflictDoNothing();
  const topicRows = await db
    .select({ id: topics.id, topic: topics.name, subject: subjects.name })
    .from(topics)
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .where(inArray(subjects.name, subjectNames));
  return new Map(topicRows.map((row) => [topicKey(row.subject, row.topic), row.id]));
};

/**
 * Adds only questions that were never seeded. Subjects and topics are created just for those,
 * so a second run cannot undo an admin's edits or bring back a renamed subject.
 */
const seedQuestions = async (db: Database, source: SeedSource) => {
  const rows = await readQuestionFile(source);
  const existing = await db
    .select({ sourceId: questions.sourceId })
    .from(questions)
    .where(
      and(
        eq(questions.source, source),
        inArray(
          questions.sourceId,
          rows.map((row) => row.id),
        ),
      ),
    );
  const seeded = new Set(existing.map((row) => row.sourceId));
  const missing = rows.filter((row) => !seeded.has(row.id));
  if (missing.length === 0) return 0;

  const topicIds = await ensureTopics(db, missing);
  await db.insert(questions).values(
    missing.map((row) => ({
      topicId: topicIds.get(topicKey(row.subject, row.topic))!,
      source,
      sourceId: row.id,
      question: row.question,
      optionA: row.option_a,
      optionB: row.option_b,
      optionC: row.option_c,
      optionD: row.option_d,
      correctAnswer: row.correct_answer,
      explanation: row.explanation,
    })),
  );
  return missing.length;
};

export const seedContent = (db: Database) =>
  db.transaction(async (tx) => {
    await seedSettings(tx);
    return {
      official: await seedQuestions(tx, "official"),
      sample: await seedQuestions(tx, "sample"),
    };
  });

/**
 * Creates the first admin. An existing account is never changed, because promoting it could
 * hand admin rights to a stranger who registered that address first.
 */
export const seedAdmin = async (db: Database, credentials: { email: string; password: string }) => {
  const email = emailSchema.parse(credentials.email);
  const password = z
    .string()
    .min(12, "ADMIN_PASSWORD needs at least 12 characters")
    .parse(credentials.password);

  const [created] = await db
    .insert(users)
    .values({ name: "Admin", email, passwordHash: await hashPassword(password), role: "admin" })
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (created) return "created" as const;

  const [existing] = await db.select({ role: users.role }).from(users).where(eq(users.email, email));
  return existing.role === "admin" ? ("exists" as const) : ("not_admin" as const);
};
