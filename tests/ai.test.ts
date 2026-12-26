import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { aiExplanations, attemptQuestions, questions } from "@/db/schema";
import { seedContent } from "@/db/seed-database";
import { rankTopics, weakTopics } from "@/lib/exam/weakness";
import { db } from "@/lib/server/db";
import explainRoute from "@/pages/api/ai/explain";
import studyPlanRoute from "@/pages/api/ai/study-plan";
import practiceRoute from "@/pages/api/practice";
import { callApi } from "./call-api";
import { session, start, wrongAnswer } from "./exam-session";
import { signUp, signUpPro } from "./sign-up";

let banglaId: number;
let englishId: number;
beforeAll(async () => {
  await seedContent(db);
  const official = await db.select().from(questions).where(eq(questions.source, "official"));
  banglaId = official.find((question) => question.sourceId === 1)!.id;
  englishId = official.find((question) => question.sourceId === 28)!.id;
});

const fetchMock = vi.fn<(url: unknown, init: RequestInit) => Promise<Response>>();
const errorLog = vi.spyOn(console, "error");
beforeEach(async () => {
  errorLog.mockReset().mockImplementation(() => {});
  fetchMock.mockReset().mockRejectedValue(new Error("unexpected network call"));
  vi.stubGlobal("fetch", fetchMock);
  await db.delete(aiExplanations);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

type Scripted = { status?: string; reason?: string; refusal?: string };

/** Turns the real provider on, with a scripted reply in place of the network. */
const openAiReplies = (text: string, { status = "completed", reason, refusal }: Scripted = {}) => {
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  const part = refusal
    ? { type: "refusal", refusal }
    : { type: "output_text", text, annotations: [] };
  fetchMock.mockImplementation(async () =>
    Response.json({
      id: "resp_test",
      object: "response",
      model: "gpt-6.1-terra",
      status,
      incomplete_details: reason ? { reason } : null,
      output: [{ id: "msg_test", type: "message", role: "assistant", status, content: [part] }],
    }),
  );
};
const sentBody = () => fetchMock.mock.calls[0][1].body as string;

const explain = (cookie: string | undefined, questionId: number) =>
  callApi(explainRoute, { method: "POST", cookie, body: { questionId } });
const plan = (cookie: string | undefined, language = "en") =>
  callApi(studyPlanRoute, { method: "POST", cookie, body: { language } });

const getWrong = async (cookie: string | undefined, questionId: number) => {
  const [question] = await db.select().from(questions).where(eq(questions.id, questionId));
  const body = { questionId, selectedAnswer: wrongAnswer(question.correctAnswer) };
  await callApi(practiceRoute, { method: "POST", cookie, body });
};
/** A Pro user who got one Bangla and one English question wrong. */
const withMistakes = async () => {
  const account = await signUpPro();
  await getWrong(account.cookie, banglaId);
  await getWrong(account.cookie, englishId);
  return account;
};

describe("explain simply", () => {
  it("works without a key, using the stored explanation in the question's language", async () => {
    const { cookie } = await withMistakes();
    const bangla = await explain(cookie, banglaId);
    expect(bangla.body).toMatchObject({ source: "fallback", language: "bn" });
    expect(bangla.body.content).toContain("সঠিক উত্তর C: রবীন্দ্রনাথ ঠাকুর");
    const english = await explain(cookie, englishId);
    expect(english.body).toMatchObject({ source: "fallback", language: "en" });
    expect(english.body.content).toContain("Mitochondria");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await db.select().from(aiExplanations)).toEqual([]);
  });

  it("asks OpenAI once, then serves the saved reply to everyone", async () => {
    const [first, second] = [await withMistakes(), await withMistakes()];
    openAiReplies("Mitochondria make energy for the cell.");
    const expected = { source: "ai", content: "Mitochondria make energy for the cell." };
    expect((await explain(first.cookie, englishId)).body).toMatchObject(expected);
    expect((await explain(second.cookie, englishId)).body).toMatchObject(expected);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("sends only question content, never who is asking", async () => {
    const { cookie, email, user } = await withMistakes();
    openAiReplies("ok");
    await explain(cookie, banglaId);
    const body = sentBody();
    expect(body).toContain("Reply in Bangla");
    expect(JSON.parse(body)).toMatchObject({ model: "gpt-6.1-terra", store: false });
    expect(body).toContain("গীতাঞ্জলি");
    for (const secret of [email, user.name, user.id]) expect(body).not.toContain(secret);
  });

  it.each([
    ["the API fails", () => fetchMock.mockImplementation(async () => new Response("{}", { status: 400 }))],
    ["the key is wrong", () => fetchMock.mockImplementation(async () => new Response("{}", { status: 401 }))],
    ["time runs out", () => vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(AbortSignal.abort())],
    ["the model refuses", () => openAiReplies("", { refusal: "I cannot help with that" })],
    ["the reply is cut off", () => openAiReplies("Mitochondria are", { status: "incomplete", reason: "max_output_tokens" })],
    ["the reply is empty", () => openAiReplies("")],
  ])("falls back and saves nothing when %s", async (_name, arrange) => {
    const { cookie } = await withMistakes();
    openAiReplies("unused");
    arrange();
    const { status, body } = await explain(cookie, englishId);
    expect(status).toBe(200);
    expect(body.source).toBe("fallback");
    expect(body.content).toContain("Mitochondria");
    expect(await db.select().from(aiExplanations)).toEqual([]);
    expect(errorLog).toHaveBeenCalledOnce();
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain("test-key");
  });

  it("does not save a reply about a question that was edited meanwhile", async () => {
    const { cookie } = await withMistakes();
    openAiReplies("About the old text");
    const reply = fetchMock.getMockImplementation()!;
    const isIt = eq(questions.id, englishId);
    const [{ explanation }] = await db.select().from(questions).where(isIt);
    fetchMock.mockImplementation(async (...args) => {
      await db.update(questions).set({ explanation: "New text" }).where(isIt);
      return reply(...args);
    });
    expect((await explain(cookie, englishId)).body.source).toBe("ai");
    expect(await db.select().from(aiExplanations)).toEqual([]);
    await db.update(questions).set({ explanation }).where(isIt);
  });

  it("is only for Pro users, their own mistakes, and outside exams", async () => {
    const free = await signUp();
    expect(await explain(free.cookie, englishId)).toMatchObject({
      status: 403,
      body: { code: "pro_required" },
    });
    const { cookie } = await signUpPro();
    expect((await explain(cookie, englishId)).status).toBe(404);
    // Skipping a question is not answering it incorrectly.
    const { body } = await start(cookie, "full_mock");
    expect((await explain(cookie, englishId)).status).toBe(409);
    await session(cookie, body.id).submit();
    expect((await explain(cookie, englishId)).status).toBe(404);
  });

  it("is rate limited per user", async () => {
    const { cookie } = await withMistakes();
    const statuses = [];
    for (let i = 0; i < 41; i += 1) statuses.push((await explain(cookie, englishId)).status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(40);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("study plan", () => {
  /** A finished exam with every answer right, except one subject answered wrongly. */
  const withWeakSubject = async (weakSubject = "Computer & ICT") => {
    const account = await signUpPro();
    const { body } = await start(account.cookie, "full_mock");
    const rows = await db
      .select()
      .from(attemptQuestions)
      .where(eq(attemptQuestions.attemptId, body.id));
    const exam = session(account.cookie, body.id);
    for (const { position, subjectName, correctAnswer } of rows) {
      const selectedAnswer = subjectName === weakSubject ? wrongAnswer(correctAnswer) : correctAnswer;
      await exam.save({ position, selectedAnswer });
    }
    await exam.submit();
    return account;
  };

  it("builds a plan from real scores without a key, in either language", async () => {
    const { cookie } = await withWeakSubject();
    const { body } = await plan(cookie);
    expect(body).toMatchObject({ source: "fallback", examCount: 1 });
    expect(body.summary).toContain("90 of 100 questions correctly (90%), with 10 wrong and 0 skipped");
    expect(body.weakTopics.every((row: any) => row.subject === "Computer & ICT")).toBe(true);
    expect(body.weakTopics[0]).toMatchObject({ correct: 0, accuracy: 0 });
    expect(body.advice).toHaveLength(5);
    expect(body.days[0].focus).toContain("Computer & ICT");
    expect(body.days.map((day: any) => day.day)).toEqual(body.days.map((_: any, i: number) => i + 1));

    const bangla = (await plan(cookie, "bn")).body;
    expect(bangla.summary).toContain("১০০টি প্রশ্নের মধ্যে ৯০টি সঠিক");
  });

  it("uses OpenAI's plan, drops invented topics and sends only totals", async () => {
    const { cookie, email, user } = await withWeakSubject();
    const known = { subject: "Computer & ICT", topic: "Memory", advice: "Learn RAM and ROM." };
    openAiReplies(
      JSON.stringify({
        summary: "ICT needs work.",
        advice: [known, { subject: "Astrology", topic: "Stars", advice: "?" }],
        days: [{ day: 4, focus: "ICT", tasks: ["Practise Memory"] }],
      }),
    );
    const { body } = await plan(cookie);
    expect(body).toMatchObject({ source: "ai", summary: "ICT needs work.", advice: [known] });
    expect(body.days).toEqual([{ day: 1, focus: "ICT", tasks: ["Practise Memory"] }]);
    for (const secret of [email, user.name, user.id]) expect(sentBody()).not.toContain(secret);
  });

  it("falls back when the plan is cut off, refused or malformed", async () => {
    const { cookie } = await withWeakSubject();
    openAiReplies('{"summary": "cut o');
    expect((await plan(cookie)).body.source).toBe("fallback");
    openAiReplies("", { refusal: "I cannot help with that" });
    expect((await plan(cookie)).body.source).toBe("fallback");
    openAiReplies("{}");
    expect((await plan(cookie)).body.source).toBe("fallback");
  });

  it("needs Pro and a finished exam", async () => {
    expect((await plan((await signUp()).cookie)).status).toBe(403);
    const { cookie } = await signUpPro();
    expect((await plan(cookie)).status).toBe(409);
    expect((await plan(cookie, "fr")).status).toBe(400);
  });
});

describe("rankTopics", () => {
  const topic = (name: string, correct: number, incorrect: number, unanswered = 0) => ({
    subject: "S",
    topic: name,
    correct,
    incorrect,
    unanswered,
  });

  it("puts the weakest first and breaks ties by size", () => {
    const ranked = rankTopics([
      topic("half", 1, 1),
      topic("perfect", 3, 0),
      topic("small", 0, 1),
      topic("big", 0, 2, 3),
    ]);
    expect(ranked.map((row) => row.topic)).toEqual(["big", "small", "half", "perfect"]);
    expect(weakTopics(ranked).map((row) => row.topic)).toEqual(["big", "small", "half"]);
    expect(ranked[2]).toMatchObject({ total: 2, accuracy: 50 });
  });
});
