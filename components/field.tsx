import { type ComponentProps, useId, useState } from "react";
import { AlertIcon } from "./icons";

type FieldProps = Omit<ComponentProps<"input">, "id" | "className"> & {
  label: string;
  name: string;
  hint?: string;
  error?: string;
};

export const Field = ({ label, hint, error, type = "text", ...input }: FieldProps) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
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
      <div className="relative">
        <input
          {...input}
          id={id}
          type={isPassword && visible ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`min-h-12 w-full rounded-md border bg-paper px-3 text-lg ${
            isPassword ? "pr-20" : ""
          } ${error ? "border-2 border-danger" : "border-outline"}`}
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
      {error && (
        <p id={`${id}-error`} className="flex gap-1.5 font-medium text-danger">
          <AlertIcon />
          {error}
        </p>
      )}
    </div>
  );
};
