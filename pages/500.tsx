import { ButtonLink } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { PublicLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";

export default function ServerErrorPage() {
  return (
    <PublicLayout>
      <PageHead title="Something went wrong" />
      <EmptyState
        as="h1"
        title="This page could not load"
        message="The problem is on our side. Your saved work is safe. Wait a moment, then reload the page."
      >
        <ButtonLink href="/">Go to the home page</ButtonLink>
      </EmptyState>
    </PublicLayout>
  );
}
