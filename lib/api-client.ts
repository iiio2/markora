import type { ApiErrorBody, ApiErrorCode } from "@/lib/server/api";

/** A failed request. The message is always safe to show to the user. */
export class RequestError extends Error {
  readonly code?: ApiErrorCode;
  readonly fields: Record<string, string[] | undefined>;

  constructor(
    /** 0 when the server could not be reached. */
    readonly status: number,
    { error, code, fields = {} }: ApiErrorBody,
  ) {
    super(error);
    this.code = code;
    this.fields = fields;
  }
}

/** Long enough for a slow phone connection, short enough that a dead one is noticed. */
const TIMEOUT_MS = 20_000;
/** Matches the time limit of the AI routes. */
export const AI_TIMEOUT_MS = 60_000;

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  timeoutMs?: number;
};

export const request = async <T>(
  path: string,
  { method = "GET", body, timeoutMs = TIMEOUT_MS }: RequestOptions = {},
) => {
  const send = async () => {
    const response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    // A proxy or a crash can answer with HTML instead of JSON.
    return { response, data: await response.json().catch(() => null) };
  };
  const { response, data } = await send().catch(() => {
    throw new RequestError(0, {
      error: "Could not reach Markora. Check your connection and try again.",
    });
  });
  if (!response.ok || data === null) {
    throw new RequestError(
      response.status,
      data?.error ? data : { error: "Something went wrong. Please try again." },
    );
  }
  return data as T;
};
