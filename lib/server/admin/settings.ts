import { eq } from "drizzle-orm";
import type { z } from "zod";
import { appSettings, examSettings } from "@/db/schema";
import type { updateSettingsSchema } from "@/lib/admin-validation";
import { type Database, db } from "../db";
import { type ExamMode, getAppSettings, listExamSettings } from "../settings";

export const getSettings = async (tx: Database = db) => {
  const exams = await listExamSettings(tx);
  const limits = await getAppSettings(tx);
  return {
    exams: exams.map((exam) => ({
      mode: exam.mode,
      questionCount: exam.questionCount,
      durationMinutes: exam.durationMinutes,
      marksCorrect: Number(exam.marksCorrect),
      marksIncorrect: Number(exam.marksIncorrect),
      passPercentage: Number(exam.passPercentage),
    })),
    limits: {
      freePracticePerDay: limits.freePracticePerDay,
      freeQuickRunsPerDay: limits.freeQuickRunsPerDay,
      masteryStreak: limits.masteryStreak,
      proDurationDays: limits.proDurationDays,
    },
  };
};

const hasChanges = (changes: object) => Object.values(changes).some((value) => value !== undefined);

/** Applies to exams started from now on. Attempts keep the rules they began with. */
export const updateSettings = ({ exams, limits }: z.output<typeof updateSettingsSchema>) =>
  db.transaction(async (tx) => {
    for (const mode of Object.keys(exams) as ExamMode[]) {
      const changes = exams[mode];
      if (!changes || !hasChanges(changes)) continue;
      await tx.update(examSettings).set(changes).where(eq(examSettings.mode, mode));
    }
    if (hasChanges(limits)) await tx.update(appSettings).set(limits);
    return getSettings(tx);
  });
