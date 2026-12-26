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
const targetBcsBatchSchema = z.number().int().min(1).max(999).nullable();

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
