import type { InferGetServerSidePropsType } from "next";
import { useRef } from "react";
import { ButtonLink } from "@/components/button";
import { Checkout } from "@/components/checkout";
import { AppLayout } from "@/components/layout";
import { PageHead } from "@/components/page-head";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { formatDate, plural } from "@/lib/format";
import { HOME_PATH } from "@/lib/paths";
import { userPage } from "@/lib/server/page";
import { getPlans } from "@/lib/server/subscriptions";

export const getServerSideProps = userPage(async () => ({ props: { plans: await getPlans() } }));

export default function PricingPage({
  user,
  plans: { free, pro },
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const planRef = useRef<HTMLElement>(null);
  const rows = [
    { feature: EXAM_NAMES.full_mock, free: "No", pro: "Unlimited" },
    { feature: EXAM_NAMES.quick_commute, free: `${free.quickRunsPerDay} a day`, pro: "Unlimited" },
    { feature: "Practice questions", free: `${free.practicePerDay} a day`, pro: "Unlimited" },
    { feature: "Review your mistakes", free: "Yes", pro: "Yes" },
    { feature: "Retry your mistakes", free: "No", pro: "Yes" },
    { feature: "Explain Simply with AI", free: "No", pro: "Yes" },
    { feature: "Study plan", free: "No", pro: "Yes" },
  ];

  return (
    <AppLayout>
      <PageHead title="Plans" />
      <div className="mx-auto flex max-w-2xl flex-col gap-8">
        <h1 className="text-3xl font-bold">Compare Free and Pro</h1>

        <div className="overflow-hidden rounded-lg border border-line bg-paper">
          <table className="w-full text-left text-lg">
            <thead>
              <tr className="bg-ink text-paper">
                <th scope="col" className="px-3 py-2.5">
                  Feature
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Free
                </th>
                <th scope="col" className="bg-edge px-3 py-2.5 whitespace-nowrap text-ink">
                  Pro
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.feature} className="border-line not-first:border-t">
                  <th scope="row" className="px-3 py-2.5 leading-snug font-medium">
                    {row.feature}
                  </th>
                  <td className="px-3 py-2.5 whitespace-nowrap text-muted">{row.free}</td>
                  <td className="bg-tint px-3 py-2.5 whitespace-nowrap font-semibold">{row.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Always on the page, so focus has somewhere to go once the checkout button is gone. */}
        <section ref={planRef} tabIndex={-1} className="flex flex-col gap-3 outline-none">
          {user.proExpiresAt ? (
            <>
              <h2 className="text-2xl font-bold">You have Pro</h2>
              <p className="text-lg text-muted">Active until {formatDate(user.proExpiresAt)}</p>
              <ButtonLink href={HOME_PATH}>Go to your exams</ButtonLink>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-bold">Pro for {plural(pro.durationDays, "day")}</h2>
              <p className="text-lg text-muted">
                Checkout is simulated. It takes no payment and never asks for card details.
              </p>
              <Checkout
                durationDays={pro.durationDays}
                onDone={() => planRef.current?.focus()}
              />
            </>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
