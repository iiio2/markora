import { useRouter } from "next/router";
import { useState } from "react";
import { RequestError } from "@/lib/api-client";
import { goToLogin } from "@/lib/paths";

/** Runs a request from a button: one at a time, keeping its error, and via login if needed. */
export const useAction = <Args extends unknown[]>(action: (...args: Args) => Promise<unknown>) => {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<RequestError | null>(null);

  const run = async (...args: Args) => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await action(...args);
    } catch (cause) {
      if (!(cause instanceof RequestError)) throw cause;
      if (cause.code === "login_required") {
        await goToLogin(router);
        return;
      }
      setError(cause);
    }
    setPending(false);
  };

  return { run, pending, error };
};
