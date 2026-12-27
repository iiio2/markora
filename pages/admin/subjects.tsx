import type { InferGetServerSidePropsType } from "next";
import { useRouter } from "next/router";
import { DeleteButton } from "@/components/admin/delete-button";
import { NameButton } from "@/components/admin/name-button";
import { AdminLayout } from "@/components/layout";
import { request } from "@/lib/api-client";
import { plural } from "@/lib/format";
import { refreshPage } from "@/lib/paths";
import { listSubjectsForAdmin } from "@/lib/server/admin/subjects";
import { adminPage } from "@/lib/server/page";

export const getServerSideProps = adminPage(async () => ({
  props: { subjects: await listSubjectsForAdmin() },
}));

/** Rename and, once nothing is left inside, delete. */
const Actions = ({ url, name, isEmpty }: { url: string; name: string; isEmpty: boolean }) => {
  const router = useRouter();
  return (
    <div className="flex shrink-0 gap-2">
      <NameButton
        label="Rename"
        ariaLabel={`Rename ${name}`}
        title={`Rename ${name}`}
        defaultValue={name}
        onSave={(newName) => request(url, { method: "PATCH", body: { name: newName } })}
      />
      {isEmpty && (
        <DeleteButton
          ariaLabel={`Delete ${name}`}
          title={`Delete ${name}?`}
          message="Nothing uses it, so this only removes the name."
          onDelete={async () => {
            await request(url, { method: "DELETE" });
            await refreshPage(router);
          }}
        />
      )}
    </div>
  );
};

const describeCount = ({ questionCount, activeCount }: { questionCount: number; activeCount: number }) => {
  const deleted = questionCount - activeCount;
  return plural(activeCount, "question") + (deleted > 0 ? `, ${deleted} deleted` : "");
};

export default function AdminSubjectsPage({
  subjects,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return (
    <AdminLayout title="Subjects and topics">
      <div className="mb-6 flex flex-col items-start gap-3">
        <p className="text-lg text-muted">
          A topic can be deleted while it has no questions, and a subject while it has no topics.
        </p>
        <NameButton
          label="Add a subject"
          title="Add a subject"
          onSave={(name) => request("/api/admin/subjects", { method: "POST", body: { name } })}
        />
      </div>
      <ul className="flex flex-col gap-6">
        {subjects.map((subject) => (
          <li key={subject.id} className="rounded-lg border border-line bg-paper p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="min-w-0 text-xl font-bold break-words">{subject.name}</h2>
              <Actions
                url={`/api/admin/subjects/${subject.id}`}
                name={subject.name}
                isEmpty={subject.topics.length === 0}
              />
            </div>
            <ul className="my-3 border-line not-empty:border-t">
              {subject.topics.map((topic) => (
                <li
                  key={topic.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3"
                >
                  <div className="min-w-0">
                    <h3 className="text-lg font-medium break-words">{topic.name}</h3>
                    <p className="text-muted">{describeCount(topic)}</p>
                  </div>
                  <Actions
                    url={`/api/admin/topics/${topic.id}`}
                    name={topic.name}
                    isEmpty={topic.questionCount === 0}
                  />
                </li>
              ))}
            </ul>
            <NameButton
              label="Add a topic"
              ariaLabel={`Add a topic to ${subject.name}`}
              title={`Add a topic to ${subject.name}`}
              onSave={(name) =>
                request("/api/admin/topics", {
                  method: "POST",
                  body: { subjectId: subject.id, name },
                })
              }
            />
          </li>
        ))}
      </ul>
    </AdminLayout>
  );
}
