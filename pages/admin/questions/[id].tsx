import type { InferGetServerSidePropsType } from "next";
import { useRouter } from "next/router";
import { DeleteButton } from "@/components/admin/delete-button";
import { QuestionForm } from "@/components/admin/question-form";
import { Button } from "@/components/button";
import { AdminLayout } from "@/components/layout";
import { Notice } from "@/components/notice";
import { useAction } from "@/components/use-action";
import { rowIdSchema } from "@/lib/admin-validation";
import { request } from "@/lib/api-client";
import { refreshPage } from "@/lib/paths";
import { getQuestion } from "@/lib/server/admin/questions";
import { listSubjectsForAdmin } from "@/lib/server/admin/subjects";
import { ApiError } from "@/lib/server/api";
import { adminPage } from "@/lib/server/page";

export const getServerSideProps = adminPage(async ({ params }) => {
  const parsed = rowIdSchema.safeParse(params);
  if (!parsed.success) throw new ApiError(404, "Not found");
  const [question, subjects] = await Promise.all([
    getQuestion(parsed.data.id),
    listSubjectsForAdmin(),
  ]);
  return { props: { question, subjects } };
});

export default function EditQuestionPage({
  question,
  subjects,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const router = useRouter();
  const url = `/api/admin/questions/${question.id}`;
  const restore = useAction(async () => {
    await request(url, { method: "PATCH", body: { isActive: true } });
    await refreshPage(router);
  });

  return (
    <AdminLayout title="Edit question">
      <div className="flex max-w-2xl flex-col gap-8">
        <p className="text-lg text-muted">
          Changes apply to new exams and practice. Exams already started keep the old text.
        </p>
        <QuestionForm
          key={question.id}
          subjects={subjects}
          question={question}
          onSave={(body) => request(url, { method: "PATCH", body })}
        />
        <section className="flex flex-col items-start gap-3 border-t border-line pt-6">
          {question.isActive ? (
            <>
              <h2 className="text-xl font-bold">Delete this question</h2>
              <DeleteButton
                title="Delete this question?"
                message="It will no longer appear in new exams, practice or the Mistake Vault. Past results keep it, and you can restore it later."
                onDelete={async () => {
                  await request(url, { method: "DELETE" });
                  await refreshPage(router);
                }}
              />
            </>
          ) : (
            <>
              <h2 className="text-xl font-bold">This question is deleted</h2>
              <p className="text-lg text-muted">Only past results still show it.</p>
              {restore.error && <Notice kind="error">{restore.error.message}</Notice>}
              <Button variant="secondary" pending={restore.pending} onClick={() => restore.run()}>
                {restore.pending ? "Restoring…" : "Restore question"}
              </Button>
            </>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}
