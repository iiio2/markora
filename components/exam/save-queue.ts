import { RequestError } from "@/lib/api-client";
import type { OptionKey } from "@/lib/exam/scoring";

export type AnswerChange = { selectedAnswer?: OptionKey | null; markedForReview?: boolean };
/** Unsaved changes by question position. */
export type Changes = Record<number, AnswerChange>;
/** `waiting` means the last save failed and will be tried again. */
export type SaveStatus = "saved" | "saving" | "waiting";

type Options = {
  /** Changes left over from an earlier visit. */
  unsaved: Changes;
  send: (position: number, change: AnswerChange) => Promise<unknown>;
  /** Called whenever the unsaved changes differ, so they can be kept on the device. */
  onUnsaved: (changes: Changes) => void;
  onStatus: (status: SaveStatus) => void;
};

const RETRY_MS = 3_000;
const MAX_RETRY_MS = 15_000;

const isRejection = (error: unknown): error is RequestError =>
  error instanceof RequestError && error.status >= 400 && error.status < 500;

/**
 * Sends changes one at a time, so an older answer can never overwrite a newer one. Repeated changes
 * to a question are merged, and nothing is forgotten until the server has it.
 */
export class SaveQueue {
  private readonly options: Options;
  private readonly unsaved: Map<number, AnswerChange>;
  private sending: Promise<boolean> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private onRejected: ((error: RequestError) => void) | undefined;

  constructor(options: Options) {
    this.options = options;
    this.unsaved = new Map(
      Object.entries(options.unsaved).map(([position, change]) => [Number(position), change]),
    );
  }

  /** Calls `handler` when the server refuses a change, so trying again is pointless. */
  start(handler: (error: RequestError) => void) {
    this.onRejected = handler;
    void this.flush();
  }

  add(position: number, change: AnswerChange) {
    this.unsaved.set(position, { ...this.unsaved.get(position), ...change });
    this.remember();
    void this.flush();
  }

  /** Sends everything now. Resolves to whether it all reached the server. */
  async flush() {
    clearTimeout(this.retryTimer);
    if (this.unsaved.size === 0) return true;
    this.sending ??= this.sendAll();
    return this.sending;
  }

  /** Stops retrying until the next `flush` or `add`. */
  pause() {
    clearTimeout(this.retryTimer);
  }

  /** Clears `sending` in the same step as it stops, so a change added right after is not missed. */
  private async sendAll() {
    while (this.unsaved.size > 0) {
      const [[position, change]] = this.unsaved;
      this.options.onStatus("saving");
      try {
        await this.options.send(position, change);
      } catch (error) {
        this.sending = null;
        this.options.onStatus("waiting");
        if (isRejection(error)) {
          this.onRejected?.(error);
        } else {
          this.failures += 1;
          const delay = Math.min(RETRY_MS * this.failures, MAX_RETRY_MS);
          clearTimeout(this.retryTimer);
          this.retryTimer = setTimeout(() => void this.flush(), delay);
        }
        return false;
      }
      this.failures = 0;
      // If it changed while being sent, the newer version still has to go.
      if (this.unsaved.get(position) === change) this.unsaved.delete(position);
      this.remember();
    }
    this.sending = null;
    this.options.onStatus("saved");
    return true;
  }

  private remember() {
    this.options.onUnsaved(Object.fromEntries(this.unsaved));
  }
}
