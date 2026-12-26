import { eq } from "drizzle-orm";
import type { z } from "zod";
import { users } from "@/db/schema";
import type { loginSchema, registerSchema, updateProfileSchema } from "@/lib/validation";
import { ApiError } from "./api";
import { db } from "./db";
import { hashPassword, verifyPassword } from "./password";

/** Always creates a normal user. Admins come only from the seed script. */
export const registerUser = async (input: z.output<typeof registerSchema>) => {
  const { password, ...profile } = input;
  const [user] = await db
    .insert(users)
    .values({ ...profile, passwordHash: await hashPassword(password) })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!user) {
    const message = "An account with this email already exists";
    throw new ApiError(409, message, { fields: { email: [message] } });
  }
  return user.id;
};

export const checkCredentials = async ({ email, password }: z.output<typeof loginSchema>) => {
  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, email));
  const valid = await verifyPassword(password, user?.passwordHash);
  if (!valid) throw new ApiError(401, "Incorrect email or password");
  return user.id;
};

export const updateProfile = async (
  userId: string,
  changes: z.output<typeof updateProfileSchema>,
) => {
  await db.update(users).set(changes).where(eq(users.id, userId));
};
