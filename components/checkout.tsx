import { useRouter } from "next/router";
import { useState } from "react";
import { request } from "@/lib/api-client";
import { plural } from "@/lib/format";
import { refreshPage } from "@/lib/paths";
import { Button } from "./button";
import { Dialog } from "./dialog";
import { Notice } from "./notice";
import { useAction } from "./use-action";

/** Takes no payment, and says so before and at the last step. */
export const Checkout = ({
  durationDays,
  onDone,
}: {
  durationDays: number;
  onDone: () => void;
}) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { run, pending, error } = useAction(async () => {
    await request("/api/checkout", { method: "POST", body: { plan: "pro" } });
    await refreshPage(router);
    onDone();
  });

  return (
    <>
      <Button onClick={() => setOpen(true)}>Get Pro</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Simulated checkout">
        <div className="flex flex-col gap-4">
          <p className="rounded-md border-2 border-review p-3 text-lg font-semibold text-review">
            This is a demo. No payment is taken, and we never ask for card details.
          </p>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 border-y border-line py-3 text-lg">
            <dt>Markora Pro</dt>
            <dd className="text-right">{plural(durationDays, "day")}</dd>
            <dt className="font-bold">You pay</dt>
            <dd className="text-right font-bold">Nothing</dd>
          </dl>
          {error && <Notice kind="error">{error.message}</Notice>}
          <Button pending={pending} onClick={() => run()}>
            {pending ? "Starting Pro…" : "Complete simulated checkout"}
          </Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Not now
          </Button>
        </div>
      </Dialog>
    </>
  );
};
