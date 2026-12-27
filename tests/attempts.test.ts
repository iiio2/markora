import { count, eq, sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { attempts, examSettings, questions, vaultEntries } from "@/db/schema";
import { seedContent } from "@/db/seed-database";
import { db } from "@/lib/server/db";
import attemptsRoute from "@/pages/api/attempts";
import examsRoute from "@/pages/api/exams";
import practiceRoute from "@/pages/api/practice";
import vaultRoute from "@/pages/api/vault";
import { callApi } from "./call-api";
import { expire, session, start, storedQuestions, versionOf, wrongAnswer } from "./exam-session";
import { signUp, signUpPro } from "./sign-up";

beforeAll(async () => {
  await seedContent(db);
});

const attemptCount = async (userId: string) =>
  (await db.select({ value: count() }).from(attempts).where(eq(attempts.userId, userId)))[0].value;
const vaultCount = async (userId: string) =>
  (await db.select({ value: count() }).from(vaultEntries).where(eq(vaultEntries.userId, userId)))[0]
    .value;

/** Starts a Quick Commute Run for a new user. */
const begin = async (account = signUp()) => {
  const { cookie, user } = await account;
  const { body } = await start(cookie);
  return { cookie, user, id: body.id as string, ...session(cookie, body.id) };
};

describe("starting an exam", () => {
  it("gives a 50-question, 30-minute run timed by the server", async () => {
    const exam = await begin();
    const { body } = await exam.read();
    expect(body).toMatchObject({ mode: "quick_commute", status: "in_progress", totalMarks: 50 });
    expect(body.questions).toHaveLength(50);
    expect(Date.parse(body.expiresAt) - Date.parse(body.startedAt)).toBe(30 * 60_000);
    expect(Date.parse(body.serverTime)).toBeLessThan(Date.parse(body.expiresAt));
    const ids = (await storedQuestions(exam.id)).map((question) => question.questionId);
    expect(new Set(ids).size).toBe(50);
  });

  it("gives Pro users a 100-question Full Mock", async () => {
    const { cookie } = await signUpPro();
    const { status, body } = await start(cookie, "full_mock");
    expect(status).toBe(201);
    const state = (await session(cookie, body.id).read()).body;
    expect(state.questions).toHaveLength(100);
    expect(state.totalMarks).toBe(100);
  });

  it("refuses the Full Mock on the free plan, and anyone logged out", async () => {
    const { cookie } = await signUp();
    expect(await start(cookie, "full_mock")).toMatchObject({
      status: 403,
      body: { code: "pro_required" },
    });
    expect((await start()).status).toBe(401);
    expect((await start(cookie, "other")).status).toBe(400);
  });

  it("starts one attempt when the button is clicked several times", async () => {
    const { cookie, user } = await signUp();
    const clicks = await Promise.all([start(cookie), start(cookie), start(cookie)]);
    expect(new Set(clicks.map((click) => click.body.id)).size).toBe(1);
    expect(clicks.map((click) => click.status).toSorted()).toEqual([200, 200, 201]);
    expect(await attemptCount(user.id)).toBe(1);
  });

  it("allows one free run a day, resetting at midnight in Dhaka", async () => {
    const exam = await begin();
    await exam.submit();
    expect(await start(exam.cookie)).toMatchObject({ status: 403, body: { code: "daily_limit" } });

    await db
      .update(attempts)
      .set({ startedAt: sql`${attempts.startedAt} - interval '1 day'` })
      .where(eq(attempts.id, exam.id));
    expect((await start(exam.cookie)).status).toBe(201);
  });

  it("does not limit Pro users", async () => {
    const exam = await begin(signUpPro());
    await exam.submit();
    expect((await start(exam.cookie)).status).toBe(201);
  });

  it("uses the whole pool and reports the real total when questions run short", async () => {
    await db.update(questions).set({ isActive: false }).where(eq(questions.source, "sample"));
    const { cookie } = await signUpPro();
    const { body: overview } = await callApi(examsRoute, { cookie });
    const { body } = await start(cookie, "full_mock");
    const state = (await session(cookie, body.id).read()).body;
    await db.update(questions).set({ isActive: true });

    expect(state.questions).toHaveLength(50);
    expect(state.totalMarks).toBe(50);
    expect(overview.exams[0]).toMatchObject({
      mode: "full_mock",
      questionCount: 50,
      totalMarks: 50,
      durationMinutes: 60,
    });
  });
});

describe("during an exam", () => {
  it("never sends answers or explanations", async () => {
    const exam = await begin();
    const [first] = await storedQuestions(exam.id);
    await exam.save({ position: 1, selectedAnswer: first.correctAnswer });

    const { body } = await exam.read();
    expect(Object.keys(body.questions[0]).toSorted()).toEqual([
      "markedForReview",
      "options",
      "position",
      "question",
      "selectedAnswer",
      "subject",
    ]);
    const sent = JSON.stringify(body);
    for (const { explanation } of await storedQuestions(exam.id)) {
      expect(sent).not.toContain(JSON.stringify(explanation).slice(1, -1));
    }
  });

  it("closes every route that could reveal answers", async () => {
    const account = await signUpPro();
    const earlier = await begin(Promise.resolve(account));
    await earlier.submit();
    const exam = await begin(Promise.resolve(account));
    const { cookie } = account;

    const blocked = [
      await exam.result(),
      await earlier.result(),
      await callApi(practiceRoute, { cookie }),
      await callApi(practiceRoute, {
        cookie,
        method: "POST",
        body: { questionId: 1, version: await versionOf(1), selectedAnswer: "A" },
      }),
      await callApi(vaultRoute, { cookie }),
    ];
    for (const response of blocked) {
      expect(response).toMatchObject({ status: 409, body: { code: "exam_in_progress" } });
    }
    await exam.submit();
    expect((await earlier.result()).status).toBe(200);
  });

  it("restores answers and flags after a refresh without resetting the timer", async () => {
    const exam = await begin();
    const before = (await exam.read()).body;
    await exam.save({ position: 3, selectedAnswer: "C" });
    await exam.save({ position: 3, markedForReview: true });
    await exam.save({ position: 4, selectedAnswer: "A" });
    await exam.save({ position: 4, selectedAnswer: "D" });
    await exam.save({ position: 5, selectedAnswer: "B" });
    await exam.save({ position: 5, selectedAnswer: null });

    const after = (await exam.read()).body;
    expect(after.expiresAt).toBe(before.expiresAt);
    expect(after.questions[2]).toMatchObject({ selectedAnswer: "C", markedForReview: true });
    expect(after.questions[3]).toMatchObject({ selectedAnswer: "D", markedForReview: false });
    expect(after.questions[4].selectedAnswer).toBeNull();
  });

  it("rejects invalid saves", async () => {
    const exam = await begin();
    expect((await exam.save({ position: 1, selectedAnswer: "E" })).status).toBe(400);
    expect((await exam.save({ position: 1 })).status).toBe(400);
    expect((await exam.save({ position: 51, selectedAnswer: "A" })).status).toBe(404);
  });

  it("hides one user's attempt from another", async () => {
    const exam = await begin();
    const { cookie } = await signUp();
    const stranger = session(cookie, exam.id);
    expect((await stranger.read()).status).toBe(404);
    expect((await stranger.save({ position: 1, selectedAnswer: "A" })).status).toBe(404);
    expect((await stranger.submit()).status).toBe(404);
    expect((await stranger.result()).status).toBe(404);
    expect((await exam.read()).body).toMatchObject({ status: "in_progress" });
    expect((await session(cookie, "not-an-id").read()).status).toBe(404);
  });
});

describe("finishing an exam", () => {
  it("scores the saved answers and fills the vault", async () => {
    const exam = await begin();
    const stored = await storedQuestions(exam.id);
    // 30 correct, 11 wrong, 9 skipped.
    for (const { position, correctAnswer } of stored.slice(0, 41)) {
      const selectedAnswer = position <= 30 ? correctAnswer : wrongAnswer(correctAnswer);
      await exam.save({ position, selectedAnswer });
    }
    await exam.submit();

    const { body } = await exam.result();
    expect(body).toMatchObject({
      score: 24.5,
      totalMarks: 50,
      percentage: 49,
      passed: true,
      correctCount: 30,
      incorrectCount: 11,
      unansweredCount: 9,
    });
    expect(body.subjects).toHaveLength(10);
    const sum = body.subjects.reduce((total: number, row: any) => total + row.score, 0);
    expect(sum).toBe(24.5);
    expect(body.questions[30]).toMatchObject({
      outcome: "incorrect",
      correctAnswer: stored[30].correctAnswer,
      explanation: stored[30].explanation,
    });
    expect(await vaultCount(exam.user.id)).toBe(20);
  });

  it("stores a negative score as it is", async () => {
    const exam = await begin();
    for (const { position, correctAnswer } of (await storedQuestions(exam.id)).slice(0, 3)) {
      await exam.save({ position, selectedAnswer: wrongAnswer(correctAnswer) });
    }
    await exam.submit();
    expect((await exam.result()).body).toMatchObject({ score: -1.5, percentage: -3, passed: false });
  });

  it("gives one result when submitted several times", async () => {
    const exam = await begin();
    const responses = await Promise.all([exam.submit(), exam.submit(), exam.submit()]);
    expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
    const first = (await exam.result()).body;
    await exam.submit();
    expect((await exam.result()).body).toEqual(first);
    expect(await vaultCount(exam.user.id)).toBe(50);
    expect(await attemptCount(exam.user.id)).toBe(1);
  });

  it("rejects saves after submission", async () => {
    const exam = await begin();
    await exam.submit();
    expect(await exam.save({ position: 1, selectedAnswer: "A" })).toMatchObject({
      status: 409,
      body: { code: "exam_ended" },
    });
    expect((await storedQuestions(exam.id))[0].selectedAnswer).toBeNull();
  });

  it("rejects a late save and scores only what was saved in time", async () => {
    const exam = await begin();
    const [first, second] = await storedQuestions(exam.id);
    await exam.save({ position: 1, selectedAnswer: first.correctAnswer });
    await expire(exam.id);
    const late = await exam.save({ position: 2, selectedAnswer: second.correctAnswer });
    expect(late).toMatchObject({ status: 409, body: { code: "exam_ended" } });
    expect((await exam.result()).body).toMatchObject({ score: 1, correctCount: 1 });
  });

  it.each(["read", "result", "submit"] as const)(
    "scores an exam whose tab was closed on the next %s",
    async (action) => {
      const exam = await begin();
      await expire(exam.id);
      expect((await exam[action]()).status).toBe(200);
      const [attempt] = await db.select().from(attempts).where(eq(attempts.id, exam.id));
      expect(attempt).toMatchObject({ status: "submitted", unansweredCount: 50, score: "0.00" });
      expect(attempt.submittedAt).toEqual(attempt.expiresAt);
    },
  );

  it("scores a closed-tab exam when the history is opened", async () => {
    const exam = await begin();
    await expire(exam.id);
    const { body } = await callApi(attemptsRoute, { cookie: exam.cookie });
    expect(body.active).toBeNull();
    expect(body.attempts).toMatchObject([{ id: exam.id, score: 0 }]);
  });

  it("keeps past results when an admin edits questions or rules", async () => {
    const exam = await begin();
    const [first] = await storedQuestions(exam.id);
    await exam.save({ position: 1, selectedAnswer: first.correctAnswer });
    const isQuick = eq(examSettings.mode, "quick_commute");
    const isFirst = eq(questions.id, first.questionId);

    await db.update(examSettings).set({ marksCorrect: "2", durationMinutes: 5 }).where(isQuick);
    await db
      .update(questions)
      .set({ correctAnswer: wrongAnswer(first.correctAnswer), question: "Edited", isActive: false })
      .where(isFirst);
    await exam.submit();
    const { body } = await exam.result();
    await db.update(examSettings).set({ marksCorrect: "1", durationMinutes: 30 }).where(isQuick);
    await db
      .update(questions)
      .set({ correctAnswer: first.correctAnswer, question: first.question, isActive: true })
      .where(isFirst);

    expect(body).toMatchObject({ score: 1, totalMarks: 50, correctCount: 1 });
    expect(body.questions[0].question).toBe(first.question);
  });
});

describe("exam overview", () => {
  it("shows what a free user can start and the exam in progress", async () => {
    const exam = await begin();
    const { body } = await callApi(examsRoute, { cookie: exam.cookie });
    expect(body.active).toMatchObject({ id: exam.id, mode: "quick_commute" });
    expect(body.exams).toMatchObject([
      { mode: "full_mock", needsPro: true, questionCount: 100, durationMinutes: 60 },
      { mode: "quick_commute", needsPro: false, runsLeftToday: 0, marksIncorrect: -0.5 },
    ]);
  });
});
