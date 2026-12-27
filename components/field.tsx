import { type ComponentProps, type ReactNode, useId, useState } from "react";
import { AlertIcon } from "./icons";

type FieldText = { label: string; hint?: string; error?: string };

type ControlProps = {
  id: string;
  className: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

/** The label, hint and error around a control. `children` puts the given props on the control. */
const FieldFrame = ({
  label,
  hint,
  error,
  children,
}: FieldText & { children: (props: ControlProps) => ReactNode }) => {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-muted">
          {hint}
        </p>
      )}
      {children({
        id,
        className: `min-h-12 w-full rounded-md border bg-paper px-3 text-lg transition-colors ${
          error ? "border-2 border-danger" : "border-outline hover:border-ink"
        }`,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy || undefined,
      })}
      {error && (
        <p id={`${id}-error`} className="flex gap-1.5 font-medium text-danger [&>svg]:size-5">
          <AlertIcon />
          {error}
        </p>
      )}
    </div>
  );
};

type FieldProps<Tag extends "input" | "select" | "textarea"> = FieldText & { name: string } & Omit<
    ComponentProps<Tag>,
    keyof ControlProps | "name"
  >;

export const Field = ({ label, hint, error, type = "text", ...input }: FieldProps<"input">) => {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";

  return (
    <FieldFrame label={label} hint={hint} error={error}>
      {({ className, ...control }) => (
        <div className="relative">
          <input
            {...input}
            {...control}
            type={isPassword && visible ? "text" : type}
            className={`${className} ${isPassword ? "pr-20" : ""}`}
          />
          {isPassword && (
            <button
              type="button"
              aria-label={`${visible ? "Hide" : "Show"} password`}
              onClick={() => setVisible(!visible)}
              className="absolute inset-y-0 right-0 min-w-16 rounded-md px-3 font-semibold text-brand"
            >
              {visible ? "Hide" : "Show"}
            </button>
          )}
        </div>
      )}
    </FieldFrame>
  );
};

/** `children` are the options. */
export const SelectField = ({ label, hint, error, ...select }: FieldProps<"select">) => (
  <FieldFrame label={label} hint={hint} error={error}>
    {(control) => <select {...select} {...control} />}
  </FieldFrame>
);

export const TextAreaField = ({ label, hint, error, ...textarea }: FieldProps<"textarea">) => (
  <FieldFrame label={label} hint={hint} error={error}>
    {({ className, ...control }) => (
      <textarea {...textarea} {...control} className={`${className} py-2`} />
    )}
  </FieldFrame>
);
