import { asc, eq } from "drizzle-orm";
import { appSettings, examSettings } from "@/db/schema";
import type { Database } from "./db";

export type ExamMode = (typeof examSettings.$inferSelect)["mode"];

export const getAppSettings = async (db: Database) => {
  const [settings] = await db.select().from(appSettings);
  if (!settings) throw new Error("App settings are missing. Run `pnpm db:seed`.");
  return settings;
};

export const getExamSettings = async (db: Database, mode: ExamMode) => {
  const [settings] = await db.select().from(examSettings).where(eq(examSettings.mode, mode));
  if (!settings) throw new Error(`Settings for ${mode} are missing. Run \`pnpm db:seed\`.`);
  return settings;
};

export const listExamSettings = (db: Database) =>
  db.select().from(examSettings).orderBy(asc(examSettings.mode));
