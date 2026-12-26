import { readFile } from "node:fs/promises";
import { and, count, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { appSettings, examSettings, questions, subjects, topics, users } from "@/db/schema";
import { readQuestionFile, seedAdmin, seedContent } from "@/db/seed-database";
import { db } from "@/lib/server/db";

const total = async (table: typeof questions | typeof subjects | typeof topics) =>
  (await db.select({ value: count() }).from(table))[0].value;

describe("seeding content", () => {
  let first: Awaited<ReturnType<typeof seedContent>>;
  beforeAll(async () => {
    first = await seedContent(db);
  });

  it("adds 50 official and 50 sample questions, 10 per subject", async () => {
    expect(first).toEqual({ official: 50, sample: 50 });
    const perSubject = await db
      .select({ name: subjects.name, value: count() })
      .from(questions)
      .innerJoin(topics, eq(topics.id, questions.topicId))
      .innerJoin(subjects, eq(subjects.id, topics.subjectId))
      .groupBy(subjects.name);
    expect(perSubject).toHaveLength(10);
    expect(perSubject.every((row) => row.value === 10)).toBe(true);
  });

  it("stores the official text unchanged, including invisible joiners", async () => {
    const stored = await db.select().from(questions).where(eq(questions.source, "official"));
    const raw = await readFile("db/MARKORA_BCS_50_MCQ_Dataset.csv", "utf8");
    for (const row of await readQuestionFile("official")) {
      expect(stored.find((question) => question.sourceId === row.id)).toMatchObject({
        question: row.question,
        optionA: row.option_a,
        optionB: row.option_b,
        optionC: row.option_c,
        optionD: row.option_d,
        correctAnswer: row.correct_answer,
        explanation: row.explanation,
      });
    }
    const joiners = (text: string) => text.split("\u200C").length - 1;
    const storedText = stored
      .map((q) => [q.question, q.optionA, q.optionB, q.optionC, q.optionD, q.explanation].join())
      .join();
    expect(joiners(raw)).toBeGreaterThan(0);
    expect(joiners(storedText)).toBe(joiners(raw));
  });

  it("keeps same-named topics separate per subject", async () => {
    const literature = await db.select().from(topics).where(eq(topics.name, "Literature"));
    expect(literature).toHaveLength(2);
  });

  it("does not repeat a question", async () => {
    const rows = await db.select({ question: questions.question }).from(questions);
    expect(new Set(rows.map((row) => row.question)).size).toBe(100);
  });

  it("is safe to run again and keeps admin edits", async () => {
    const isFirst = and(eq(questions.source, "official"), eq(questions.sourceId, 1));
    await db.update(questions).set({ question: "Edited", isActive: false }).where(isFirst);
    await db.update(subjects).set({ name: "ICT" }).where(eq(subjects.name, "Computer & ICT"));
    await db.update(appSettings).set({ freePracticePerDay: 25 });
    await db
      .update(examSettings)
      .set({ durationMinutes: 45 })
      .where(eq(examSettings.mode, "full_mock"));
    const topicsBefore = await total(topics);

    expect(await seedContent(db)).toEqual({ official: 0, sample: 0 });

    expect(await total(questions)).toBe(100);
    expect(await total(subjects)).toBe(10);
    expect(await total(topics)).toBe(topicsBefore);
    expect((await db.select().from(questions).where(isFirst))[0]).toMatchObject({
      question: "Edited",
      isActive: false,
    });
    expect((await db.select().from(appSettings))[0].freePracticePerDay).toBe(25);
    const [fullMock] = await db
      .select()
      .from(examSettings)
      .where(eq(examSettings.mode, "full_mock"));
    expect(fullMock).toMatchObject({ durationMinutes: 45, marksIncorrect: "-0.50" });
  });
});

describe("seeding the admin", () => {
  const credentials = { email: "Boss@Example.com", password: "a-long-password" };

  it("creates one admin and leaves it alone on later runs", async () => {
    expect(await seedAdmin(db, credentials)).toBe("created");
    const [before] = await db.select().from(users).where(eq(users.email, "boss@example.com"));
    expect(before.role).toBe("admin");
    expect(before.passwordHash).not.toContain(credentials.password);

    expect(await seedAdmin(db, { ...credentials, password: "another-password" })).toBe("exists");
    const [after] = await db.select().from(users).where(eq(users.email, "boss@example.com"));
    expect(after.passwordHash).toBe(before.passwordHash);
  });

  it("never promotes an existing normal account", async () => {
    const email = "early@example.com";
    await db.insert(users).values({ name: "Early", email, passwordHash: "x" });
    expect(await seedAdmin(db, { ...credentials, email })).toBe("not_admin");
    expect((await db.select().from(users).where(eq(users.email, email)))[0].role).toBe("user");
  });

  it("rejects a short password", async () => {
    await expect(seedAdmin(db, { email: "x@example.com", password: "short" })).rejects.toThrow();
  });
});
