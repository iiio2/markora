import { type ReactNode, useEffect, useId, useRef } from "react";
import { CloseIcon } from "./icons";

/**
 * A modal built on the browser's own dialog, which traps focus, closes on Escape and restores focus.
 * On phones it slides up from the bottom, where its buttons are in reach of a thumb.
 */
export const Dialog = ({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open) dialog?.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="mx-0 mt-auto mb-0 w-full max-w-none rounded-t-2xl border-line bg-paper p-5 text-ink transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] backdrop:bg-ink/60 backdrop:transition-opacity backdrop:duration-300 motion-safe:starting:open:translate-y-full starting:open:backdrop:opacity-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:max-w-md sm:rounded-lg sm:border sm:starting:open:opacity-0 sm:motion-safe:starting:open:translate-y-6"
    >
      {/* Left out while closed, so hidden content does not re-render with the page. */}
      {open && (
        <>
          <div className="flex items-start justify-between gap-2">
            <h2 id={titleId} className="pt-1 text-2xl font-bold">
              {title}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="-mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-tint"
            >
              <CloseIcon />
            </button>
          </div>
          <div className="mt-3">{children}</div>
        </>
      )}
    </dialog>
  );
};
