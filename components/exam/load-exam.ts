import { request } from "@/lib/api-client";
import type { Serialized } from "@/lib/serialized";
import type { getAttemptState } from "@/lib/server/attempts";

type AttemptState = Serialized<Awaited<ReturnType<typeof getAttemptState>>>;

/** Loads a running exam, or null if it has ended. The server ends it here if time has run out. */
export const loadExam = async (attemptId: string) => {
  const sentAt = Date.now();
  const state = await request<AttemptState>(`/api/attempts/${attemptId}`);
  if (state.status === "submitted") return null;

  // The server read its clock about halfway through the request.
  const clockOffset = Date.parse(state.serverTime) - (sentAt + Date.now()) / 2;
  /** When time runs out, by this device's clock, which may be wrong. */
  const deadline = Date.parse(state.expiresAt) - clockOffset;
  return { ...state, deadline };
};

export type RunningExam = NonNullable<Awaited<ReturnType<typeof loadExam>>>;
export type ExamQuestion = RunningExam["questions"][number];
