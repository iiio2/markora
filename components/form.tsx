import { useRouter } from "next/router";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { RequestError } from "@/lib/api-client";
import { authPath, safeNextPath } from "@/lib/paths";
import { Button } from "./button";
import { Notice } from "./notice";

type FormProps = {
  /** Sends the values. Throw a RequestError to show its message and field errors. */
  onSubmit: (values: FormData) => Promise<unknown>;
  submitLabel: string;
  pendingLabel: string;
  successMessage?: string;
  /** Receives the first error for a field, if it has one. */
  children: (errorFor: (field: string) => string | undefined) => ReactNode;
};

export const Form = ({
  onSubmit,
  submitLabel,
  pendingLabel,
  successMessage,
  children,
}: FormProps) => {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<"idle" | "pending" | "done">("idle");
  const [error, setError] = useState<RequestError | null>(null);

  useEffect(() => {
    if (error) formRef.current?.querySelector<HTMLElement>("[aria-invalid]")?.focus();
  }, [error]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "pending") return;
    const values = new FormData(event.currentTarget);
    setStatus("pending");
    setError(null);
    try {
      await onSubmit(values);
      setStatus("done");
    } catch (cause) {
      if (!(cause instanceof RequestError)) throw cause;
      if (cause.code === "login_required") {
        await router.push(authPath("/login", safeNextPath(router.asPath)));
        return;
      }
      setError(cause);
      setStatus("idle");
    }
  };

  return (
    // POST keeps passwords out of the URL if the form is sent before the page's script has loaded.
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-5"
    >
      {children((field) => error?.fields[field]?.[0])}
      {/* Next to the button, so it is on screen when the button is tapped. */}
      {error && <Notice kind="error">{error.message}</Notice>}
      {status === "done" && successMessage && <Notice kind="success">{successMessage}</Notice>}
      <Button type="submit" pending={status === "pending"}>
        {status === "pending" ? pendingLabel : submitLabel}
      </Button>
    </form>
  );
};
