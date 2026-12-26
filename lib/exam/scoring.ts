export type OptionKey = "A" | "B" | "C" | "D";

/** Decimal strings, as Postgres returns them. */
export type MarkingRules = {
  marksCorrect: string;
  marksIncorrect: string;
  passPercentage: string;
};

export type AnsweredQuestion = {
  subjectName: string;
  topicName: string;
  correctAnswer: OptionKey;
  selectedAnswer: OptionKey | null;
};

export type Outcome = "correct" | "incorrect" | "unanswered";

export type Tally = {
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  score: number;
  totalMarks: number;
  percentage: number;
};

/** Marks have two decimal places, so whole hundredths keep the arithmetic exact. */
const toHundredths = (value: string) => Math.round(Number(value) * 100);

export const outcomeOf = ({
  correctAnswer,
  selectedAnswer,
}: Pick<AnsweredQuestion, "correctAnswer" | "selectedAnswer">): Outcome => {
  if (selectedAnswer === null) return "unanswered";
  return selectedAnswer === correctAnswer ? "correct" : "incorrect";
};

export const tally = (questions: AnsweredQuestion[], rules: MarkingRules): Tally => {
  const counts = { correct: 0, incorrect: 0, unanswered: 0 };
  for (const question of questions) counts[outcomeOf(question)] += 1;

  const correctMarks = toHundredths(rules.marksCorrect);
  const score =
    counts.correct * correctMarks + counts.incorrect * toHundredths(rules.marksIncorrect);
  const totalMarks = questions.length * correctMarks;
  return {
    total: questions.length,
    ...counts,
    score: score / 100,
    totalMarks: totalMarks / 100,
    percentage: totalMarks === 0 ? 0 : Math.round((score * 10_000) / totalMarks) / 100,
  };
};

/** Compares exact marks, not the rounded percentage, so 39.996% does not pass at 40%. */
export const isPass = ({ score, totalMarks }: Tally, { passPercentage }: MarkingRules) =>
  Math.round(score * 100) * 10_000 >=
  toHundredths(passPercentage) * Math.round(totalMarks * 100);

const groupBy = <T>(items: T[], keyOf: (item: T) => string) => {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups].toSorted(([a], [b]) => a.localeCompare(b));
};

export const breakdown = (questions: AnsweredQuestion[], rules: MarkingRules) =>
  groupBy(questions, (question) => question.subjectName).map(([subject, inSubject]) => ({
    subject,
    ...tally(inSubject, rules),
    topics: groupBy(inSubject, (question) => question.topicName).map(([topic, inTopic]) => ({
      topic,
      ...tally(inTopic, rules),
    })),
  }));
