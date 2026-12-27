import type { ReplySource } from "@/lib/server/ai";

/** Says where a reply came from, so built-in text is never passed off as AI. */
export const AiSource = ({ source, builtFrom }: { source: ReplySource; builtFrom: string }) => (
  <p className="text-muted">
    <strong className="text-ink">{source === "ai" ? "Written by AI." : "Not written by AI."}</strong>{" "}
    {source === "ai"
      ? "It can make mistakes, so check important facts."
      : `The AI is not available right now, so this was built from ${builtFrom}.`}
  </p>
);
