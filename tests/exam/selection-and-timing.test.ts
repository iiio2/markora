import { describe, expect, it } from "vitest";
import { selectQuestions } from "@/lib/exam/selection";
import { startOfDhakaDay } from "@/lib/exam/timing";

const pool = (perSubject: number[]) =>
  perSubject.flatMap((size, subjectId) =>
    Array.from({ length: size }, (_, i) => ({ id: subjectId * 1000 + i, subjectId })),
  );
const countPerSubject = (questions: { subjectId: number }[]) => {
  const counts: Record<number, number> = {};
  for (const { subjectId } of questions) counts[subjectId] = (counts[subjectId] ?? 0) + 1;
  return counts;
};

describe("selectQuestions", () => {
  it("spreads questions evenly over subjects", () => {
    const picked = selectQuestions(pool([10, 10, 10, 10, 10]), 25);
    expect(countPerSubject(picked)).toEqual({ 0: 5, 1: 5, 2: 5, 3: 5, 4: 5 });
  });

  it("fills up from larger subjects when one runs out", () => {
    expect(countPerSubject(selectQuestions(pool([2, 10]), 8))).toEqual({ 0: 2, 1: 6 });
  });

  it("uses the whole pool without repeats when it is too small", () => {
    const picked = selectQuestions(pool([3, 4]), 100);
    expect(picked).toHaveLength(7);
    expect(new Set(picked.map((question) => question.id)).size).toBe(7);
    expect(selectQuestions([], 10)).toEqual([]);
  });

  it("varies between attempts and leaves the pool alone", () => {
    const questions = pool([10, 10]);
    const before = structuredClone(questions);
    const orders = Array.from({ length: 5 }, () =>
      selectQuestions(questions, 20)
        .map((question) => question.id)
        .join(),
    );
    expect(new Set(orders).size).toBeGreaterThan(1);
    expect(questions).toEqual(before);
  });
});

describe("startOfDhakaDay", () => {
  it.each([
    ["just before midnight in Dhaka", "2026-12-26T17:59:59.999Z", "2026-12-25T18:00:00.000Z"],
    ["exactly midnight in Dhaka", "2026-12-26T18:00:00.000Z", "2026-12-26T18:00:00.000Z"],
    ["morning in Dhaka", "2026-12-27T02:00:00.000Z", "2026-12-26T18:00:00.000Z"],
  ])("handles %s", (_name, now, expected) => {
    expect(startOfDhakaDay(new Date(now)).toISOString()).toBe(expected);
  });
});
