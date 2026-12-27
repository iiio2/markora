import type { InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { ClosedDuringExam } from "@/components/closed-during-exam";
import { EmptyState } from "@/components/empty-state";
import { AppLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";
import { ProPrompt } from "@/components/pro-prompt";
import { VaultEntry } from "@/components/vault-entry";
import { plural } from "@/lib/format";
import { readQuery, studyPage } from "@/lib/server/page";
import { listVault } from "@/lib/server/vault";
import { vaultFilterSchema } from "@/lib/validation";

export const getServerSideProps = studyPage(async ({ query }, user) => {
  const filter = readQuery(query, vaultFilterSchema);
  return { ...filter, ...(await listVault(user.id, filter)) };
});

const tabs = [
  { status: "learning", label: "Learning", href: "/vault" },
  { status: "mastered", label: "Mastered", href: "/vault?status=mastered" },
];

export default function VaultPage({
  data,
  user,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  if (!data) return <ClosedDuringExam title="Mistake Vault" />;
  const { status, entries, masteryStreak } = data;
  const isPro = user.plan === "pro";

  return (
    <AppLayout>
      <PageHead title="Mistake Vault" />
      <h1 className="text-3xl font-bold">Mistake Vault</h1>
      <p className="mt-1 text-lg text-muted">
        Questions you got wrong or skipped. Answer one correctly {plural(masteryStreak, "time")} in a
        row to master it.
      </p>

      <nav aria-label="Mistakes" className="mt-5">
        <ul className="flex border-b border-line">
          {tabs.map((tab) => (
            <li key={tab.status} className="flex-1 sm:flex-none">
              <Link
                href={tab.href}
                aria-current={tab.status === status ? "page" : undefined}
                className="flex min-h-12 items-center justify-center border-b-4 border-transparent px-6 text-lg font-medium text-muted hover:text-ink aria-[current=page]:border-brand aria-[current=page]:font-bold aria-[current=page]:text-ink"
              >
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-6 flex flex-col gap-6">
        {entries.length > 0 && !isPro && (
          <ProPrompt>
            Pro lets you retry these questions with the answers hidden until you respond.
          </ProPrompt>
        )}
        {entries.length > 0 && (
          <>
            <p className="font-semibold">{plural(entries.length, "question")}</p>
            <ul className="flex flex-col gap-4">
              {entries.map((entry) => (
                <VaultEntry
                  key={entry.id}
                  entry={entry}
                  masteryStreak={masteryStreak}
                  isPro={isPro}
                />
              ))}
            </ul>
          </>
        )}
        {entries.length === 0 &&
          (status === "learning" ? (
            <EmptyState
              title="No mistakes to work on"
              message="Wrong and skipped exam questions, and wrong practice answers, are saved here."
            >
              <ButtonLink href="/practice">Practise questions</ButtonLink>
            </EmptyState>
          ) : (
            <EmptyState
              title="Nothing mastered yet"
              message="Questions move here once you have retried them correctly often enough."
            />
          ))}
      </div>
    </AppLayout>
  );
}
