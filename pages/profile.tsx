import type { InferGetServerSidePropsType } from "next";
import { useRouter } from "next/router";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { Form } from "@/components/form";
import { AppLayout } from "@/components/layout";
import { Notice } from "@/components/notice";
import { PageHead } from "@/components/page-head";
import { BatchField, NameField, readProfile } from "@/components/profile-fields";
import { request } from "@/lib/api-client";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { formatDate, plural } from "@/lib/format";
import { userPage } from "@/lib/server/page";
import { getPlans } from "@/lib/server/subscriptions";

export const getServerSideProps = userPage(async () => ({
  props: { freePlan: (await getPlans()).free },
}));

const LogOutButton = () => {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const logOut = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await request("/api/auth/logout", { method: "POST" });
      await router.push("/login");
    } catch (cause) {
      setError((cause as Error).message);
      setPending(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {error && <Notice kind="error">{error}</Notice>}
      <Button variant="secondary" pending={pending} onClick={logOut}>
        {pending ? "Logging out…" : "Log out"}
      </Button>
    </div>
  );
};

export default function ProfilePage({
  user,
  freePlan,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return (
    <AppLayout>
      <PageHead title="Profile" />
      <div className="mx-auto flex max-w-md flex-col gap-8">
        <h1 className="text-3xl font-bold">Profile</h1>

        <section className="rounded-lg bg-ink p-4 text-paper">
          <h2 className="text-2xl font-extrabold">
            {user.plan === "pro" ? "Pro plan" : "Free plan"}
          </h2>
          <p className="mt-1 text-paper/85">
            {user.proExpiresAt
              ? `Active until ${formatDate(user.proExpiresAt)}`
              : `${plural(freePlan.practicePerDay, "practice question")} and ${plural(
                  freePlan.quickRunsPerDay,
                  EXAM_NAMES.quick_commute,
                )} a day`}
          </p>
          <ButtonLink href="/pricing" variant="signal" className="mt-4">
            {user.plan === "pro" ? "See what Pro includes" : "Get Pro"}
          </ButtonLink>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="text-xl font-bold">Your details</h2>
          <div>
            <p className="font-semibold">Email</p>
            <p className="text-lg break-words text-muted">{user.email}</p>
          </div>
          <Form
            submitLabel="Save changes"
            pendingLabel="Saving…"
            successMessage="Changes saved"
            onSubmit={(values) =>
              request("/api/me", { method: "PATCH", body: readProfile(values) })
            }
          >
            {(errorFor) => (
              <>
                <NameField defaultValue={user.name} error={errorFor("name")} />
                <BatchField
                  defaultValue={user.targetBcsBatch ?? undefined}
                  error={errorFor("targetBcsBatch")}
                />
              </>
            )}
          </Form>
        </section>

        <LogOutButton />
      </div>
    </AppLayout>
  );
}
