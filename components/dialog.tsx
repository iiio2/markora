import { type ReactNode, useEffect, useId, useRef } from "react";
import { CloseIcon } from "./icons";

/** A modal built on the browser's own dialog, which traps focus, closes on Escape and restores focus. */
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
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-line bg-paper p-5 text-ink backdrop:bg-ink/60"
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
