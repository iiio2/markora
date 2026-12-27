import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Changes, SaveQueue } from "@/components/exam/save-queue";
import { RequestError } from "@/lib/api-client";

const offline = () => new RequestError(0, { error: "offline" });

/** A queue whose sends stay open until the test settles them. */
const setUp = (unsaved: Changes = {}) => {
  const calls: { sent: unknown; resolve: () => void; reject: (error: Error) => void }[] = [];
  const log = { unsaved: unsaved as Changes, statuses: [] as string[], rejected: vi.fn() };
  const queue = new SaveQueue({
    unsaved,
    send: (position, change) =>
      new Promise<void>((resolve, reject) => {
        calls.push({ sent: { position, ...change }, resolve, reject });
      }),
    onUnsaved: (changes) => {
      log.unsaved = changes;
    },
    onStatus: (status) => log.statuses.push(status),
  });
  queue.start(log.rejected);
  const settle = () => vi.advanceTimersByTimeAsync(0);
  return { queue, calls, log, settle, sent: () => calls.map((call) => call.sent) };
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("SaveQueue", () => {
  it("sends one change at a time, ending with the newest answer", async () => {
    const { queue, calls, sent, settle, log } = setUp();
    queue.add(1, { selectedAnswer: "A" });
    queue.add(1, { selectedAnswer: "B" });
    queue.add(1, { selectedAnswer: "C" });
    expect(sent()).toEqual([{ position: 1, selectedAnswer: "A" }]);

    calls[0].resolve();
    await settle();
    expect(sent().slice(1)).toEqual([{ position: 1, selectedAnswer: "C" }]);
    expect(log.unsaved).toEqual({ 1: { selectedAnswer: "C" } });

    calls[1].resolve();
    await settle();
    expect(calls).toHaveLength(2);
    expect(log.unsaved).toEqual({});
    expect(log.statuses.at(-1)).toBe("saved");
  });

  it("keeps changes while offline and retries until they are saved", async () => {
    const { queue, calls, sent, settle, log } = setUp();
    queue.add(1, { selectedAnswer: "A" });
    calls[0].reject(offline());
    await settle();
    expect(log.statuses.at(-1)).toBe("waiting");
    expect(log.unsaved).toEqual({ 1: { selectedAnswer: "A" } });

    await vi.advanceTimersByTimeAsync(3_000);
    calls[1].reject(new RequestError(500, { error: "crash" }));
    await vi.advanceTimersByTimeAsync(6_000);
    expect(sent()).toEqual(Array(3).fill({ position: 1, selectedAnswer: "A" }));
    calls[2].resolve();
    await settle();
    expect(log.unsaved).toEqual({});
  });

  it("merges an answer and a review mark, keeping a cleared answer", async () => {
    const { queue, calls, sent, settle } = setUp();
    queue.add(1, { selectedAnswer: "A" });
    calls[0].reject(offline());
    await settle();
    queue.add(1, { markedForReview: true });
    calls[1].reject(offline());
    await settle();
    queue.add(1, { selectedAnswer: null });
    expect(sent().at(-1)).toEqual({ position: 1, selectedAnswer: null, markedForReview: true });
  });

  it("does not retry a change the server refused", async () => {
    const { queue, calls, settle, log } = setUp();
    const ended = new RequestError(409, { error: "ended", code: "exam_ended" });
    queue.add(1, { selectedAnswer: "A" });
    calls[0].reject(ended);
    await settle();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(1);
    expect(log.rejected).toHaveBeenCalledExactlyOnceWith(ended);
  });

  it("tells the submit button whether everything was saved", async () => {
    const { queue, calls, settle } = setUp({ 3: { selectedAnswer: "D" } });
    const failed = queue.flush();
    expect(calls).toHaveLength(1);
    calls[0].reject(offline());
    expect(await failed).toBe(false);

    const saved = queue.flush();
    calls[1].resolve();
    await settle();
    expect(await saved).toBe(true);
  });

  it("stops retrying when paused", async () => {
    const { queue, calls, settle } = setUp();
    queue.add(1, { selectedAnswer: "A" });
    calls[0].reject(offline());
    await settle();
    queue.pause();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(1);
  });
});
