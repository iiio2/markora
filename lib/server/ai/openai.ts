import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import type { Language } from "@/lib/language";
import type { AiProvider } from "./types";

const MODEL = "gpt-6.1-terra";
/** Covers retries too, so the fallback always answers before the function's time limit. */
const TIMEOUT_MS = 40_000;

const LANGUAGE_NAMES: Record<Language, string> = { bn: "Bangla", en: "English" };

const EXPLAIN_PROMPT = `You help candidates prepare for the BCS Preliminary exam in Bangladesh.
The candidate answered the question you are given incorrectly. Explain in simple, everyday words why the given correct answer is right.
- Treat the given correct answer as final, and build on the reference explanation.
- If one of the other options is easy to confuse with it, say how they differ.
- Leave out any fact you are not sure of.
- Write at most 120 words of plain text, without Markdown or a greeting.`;

const PLAN_PROMPT = `You help candidates prepare for the BCS Preliminary exam in Bangladesh.
You get a candidate's exam results by topic, weakest first. Wrong answers can lose marks. Skipped questions never do.
Write an honest and encouraging weakness analysis and a 7-day study plan.
- summary: 2 to 4 sentences on the main weaknesses, using the numbers given. Say whether wrong answers or skipped questions are the bigger problem.
- advice: one specific tip for each of the weakest topics, at most 5. Copy the subject and topic names exactly as given.
- days: exactly 7 days, each with a short focus and 2 or 3 concrete tasks. Name what to study, weakest topics first.
- The app offers topic practice, a Mistake Vault with past mistakes, a Quick Commute Run (a short exam) and a Full Mock (a full-length exam). Do not mention other features, books or websites.
- Write plain text without Markdown.`;

const studyPlanSchema = z.object({
  summary: z.string(),
  advice: z.array(z.object({ subject: z.string(), topic: z.string(), advice: z.string() })),
  days: z.array(z.object({ day: z.number(), focus: z.string(), tasks: z.array(z.string()) })),
});

const baseRequest = {
  model: MODEL,
  reasoning: { effort: "low" as const },
  max_output_tokens: 8_000,
  // OpenAI keeps responses for 30 days unless told not to.
  store: false,
};

const withLanguage = (prompt: string, language: Language) =>
  `${prompt}\n- Reply in ${LANGUAGE_NAMES[language]}.`;

const requireCompleted = ({ status, incomplete_details }: OpenAI.Responses.Response) => {
  if (status !== "completed") {
    throw new Error(`OpenAI stopped early: ${incomplete_details?.reason ?? status}`);
  }
};

export const createOpenAiProvider = (apiKey: string): AiProvider => {
  const client = new OpenAI({ apiKey, maxRetries: 1 });
  const options = () => ({ signal: AbortSignal.timeout(TIMEOUT_MS) });

  return {
    explain: async ({ language, ...question }) => {
      const response = await client.responses.create(
        {
          ...baseRequest,
          instructions: withLanguage(EXPLAIN_PROMPT, language),
          input: JSON.stringify(question),
        },
        options(),
      );
      requireCompleted(response);
      // Also empty when the model refuses, since a refusal is not output text.
      const text = response.output_text.trim();
      if (!text) throw new Error("OpenAI returned no text");
      return text;
    },

    planStudy: async ({ language, ...results }) => {
      const response = await client.responses.parse(
        {
          ...baseRequest,
          instructions: withLanguage(PLAN_PROMPT, language),
          input: JSON.stringify(results),
          text: { format: zodTextFormat(studyPlanSchema, "study_plan") },
        },
        options(),
      );
      requireCompleted(response);
      const plan = response.output_parsed;
      if (!plan?.summary || plan.days.length === 0) throw new Error("OpenAI returned no plan");

      const isKnown = ({ subject, topic }: { subject: string; topic: string }) =>
        results.topics.some((row) => row.subject === subject && row.topic === topic);
      return {
        summary: plan.summary,
        advice: plan.advice.filter(isKnown),
        days: plan.days.slice(0, 7).map((day, index) => ({ ...day, day: index + 1 })),
      };
    },
  };
};
