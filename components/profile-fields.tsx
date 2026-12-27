import { toLatinDigits } from "@/lib/format";
import { Field } from "./field";

/** Leaves text that is not a number as it is, so the server can point out the mistake. */
const parseBatch = (text: string) => {
  const digits = toLatinDigits(text.trim());
  if (digits === "") return null;
  return /^\d+$/.test(digits) ? Number(digits) : digits;
};

export const readProfile = (values: FormData) => ({
  name: values.get("name"),
  targetBcsBatch: parseBatch(String(values.get("targetBcsBatch"))),
});

export const NameField = (props: { defaultValue?: string; error?: string }) => (
  <Field label="Name" name="name" autoComplete="name" maxLength={100} {...props} />
);

export const BatchField = (props: { defaultValue?: number; error?: string }) => (
  <Field
    label="Target BCS (optional)"
    name="targetBcsBatch"
    hint="The BCS you are preparing for, such as 50"
    inputMode="numeric"
    autoComplete="off"
    {...props}
  />
);
