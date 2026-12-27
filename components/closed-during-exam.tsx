import { HOME_PATH } from "@/lib/paths";
import { ButtonLink } from "./button";
import { EmptyState } from "./empty-state";
import { AppLayout } from "./layout";
import { PageHead } from "./page-head";

/** Replaces pages that show answers while the user has an exam running. */
export const ClosedDuringExam = ({ title }: { title: string }) => (
  <AppLayout>
    <PageHead title={title} />
    <EmptyState
      as="h1"
      title="Finish your exam first"
      message={`${title} shows correct answers, so it is closed while your exam is running.`}
    >
      <ButtonLink href={HOME_PATH}>Go back to your exam</ButtonLink>
    </EmptyState>
  </AppLayout>
);
