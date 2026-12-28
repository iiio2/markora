import { countUse } from "../rate-limit";
import { fallbackProvider } from "./fallback";
import { createOpenAiProvider } from "./openai";
import type { AiProvider } from "./types";

/** Shown in the UI, so users know when a reply did not come from the AI model. */
export type ReplySource = "ai" | "fallback";

/**
 * For all users together. Pro is free here, so limits per user alone would let new accounts run up
 * the OpenAI bill.
 */
export const AI_CALLS_PER_DAY = 300;

const requireDailyBudget = async () => {
  const limit = { name: "ai-total", id: "all", max: AI_CALLS_PER_DAY, windowMinutes: 24 * 60 };
  if (!(await countUse(limit)).allowed) throw new Error("the daily limit for all users is used up");
};

const reasonFor = (error: unknown) => {
  if (!(error instanceof Error)) return "unknown error";
  return "status" in error && error.status ? `${error.name} (${error.status})` : error.message;
};

export const isAiEnabled = () => Boolean(process.env.OPENAI_API_KEY);

export const askFallback = async <T>(ask: (provider: AiProvider) => Promise<T>) => ({
  reply: await ask(fallbackProvider),
  source: "fallback" as ReplySource,
});

/** Asks OpenAI when a key is set. Without one, past the daily limit or on failure, uses the fallback. */
export const askAi = async <T>(ask: (provider: AiProvider) => Promise<T>) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      await requireDailyBudget();
      const reply = await ask(createOpenAiProvider(apiKey));
      return { reply, source: "ai" as ReplySource };
    } catch (error) {
      console.error("AI request failed, using the fallback:", reasonFor(error));
    }
  }
  return askFallback(ask);
};
