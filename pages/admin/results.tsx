import type { InferGetServerSidePropsType } from "next";
import { Filters, ResultPage } from "@/components/admin/filters";
import { Person } from "@/components/admin/person";
import { SelectField } from "@/components/field";
import { AdminLayout } from "@/components/layout";
import { attemptFilterSchema } from "@/lib/admin-validation";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { formatDate, formatNumber, plural } from "@/lib/format";
import { listResults } from "@/lib/server/admin/people";
import { adminPage, readQuery } from "@/lib/server/page";

export const getServerSideProps = adminPage(async ({ query }) => {
  const filter = readQuery(query, attemptFilterSchema);
  return { props: { filter, result: await listResults(filter) } };
});

export default function AdminResultsPage({
  filter,
  result,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return (
    <AdminLayout title="Results">
      <Filters>
        {/* Set by the links on the users page. "Clear" removes it. */}
        {filter.userId && <input type="hidden" name="userId" value={filter.userId} />}
        <SelectField label="Exam" name="mode" defaultValue={filter.mode}>
          <option value="">All exams</option>
          {Object.entries(EXAM_NAMES).map(([mode, name]) => (
            <option key={mode} value={mode}>
              {name}
            </option>
          ))}
        </SelectField>
      </Filters>
      {filter.userId && (
        <p className="mb-3 text-lg">Showing one user’s results. Use Clear to see everyone’s.</p>
      )}
      {result.unscored > 0 && (
        <p className="mb-3 text-lg">
          {plural(result.unscored, "expired exam")} not scored yet. Reload the page to score more.
        </p>
      )}
      <ResultPage noun="result" page={result}>
        {result.items.map((row) => (
          <Person key={row.id} name={row.name} email={row.email}>
            <p className="font-semibold tabular-nums">
              {EXAM_NAMES[row.mode]}: {formatNumber(row.score)} / {row.totalMarks} (
              {formatNumber(row.percentage)}%),{" "}
              <span className={row.passed ? "text-success" : "text-danger"}>
                {row.passed ? "passed" : "not passed"}
              </span>
            </p>
            <p className="text-muted">
              {row.correctCount} correct, {row.incorrectCount} wrong, {row.unansweredCount} skipped
            </p>
            <p className="text-muted">{formatDate(row.startedAt)}</p>
          </Person>
        ))}
      </ResultPage>
    </AdminLayout>
  );
}
