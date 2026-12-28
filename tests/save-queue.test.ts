import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Changes, SaveQueue } from "@/components/exam/save-queue";
import { RequestError } from "@/lib/api-client";

const offline = () => new RequestError(0, { error: "offline" });
const refused = () => new RequestError(400, { error: "invalid" });

/** A queue whose sends stay open until the test settles them. */
const setUp = (unsaved: Changes = {}) => {
  const calls: { sent: unknown; resolve: () => void; reject: (error: Error) => void }[] = [];
  const log = {
    unsaved: unsaved as Changes,
    statuses: [] as string[],
    onStopped: vi.fn(),
    onRefused: vi.fn(),
  };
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
  queue.start(log);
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

  it("stops, keeping the change, once the exam has ended", async () => {
    const { queue, calls, settle, log } = setUp();
    const ended = new RequestError(409, { error: "ended", code: "exam_ended" });
    queue.add(1, { selectedAnswer: "A" });
    calls[0].reject(ended);
    await settle();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(1);
    expect(log.onStopped).toHaveBeenCalledExactlyOnceWith(ended);
    expect(log.unsaved).toEqual({ 1: { selectedAnswer: "A" } });
  });

  it.each([408, 429])("retries by itself after a temporary %i", async (status) => {
    const { queue, calls, settle, log } = setUp();
    queue.add(1, { selectedAnswer: "A" });
    calls[0].reject(new RequestError(status, { error: "busy" }));
    await vi.advanceTimersByTimeAsync(3_000);
    expect(calls).toHaveLength(2);
    calls[1].resolve();
    await settle();
    expect(log.unsaved).toEqual({});
    expect(log.onRefused).not.toHaveBeenCalled();
  });

  it("drops a refused change, reports what was saved before, and sends the rest", async () => {
    const { queue, calls, sent, settle, log } = setUp();
    queue.add(1, { selectedAnswer: "A" });
    calls[0].resolve();
    await settle();

    queue.add(1, { selectedAnswer: "B" });
    queue.add(2, { selectedAnswer: "C" });
    const flushed = queue.flush();
    calls[1].reject(refused());
    await settle();
    expect(log.onRefused).toHaveBeenCalledExactlyOnceWith(1, { selectedAnswer: "A" });
    expect(sent().at(-1)).toEqual({ position: 2, selectedAnswer: "C" });
    calls[2].resolve();
    await settle();
    expect(log.unsaved).toEqual({});
    expect(log.statuses.at(-1)).toBe("saved");

    // The user must see the loss before submitting, and can then submit.
    expect(await flushed).toBe(false);
    expect(await queue.flush()).toBe(true);
  });

  it("still sends a newer answer after the older one was refused", async () => {
    const { queue, calls, sent, settle, log } = setUp();
    queue.add(1, { selectedAnswer: "A" });
    queue.add(1, { selectedAnswer: "B" });
    calls[0].reject(refused());
    await settle();
    expect(sent().at(-1)).toEqual({ position: 1, selectedAnswer: "B" });
    calls[1].resolve();
    await settle();
    expect(log.unsaved).toEqual({});
    expect(log.onRefused).not.toHaveBeenCalled();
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
