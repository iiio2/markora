import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";

type CallOptions = {
  method?: string;
  body?: unknown;
  cookie?: string;
  headers?: Record<string, string>;
  query?: Record<string, string>;
};

/** Loses the same things a real request does, such as undefined fields and Date objects. */
const throughJson = (value: unknown) => JSON.parse(JSON.stringify(value));

/** Calls an API route directly. `cookie` is the session cookie value from an earlier call. */
export const callApi = async (
  handler: NextApiHandler,
  { method = "GET", body, cookie, headers = {}, query = {} }: CallOptions = {},
) => {
  const responseHeaders = new Map<string, string>();
  const result = { status: 200, body: undefined as any };

  const req = {
    method,
    body: body === undefined ? undefined : throughJson(body),
    query,
    url: "/api/test",
    headers: { host: "localhost:3000", ...headers },
    cookies: cookie ? { markora_session: cookie } : {},
  } as unknown as NextApiRequest;
  const res = {
    setHeader: (name: string, value: string | number) =>
      responseHeaders.set(name.toLowerCase(), String(value)),
    status(code: number) {
      result.status = code;
      return this;
    },
    json(value: unknown) {
      result.body = throughJson(value);
    },
  } as unknown as NextApiResponse;

  await handler(req, res);
  const setCookie = responseHeaders.get("set-cookie");
  return {
    ...result,
    headers: responseHeaders,
    cookie: setCookie?.match(/^markora_session=([^;]*)/)?.[1],
  };
};
