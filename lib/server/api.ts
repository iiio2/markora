import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** Lets the client react to a specific failure without matching on message text. */
export type ApiErrorCode =
  | "login_required"
  | "pro_required"
  | "daily_limit"
  | "exam_in_progress"
  | "exam_ended"
  | "question_changed";

export type ApiErrorBody = {
  error: string;
  code?: ApiErrorCode;
  /** Messages by field. Nested fields use their full path, such as "limits.masteryStreak". */
  fields?: Record<string, string[] | undefined>;
};

/** An error whose message is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: Omit<ApiErrorBody, "error"> = {},
  ) {
    super(message);
  }
}

export const parseBody = <T extends z.ZodType>(req: NextApiRequest, schema: T): z.output<T> => {
  const result = schema.safeParse(req.body);
  if (result.success) return result.data;
  const { issues } = result.error;
  const fields: Record<string, string[]> = {};
  for (const { path, message } of issues) {
    if (path.length > 0) (fields[path.join(".")] ??= []).push(message);
  }
  const formError = issues.find(({ path }) => path.length === 0);
  throw new ApiError(400, formError?.message ?? "Check the highlighted fields", { fields });
};

export const parseQuery = <T extends z.ZodType>(req: NextApiRequest, schema: T): z.output<T> => {
  const result = schema.safeParse(req.query);
  if (!result.success) throw new ApiError(400, "Invalid request");
  return result.data;
};

/** The `[id]` part of a route. A malformed id gets the same answer as an unknown one. */
export const parseId = (req: NextApiRequest) => {
  const result = z.uuid().safeParse(req.query.id);
  if (!result.success) throw new ApiError(404, "Not found");
  return result.data;
};

/** SameSite cookies do not stop a login forced from another site, so check the origin too. */
const isCrossOrigin = ({ headers: { origin, host } }: NextApiRequest) => {
  if (!origin) return false;
  return !URL.canParse(origin) || new URL(origin).host !== host;
};

/** Routes by method and turns thrown errors into JSON without leaking internal details. */
export const apiRoute =
  (handlers: Partial<Record<Method, NextApiHandler>>): NextApiHandler =>
  async (req: NextApiRequest, res: NextApiResponse) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const method = req.method as Method;
      const handler = Object.hasOwn(handlers, method) ? handlers[method] : undefined;
      if (!handler) {
        res.setHeader("Allow", Object.keys(handlers).join(", "));
        throw new ApiError(405, "Method not allowed");
      }
      if (method !== "GET" && isCrossOrigin(req)) throw new ApiError(403, "Request blocked");
      await handler(req, res);
    } catch (error) {
      if (error instanceof ApiError) {
        const body: ApiErrorBody = { error: error.message, ...error.details };
        return res.status(error.status).json(body);
      }
      console.error(`${req.method} ${req.url?.split("?")[0]} failed:`, error);
      return res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  };
