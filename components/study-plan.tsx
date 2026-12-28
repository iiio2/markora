import { formatNumber, plural } from "@/lib/format";
import { languageOf } from "@/lib/language";
import type { createStudyPlan } from "@/lib/server/ai/study-plan";
import { AiSource } from "./ai-source";
import { RouteLine, Stop } from "./route-line";
import { useFocusOnMount } from "./use-focus";

export type Plan = Awaited<ReturnType<typeof createStudyPlan>>;

/** Replies come in the language the user chose, while topic names keep their own. */
export const StudyPlan = ({ plan }: { plan: Plan }) => {
  const ref = useFocusOnMount<HTMLHeadingElement>();

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 ref={ref} tabIndex={-1} className="text-2xl font-bold outline-none">
          Your weakness analysis
        </h2>
        <AiSource source={plan.source} builtFrom="your exam scores" />
        <p lang={plan.language} className="text-lg break-words whitespace-pre-line">
          {plan.summary}
        </p>
      </section>

      {plan.weakTopics.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold">Weakest topics</h2>
          <p className="text-muted">From your last {plural(plan.examCount, "exam")}</p>
          <ul className="mt-3 border-t border-line">
            {plan.weakTopics.map(({ subject, topic, correct, total, accuracy }) => {
              const tip = plan.advice.find((row) => row.subject === subject && row.topic === topic);
              return (
                <li key={`${subject}, ${topic}`} className="border-b border-line py-4">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 lang={languageOf(topic)} className="min-w-0 text-lg font-semibold break-words">
                      {topic}
                    </h3>
                    <p className="shrink-0 font-semibold tabular-nums">
                      {correct} of {total} correct ({formatNumber(accuracy)}%)
                    </p>
                  </div>
                  <p lang={languageOf(subject)} className="text-muted">
                    {subject}
                  </p>
                  {tip && (
                    <p lang={plan.language} className="mt-2 text-lg break-words">
                      {tip.advice}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-2xl font-bold">What to study</h2>
        <div className="mt-3">
          <RouteLine>
          {plan.days.map(({ day, focus, tasks }, index) => (
            <Stop key={day} order={index}>
              <h3 className="py-2 text-lg leading-7 font-bold">
                Day {day}: <span lang={languageOf(focus)}>{focus}</span>
              </h3>
              <ul lang={plan.language} className="mb-3 flex list-disc flex-col gap-1 pl-5 text-lg">
                {tasks.map((task) => (
                  <li key={task} className="break-words">
                    {task}
                  </li>
                ))}
              </ul>
            </Stop>
          ))}
          </RouteLine>
        </div>
      </section>
    </div>
  );
};
