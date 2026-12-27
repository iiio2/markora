import { readNumber } from "@/lib/format";
import { languageOf } from "@/lib/language";
import type { Serialized } from "@/lib/serialized";
import type { getQuestion } from "@/lib/server/admin/questions";
import type { listSubjectsForAdmin } from "@/lib/server/admin/subjects";
import { SelectField, TextAreaField } from "../field";
import { Form } from "../form";

type Question = Serialized<Awaited<ReturnType<typeof getQuestion>>>;
export type Subjects = Awaited<ReturnType<typeof listSubjectsForAdmin>>;

const TEXT_FIELDS = [
  { name: "question", label: "Question", rows: 3, maxLength: 2000 },
  { name: "optionA", label: "Option A", rows: 1, maxLength: 500 },
  { name: "optionB", label: "Option B", rows: 1, maxLength: 500 },
  { name: "optionC", label: "Option C", rows: 1, maxLength: 500 },
  { name: "optionD", label: "Option D", rows: 1, maxLength: 500 },
] as const;

const readQuestion = (values: FormData) => ({
  ...Object.fromEntries(values),
  topicId: readNumber(values, "topicId"),
});

/** Topic names repeat across subjects, so they are grouped by subject. */
export const TopicOptions = ({ subjects }: { subjects: Subjects }) =>
  subjects
    .filter(({ topics }) => topics.length > 0)
    .map((subject) => (
      <optgroup key={subject.id} label={subject.name}>
        {subject.topics.map((topic) => (
          <option key={topic.id} value={topic.id}>
            {topic.name}
          </option>
        ))}
      </optgroup>
    ));

export const QuestionForm = ({
  subjects,
  question,
  onSave,
}: {
  subjects: Subjects;
  /** Left out when adding a question. */
  question?: Question;
  onSave: (values: ReturnType<typeof readQuestion>) => Promise<unknown>;
}) => (
  <Form
    submitLabel={question ? "Save changes" : "Add question"}
    pendingLabel="Saving…"
    successMessage="Question saved"
    onSubmit={(values) => onSave(readQuestion(values))}
  >
    {(errorFor) => (
      <>
        <SelectField
          label="Topic"
          name="topicId"
          defaultValue={question?.topicId ?? ""}
          error={errorFor("topicId")}
        >
          <option value="">Choose a topic</option>
          <TopicOptions subjects={subjects} />
        </SelectField>
        {TEXT_FIELDS.map((field) => (
          <TextAreaField
            key={field.name}
            {...field}
            lang={question && languageOf(question[field.name])}
            defaultValue={question?.[field.name]}
            error={errorFor(field.name)}
          />
        ))}
        <SelectField
          label="Correct answer"
          name="correctAnswer"
          defaultValue={question?.correctAnswer ?? ""}
          error={errorFor("correctAnswer")}
        >
          <option value="">Choose the correct answer</option>
          {["A", "B", "C", "D"].map((key) => (
            <option key={key}>{key}</option>
          ))}
        </SelectField>
        <TextAreaField
          label="Explanation"
          name="explanation"
          rows={4}
          maxLength={4000}
          lang={question && languageOf(question.explanation)}
          defaultValue={question?.explanation}
          error={errorFor("explanation")}
        />
      </>
    )}
  </Form>
);
