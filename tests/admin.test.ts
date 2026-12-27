import { and, eq, inArray } from "drizzle-orm";
import type { NextApiHandler } from "next";
import { beforeAll, describe, expect, it } from "vitest";
import { aiExplanations, attempts, questions, users } from "@/db/schema";
import { seedContent } from "@/db/seed-database";
import { db } from "@/lib/server/db";
import attemptRoute from "@/pages/api/admin/attempts/[id]";
import attemptsRoute from "@/pages/api/admin/attempts";
import questionRoute from "@/pages/api/admin/questions/[id]";
import questionsRoute from "@/pages/api/admin/questions";
import settingsRoute from "@/pages/api/admin/settings";
import subjectRoute from "@/pages/api/admin/subjects/[id]";
import subjectsRoute from "@/pages/api/admin/subjects";
import subscriptionsRoute from "@/pages/api/admin/subscriptions";
import topicRoute from "@/pages/api/admin/topics/[id]";
import topicsRoute from "@/pages/api/admin/topics";
import usersRoute from "@/pages/api/admin/users";
import practiceRoute from "@/pages/api/practice";
import { callApi } from "./call-api";
import { expire, session, start, storedQuestions, versionOf } from "./exam-session";
import { signUp, signUpAdmin, signUpPro } from "./sign-up";

let admin: string | undefined;
beforeAll(async () => {
  await seedContent(db);
  admin = (await signUpAdmin()).cookie;
});

const send = (route: NextApiHandler, method: string, body?: unknown, id?: number | string) =>
  callApi(route, { method, body, cookie: admin, query: id === undefined ? {} : { id: String(id) } });
const list = (route: NextApiHandler, query: Record<string, string> = {}) =>
  callApi(route, { cookie: admin, query });

const draft = async () => {
  const [{ topicId }] = await db.select().from(questions).limit(1);
  return {
    topicId,
    question: "নতুন প্রশ্ন: জসীমউদ্\u200Cদীন কে?",
    optionA: "কবি",
    optionB: "বিজ্ঞানী",
    optionC: "খেলোয়াড়",
    optionD: "শিল্পী",
    correctAnswer: "A",
    explanation: "তিনি পল্লীকবি।",
  };
};

describe("admin access", () => {
  // Finds every admin route file, so a new route cannot be added without a role check.
  const modules = (import.meta as any).glob("../pages/api/admin/**/*.ts", { eager: true });
  const routes = Object.entries(modules as Record<string, { default: NextApiHandler }>);

  it("covers all the admin routes", () => {
    expect(routes).toHaveLength(11);
  });

  it.each(routes)("protects %s", async (_path, { default: route }) => {
    const { cookie } = await signUpPro();
    for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
      const anonymous = await callApi(route, { method, query: { id: "1" } });
      if (anonymous.status === 405) continue;
      expect(anonymous.status).toBe(401);
      expect((await callApi(route, { method, cookie, query: { id: "1" } })).status).toBe(403);
    }
  });
});

describe("questions", () => {
  it("creates, edits and deactivates a question", async () => {
    const input = await draft();
    const created = await send(questionsRoute, "POST", input);
    expect(created.status).toBe(201);
    expect(created.body.question).toMatchObject({ ...input, source: "admin", isActive: true });
    const { id } = created.body.question;

    const edited = await send(questionRoute, "PATCH", { correctAnswer: "D" }, id);
    expect(edited.body.question).toMatchObject({ ...input, correctAnswer: "D" });

    expect((await send(questionRoute, "DELETE", undefined, id)).status).toBe(200);
    expect((await send(questionRoute, "GET", undefined, id)).body.question.isActive).toBe(false);
    const { cookie } = await signUp();
    const answer = { questionId: id, version: await versionOf(id), selectedAnswer: "A" };
    expect((await callApi(practiceRoute, { method: "POST", cookie, body: answer })).status).toBe(404);

    const restored = await send(questionRoute, "PATCH", { isActive: true }, id);
    expect(restored.body.question.isActive).toBe(true);
    await send(questionRoute, "DELETE", undefined, id);
  });

  it("rejects invalid questions", async () => {
    const input = await draft();
    const create = async (changes: object) =>
      (await send(questionsRoute, "POST", { ...input, ...changes })).status;
    expect(await create({ optionB: input.optionA })).toBe(400);
    expect(await create({ correctAnswer: "E" })).toBe(400);
    expect(await create({ explanation: "  " })).toBe(400);
    expect(await create({ source: "official" })).toBe(400);
    expect(await create({ topicId: 99_999 })).toBe(409);
    const [{ id, optionB }] = await db.select().from(questions).limit(1);
    expect((await send(questionRoute, "PATCH", { optionA: optionB }, id)).status).toBe(400);
    expect((await send(questionRoute, "PATCH", {}, id)).status).toBe(400);
    expect((await send(questionRoute, "PATCH", { isActive: true }, 99_999)).status).toBe(404);
    expect((await send(questionRoute, "GET", undefined, "abc")).status).toBe(400);
  });

  it("clears cached AI explanations when a question is edited", async () => {
    const [{ id }] = await db.select().from(questions).limit(1);
    await db.insert(aiExplanations).values({
      questionId: id,
      language: "bn",
      contentHash: "old",
      content: "old",
      claimExpiresAt: new Date(),
    });
    await send(questionRoute, "PATCH", { explanation: "Updated" }, id);
    const cached = await db.select().from(aiExplanations).where(eq(aiExplanations.questionId, id));
    expect(cached).toEqual([]);
  });

  it("filters, searches and pages", async () => {
    const official = (await list(questionsRoute, { source: "official" })).body;
    expect(official).toMatchObject({ total: 50, page: 1, pageSize: 20 });
    expect(official.items).toHaveLength(20);
    const last = (await list(questionsRoute, { source: "official", page: "3" })).body;
    expect(last.items).toHaveLength(10);

    expect((await list(questionsRoute, { search: "capital of" })).body.total).toBe(0);
    expect((await list(questionsRoute, { search: "powerhouse" })).body.total).toBe(1);
    // Two questions really contain a percent sign. As a wildcard it would match them all.
    expect((await list(questionsRoute, { search: "%" })).body.total).toBe(2);
    expect((await list(questionsRoute, { isActive: "false" })).body.total).toBe(1);
    const { subjectId, topicId } = official.items[0];
    const query = { subjectId: String(subjectId), source: "sample" };
    expect((await list(questionsRoute, query)).body.total).toBe(5);
    const inTopic = (await list(questionsRoute, { topicId: String(topicId) })).body.items;
    expect(inTopic.every((row: any) => row.topicId === topicId)).toBe(true);
  });
});

describe("subjects and topics", () => {
  it("creates, renames and deletes empty ones", async () => {
    const { subject } = (await send(subjectsRoute, "POST", { name: "Law" })).body;
    const added = await send(topicsRoute, "POST", { subjectId: subject.id, name: "Literature" });
    expect(added.status).toBe(201);
    const { id: topicId } = added.body.topic;
    await send(topicRoute, "PATCH", { name: "Courts" }, topicId);
    await send(subjectRoute, "PATCH", { name: "Law & Justice" }, subject.id);

    const { subjects } = (await list(subjectsRoute)).body;
    expect(subjects.at(-1)).toEqual({
      id: subject.id,
      name: "Law & Justice",
      topics: [{ id: topicId, name: "Courts", questionCount: 0, activeCount: 0 }],
    });
    expect((await send(subjectRoute, "DELETE", undefined, subject.id)).status).toBe(409);
    expect((await send(topicRoute, "DELETE", undefined, topicId)).status).toBe(200);
    expect((await send(subjectRoute, "DELETE", undefined, subject.id)).status).toBe(200);
    expect((await send(subjectRoute, "DELETE", undefined, subject.id)).status).toBe(404);
  });

  it("refuses duplicates and deleting a topic with questions", async () => {
    const [first, second] = (await list(subjectsRoute)).body.subjects;
    expect((await send(subjectsRoute, "POST", { name: first.name })).status).toBe(409);
    const rename = await send(subjectRoute, "PATCH", { name: first.name }, second.id);
    expect(rename.status).toBe(409);
    const topic = { subjectId: first.id, name: first.topics[0].name };
    expect((await send(topicsRoute, "POST", topic)).status).toBe(409);
    expect((await send(topicsRoute, "POST", { ...topic, subjectId: 99_999 })).status).toBe(409);
    expect((await send(topicRoute, "DELETE", undefined, first.topics[0].id)).status).toBe(409);
  });
});

describe("settings", () => {
  it("applies to new exams but not to one already running", async () => {
    const running = await signUp();
    const { body: before } = await start(running.cookie);
    const original = (await list(settingsRoute)).body;

    const updated = await send(settingsRoute, "PATCH", {
      exams: {
        quick_commute: {
          questionCount: 20,
          durationMinutes: 12,
          marksCorrect: 2,
          marksIncorrect: -0.25,
        },
      },
      limits: { freeQuickRunsPerDay: 2 },
    });
    expect(updated.status).toBe(200);
    expect(updated.body.limits).toEqual({ ...original.limits, freeQuickRunsPerDay: 2 });
    expect(updated.body.exams[0]).toEqual(original.exams[0]);

    const { cookie } = await signUp();
    const { body } = await start(cookie);
    const fresh = (await session(cookie, body.id).read()).body;
    expect(fresh).toMatchObject({ totalMarks: 40, marksCorrect: 2, marksIncorrect: -0.25 });
    expect(fresh.questions).toHaveLength(20);
    expect(Date.parse(fresh.expiresAt) - Date.parse(fresh.startedAt)).toBe(12 * 60_000);
    await session(cookie, body.id).submit();
    expect((await start(cookie)).status).toBe(201);

    const old = (await session(running.cookie, before.id).read()).body;
    expect(old).toMatchObject({ totalMarks: 50, marksIncorrect: -0.5 });
    expect(old.questions).toHaveLength(50);
    const restored = await send(settingsRoute, "PATCH", {
      exams: { quick_commute: { ...original.exams[1], mode: undefined } },
      limits: original.limits,
    });
    expect(restored.body).toEqual(original);
  });

  it("rejects values that would break exams", async () => {
    const save = async (quick_commute: object) =>
      (await send(settingsRoute, "PATCH", { exams: { quick_commute } })).status;
    expect(await save({ questionCount: 0 })).toBe(400);
    expect(await save({ marksIncorrect: 0.5 })).toBe(400);
    expect(await save({ marksCorrect: 1.005 })).toBe(400);
    expect(await save({ passPercentage: 101 })).toBe(400);
    expect((await send(settingsRoute, "PATCH", { limits: { masteryStreak: 0 } })).status).toBe(400);
    expect((await send(settingsRoute, "PATCH", {})).status).toBe(200);
  });

  it("names the exact field that is wrong", async () => {
    const { body } = await send(settingsRoute, "PATCH", {
      exams: { full_mock: { durationMinutes: null, marksIncorrect: 1 } },
      limits: { masteryStreak: 0 },
    });
    expect(body.fields).toEqual({
      "exams.full_mock.durationMinutes": ["Enter a whole number from 1 to 600"],
      "exams.full_mock.marksIncorrect": ["Enter a number from 0 to 100"],
      "limits.masteryStreak": ["Enter a whole number from 1 to 20"],
    });
  });
});

describe("users, subscriptions and results", () => {
  it("lists users with their plan and finished exams, never password hashes", async () => {
    const pro = await signUpPro();
    const free = await signUp();
    const { body } = await start(pro.cookie);
    await session(pro.cookie, body.id).submit();

    const find = async (email: string) => (await list(usersRoute, { search: email })).body;
    const found = await find(pro.email.toUpperCase());
    expect(found.total).toBe(1);
    expect(found.items[0]).toMatchObject({ email: pro.email, plan: "pro", attemptCount: 1 });
    expect((await find(free.email)).items[0]).toMatchObject({ plan: "free", attemptCount: 0 });
    expect(JSON.stringify(found)).not.toMatch(/password/i);
  });

  it("filters subscriptions by whether they are active", async () => {
    const { email } = await signUpPro();
    const active = (await list(subscriptionsRoute, { isActive: "true" })).body;
    expect(active.items[0]).toMatchObject({ email, plan: "pro", isActive: true });
    expect((await list(subscriptionsRoute, { isActive: "false" })).body.total).toBe(0);
  });

  it("shows any user's result, including an exam whose tab was closed", async () => {
    const { cookie, user, email } = await signUp();
    const { body } = await start(cookie);
    expect((await send(attemptRoute, "GET", undefined, body.id)).status).toBe(409);
    const [first] = await storedQuestions(body.id);
    await session(cookie, body.id).save({ position: 1, selectedAnswer: first.correctAnswer });
    await expire(body.id);

    const results = (await list(attemptsRoute, { userId: user.id })).body;
    expect(results).toMatchObject({ total: 1, items: [{ id: body.id, email, score: 1 }] });
    const [stored] = await db.select().from(attempts).where(eq(attempts.id, body.id));
    expect(stored.status).toBe("submitted");
    const detail = await send(attemptRoute, "GET", undefined, body.id);
    expect(detail.body).toMatchObject({ userId: user.id, score: 1, correctCount: 1 });
    expect(detail.body.questions).toHaveLength(50);
    expect((await list(attemptsRoute, { mode: "full_mock" })).body.total).toBe(0);
  });

  it("leaves out no expired exam, however many are waiting to be scored", async () => {
    const waiting = 45;
    const owners = await db
      .insert(users)
      .values(
        Array.from({ length: waiting }, (_, i) => ({
          name: "Away",
          email: `away-${i}@example.com`,
          passwordHash: "x",
        })),
      )
      .returning({ id: users.id });
    const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
    await db.insert(attempts).values(
      owners.map(({ id }, i) => ({
        userId: id,
        mode: "full_mock" as const,
        questionCount: 100,
        durationMinutes: 60,
        marksCorrect: "1",
        marksIncorrect: "-0.5",
        passPercentage: "40",
        totalMarks: "100",
        startedAt: minutesAgo(200 - i),
        expiresAt: minutesAgo(140 - i),
      })),
    );
    const newest = owners.at(-1)!.id;
    expect((await list(attemptsRoute, { userId: newest })).body).toMatchObject({
      total: 1,
      unscored: 0,
    });
    // Only the exams that match the filter are scored.
    const ids = owners.map(({ id }) => id);
    const unscored = and(inArray(attempts.userId, ids), eq(attempts.status, "in_progress"));
    expect(await db.$count(attempts, unscored)).toBe(waiting - 1);
    expect((await list(attemptsRoute, { mode: "full_mock" })).body).toMatchObject({
      total: waiting,
      unscored: 0,
    });
  });
});
