import { type MouseEvent, type ReactNode, useRef, useState } from "react";
import { ChevronIcon } from "./icons";
import { slide } from "./motion";

/**
 * A heading that opens and closes the content below it. Built on the browser's own details
 * element, so it works before the page's script has loaded and the browser's search can open it.
 * Children of a parent `group` can follow the state with `data-expanded`.
 */
export const Accordion = ({
  summary,
  summaryClassName = "",
  className = "",
  open = false,
  children,
}: {
  summary: ReactNode;
  summaryClassName?: string;
  className?: string;
  /** Whether it starts open. */
  open?: boolean;
  children: ReactNode;
}) => {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // Changes at the start of closing, while the details element stays open until the end.
  const [expanded, setExpanded] = useState(open);

  const toggle = (event: MouseEvent) => {
    const [details, content] = [detailsRef.current, contentRef.current];
    if (!details || !content) return;
    event.preventDefault();
    const opening = !expanded;
    setExpanded(opening);
    if (opening) details.open = true;
    slide(content, opening, () => {
      details.open = opening;
    });
  };

  return (
    <details
      ref={detailsRef}
      open={open}
      data-expanded={expanded || undefined}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
      className={`group/accordion ${className}`}
    >
      <summary
        onClick={toggle}
        className={`flex cursor-pointer list-none [&::-webkit-details-marker]:hidden ${summaryClassName}`}
      >
        {summary}
        <span className="shrink-0 transition-transform duration-300 group-data-expanded/accordion:rotate-180 motion-reduce:transition-none">
          <ChevronIcon />
        </span>
      </summary>
      {/* Keeps the margins of its content inside, so they count towards the height. */}
      <div ref={contentRef} className="flow-root">
        {children}
      </div>
    </details>
  );
};
