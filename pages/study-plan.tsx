import type { InferGetServerSidePropsType } from "next";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { AppLayout } from "@/components/layout";
import { Notice } from "@/components/notice";
import { PageHead } from "@/components/page-head";
import { ProPrompt } from "@/components/pro-prompt";
import { type Plan, StudyPlan } from "@/components/study-plan";
import { useAction } from "@/components/use-action";
import { AI_TIMEOUT_MS, request } from "@/lib/api-client";
import type { Language } from "@/lib/language";
import { HOME_PATH } from "@/lib/paths";
import { listAttempts } from "@/lib/server/attempts";
import { userPage } from "@/lib/server/page";

export const getServerSideProps = userPage(async (_context, user) => ({
  props: { hasResults: (await listAttempts(user.id)).attempts.length > 0 },
}));

const LANGUAGES: { value: Language; label: string }[] = [
  { value: "bn", label: "বাংলা" },
  { value: "en", label: "English" },
];

const PlanMaker = () => {
  const [language, setLanguage] = useState<Language>("bn");
  const [plan, setPlan] = useState<Plan | null>(null);
  const { run, pending, error } = useAction(async () => {
    // Removed first, so the new plan takes focus even when it replaces an old one.
    setPlan(null);
    setPlan(
      await request<Plan>("/api/ai/study-plan", {
        method: "POST",
        body: { language },
        timeoutMs: AI_TIMEOUT_MS,
      }),
    );
  });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-start gap-4">
        <fieldset>
          <legend className="mb-2 font-semibold">Language of the plan</legend>
          <div className="flex gap-3">
            {LANGUAGES.map(({ value, label }) => (
              <label
                key={value}
                className="flex min-h-12 cursor-pointer items-center gap-2 rounded-md border border-outline bg-paper px-4 text-lg has-checked:border-ink has-checked:bg-tint"
              >
                <input
                  type="radio"
                  name="language"
                  value={value}
                  checked={language === value}
                  onChange={() => setLanguage(value)}
                  className="size-5 accent-ink"
                />
                <span lang={value}>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {error && <Notice kind="error">{error.message}</Notice>}
        <Button pending={pending} onClick={() => run()}>
          {pending ? "Making your plan…" : plan ? "Make a new plan" : "Make my study plan"}
        </Button>
        <output className="text-muted">{pending && "This can take up to a minute."}</output>
      </div>
      {plan && <StudyPlan plan={plan} />}
    </div>
  );
};

export default function StudyPlanPage({
  user,
  hasResults,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return (
    <AppLayout>
      <PageHead title="Study plan" />
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold">Study plan</h1>
          <p className="mt-1 text-lg text-muted">
            Your weakest topics in recent exams, and what to study day by day
          </p>
        </div>
        {user.plan !== "pro" && (
          <ProPrompt>The study plan is part of Pro. It is built from your own exam results.</ProPrompt>
        )}
        {user.plan === "pro" && hasResults && <PlanMaker />}
        {user.plan === "pro" && !hasResults && (
          <EmptyState
            title="Finish an exam first"
            message="The plan is built from your results, so it needs at least one finished exam."
          >
            <ButtonLink href={HOME_PATH}>Choose an exam</ButtonLink>
          </EmptyState>
        )}
      </div>
    </AppLayout>
  );
}
