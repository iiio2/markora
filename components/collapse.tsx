import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { slide } from "./motion";

/** Slides its content open and shut for a button elsewhere. Closed content is not on the page. */
export const Collapse = ({ open, children }: { open: boolean; children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(open);
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);

  useLayoutEffect(() => {
    if (wasOpen.current === open || !ref.current) return;
    wasOpen.current = open;
    // Removed at once, so it is not painted at full height for a moment after closing.
    slide(ref.current, open, open ? undefined : () => flushSync(() => setPresent(false)));
  }, [open]);

  return (
    present && (
      <div ref={ref} className="flow-root">
        {children}
      </div>
    )
  );
};
