import type { InferGetServerSidePropsType } from "next";
import { Field } from "@/components/field";
import { Form } from "@/components/form";
import { AdminLayout } from "@/components/layout";
import { request } from "@/lib/api-client";
import { EXAM_NAMES } from "@/lib/exam/modes";
import { readNumber } from "@/lib/format";
import { getSettings } from "@/lib/server/admin/settings";
import { adminPage } from "@/lib/server/page";

export const getServerSideProps = adminPage(async () => ({ props: await getSettings() }));

type Settings = InferGetServerSidePropsType<typeof getServerSideProps>;
type ExamSettings = Settings["exams"][number];

const save = (body: unknown) => request("/api/admin/settings", { method: "PATCH", body });

const NumberField = ({
  defaultValue,
  ...props
}: {
  label: string;
  name: string;
  hint?: string;
  defaultValue: number;
  error?: string;
}) => <Field inputMode="decimal" autoComplete="off" defaultValue={defaultValue} {...props} />;

/** Phone number pads have no minus key, so the form asks how many marks to take off. */
const readMarksTakenOff = (values: FormData) => {
  const taken = readNumber(values, "marksIncorrect");
  return taken === null ? null : -taken;
};

const ExamForm = ({ exam }: { exam: ExamSettings }) => (
  <Form
    submitLabel={`Save ${EXAM_NAMES[exam.mode]}`}
    pendingLabel="Saving…"
    successMessage="Saved. New exams use these rules."
    onSubmit={(values) =>
      save({
        exams: {
          [exam.mode]: {
            questionCount: readNumber(values, "questionCount"),
            durationMinutes: readNumber(values, "durationMinutes"),
            marksCorrect: readNumber(values, "marksCorrect"),
            marksIncorrect: readMarksTakenOff(values),
            passPercentage: readNumber(values, "passPercentage"),
          },
        },
      })
    }
  >
    {(errorFor) => {
      const errorIn = (name: keyof ExamSettings) => errorFor(`exams.${exam.mode}.${name}`);
      return (
        <>
          <NumberField
            label="Questions"
            name="questionCount"
            hint="If fewer are active, the exam uses all of them"
            defaultValue={exam.questionCount}
            error={errorIn("questionCount")}
          />
          <NumberField
            label="Minutes"
            name="durationMinutes"
            defaultValue={exam.durationMinutes}
            error={errorIn("durationMinutes")}
          />
          <NumberField
            label="Marks for a correct answer"
            name="marksCorrect"
            defaultValue={exam.marksCorrect}
            error={errorIn("marksCorrect")}
          />
          <NumberField
            label="Marks taken off for a wrong answer"
            name="marksIncorrect"
            defaultValue={Math.abs(exam.marksIncorrect)}
            error={errorIn("marksIncorrect")}
          />
          <NumberField
            label="Pass mark, % of total marks"
            name="passPercentage"
            defaultValue={exam.passPercentage}
            error={errorIn("passPercentage")}
          />
        </>
      );
    }}
  </Form>
);

const LIMITS = [
  { name: "freePracticePerDay", label: "Free practice questions a day" },
  { name: "freeQuickRunsPerDay", label: `Free ${EXAM_NAMES.quick_commute}s a day` },
  { name: "masteryStreak", label: "Correct retries in a row to master a question" },
  { name: "proDurationDays", label: "Days of Pro from one checkout" },
] as const;

const LimitsForm = ({ limits }: Pick<Settings, "limits">) => (
  <Form
    submitLabel="Save limits"
    pendingLabel="Saving…"
    successMessage="Limits saved"
    onSubmit={(values) =>
      save({
        limits: Object.fromEntries(LIMITS.map(({ name }) => [name, readNumber(values, name)])),
      })
    }
  >
    {(errorFor) =>
      LIMITS.map(({ name, label }) => (
        <NumberField
          key={name}
          label={label}
          name={name}
          defaultValue={limits[name]}
          error={errorFor(`limits.${name}`)}
        />
      ))
    }
  </Form>
);

export default function AdminSettingsPage({ exams, limits }: Settings) {
  return (
    <AdminLayout title="Exam settings">
      <p className="mb-6 text-lg text-muted">
        Exam rules apply to exams started from now on. Running and finished exams keep the rules
        they began with.
      </p>
      <div className="grid items-start gap-8 md:grid-cols-2">
        {exams.map((exam) => (
          <section key={exam.mode} className="rounded-lg border border-line bg-paper p-4">
            <h2 className="mb-4 text-xl font-bold">{EXAM_NAMES[exam.mode]}</h2>
            <ExamForm exam={exam} />
          </section>
        ))}
        <section className="rounded-lg border border-line bg-paper p-4">
          <h2 className="mb-4 text-xl font-bold">Free and Pro limits</h2>
          <LimitsForm limits={limits} />
        </section>
      </div>
    </AdminLayout>
  );
}
