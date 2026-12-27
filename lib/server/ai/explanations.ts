import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { and, eq, isNull, lte, ne, sql } from "drizzle-orm";
import { aiExplanations, attemptQuestions, attempts, questions, vaultEntries } from "@/db/schema";
import { languageOf } from "@/lib/language";
import { ApiError } from "../api";
import { db } from "../db";
import { toQuestionView } from "../question-view";
import { askAi, askFallback, isAiEnabled } from "./index";
import type { ExplainInput } from "./types";

/** The route's time limit. A claim this old belongs to a request that is no longer running. */
const CLAIM_SECONDS = 60;
/** As long as the model itself may take. */
const WAIT_MS = 40_000;
const POLL_MS = 500;

type Content = Parameters<typeof toQuestionView>[0] &
  Pick<typeof questions.$inferSelect, "correctAnswer" | "explanation">;

const toInput = (question: Content): ExplainInput => ({
  language: languageOf(question.question),
  ...toQuestionView(question),
  correctAnswer: question.correctAnswer,
  explanation: question.explanation,
});

const notAMistake = () =>
  new ApiError(404, "You can only ask about questions you answered incorrectly");

/** Every wrong answer is in the vault, so the vault shows which questions a user got wrong. */
const getMistake = async (userId: string, questionId: number): Promise<Content> => {
  const [row] = await db
    .select({ question: questions })
    .from(vaultEntries)
    .innerJoin(questions, eq(questions.id, vaultEntries.questionId))
    .where(
      and(
        eq(vaultEntries.userId, userId),
        eq(vaultEntries.questionId, questionId),
        eq(vaultEntries.reason, "incorrect"),
      ),
    );
  if (!row) throw notAMistake();
  return row.question;
};

/** The question as it was in the exam, so the reply agrees with the result page after an edit. */
const getExamMistake = async (
  userId: string,
  questionId: number,
  attemptId: string,
): Promise<Content> => {
  const [row] = await db
    .select({ question: attemptQuestions })
    .from(attemptQuestions)
    .innerJoin(attempts, eq(attempts.id, attemptQuestions.attemptId))
    .where(
      and(
        eq(attempts.id, attemptId),
        eq(attempts.userId, userId),
        eq(attempts.status, "submitted"),
        eq(attemptQuestions.questionId, questionId),
        ne(attemptQuestions.selectedAnswer, attemptQuestions.correctAnswer),
      ),
    );
  if (!row) throw notAMistake();
  return row.question;
};

/** Includes a hash of the content, so a reply is only ever reused for the exact same text. */
const cacheKey = (questionId: number, input: ExplainInput) => ({
  questionId,
  language: input.language,
  contentHash: createHash("sha256").update(JSON.stringify(input)).digest("hex"),
});
type CacheKey = ReturnType<typeof cacheKey>;

const matches = ({ questionId, language, contentHash }: CacheKey) =>
  and(
    eq(aiExplanations.questionId, questionId),
    eq(aiExplanations.language, language),
    eq(aiExplanations.contentHash, contentHash),
  );

const findSaved = async (key: CacheKey) => {
  const [row] = await db
    .select({ content: aiExplanations.content })
    .from(aiExplanations)
    .where(matches(key));
  return row;
};

/** True for the one request that should call the model. A single upsert keeps this race-free. */
const claim = async (key: CacheKey) => {
  const claimExpiresAt = sql`now() + ${CLAIM_SECONDS}::integer * interval '1 second'`;
  const claimed = await db
    .insert(aiExplanations)
    .values({ ...key, claimExpiresAt })
    .onConflictDoUpdate({
      target: [aiExplanations.questionId, aiExplanations.language, aiExplanations.contentHash],
      set: { claimExpiresAt },
      setWhere: and(isNull(aiExplanations.content), lte(aiExplanations.claimExpiresAt, sql`now()`)),
    })
    .returning({ questionId: aiExplanations.questionId });
  return claimed.length > 0;
};

/** Waits for the request that holds the claim. Null if it failed or took too long. */
const waitForReply = async (key: CacheKey) => {
  const deadline = Date.now() + WAIT_MS;
  while (Date.now() < deadline) {
    const saved = await findSaved(key);
    if (!saved) return null;
    if (saved.content !== null) return saved.content;
    await sleep(POLL_MS);
  }
  return null;
};

const askOnce = async (key: CacheKey, input: ExplainInput) => {
  if (!(await claim(key))) {
    const content = await waitForReply(key);
    return content === null
      ? askFallback((provider) => provider.explain(input))
      : { reply: content, source: "ai" as const };
  }
  const result = await askAi((provider) => provider.explain(input));
  const isPending = and(matches(key), isNull(aiExplanations.content));
  if (result.source === "ai") {
    // Saves nothing if an admin edit has cleared the claim.
    await db.update(aiExplanations).set({ content: result.reply }).where(isPending);
  } else {
    // Fallback replies are not saved, so the next request tries the model again.
    await db.delete(aiExplanations).where(isPending);
  }
  return result;
};

/** With an `attemptId`, explains the question as it was in that exam instead of as it is now. */
export const explainMistake = async (userId: string, questionId: number, attemptId?: string) => {
  const question = attemptId
    ? await getExamMistake(userId, questionId, attemptId)
    : await getMistake(userId, questionId);
  const input = toInput(question);
  const { language } = input;
  const key = cacheKey(questionId, input);

  const saved = await findSaved(key);
  if (saved?.content) return { language, content: saved.content, source: "ai" as const };

  const { reply, source } = isAiEnabled()
    ? await askOnce(key, input)
    : await askFallback((provider) => provider.explain(input));
  return { language, content: reply, source };
};
