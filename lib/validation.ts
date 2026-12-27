import { z } from "zod";

/** bcrypt ignores everything after 72 bytes, so longer passwords are rejected. */
const PASSWORD_MAX_BYTES = 72;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid email address"));

const nameSchema = z.string().trim().min(1, "Enter your name").max(100);
const BCS_BATCH_HINT = "Enter a BCS number, such as 50";
const targetBcsBatchSchema = z
  .int(BCS_BATCH_HINT)
  .min(1, BCS_BATCH_HINT)
  .max(999, BCS_BATCH_HINT)
  .nullable();

export const registerSchema = z.strictObject({
  name: nameSchema,
  email: emailSchema,
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .refine(
      (value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES,
      "This password is too long",
    ),
  targetBcsBatch: targetBcsBatchSchema.default(null),
});

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(1000),
});

export const updateProfileSchema = z
  .strictObject({ name: nameSchema, targetBcsBatch: targetBcsBatchSchema })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Nothing to update");

const optionSchema = z.enum(["A", "B", "C", "D"]);

export const startAttemptSchema = z.strictObject({ mode: z.enum(["full_mock", "quick_commute"]) });

/** An attempt's id in a page's path. */
export const attemptPathSchema = z.object({ id: z.uuid() });

/** A null answer clears the choice. Fields left out stay as they are. */
export const saveAnswerSchema = z
  .strictObject({
    position: z.number().int().positive(),
    selectedAnswer: optionSchema.nullable().optional(),
    markedForReview: z.boolean().optional(),
  })
  .refine(
    (value) => value.selectedAnswer !== undefined || value.markedForReview !== undefined,
    "Nothing to save",
  );

const rowId = z.number().int().positive().max(2_147_483_647);

export const practiceFilterSchema = z.object({
  subjectId: z.coerce.number().pipe(rowId).optional(),
  topicId: z.coerce.number().pipe(rowId).optional(),
});

/** The version sent with the question, so an edit in between is noticed. */
const versionSchema = z.iso.datetime();

export const practiceAnswerSchema = z.strictObject({
  questionId: rowId,
  version: versionSchema,
  selectedAnswer: optionSchema,
});

export const vaultFilterSchema = z.object({
  status: z.enum(["learning", "mastered"]).default("learning"),
});

export const vaultRetrySchema = z.strictObject({
  version: versionSchema,
  selectedAnswer: optionSchema,
  /** The streak the user saw, so a double tap cannot count as two correct retries. */
  correctStreak: z.number().int().min(0),
});

export const checkoutSchema = z.strictObject({ plan: z.literal("pro") });

/** `attemptId` asks about the question as it was in that exam. */
export const explainSchema = z.strictObject({ questionId: rowId, attemptId: z.uuid().optional() });

export const studyPlanSchema = z.strictObject({ language: z.enum(["bn", "en"]) });
