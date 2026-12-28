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

type Handlers = {
  /** No change can be saved any more, because the exam or the login has ended. */
  onStopped: (error: RequestError) => void;
  /** The server refused this one change, so it was dropped. `saved` is what it accepted before. */
  onRefused: (position: number, saved: AnswerChange) => void;
};

const TIMED_OUT = 408;
const TOO_MANY_REQUESTS = 429;

/** What a failed save means for the queue: try again later, give up on all changes, or on this one. */
const failureOf = (error: unknown): "retry" | "stop" | "refuse" => {
  if (!(error instanceof RequestError) || error.status < 400 || error.status >= 500) return "retry";
  if (error.status === TIMED_OUT || error.status === TOO_MANY_REQUESTS) return "retry";
  return error.code === "exam_ended" || error.code === "login_required" ? "stop" : "refuse";
};

/**
 * Sends changes one at a time, so an older answer can never overwrite a newer one. Repeated changes
 * to a question are merged. A change is kept until the server has it or refuses it, and a refused
 * one never holds up the others.
 */
export class SaveQueue {
  private readonly options: Options;
  private readonly unsaved: Map<number, AnswerChange>;
  private readonly saved = new Map<number, AnswerChange>();
  private sending: Promise<boolean> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private handlers: Handlers | undefined;

  constructor(options: Options) {
    this.options = options;
    this.unsaved = new Map(
      Object.entries(options.unsaved).map(([position, change]) => [Number(position), change]),
    );
  }

  start(handlers: Handlers) {
    this.handlers = handlers;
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
    let allSaved = true;
    while (this.unsaved.size > 0) {
      const [[position, change]] = this.unsaved;
      this.options.onStatus("saving");
      try {
        await this.options.send(position, change);
        this.saved.set(position, { ...this.saved.get(position), ...change });
      } catch (error) {
        const failure = failureOf(error);
        if (failure !== "refuse") {
          this.sending = null;
          this.options.onStatus("waiting");
          if (failure === "stop") this.handlers?.onStopped(error as RequestError);
          else this.retryLater();
          return false;
        }
        // A newer version may still be accepted, so only an unchanged one is given up.
        if (this.unsaved.get(position) === change) {
          allSaved = false;
          this.handlers?.onRefused(position, this.saved.get(position) ?? {});
        }
      }
      this.failures = 0;
      // If it changed while being sent, the newer version still has to go.
      if (this.unsaved.get(position) === change) this.unsaved.delete(position);
      this.remember();
    }
    this.sending = null;
    this.options.onStatus("saved");
    return allSaved;
  }

  private retryLater() {
    this.failures += 1;
    const delay = Math.min(RETRY_MS * this.failures, MAX_RETRY_MS);
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => void this.flush(), delay);
  }

  private remember() {
    this.options.onUnsaved(Object.fromEntries(this.unsaved));
  }
}
