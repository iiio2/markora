import type { InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { Filters, ResultPage } from "@/components/admin/filters";
import { TopicOptions } from "@/components/admin/question-form";
import { ButtonLink } from "@/components/button";
import { Field, SelectField } from "@/components/field";
import { AdminLayout } from "@/components/layout";
import { questionFilterSchema } from "@/lib/admin-validation";
import { languageOf } from "@/lib/language";
import { listQuestions } from "@/lib/server/admin/questions";
import { listSubjectsForAdmin } from "@/lib/server/admin/subjects";
import { adminPage, readQuery } from "@/lib/server/page";

export const getServerSideProps = adminPage(async ({ query }) => {
  const filter = readQuery(query, questionFilterSchema);
  const [result, subjects] = await Promise.all([listQuestions(filter), listSubjectsForAdmin()]);
  return { props: { filter, result, subjects } };
});

const SOURCES = { official: "Official", sample: "Sample", admin: "Added by an admin" };

export default function AdminQuestionsPage({
  filter,
  result,
  subjects,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return (
    <AdminLayout title="Questions">
      <ButtonLink href="/admin/questions/new" className="mb-6">
        Add a question
      </ButtonLink>
      <Filters>
        <Field label="Search the question text" name="search" type="search" defaultValue={filter.search} />
        <SelectField label="Subject" name="subjectId" defaultValue={filter.subjectId}>
          <option value="">All subjects</option>
          {subjects.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Topic" name="topicId" defaultValue={filter.topicId}>
          <option value="">All topics</option>
          <TopicOptions subjects={subjects} />
        </SelectField>
        <SelectField label="Source" name="source" defaultValue={filter.source}>
          <option value="">All sources</option>
          {Object.entries(SOURCES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <SelectField label="Status" name="isActive" defaultValue={filter.isActive?.toString()}>
          <option value="">Active and deleted</option>
          <option value="true">Active</option>
          <option value="false">Deleted</option>
        </SelectField>
      </Filters>

      <ResultPage noun="question" page={result}>
        {result.items.map((question) => (
          <li key={question.id} className="border-b border-line py-3">
            <Link
              href={`/admin/questions/${question.id}`}
              lang={languageOf(question.question)}
              className="flex min-h-11 items-center text-lg font-semibold underline decoration-outline hover:text-brand"
            >
              <span className="line-clamp-2 min-w-0 break-words">{question.question}</span>
            </Link>
            <p className="text-muted">
              {question.subject}, {question.topic}. {SOURCES[question.source]}.
              {!question.isActive && <strong className="text-danger"> Deleted</strong>}
            </p>
          </li>
        ))}
      </ResultPage>
    </AdminLayout>
  );
}
