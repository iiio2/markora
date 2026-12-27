import type { InferGetServerSidePropsType } from "next";
import { Filters, ResultPage } from "@/components/admin/filters";
import { Person } from "@/components/admin/person";
import { SelectField } from "@/components/field";
import { AdminLayout } from "@/components/layout";
import { subscriptionFilterSchema } from "@/lib/admin-validation";
import { formatDate } from "@/lib/format";
import { listSubscriptions } from "@/lib/server/admin/people";
import { adminPage, readQuery } from "@/lib/server/page";

export const getServerSideProps = adminPage(async ({ query }) => {
  const filter = readQuery(query, subscriptionFilterSchema);
  return { props: { filter, result: await listSubscriptions(filter) } };
});

export default function AdminSubscriptionsPage({
  filter,
  result,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return (
    <AdminLayout title="Subscriptions">
      <p className="mb-6 text-lg text-muted">
        Every subscription comes from the simulated checkout, so no money was paid.
      </p>
      <Filters>
        <SelectField label="Status" name="isActive" defaultValue={filter.isActive?.toString()}>
          <option value="">Active and expired</option>
          <option value="true">Active</option>
          <option value="false">Expired</option>
        </SelectField>
      </Filters>
      <ResultPage noun="subscription" page={result}>
        {result.items.map((subscription) => (
          <Person key={subscription.id} name={subscription.name} email={subscription.email}>
            <p className={`font-semibold ${subscription.isActive ? "text-success" : "text-muted"}`}>
              Pro, {subscription.isActive ? "active" : "expired"}
            </p>
            <p className="text-muted">
              {formatDate(subscription.startsAt)} to {formatDate(subscription.expiresAt)}
            </p>
          </Person>
        ))}
      </ResultPage>
    </AdminLayout>
  );
}
