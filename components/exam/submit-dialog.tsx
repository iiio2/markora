import { useState } from "react";
import { RequestError } from "@/lib/api-client";
import { plural } from "@/lib/format";
import { Button } from "../button";
import { Dialog } from "../dialog";
import { Notice } from "../notice";
import { describeUnanswered } from "./palette";

export const SubmitDialog = ({
  open,
  onClose,
  unanswered,
  marked,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  unanswered: number;
  marked: number;
  onSubmit: () => Promise<void>;
}) => {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await onSubmit();
    } catch (cause) {
      if (!(cause instanceof RequestError)) throw cause;
      setError(cause.message);
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Submit your exam?">
      <div className="flex flex-col gap-4">
        <p className="text-lg">
          <strong>{describeUnanswered(unanswered)}</strong>
          {marked > 0 && ` ${plural(marked, "question")} marked for review.`} You cannot change your
          answers after this.
        </p>
        {error && <Notice kind="error">{error}</Notice>}
        <Button pending={pending} onClick={submit}>
          {pending ? "Submitting…" : "Submit exam"}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Keep going
        </Button>
      </div>
    </Dialog>
  );
};
