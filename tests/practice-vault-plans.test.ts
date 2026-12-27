import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { practiceAnswers, questions, subscriptions, users, vaultEntries } from "@/db/schema";
import { seedContent } from "@/db/seed-database";
import type { OptionKey } from "@/lib/exam/scoring";
import { db } from "@/lib/server/db";
import { answerPracticeQuestion } from "@/lib/server/practice";
import { retryVaultEntry } from "@/lib/server/vault";
import checkoutRoute from "@/pages/api/checkout";
import me from "@/pages/api/me";
import plansRoute from "@/pages/api/plans";
import practiceRoute from "@/pages/api/practice";
import subjectsRoute from "@/pages/api/subjects";
import vaultRoute from "@/pages/api/vault";
import retryRoute from "@/pages/api/vault/[id]/retry";
import { callApi } from "./call-api";
import { session, start, storedQuestions, versionOf, wrongAnswer } from "./exam-session";
import { signUp, signUpPro } from "./sign-up";

beforeAll(async () => {
  await seedContent(db);
});

const nextQuestion = (cookie?: string, query = {}) => callApi(practiceRoute, { cookie, query });
const practise = async (
  cookie: string | undefined,
  questionId: number,
  selectedAnswer: OptionKey,
  version?: string,
) => {
  const body = { questionId, version: version ?? (await versionOf(questionId)), selectedAnswer };
  return callApi(practiceRoute, { method: "POST", cookie, body });
};
/** An admin edit that makes a different option the correct one. */
const changeAnswer = async (questionId: number) => {
  const correctAnswer = wrongAnswer(await correctAnswerOf(questionId));
  await db.update(questions).set({ correctAnswer }).where(eq(questions.id, questionId));
};
const correctAnswerOf = async (id: number) =>
  (await db.select().from(questions).where(eq(questions.id, id)))[0].correctAnswer;

describe("practice", () => {
  it("shows the question without its answer, then explains it", async () => {
    const { cookie } = await signUp();
    const { body } = await nextQuestion(cookie);
    expect(body.remaining).toBe(10);
    expect(Object.keys(body.question).toSorted()).toEqual([
      "id",
      "options",
      "question",
      "subject",
      "topic",
      "version",
    ]);
    const correct = await correctAnswerOf(body.question.id);
    const answered = await practise(cookie, body.question.id, correct);
    expect(answered.body).toMatchObject({ isCorrect: true, correctAnswer: correct, remaining: 9 });
    expect(answered.body.explanation).toBeTruthy();
  });

  it("does not grade a question that was edited after it was shown", async () => {
    const { cookie } = await signUp();
    const { question } = (await nextQuestion(cookie)).body;
    const seen = await correctAnswerOf(question.id);
    await changeAnswer(question.id);
    expect(await practise(cookie, question.id, seen, question.version)).toMatchObject({
      status: 409,
      body: { code: "question_changed" },
    });
    expect((await callApi(vaultRoute, { cookie })).body.entries).toEqual([]);
    expect((await nextQuestion(cookie)).body.remaining).toBe(10);
  });

  it("reveals nothing if an exam starts just after the route's own check", async () => {
    const { cookie, user } = await signUp();
    const version = await versionOf(1);
    await start(cookie);
    await expect(
      answerPracticeQuestion(
        { ...user, plan: "free", proExpiresAt: null },
        { questionId: 1, version, selectedAnswer: "A" },
      ),
    ).rejects.toMatchObject({ status: 409, details: { code: "exam_in_progress" } });
  });

  it("stops free users at 10 a day, even with parallel requests", async () => {
    const { cookie, user } = await signUp();
    const responses = await Promise.all(
      Array.from({ length: 13 }, (_, i) => practise(cookie, i + 1, "A")),
    );
    expect(responses.filter((response) => response.status === 200)).toHaveLength(10);
    const refused = responses.filter((response) => response.status === 403);
    expect(refused.every((response) => response.body.code === "daily_limit")).toBe(true);
    const mine = eq(practiceAnswers.userId, user.id);
    expect(await db.select().from(practiceAnswers).where(mine)).toHaveLength(10);
    expect((await nextQuestion(cookie)).body).toEqual({ question: null, remaining: 0 });

    await db
      .update(practiceAnswers)
      .set({ createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) })
      .where(mine);
    expect((await nextQuestion(cookie)).body.remaining).toBe(10);
  });

  it("does not limit Pro users and shows new questions first", async () => {
    const { cookie } = await signUpPro();
    const subject = (await callApi(subjectsRoute, { cookie })).body.subjects[0];
    const seen = new Set<number>();
    for (let i = 0; i < 10; i += 1) {
      const { body } = await nextQuestion(cookie, { subjectId: String(subject.id) });
      expect(body).toMatchObject({ remaining: null, question: { subject: subject.name } });
      seen.add(body.question.id);
      await practise(cookie, body.question.id, "A");
    }
    expect(seen.size).toBe(10);
  });

  it("lists subjects with their own topics", async () => {
    const { cookie } = await signUp();
    const { subjects } = (await callApi(subjectsRoute, { cookie })).body;
    expect(subjects).toHaveLength(10);
    expect(subjects.every((subject: any) => subject.questionCount === 10)).toBe(true);
    expect((await nextQuestion(cookie, { subjectId: "abc" })).status).toBe(400);
    expect((await nextQuestion()).status).toBe(401);
  });
});

describe("vault", () => {
  /** A Pro user with one practice mistake in the vault. */
  const withMistake = async (questionId = 1) => {
    const account = await signUpPro();
    const correct = await correctAnswerOf(questionId);
    await practise(account.cookie, questionId, wrongAnswer(correct));
    const list = (status = "learning") =>
      callApi(vaultRoute, { cookie: account.cookie, query: { status } });
    const { id: entryId, version } = (await list()).body.entries[0];
    const retry = (selectedAnswer: OptionKey, correctStreak: number, cookie = account.cookie) =>
      callApi(retryRoute, {
        method: "POST",
        cookie,
        query: { id: entryId },
        body: { version, selectedAnswer, correctStreak },
      });
    return { ...account, correct, list, retry, entryId, version };
  };

  it("masters a question after two correct retries in a row", async () => {
    const { correct, list, retry } = await withMistake();
    expect((await retry(correct, 0)).body).toMatchObject({ correctStreak: 1, mastered: false });
    expect((await retry(wrongAnswer(correct), 1)).body).toMatchObject({
      isCorrect: false,
      correctStreak: 0,
    });
    await retry(correct, 0);
    expect((await retry(correct, 1)).body).toMatchObject({ correctStreak: 2, mastered: true });
    expect((await list()).body.entries).toEqual([]);
    expect((await list("mastered")).body.entries).toHaveLength(1);
  });

  it("does not grade a question that was edited after it was shown", async () => {
    const { correct, retry, list } = await withMistake(2);
    await retry(correct, 0);
    await changeAnswer(2);
    expect(await retry(correct, 1)).toMatchObject({
      status: 409,
      body: { code: "question_changed" },
    });
    expect((await list()).body.entries).toMatchObject([{ correctStreak: 1 }]);
  });

  it("reveals nothing if an exam starts just after the route's own check", async () => {
    const { cookie, user, entryId, version } = await withMistake();
    await start(cookie);
    await expect(
      retryVaultEntry(user.id, entryId, { version, selectedAnswer: "A", correctStreak: 0 }),
    ).rejects.toMatchObject({ status: 409, details: { code: "exam_in_progress" } });
  });

  it("counts a double tap once", async () => {
    const { correct, retry, list } = await withMistake();
    const taps = await Promise.all([retry(correct, 0), retry(correct, 0)]);
    expect(taps.map((tap) => tap.status).toSorted()).toEqual([200, 409]);
    expect((await list()).body.entries).toMatchObject([{ correctStreak: 1 }]);
  });

  it("restarts a mastered question that is answered wrongly again", async () => {
    const { cookie, correct, retry, list } = await withMistake();
    await retry(correct, 0);
    await retry(correct, 1);
    await practise(cookie, 1, wrongAnswer(correct));
    expect((await list()).body.entries).toMatchObject([{ correctStreak: 0, masteredAt: null }]);
  });

  it("keeps one entry per question, and skipping does not undo mastery", async () => {
    const { cookie, user, correct, retry } = await withMistake();
    await retry(correct, 0);
    await retry(correct, 1);
    const { body } = await start(cookie, "full_mock");
    await session(cookie, body.id).submit();
    const mine = eq(vaultEntries.userId, user.id);
    const entries = await db.select().from(vaultEntries).where(mine);
    expect(entries).toHaveLength(100);
    const [first] = await db
      .select()
      .from(vaultEntries)
      .where(and(mine, eq(vaultEntries.questionId, 1)));
    expect(first).toMatchObject({ reason: "incorrect", correctStreak: 2 });
    expect(first.masteredAt).not.toBeNull();
  });

  it("lets free users look but not retry, and hides other users' entries", async () => {
    const owner = await withMistake();
    const { cookie } = await signUp();
    expect((await callApi(vaultRoute, { cookie })).body.entries).toEqual([]);
    expect(await owner.retry("A", 0, cookie)).toMatchObject({
      status: 403,
      body: { code: "pro_required" },
    });
    const otherPro = await signUpPro();
    expect((await owner.retry("A", 0, otherPro.cookie)).status).toBe(404);
  });
});

describe("checkout", () => {
  const checkOut = (cookie?: string, body: unknown = { plan: "pro" }) =>
    callApi(checkoutRoute, { method: "POST", cookie, body });

  it("unlocks Pro for 30 days at once and says it is simulated", async () => {
    const { cookie } = await signUp();
    expect((await start(cookie, "full_mock")).status).toBe(403);
    const { status, body } = await checkOut(cookie);
    expect(status).toBe(201);
    expect(body).toMatchObject({ simulated: true, plan: "pro" });
    expect(Date.parse(body.expiresAt) - Date.parse(body.startsAt)).toBe(30 * 24 * 60 * 60 * 1000);
    expect((await callApi(me, { cookie })).body.user).toMatchObject({
      plan: "pro",
      proExpiresAt: body.expiresAt,
    });
    expect((await start(cookie, "full_mock")).status).toBe(201);
  });

  it("creates one subscription for a double click, and allows renewal after expiry", async () => {
    const { cookie, user } = await signUp();
    const clicks = await Promise.all([checkOut(cookie), checkOut(cookie)]);
    expect(clicks[0].body.expiresAt).toBe(clicks[1].body.expiresAt);
    const mine = eq(subscriptions.userId, user.id);
    expect(await db.select().from(subscriptions).where(mine)).toHaveLength(1);

    const past = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    await db.update(subscriptions).set({ startsAt: past(31), expiresAt: past(1) }).where(mine);
    expect((await start(cookie, "full_mock")).status).toBe(403);
    expect((await checkOut(cookie)).status).toBe(201);
  });

  it("adds nothing when a parallel checkout finished a moment later than this one began", async () => {
    const { cookie, user } = await signUp();
    await db.insert(subscriptions).values({
      userId: user.id,
      startsAt: new Date(Date.now() + 1000),
      expiresAt: new Date(Date.now() + 60_000),
    });
    expect((await checkOut(cookie)).body.alreadyActive).toBe(true);
  });

  it("ignores attempts to set the price, dates or user", async () => {
    const { cookie } = await signUp();
    expect((await checkOut(cookie, { plan: "pro", durationDays: 999 })).status).toBe(400);
    expect((await checkOut(cookie, { plan: "gold" })).status).toBe(400);
    expect((await checkOut()).status).toBe(401);
  });

  it("publishes the plan limits", async () => {
    expect((await callApi(plansRoute)).body).toEqual({
      free: { practicePerDay: 10, quickRunsPerDay: 1 },
      pro: { durationDays: 30 },
    });
  });
});

describe("deleting a user", () => {
  it("removes everything they created", async () => {
    const { cookie, user } = await signUpPro();
    await practise(cookie, 1, wrongAnswer(await correctAnswerOf(1)));
    const { body } = await start(cookie);
    await db.delete(users).where(eq(users.id, user.id));
    expect(await storedQuestions(body.id)).toEqual([]);
  });
});
