import { ApiError } from "./api";

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

const codeOf = (error: unknown): unknown => {
  if (!(error instanceof Error)) return undefined;
  // Drizzle wraps the driver's error, which carries the Postgres code.
  return "code" in error ? error.code : codeOf(error.cause);
};

type Messages = { duplicate?: string; reference?: string };

/** Turns a broken database constraint into a clear 409, and passes on anything else. */
export const explainConflicts = async <T>(query: PromiseLike<T>, messages: Messages) => {
  try {
    return await query;
  } catch (error) {
    const code = codeOf(error);
    if (code === UNIQUE_VIOLATION && messages.duplicate) throw new ApiError(409, messages.duplicate);
    if (code === FOREIGN_KEY_VIOLATION && messages.reference) {
      throw new ApiError(409, messages.reference);
    }
    throw error;
  }
};
