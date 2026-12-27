import { fallbackProvider } from "./fallback";
import { createOpenAiProvider } from "./openai";
import type { AiProvider } from "./types";

/** Shown in the UI, so users know when a reply did not come from the AI model. */
export type ReplySource = "ai" | "fallback";

const reasonFor = (error: unknown) => {
  if (!(error instanceof Error)) return "unknown error";
  return "status" in error && error.status ? `${error.name} (${error.status})` : error.message;
};

export const isAiEnabled = () => Boolean(process.env.OPENAI_API_KEY);

export const askFallback = async <T>(ask: (provider: AiProvider) => Promise<T>) => ({
  reply: await ask(fallbackProvider),
  source: "fallback" as ReplySource,
});

/** Asks OpenAI when a key is set, and otherwise or on any failure uses the fallback. */
export const askAi = async <T>(ask: (provider: AiProvider) => Promise<T>) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const reply = await ask(createOpenAiProvider(apiKey));
      return { reply, source: "ai" as ReplySource };
    } catch (error) {
      console.error("AI request failed, using the fallback:", reasonFor(error));
    }
  }
  return askFallback(ask);
};
