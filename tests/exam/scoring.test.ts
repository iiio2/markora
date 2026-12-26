import { describe, expect, it } from "vitest";
import {
  type AnsweredQuestion,
  breakdown,
  isPass,
  type MarkingRules,
  type OptionKey,
  tally,
} from "@/lib/exam/scoring";

const rules: MarkingRules = { marksCorrect: "1.00", marksIncorrect: "-0.50", passPercentage: "40.00" };
const answers = (count: number, selectedAnswer: OptionKey | null, place = ["ICT", "Memory"]) =>
  Array.from(
    { length: count },
    (): AnsweredQuestion => ({
      subjectName: place[0],
      topicName: place[1],
      correctAnswer: "A",
      selectedAnswer,
    }),
  );
const mix = (correct: number, incorrect: number, unanswered: number) => [
  ...answers(correct, "A"),
  ...answers(incorrect, "B"),
  ...answers(unanswered, null),
];

describe("tally", () => {
  it.each([
    ["all correct", mix(50, 0, 0), 50, 100],
    ["all wrong", mix(0, 50, 0), -25, -50],
    ["all skipped", mix(0, 0, 50), 0, 0],
    ["mixed", mix(30, 11, 9), 24.5, 49],
    ["no questions", [], 0, 0],
  ])("scores %s", (_name, questions, score, percentage) => {
    expect(tally(questions, rules)).toMatchObject({
      score,
      percentage,
      total: questions.length,
      totalMarks: questions.length,
    });
  });

  it("counts each outcome", () => {
    expect(tally(mix(3, 2, 1), rules)).toMatchObject({ correct: 3, incorrect: 2, unanswered: 1 });
  });

  it("uses custom marking without rounding drift", () => {
    const custom = { ...rules, marksCorrect: "1.10", marksIncorrect: "-0.33" };
    expect(tally(mix(3, 1, 0), custom)).toMatchObject({ score: 2.97, totalMarks: 4.4, percentage: 67.5 });
    expect(tally(mix(1, 1, 0), { ...rules, marksIncorrect: "0.00" }).score).toBe(1);
  });
});

describe("isPass", () => {
  const passes = (questions: AnsweredQuestion[], passPercentage = "40.00") =>
    isPass(tally(questions, rules), { ...rules, passPercentage });

  it("passes at exactly the pass mark and fails just below it", () => {
    expect(passes(mix(20, 0, 30))).toBe(true);
    expect(passes(mix(20, 1, 29))).toBe(false);
  });

  it("does not let rounding turn a fail into a pass", () => {
    // 2 of 3 is 66.666…%, which displays as 66.67%.
    expect(tally(mix(2, 0, 1), rules).percentage).toBe(66.67);
    expect(passes(mix(2, 0, 1), "66.67")).toBe(false);
    expect(passes(mix(2, 0, 1), "66.66")).toBe(true);
  });

  it("handles negative scores", () => {
    expect(passes(mix(0, 5, 0))).toBe(false);
    expect(passes(mix(0, 5, 0), "0.00")).toBe(false);
  });
});

describe("breakdown", () => {
  it("keeps same-named topics in different subjects apart", () => {
    const result = breakdown(
      [
        ...answers(2, "A", ["English", "Literature"]),
        ...answers(1, "B", ["Bangla", "Literature"]),
        ...answers(1, null, ["English", "Grammar"]),
      ],
      rules,
    );
    expect(result.map((row) => [row.subject, row.score, row.total])).toEqual([
      ["Bangla", -0.5, 1],
      ["English", 2, 3],
    ]);
    expect(result[1].topics.map((row) => [row.topic, row.score])).toEqual([
      ["Grammar", 0],
      ["Literature", 2],
    ]);
  });
});
