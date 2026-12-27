import { asc, eq } from "drizzle-orm";
import { attemptQuestions, attempts, questions } from "@/db/schema";
import type { OptionKey } from "@/lib/exam/scoring";
import { db } from "@/lib/server/db";
import attemptRoute from "@/pages/api/attempts/[id]";
import answersRoute from "@/pages/api/attempts/[id]/answers";
import resultRoute from "@/pages/api/attempts/[id]/result";
import submitRoute from "@/pages/api/attempts/[id]/submit";
import attemptsRoute from "@/pages/api/attempts";
import { callApi } from "./call-api";

export const start = (cookie?: string, mode = "quick_commute") =>
  callApi(attemptsRoute, { method: "POST", cookie, body: { mode } });

/** Calls for one attempt, made with one user's cookie. */
export const session = (cookie: string | undefined, id: string) => {
  const query = { id };
  return {
    read: () => callApi(attemptRoute, { cookie, query }),
    save: (body: unknown) => callApi(answersRoute, { method: "PATCH", cookie, query, body }),
    submit: () => callApi(submitRoute, { method: "POST", cookie, query }),
    result: () => callApi(resultRoute, { cookie, query }),
  };
};

export const storedQuestions = (id: string) =>
  db
    .select()
    .from(attemptQuestions)
    .where(eq(attemptQuestions.attemptId, id))
    .orderBy(asc(attemptQuestions.position));

/** The version a client gets along with the question. */
export const versionOf = async (questionId: number) => {
  const [question] = await db.select().from(questions).where(eq(questions.id, questionId));
  return question.updatedAt.toISOString();
};

export const wrongAnswer = (correct: OptionKey): OptionKey => (correct === "A" ? "B" : "A");

/** Moves an attempt into the past, as if its time ran out a second ago. */
export const expire = (id: string) =>
  db
    .update(attempts)
    .set({
      startedAt: new Date(Date.now() - 31 * 60_000),
      expiresAt: new Date(Date.now() - 1000),
    })
    .where(eq(attempts.id, id));
