import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["user", "admin"]);
export const questionSource = pgEnum("question_source", ["official", "sample", "admin"]);
export const optionKey = pgEnum("option_key", ["A", "B", "C", "D"]);
export const examMode = pgEnum("exam_mode", ["full_mock", "quick_commute"]);
export const attemptStatus = pgEnum("attempt_status", ["in_progress", "submitted"]);
export const vaultReason = pgEnum("vault_reason", ["incorrect", "skipped"]);
export const contentLanguage = pgEnum("content_language", ["bn", "en"]);

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => timestamptz("created_at").notNull().defaultNow();
const updatedAt = () =>
  timestamptz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
/** Exact decimal, so half marks never pick up floating point error. */
const marks = (name: string) => numeric(name, { precision: 8, scale: 2 });

// Accounts

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: userRole("role").notNull().default("user"),
    targetBcsBatch: integer("target_bcs_batch"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check("users_email_lowercase", sql`${t.email} = lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the cookie token. The token itself is never stored. */
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamptz("expires_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** One row per simulated checkout. A user is Pro while any row covers the current time. */
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    plan: text("plan").notNull().default("pro"),
    startsAt: timestamptz("starts_at").notNull().defaultNow(),
    expiresAt: timestamptz("expires_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("subscriptions_user_expiry_idx").on(t.userId, t.expiresAt),
    check("subscriptions_dates", sql`${t.expiresAt} > ${t.startsAt}`),
  ],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamptz("reset_at").notNull(),
});

// Content

export const subjects = pgTable("subjects", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull().unique(),
  createdAt: createdAt(),
});

/** Topic names repeat across subjects, so they are only unique within one. */
export const topics = pgTable(
  "topics",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [unique("topics_subject_name").on(t.subjectId, t.name)],
);

export const questions = pgTable(
  "questions",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id),
    source: questionSource("source").notNull().default("admin"),
    /** The `id` column of the CSV a seeded question came from. */
    sourceId: integer("source_id"),
    question: text("question").notNull(),
    optionA: text("option_a").notNull(),
    optionB: text("option_b").notNull(),
    optionC: text("option_c").notNull(),
    optionD: text("option_d").notNull(),
    correctAnswer: optionKey("correct_answer").notNull(),
    explanation: text("explanation").notNull(),
    /** Deleting a question clears this flag, so history stays intact. */
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("questions_source_id").on(t.source, t.sourceId),
    index("questions_topic_active_idx").on(t.topicId, t.isActive),
  ],
);

// Settings

export const examSettings = pgTable(
  "exam_settings",
  {
    mode: examMode("mode").primaryKey(),
    questionCount: integer("question_count").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    marksCorrect: marks("marks_correct").notNull(),
    marksIncorrect: marks("marks_incorrect").notNull(),
    passPercentage: numeric("pass_percentage", { precision: 5, scale: 2 }).notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("exam_settings_question_count", sql`${t.questionCount} > 0`),
    check("exam_settings_duration", sql`${t.durationMinutes} > 0`),
    check("exam_settings_marks", sql`${t.marksCorrect} > 0 and ${t.marksIncorrect} <= 0`),
    check("exam_settings_pass", sql`${t.passPercentage} between 0 and 100`),
  ],
);

/** A single row, enforced by the check on `id`. */
export const appSettings = pgTable(
  "app_settings",
  {
    id: integer("id").primaryKey().default(1),
    freePracticePerDay: integer("free_practice_per_day").notNull().default(10),
    freeQuickRunsPerDay: integer("free_quick_runs_per_day").notNull().default(1),
    masteryStreak: integer("mastery_streak").notNull().default(2),
    proDurationDays: integer("pro_duration_days").notNull().default(30),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("app_settings_single_row", sql`${t.id} = 1`),
    check(
      "app_settings_limits",
      sql`${t.freePracticePerDay} >= 0 and ${t.freeQuickRunsPerDay} >= 0 and ${t.masteryStreak} > 0 and ${t.proDurationDays} > 0`,
    ),
  ],
);

// Activity

/** Rules are copied from `exam_settings` at the start, so later edits cannot change a result. */
export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mode: examMode("mode").notNull(),
    status: attemptStatus("status").notNull().default("in_progress"),
    questionCount: integer("question_count").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    marksCorrect: marks("marks_correct").notNull(),
    marksIncorrect: marks("marks_incorrect").notNull(),
    passPercentage: numeric("pass_percentage", { precision: 5, scale: 2 }).notNull(),
    totalMarks: marks("total_marks").notNull(),
    startedAt: timestamptz("started_at").notNull().defaultNow(),
    expiresAt: timestamptz("expires_at").notNull(),
    submittedAt: timestamptz("submitted_at"),
    /** Null until submitted. May be negative. */
    score: marks("score"),
    correctCount: integer("correct_count"),
    incorrectCount: integer("incorrect_count"),
    unansweredCount: integer("unanswered_count"),
    passed: boolean("passed"),
  },
  (t) => [
    index("attempts_user_started_idx").on(t.userId, t.startedAt),
    uniqueIndex("attempts_one_active_per_user")
      .on(t.userId)
      .where(sql`${t.status} = 'in_progress'`),
    check(
      "attempts_submitted_has_result",
      sql`${t.status} = 'in_progress' or (${t.submittedAt} is not null and ${t.score} is not null and ${t.correctCount} is not null and ${t.incorrectCount} is not null and ${t.unansweredCount} is not null and ${t.passed} is not null)`,
    ),
  ],
);

/** A full copy of each question as it was when the attempt started, plus the user's answer. */
export const attemptQuestions = pgTable(
  "attempt_questions",
  {
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id),
    subjectName: text("subject_name").notNull(),
    topicName: text("topic_name").notNull(),
    question: text("question").notNull(),
    optionA: text("option_a").notNull(),
    optionB: text("option_b").notNull(),
    optionC: text("option_c").notNull(),
    optionD: text("option_d").notNull(),
    correctAnswer: optionKey("correct_answer").notNull(),
    explanation: text("explanation").notNull(),
    selectedAnswer: optionKey("selected_answer"),
    markedForReview: boolean("marked_for_review").notNull().default(false),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.attemptId, t.position] }),
    unique("attempt_questions_no_repeat").on(t.attemptId, t.questionId),
  ],
);

export const practiceAnswers = pgTable(
  "practice_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id),
    selectedAnswer: optionKey("selected_answer").notNull(),
    isCorrect: boolean("is_correct").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("practice_answers_user_created_idx").on(t.userId, t.createdAt)],
);

export const vaultEntries = pgTable(
  "vault_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id),
    reason: vaultReason("reason").notNull(),
    correctStreak: integer("correct_streak").notNull().default(0),
    masteredAt: timestamptz("mastered_at"),
    lastRetriedAt: timestamptz("last_retried_at"),
    createdAt: createdAt(),
  },
  (t) => [unique("vault_entries_user_question").on(t.userId, t.questionId)],
);

/**
 * Cached "Explain Simply" replies. The hash covers the question, options, answer and explanation, so
 * old exam results and the current question never share a reply. Deleted when the question is edited.
 */
export const aiExplanations = pgTable(
  "ai_explanations",
  {
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    language: contentLanguage("language").notNull(),
    contentHash: text("content_hash").notNull(),
    /** Null while one request is still asking the model. */
    content: text("content"),
    /** Until then, other requests wait for that one instead of paying for the same reply. */
    claimExpiresAt: timestamptz("claim_expires_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.questionId, t.language, t.contentHash] })],
);
