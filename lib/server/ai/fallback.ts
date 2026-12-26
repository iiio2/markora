import { type RankedTopic, weakTopics } from "@/lib/exam/weakness";
import type { Language } from "@/lib/language";
import type { AiProvider } from "./types";

const STUDY_DAYS = 6;
const ADVICE_TOPICS = 5;

type Totals = { exams: number; total: number; correct: number; incorrect: number; unanswered: number };

type Phrases = {
  answer: (key: string, text: string) => string;
  summary: (totals: Totals) => string;
  weakest: (topic: RankedTopic) => string;
  mostlyWrong: string;
  mostlySkipped: string;
  noWeakness: string;
  advice: (topic: RankedTopic) => string;
  review: (topic: RankedTopic) => string;
  practise: (topic: RankedTopic) => string;
  examFocus: string;
  takeExam: string;
  compare: (accuracy: number) => string;
};

const banglaNumber = new Intl.NumberFormat("bn-BD");
const bn = (value: number) => banglaNumber.format(value);
const percent = (correct: number, total: number) => Math.round((correct / total) * 100);
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

const PHRASES: Record<Language, Phrases> = {
  en: {
    answer: (key, text) => `The correct answer is ${key}: ${text}.`,
    summary: ({ exams, total, correct, incorrect, unanswered }) =>
      `Over your last ${plural(exams, "exam")} you answered ${correct} of ${total} questions correctly (${percent(correct, total)}%), with ${incorrect} wrong and ${unanswered} skipped.`,
    weakest: ({ subject, topic, correct, total }) =>
      `Your weakest topic is ${topic} in ${subject}, with ${correct} of ${total} correct.`,
    mostlyWrong: "You get more questions wrong than you skip, so leave a question blank when you are only guessing.",
    mostlySkipped: "You skip more questions than you get wrong, so covering more topics will help most.",
    noWeakness: "You have not missed a question, so keep your level up with full exams.",
    advice: ({ correct, incorrect, unanswered, total }) =>
      `${correct} of ${total} correct, ${incorrect} wrong, ${unanswered} skipped. ${incorrect >= unanswered ? "Go over your mistakes before trying new questions." : "Learn the basics first, because you left most of these blank."}`,
    review: ({ topic, incorrect, unanswered }) =>
      `Review the ${plural(incorrect + unanswered, `${topic} question`)} you missed in the Mistake Vault.`,
    practise: ({ subject, topic }) => `Practise ${topic} questions in ${subject}.`,
    examFocus: "Exam practice",
    takeExam: "Take a Quick Commute Run under exam conditions.",
    compare: (accuracy) => `Compare your result with your current ${accuracy}% accuracy.`,
  },
  bn: {
    answer: (key, text) => `সঠিক উত্তর ${key}: ${text}।`,
    summary: ({ exams, total, correct, incorrect, unanswered }) =>
      `আপনার শেষ ${bn(exams)}টি পরীক্ষায় ${bn(total)}টি প্রশ্নের মধ্যে ${bn(correct)}টি সঠিক হয়েছে (${bn(percent(correct, total))}%), ${bn(incorrect)}টি ভুল এবং ${bn(unanswered)}টি বাদ গেছে।`,
    weakest: ({ subject, topic, correct, total }) =>
      `আপনার সবচেয়ে দুর্বল টপিক ${topic} (${subject}): ${bn(total)}টির মধ্যে ${bn(correct)}টি সঠিক।`,
    mostlyWrong: "আপনি বাদ দেওয়ার চেয়ে বেশি প্রশ্ন ভুল করছেন, তাই শুধু অনুমান করে উত্তর দেবেন না।",
    mostlySkipped: "আপনি ভুলের চেয়ে বেশি প্রশ্ন বাদ দিচ্ছেন, তাই আরও বেশি টপিক পড়লে সবচেয়ে বেশি লাভ হবে।",
    noWeakness: "আপনি কোনো প্রশ্ন ভুল করেননি বা বাদ দেননি। পূর্ণ পরীক্ষা দিয়ে এই মান ধরে রাখুন।",
    advice: ({ correct, incorrect, unanswered, total }) =>
      `${bn(total)}টির মধ্যে ${bn(correct)}টি সঠিক, ${bn(incorrect)}টি ভুল, ${bn(unanswered)}টি বাদ। ${incorrect >= unanswered ? "নতুন প্রশ্নের আগে নিজের ভুলগুলো দেখে নিন।" : "বেশির ভাগ প্রশ্ন বাদ গেছে, তাই আগে মূল বিষয়গুলো পড়ুন।"}`,
    review: ({ topic, incorrect, unanswered }) =>
      `Mistake Vault থেকে ${topic} টপিকের ${bn(incorrect + unanswered)}টি ভুল বা বাদ যাওয়া প্রশ্ন আবার দেখুন।`,
    practise: ({ subject, topic }) => `${subject} বিষয়ের ${topic} টপিকের প্রশ্ন অনুশীলন করুন।`,
    examFocus: "পরীক্ষার অনুশীলন",
    takeExam: "পরীক্ষার মতো পরিবেশে একটি Quick Commute Run দিন।",
    compare: (accuracy) => `আপনার বর্তমান ${bn(accuracy)}% সঠিকতার সঙ্গে ফলাফল মিলিয়ে দেখুন।`,
  },
};

const sumOf = (topics: RankedTopic[], key: "correct" | "incorrect" | "unanswered" | "total") =>
  topics.reduce((sum, topic) => sum + topic[key], 0);

/** Builds replies from the stored explanation and the user's scores, without calling a model. */
export const fallbackProvider: AiProvider = {
  explain: async ({ language, options, correctAnswer, explanation }) =>
    `${PHRASES[language].answer(correctAnswer, options[correctAnswer])} ${explanation}`,

  planStudy: async ({ language, examCount, topics }) => {
    const text = PHRASES[language];
    const weak = weakTopics(topics);
    const totals: Totals = {
      exams: examCount,
      total: sumOf(topics, "total"),
      correct: sumOf(topics, "correct"),
      incorrect: sumOf(topics, "incorrect"),
      unanswered: sumOf(topics, "unanswered"),
    };
    const pattern = totals.incorrect >= totals.unanswered ? text.mostlyWrong : text.mostlySkipped;
    const diagnosis = weak.length > 0 ? [text.weakest(weak[0]), pattern] : [text.noWeakness];

    const studyDays = weak.slice(0, STUDY_DAYS).map((topic) => ({
      focus: `${topic.subject}: ${topic.topic}`,
      tasks: [text.review(topic), text.practise(topic)],
    }));
    const examDay = {
      focus: text.examFocus,
      tasks: [text.takeExam, text.compare(percent(totals.correct, totals.total))],
    };
    return {
      summary: [text.summary(totals), ...diagnosis].join(" "),
      advice: weak
        .slice(0, ADVICE_TOPICS)
        .map((row) => ({ subject: row.subject, topic: row.topic, advice: text.advice(row) })),
      days: [...studyDays, examDay].map((day, index) => ({ day: index + 1, ...day })),
    };
  },
};
