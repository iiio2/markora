import { and, asc, count, desc, eq, gt, gte, type SQL, sql } from "drizzle-orm";
import type { z } from "zod";
import { attemptQuestions, attempts, questions, subjects, topics } from "@/db/schema";
import { breakdown, isPass, outcomeOf, tally } from "@/lib/exam/scoring";
import { selectQuestions } from "@/lib/exam/selection";
import { remainingToday, startOfDhakaDay } from "@/lib/exam/timing";
import type { saveAnswerSchema } from "@/lib/validation";
import { ApiError } from "./api";
import { type Database, db } from "./db";
import { toQuestionView } from "./question-view";
import type { SessionUser } from "./session";
import { type ExamMode, getAppSettings, getExamSettings, listExamSettings } from "./settings";
import { examInProgress, lockUser } from "./user-lock";
import { addToVault } from "./vault";

type Attempt = typeof attempts.$inferSelect;

/** The database clock decides every deadline, so servers with drifting clocks still agree. */
const isExpired = sql<boolean>`${attempts.expiresAt} <= now()`;

const HISTORY_LIMIT = 50;

/**
 * Scores an attempt once. The row lock makes a second caller wait and then see the finished
 * attempt, so a double click or a race with the timer gives one result.
 */
const finalise = (attemptId: string, { onlyIfExpired }: { onlyIfExpired: boolean }) =>
  db.transaction(async (tx) => {
    const [row] = await tx
      .select({ attempt: attempts, expired: isExpired })
      .from(attempts)
      .where(eq(attempts.id, attemptId))
      .for("update");
    if (row.attempt.status === "submitted" || (onlyIfExpired && !row.expired)) return;

    const { attempt } = row;
    const answered = await tx
      .select()
      .from(attemptQuestions)
      .where(eq(attemptQuestions.attemptId, attemptId));
    const result = tally(answered, attempt);
    const idsWith = (outcome: ReturnType<typeof outcomeOf>) =>
      answered.filter((question) => outcomeOf(question) === outcome).map((q) => q.questionId);

    await tx
      .update(attempts)
      .set({
        status: "submitted",
        submittedAt: row.expired ? attempt.expiresAt : sql`now()`,
        score: result.score.toFixed(2),
        correctCount: result.correct,
        incorrectCount: result.incorrect,
        unansweredCount: result.unanswered,
        passed: isPass(result, attempt),
      })
      .where(eq(attempts.id, attemptId));
    await addToVault(tx, attempt.userId, {
      incorrect: idsWith("incorrect"),
      skipped: idsWith("unanswered"),
    });
  });

/** Loads an attempt, first scoring it if time ran out while the tab was closed. */
const loadAttempt = async (attemptId: string, where: SQL | undefined) => {
  const load = async () => {
    const [row] = await db
      .select({
        attempt: attempts,
        expired: isExpired,
        serverTime: sql<Date>`now()`.mapWith(attempts.startedAt),
      })
      .from(attempts)
      .where(where);
    if (!row) throw new ApiError(404, "Not found");
    return row;
  };
  const row = await load();
  if (row.attempt.status === "submitted" || !row.expired) return row;
  await finalise(attemptId, { onlyIfExpired: true });
  return load();
};

const getOwnAttempt = (userId: string, attemptId: string) =>
  loadAttempt(attemptId, and(eq(attempts.id, attemptId), eq(attempts.userId, userId)));

const EXPIRED_BATCH = 10;
const SCORING_BUDGET_MS = 10_000;

/**
 * Scores the matching exams whose owners never came back. Stops after a while to keep the request
 * short, and returns how many are still waiting.
 */
export const finaliseExpiredAttempts = async (filter: SQL | undefined) => {
  const waiting = and(eq(attempts.status, "in_progress"), isExpired, filter);
  const deadline = Date.now() + SCORING_BUDGET_MS;
  while (Date.now() < deadline) {
    const batch = await db
      .select({ id: attempts.id })
      .from(attempts)
      .where(waiting)
      .orderBy(asc(attempts.expiresAt))
      .limit(EXPIRED_BATCH);
    await Promise.all(batch.map(({ id }) => finalise(id, { onlyIfExpired: true })));
    if (batch.length < EXPIRED_BATCH) return 0;
  }
  return db.$count(attempts, waiting);
};

export const getActiveAttempt = async (userId: string) => {
  const [row] = await db
    .select({
      id: attempts.id,
      mode: attempts.mode,
      expiresAt: attempts.expiresAt,
      expired: isExpired,
    })
    .from(attempts)
    .where(and(eq(attempts.userId, userId), eq(attempts.status, "in_progress")));
  if (!row) return null;
  if (row.expired) {
    await finalise(row.id, { onlyIfExpired: true });
    return null;
  }
  return { id: row.id, mode: row.mode, expiresAt: row.expiresAt };
};

/** Anything that reveals answers is closed during an exam, or it could be used to cheat. */
export const requireNoActiveAttempt = async (userId: string) => {
  if (await getActiveAttempt(userId)) throw examInProgress();
};

/** Checks again once `load` is done, so an exam that started meanwhile still holds answers back. */
export const outsideExam = async <T>(userId: string, load: () => Promise<T>) => {
  await requireNoActiveAttempt(userId);
  const result = await load();
  await requireNoActiveAttempt(userId);
  return result;
};

const countQuickRunsToday = async (tx: Database, userId: string) => {
  const [{ value }] = await tx
    .select({ value: count() })
    .from(attempts)
    .where(
      and(
        eq(attempts.userId, userId),
        eq(attempts.mode, "quick_commute"),
        gte(attempts.startedAt, startOfDhakaDay()),
      ),
    );
  return value;
};

const quickRunsLeft = async (tx: Database, userId: string) => {
  const { freeQuickRunsPerDay } = await getAppSettings(tx);
  return remainingToday(freeQuickRunsPerDay, await countQuickRunsToday(tx, userId));
};

const requireAccess = async (tx: Database, user: SessionUser, mode: ExamMode) => {
  if (user.plan === "pro") return;
  if (mode === "full_mock") {
    throw new ApiError(403, "The Full Mock needs a Pro plan", { code: "pro_required" });
  }
  if ((await quickRunsLeft(tx, user.id)) === 0) {
    throw new ApiError(403, "You have used today's free run. It resets at midnight.", {
      code: "daily_limit",
    });
  }
};

/** Starts an exam, or returns the one already running so a double click cannot start two. */
export const startAttempt = async (user: SessionUser, mode: ExamMode) => {
  // Scores an expired attempt first, so it does not count as running.
  await getActiveAttempt(user.id);

  return db.transaction(async (tx) => {
    await lockUser(tx, user.id);
    const [running] = await tx
      .select({ id: attempts.id, mode: attempts.mode })
      .from(attempts)
      .where(and(eq(attempts.userId, user.id), eq(attempts.status, "in_progress")));
    if (running) return { ...running, resumed: true };

    await requireAccess(tx, user, mode);
    const settings = await getExamSettings(tx, mode);
    const pool = await tx
      .select({
        question: questions,
        topicName: topics.name,
        subjectId: subjects.id,
        subjectName: subjects.name,
      })
      .from(questions)
      .innerJoin(topics, eq(topics.id, questions.topicId))
      .innerJoin(subjects, eq(subjects.id, topics.subjectId))
      .where(eq(questions.isActive, true));
    const selected = selectQuestions(pool, settings.questionCount);
    if (selected.length === 0) throw new ApiError(409, "No questions are available yet");

    const { marksCorrect, marksIncorrect, passPercentage, durationMinutes } = settings;
    const [attempt] = await tx
      .insert(attempts)
      .values({
        userId: user.id,
        mode,
        questionCount: selected.length,
        durationMinutes,
        marksCorrect,
        marksIncorrect,
        passPercentage,
        totalMarks: sql`${marksCorrect}::numeric * ${selected.length}::integer`,
        startedAt: sql`now()`,
        expiresAt: sql`now() + ${durationMinutes}::integer * interval '1 minute'`,
      })
      .returning({ id: attempts.id, mode: attempts.mode });
    await tx.insert(attemptQuestions).values(
      selected.map(({ question, topicName, subjectName }, index) => ({
        attemptId: attempt.id,
        position: index + 1,
        questionId: question.id,
        subjectName,
        topicName,
        question: question.question,
        optionA: question.optionA,
        optionB: question.optionB,
        optionC: question.optionC,
        optionD: question.optionD,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
      })),
    );
    return { ...attempt, resumed: false };
  });
};

const getAttemptQuestions = (attemptId: string) =>
  db
    .select()
    .from(attemptQuestions)
    .where(eq(attemptQuestions.attemptId, attemptId))
    .orderBy(asc(attemptQuestions.position));

/** What the exam screen needs. Built field by field so answers cannot slip in. */
export const getAttemptState = async (userId: string, attemptId: string) => {
  const { attempt, serverTime } = await getOwnAttempt(userId, attemptId);
  const { id, mode } = attempt;
  if (attempt.status === "submitted") return { id, mode, status: attempt.status };

  const rows = await getAttemptQuestions(attemptId);
  return {
    id,
    mode,
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    serverTime,
    marksCorrect: Number(attempt.marksCorrect),
    marksIncorrect: Number(attempt.marksIncorrect),
    totalMarks: Number(attempt.totalMarks),
    questions: rows.map((row) => ({
      position: row.position,
      subject: row.subjectName,
      ...toQuestionView(row),
      selectedAnswer: row.selectedAnswer,
      markedForReview: row.markedForReview,
    })),
  };
};

/**
 * Saves in one statement. The shared lock on the attempt means a save either lands before
 * scoring starts or is rejected, so a stored answer always matches the score.
 */
export const saveAnswer = async (
  userId: string,
  attemptId: string,
  { position, ...changes }: z.output<typeof saveAnswerSchema>,
) => {
  const open = db.$with("open_attempt").as(
    db
      .select({ id: attempts.id })
      .from(attempts)
      .where(
        and(
          eq(attempts.id, attemptId),
          eq(attempts.userId, userId),
          eq(attempts.status, "in_progress"),
          gt(attempts.expiresAt, sql`now()`),
        ),
      )
      .for("share"),
  );
  const saved = await db
    .with(open)
    .update(attemptQuestions)
    .set(changes)
    .from(open)
    .where(and(eq(attemptQuestions.attemptId, open.id), eq(attemptQuestions.position, position)))
    .returning({ position: attemptQuestions.position });
  if (saved.length > 0) return;

  const { attempt } = await getOwnAttempt(userId, attemptId);
  if (attempt.status === "submitted") {
    throw new ApiError(409, "This exam has ended", { code: "exam_ended" });
  }
  throw new ApiError(404, "Not found");
};

export const submitAttempt = async (userId: string, attemptId: string) => {
  const { attempt } = await getOwnAttempt(userId, attemptId);
  if (attempt.status === "in_progress") await finalise(attemptId, { onlyIfExpired: false });
};

export const toSummary = (attempt: Attempt) => {
  const score = Number(attempt.score);
  const totalMarks = Number(attempt.totalMarks);
  return {
    id: attempt.id,
    mode: attempt.mode,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    score,
    totalMarks,
    percentage: Math.round((score / totalMarks) * 10_000) / 100,
    passPercentage: Number(attempt.passPercentage),
    passed: attempt.passed,
    questionCount: attempt.questionCount,
    correctCount: attempt.correctCount,
    incorrectCount: attempt.incorrectCount,
    unansweredCount: attempt.unansweredCount,
  };
};

const buildResult = async (attempt: Attempt) => {
  const rows = await getAttemptQuestions(attempt.id);
  return {
    ...toSummary(attempt),
    marksCorrect: Number(attempt.marksCorrect),
    marksIncorrect: Number(attempt.marksIncorrect),
    subjects: breakdown(rows, attempt),
    questions: rows.map((row) => ({
      position: row.position,
      questionId: row.questionId,
      subject: row.subjectName,
      topic: row.topicName,
      ...toQuestionView(row),
      selectedAnswer: row.selectedAnswer,
      correctAnswer: row.correctAnswer,
      explanation: row.explanation,
      outcome: outcomeOf(row),
    })),
  };
};

/** Any user's result. Only for admin routes. */
export const getResultForAdmin = async (attemptId: string) => {
  const { attempt } = await loadAttempt(attemptId, eq(attempts.id, attemptId));
  if (attempt.status !== "submitted") throw new ApiError(409, "This exam is still running");
  return { userId: attempt.userId, ...(await buildResult(attempt)) };
};

/** The exam check covers this attempt too, and scores it if it has just expired. */
export const getResult = (userId: string, attemptId: string) =>
  outsideExam(userId, async () => {
    const { attempt } = await getOwnAttempt(userId, attemptId);
    return buildResult(attempt);
  });

export const listAttempts = async (userId: string) => {
  const active = await getActiveAttempt(userId);
  const finished = await db
    .select()
    .from(attempts)
    .where(and(eq(attempts.userId, userId), eq(attempts.status, "submitted")))
    .orderBy(desc(attempts.startedAt))
    .limit(HISTORY_LIMIT);
  return { active, attempts: finished.map(toSummary) };
};

/** Each mode as it would run now, including the real question count when the pool is small. */
export const listExamFormats = async () => {
  const [settings, [pool]] = await Promise.all([
    listExamSettings(db),
    db.select({ size: count() }).from(questions).where(eq(questions.isActive, true)),
  ]);
  return settings.map((exam) => {
    const questionCount = Math.min(exam.questionCount, pool.size);
    return {
      mode: exam.mode,
      questionCount,
      durationMinutes: exam.durationMinutes,
      marksCorrect: Number(exam.marksCorrect),
      marksIncorrect: Number(exam.marksIncorrect),
      passPercentage: Number(exam.passPercentage),
      totalMarks: (questionCount * Math.round(Number(exam.marksCorrect) * 100)) / 100,
    };
  });
};

/** The exam formats, with what this user may start. */
export const listExams = async (user: SessionUser) => {
  const [active, formats, freeRunsLeft] = await Promise.all([
    getActiveAttempt(user.id),
    listExamFormats(),
    user.plan === "pro" ? null : quickRunsLeft(db, user.id),
  ]);
  return {
    active,
    exams: formats.map((exam) => ({
      ...exam,
      needsPro: exam.mode === "full_mock" && user.plan !== "pro",
      /** Null means unlimited. */
      runsLeftToday: exam.mode === "quick_commute" ? freeRunsLeft : null,
    })),
  };
};
