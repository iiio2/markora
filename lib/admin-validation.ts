import { z } from "zod";

const MAX_ID = 2_147_483_647;
const idSchema = z.number().int().positive().max(MAX_ID);
const queryIdSchema = z.coerce.number().pipe(idSchema);
const queryBooleanSchema = z.enum(["true", "false"]).transform((value) => value === "true");
const nameSchema = z.string().trim().min(1, "Enter a name").max(120);
const textSchema = (max: number) => z.string().trim().min(1, "This cannot be empty").max(max);

/** `trim` keeps the zero-width joiners that Bangla text needs. */
const questionFields = {
  topicId: idSchema,
  question: textSchema(2000),
  optionA: textSchema(500),
  optionB: textSchema(500),
  optionC: textSchema(500),
  optionD: textSchema(500),
  correctAnswer: z.enum(["A", "B", "C", "D"]),
  explanation: textSchema(4000),
};

export const createQuestionSchema = z.strictObject(questionFields);
export const updateQuestionSchema = z
  .strictObject({ ...questionFields, isActive: z.boolean() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Nothing to update");

const pageSchema = z.coerce.number().int().min(1).max(100_000).default(1);
const searchSchema = z.string().trim().max(200).optional();

export const questionFilterSchema = z.object({
  page: pageSchema,
  search: searchSchema,
  subjectId: queryIdSchema.optional(),
  topicId: queryIdSchema.optional(),
  source: z.enum(["official", "sample", "admin"]).optional(),
  isActive: queryBooleanSchema.optional(),
});
export const userFilterSchema = z.object({ page: pageSchema, search: searchSchema });
export const subscriptionFilterSchema = z.object({
  page: pageSchema,
  isActive: queryBooleanSchema.optional(),
});
export const attemptFilterSchema = z.object({
  page: pageSchema,
  userId: z.uuid().optional(),
  mode: z.enum(["full_mock", "quick_commute"]).optional(),
});

export const nameInputSchema = z.strictObject({ name: nameSchema });
export const createTopicSchema = z.strictObject({ subjectId: idSchema, name: nameSchema });
export const rowIdSchema = z.object({ id: queryIdSchema });

/** Stored as an exact decimal with two places. */
const decimalSchema = (min: number, max: number) =>
  z
    .number()
    .min(min)
    .max(max)
    .refine((value) => Number(value.toFixed(2)) === value, "Use at most two decimal places")
    .transform((value) => value.toFixed(2));

const examSettingsSchema = z
  .strictObject({
    questionCount: z.number().int().min(1).max(500),
    durationMinutes: z.number().int().min(1).max(600),
    marksCorrect: decimalSchema(0.01, 100),
    marksIncorrect: decimalSchema(-100, 0),
    passPercentage: decimalSchema(0, 100),
  })
  .partial();

export const updateSettingsSchema = z.strictObject({
  exams: z
    .strictObject({ full_mock: examSettingsSchema, quick_commute: examSettingsSchema })
    .partial()
    .default({}),
  limits: z
    .strictObject({
      freePracticePerDay: z.number().int().min(0).max(10_000),
      freeQuickRunsPerDay: z.number().int().min(0).max(1000),
      masteryStreak: z.number().int().min(1).max(20),
      proDurationDays: z.number().int().min(1).max(3650),
    })
    .partial()
    .default({}),
});
