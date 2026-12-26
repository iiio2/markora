import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export type ApiErrorBody = { error: string; fields?: Record<string, string[] | undefined> };

/** An error whose message is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields?: ApiErrorBody["fields"],
  ) {
    super(message);
  }
}

export const parseBody = <T extends z.ZodType>(req: NextApiRequest, schema: T): z.output<T> => {
  const result = schema.safeParse(req.body);
  if (result.success) return result.data;
  const { formErrors, fieldErrors } = z.flattenError(result.error);
  throw new ApiError(400, formErrors[0] ?? "Check the highlighted fields", fieldErrors);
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
        const body: ApiErrorBody = { error: error.message, fields: error.fields };
        return res.status(error.status).json(body);
      }
      console.error(`${req.method} ${req.url?.split("?")[0]} failed:`, error);
      return res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  };
