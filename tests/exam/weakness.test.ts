import { describe, expect, it } from "vitest";
import { marksLost, mostLostFirst } from "@/lib/exam/weakness";

describe("marks lost", () => {
  it("counts a wrong answer as the missed mark plus the deduction", () => {
    expect(marksLost({ score: 5, totalMarks: 5 })).toBe(0);
    expect(marksLost({ score: 0, totalMarks: 5 })).toBe(5);
    expect(marksLost({ score: -2.5, totalMarks: 5 })).toBe(7.5);
  });

  it("stays exact with custom marking", () => {
    expect(marksLost({ score: 0.1, totalMarks: 0.3 })).toBe(0.2);
  });

  it("puts the biggest loss first and leaves the original order alone", () => {
    const rows = [
      { name: "full", score: 5, totalMarks: 5 },
      { name: "negative", score: -2.5, totalMarks: 5 },
      { name: "half", score: 2.5, totalMarks: 5 },
    ];
    expect(mostLostFirst(rows).map(({ name }) => name)).toEqual(["negative", "half", "full"]);
    expect(rows[0].name).toBe("full");
  });
});
