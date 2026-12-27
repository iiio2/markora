import { useRouter } from "next/router";
import { useState } from "react";
import { refreshPage } from "@/lib/paths";
import { Button } from "../button";
import { Dialog } from "../dialog";
import { Field } from "../field";
import { Form } from "../form";

/** Adds or renames something that only has a name. */
export const NameButton = ({
  label,
  ariaLabel,
  title,
  defaultValue,
  onSave,
}: {
  label: string;
  /** For lists, where the label alone does not say what it applies to. */
  ariaLabel?: string;
  title: string;
  defaultValue?: string;
  onSave: (name: string) => Promise<unknown>;
}) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" aria-label={ariaLabel} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <Form
          submitLabel="Save"
          pendingLabel="Saving…"
          onSubmit={async (values) => {
            await onSave(String(values.get("name")));
            await refreshPage(router);
            setOpen(false);
          }}
        >
          {(errorFor) => (
            <Field
              label="Name"
              name="name"
              autoComplete="off"
              maxLength={120}
              defaultValue={defaultValue}
              error={errorFor("name")}
            />
          )}
        </Form>
      </Dialog>
    </>
  );
};
