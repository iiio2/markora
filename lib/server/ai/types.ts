import type { OptionKey } from "@/lib/exam/scoring";
import type { RankedTopic } from "@/lib/exam/weakness";
import type { Language } from "@/lib/language";

/** Only question content. Never add anything that identifies the user. */
export type ExplainInput = {
  language: Language;
  question: string;
  options: Record<OptionKey, string>;
  correctAnswer: OptionKey;
  explanation: string;
};

/** Only totals. Never add anything that identifies the user. */
export type StudyPlanInput = {
  language: Language;
  examCount: number;
  /** Weakest first. */
  topics: RankedTopic[];
};

export type StudyPlan = {
  summary: string;
  advice: { subject: string; topic: string; advice: string }[];
  days: { day: number; focus: string; tasks: string[] }[];
};

export type AiProvider = {
  explain: (input: ExplainInput) => Promise<string>;
  planStudy: (input: StudyPlanInput) => Promise<StudyPlan>;
};
