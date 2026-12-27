import type { Changes } from "./save-queue";

/**
 * Keeps the current question and any unsaved answers on the device, so they survive a refresh or a
 * closed tab while offline. Storage can be full or blocked, and the exam must work without it.
 */
const PREFIX = "markora-exam:";
const unsavedKey = (attemptId: string) => `${PREFIX}${attemptId}:unsaved`;
const positionKey = (attemptId: string) => `${PREFIX}${attemptId}:position`;

const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The answers are still sent to the server.
  }
};

export const readUnsaved = (attemptId: string) => (read(unsavedKey(attemptId)) ?? {}) as Changes;
export const writeUnsaved = (attemptId: string, changes: Changes) =>
  write(unsavedKey(attemptId), changes);

export const readPosition = (attemptId: string, questionCount: number) => {
  const position = Number(read(positionKey(attemptId)));
  return position >= 1 && position <= questionCount ? position : 1;
};
export const writePosition = (attemptId: string, position: number) =>
  write(positionKey(attemptId), position);

/** Only one exam runs at a time, so this also clears what older ones left behind. */
export const clearExamStorage = () => {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // Nothing was stored.
  }
};
