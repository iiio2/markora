import { formatNumber } from "@/lib/format";

type ExamFormat = {
  questionCount: number;
  durationMinutes: number;
  totalMarks: number;
  passPercentage: number;
};

/** An exam's rules in ruled boxes, like a timetable. */
export const ExamFacts = ({ exam }: { exam: ExamFormat }) => {
  const facts = [
    { label: "Questions", value: exam.questionCount },
    { label: "Minutes", value: exam.durationMinutes },
    { label: "Marks", value: formatNumber(exam.totalMarks) },
    { label: "To pass", value: `${exam.passPercentage}%` },
  ];

  return (
    <dl className="grid grid-cols-4 divide-x divide-line overflow-hidden rounded-md border border-line bg-paper text-center">
      {facts.map(({ label, value }) => (
        <div key={label}>
          <dt className="border-b border-line bg-tint px-0.5 py-1 text-sm font-stretch-80%">{label}</dt>
          <dd className="px-1 pt-2 pb-1.5 text-2xl leading-tight font-extrabold font-stretch-80% tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
};
