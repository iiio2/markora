import { type ReactNode, useEffect, useId, useRef } from "react";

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
      <h2 id={titleId} className="text-2xl font-bold">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </dialog>
  );
};
