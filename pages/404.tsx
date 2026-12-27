import { ButtonLink } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { PublicLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";

export default function NotFoundPage() {
  return (
    <PublicLayout>
      <PageHead title="Page not found" />
      <EmptyState
        as="h1"
        title="Page not found"
        message="The link may be old, or the address may have a typing mistake."
      >
        <ButtonLink href="/">Go to the home page</ButtonLink>
      </EmptyState>
    </PublicLayout>
  );
}
