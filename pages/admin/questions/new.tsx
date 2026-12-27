import type { InferGetServerSidePropsType } from "next";
import { useRouter } from "next/router";
import { QuestionForm } from "@/components/admin/question-form";
import { AdminLayout } from "@/components/layout";
import { request } from "@/lib/api-client";
import { listSubjectsForAdmin } from "@/lib/server/admin/subjects";
import { adminPage } from "@/lib/server/page";

export const getServerSideProps = adminPage(async () => ({
  props: { subjects: await listSubjectsForAdmin() },
}));

export default function NewQuestionPage({
  subjects,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const router = useRouter();

  return (
    <AdminLayout title="Add a question">
      <div className="max-w-2xl">
        <QuestionForm
          subjects={subjects}
          onSave={async (body) => {
            await request("/api/admin/questions", { method: "POST", body });
            await router.push("/admin/questions");
          }}
        />
      </div>
    </AdminLayout>
  );
}
