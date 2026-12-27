import { useState } from "react";
import { Button } from "../button";
import { Dialog } from "../dialog";
import { Notice } from "../notice";
import { useAction } from "../use-action";

/** Asks before deleting. */
export const DeleteButton = ({
  ariaLabel,
  title,
  message,
  onDelete,
}: {
  /** For lists, where "Delete" alone does not say what it applies to. */
  ariaLabel?: string;
  title: string;
  message: string;
  onDelete: () => Promise<unknown>;
}) => {
  const [open, setOpen] = useState(false);
  const { run, pending, error } = useAction(async () => {
    await onDelete();
    setOpen(false);
  });

  return (
    <>
      <Button
        variant="secondary"
        aria-label={ariaLabel}
        className="text-danger!"
        onClick={() => setOpen(true)}
      >
        Delete
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <div className="flex flex-col gap-4">
          <p className="text-lg break-words">{message}</p>
          {error && <Notice kind="error">{error.message}</Notice>}
          <Button pending={pending} onClick={() => run()}>
            {pending ? "Deleting…" : "Delete"}
          </Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </>
  );
};
