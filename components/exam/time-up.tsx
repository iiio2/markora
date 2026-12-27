import { useEffect, useEffectEvent, useRef } from "react";
import { Button } from "../button";
import { EmptyState } from "../empty-state";

/** Shown while the server confirms that time has run out. */
export const TimeUp = ({ failed, onRetry }: { failed: boolean; onRetry: () => void }) => {
  const ref = useRef<HTMLElement>(null);
  const retry = useEffectEvent(onRetry);

  // Replaces the whole exam, so screen readers need to be taken to it.
  useEffect(() => ref.current?.focus(), []);
  useEffect(() => {
    if (!failed) return;
    const listener = () => retry();
    window.addEventListener("online", listener);
    return () => window.removeEventListener("online", listener);
  }, [failed]);

  return (
    <>
      {/* Keeps the exam's header in place while its result is on the way. */}
      <div aria-hidden="true" className="h-18 border-b-8 border-edge bg-ink" />
      <main ref={ref} tabIndex={-1} className="mx-auto w-full max-w-4xl px-4 py-8 outline-none">
        <EmptyState
          as="h1"
          title="Time is up"
          message={
            failed
              ? "We could not reach Markora to get your score. The answers saved before time ran out will be counted."
              : "Scoring your exam…"
          }
        >
          {failed && <Button onClick={onRetry}>Try again</Button>}
        </EmptyState>
      </main>
    </>
  );
};
