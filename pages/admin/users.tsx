import type { InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { Filters, ResultPage } from "@/components/admin/filters";
import { Person } from "@/components/admin/person";
import { Field } from "@/components/field";
import { AdminLayout } from "@/components/layout";
import { userFilterSchema } from "@/lib/admin-validation";
import { formatDate, plural } from "@/lib/format";
import { listUsers } from "@/lib/server/admin/people";
import { adminPage, readQuery } from "@/lib/server/page";

export const getServerSideProps = adminPage(async ({ query }) => {
  const filter = readQuery(query, userFilterSchema);
  return { props: { filter, result: await listUsers(filter) } };
});

export default function AdminUsersPage({
  filter,
  result,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return (
    <AdminLayout title="Users">
      <Filters>
        <Field label="Search by name or email" name="search" type="search" defaultValue={filter.search} />
      </Filters>
      <ResultPage noun="user" page={result}>
        {result.items.map((user) => (
          <Person key={user.id} name={user.name} email={user.email}>
            <p className="font-semibold">
              {user.proExpiresAt ? `Pro until ${formatDate(user.proExpiresAt)}` : "Free"}
              {user.role === "admin" && ", admin"}
            </p>
            <p className="text-muted">
              Joined {formatDate(user.createdAt)}
              {user.targetBcsBatch !== null && `, target BCS ${user.targetBcsBatch}`}
            </p>
            {user.attemptCount > 0 ? (
              <Link
                href={`/admin/results?userId=${user.id}`}
                aria-label={`${plural(user.attemptCount, "result")} of ${user.name}`}
                className="inline-flex min-h-11 items-center font-semibold text-brand underline"
              >
                {plural(user.attemptCount, "result")}
              </Link>
            ) : (
              <p className="text-muted">No results</p>
            )}
          </Person>
        ))}
      </ResultPage>
    </AdminLayout>
  );
}
