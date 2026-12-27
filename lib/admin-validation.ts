import { z } from "zod";

const MAX_ID = 2_147_483_647;
const idSchema = z.number().int().positive().max(MAX_ID);
const queryIdSchema = z.coerce.number().pipe(idSchema);
const queryBooleanSchema = z.enum(["true", "false"]).transform((value) => value === "true");
const nameSchema = z.string().trim().min(1, "Enter a name").max(120);
const textSchema = (max: number) => z.string().trim().min(1, "This cannot be empty").max(max);

/** `trim` keeps the zero-width joiners that Bangla text needs. */
const questionFields = {
  topicId: z.int("Choose a topic").positive("Choose a topic").max(MAX_ID),
  question: textSchema(2000),
  optionA: textSchema(500),
  optionB: textSchema(500),
  optionC: textSchema(500),
  optionD: textSchema(500),
  correctAnswer: z.enum(["A", "B", "C", "D"], "Choose the correct answer"),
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
const decimalSchema = (min: number, max: number, message = `Enter a number from ${min} to ${max}`) =>
  z
    .number(message)
    .min(min, message)
    .max(max, message)
    .refine((value) => Number(value.toFixed(2)) === value, "Use at most two decimal places")
    .transform((value) => value.toFixed(2));

const wholeNumberSchema = (min: number, max: number) => {
  const message = `Enter a whole number from ${min} to ${max}`;
  return z.int(message).min(min, message).max(max, message);
};

const examSettingsSchema = z
  .strictObject({
    questionCount: wholeNumberSchema(1, 500),
    durationMinutes: wholeNumberSchema(1, 600),
    marksCorrect: decimalSchema(0.01, 100),
    // The form asks for the marks taken off, so the message has no minus sign.
    marksIncorrect: decimalSchema(-100, 0, "Enter a number from 0 to 100"),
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
      freePracticePerDay: wholeNumberSchema(0, 10_000),
      freeQuickRunsPerDay: wholeNumberSchema(0, 1000),
      masteryStreak: wholeNumberSchema(1, 20),
      proDurationDays: wholeNumberSchema(1, 3650),
    })
    .partial()
    .default({}),
});
