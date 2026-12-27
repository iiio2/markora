import type { InferGetServerSidePropsType } from "next";
import { EmptyState } from "@/components/empty-state";
import { AppLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";
import { userPage } from "@/lib/server/page";

export const getServerSideProps = userPage(async () => ({ props: {} }));

export default function DashboardPage({
  user,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return (
    <AppLayout>
      <PageHead title="Home" />
      <h1 className="mb-6 text-3xl font-bold break-words">Welcome, {user.name}</h1>
      <EmptyState title="No exams yet" message="Your exams and results will appear here." />
    </AppLayout>
  );
}
