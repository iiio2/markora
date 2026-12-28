type Counts = {
  correctCount: number | null;
  incorrectCount: number | null;
  unansweredCount: number | null;
};

/** How the questions split. Decorative, so write the same counts next to it. */
export const OutcomeBar = ({ correctCount, incorrectCount, unansweredCount }: Counts) => {
  const parts = [
    { color: "bg-success", count: correctCount ?? 0 },
    { color: "bg-danger", count: incorrectCount ?? 0 },
    { color: "bg-line", count: unansweredCount ?? 0 },
  ].filter(({ count }) => count > 0);

  return (
    <div aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-full">
      {parts.map(({ color, count }) => (
        <span key={color} className={color} style={{ flexGrow: count }} />
      ))}
    </div>
  );
};
