export type TopicStats = {
  subject: string;
  topic: string;
  correct: number;
  incorrect: number;
  unanswered: number;
};

export type RankedTopic = TopicStats & { total: number; accuracy: number };

/** Weakest first. Between equal topics, the one with more questions says more about the user. */
export const rankTopics = (stats: TopicStats[]): RankedTopic[] =>
  stats
    .map((row) => {
      const total = row.correct + row.incorrect + row.unanswered;
      return { ...row, total, accuracy: total === 0 ? 0 : Math.round((row.correct / total) * 100) };
    })
    .toSorted((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total);

/** Topics with at least one question missed, weakest first. */
export const weakTopics = (ranked: RankedTopic[]) =>
  ranked.filter((row) => row.correct < row.total);

type Marks = { score: number; totalMarks: number };

/** Marks short of full. Rounded to hundredths, because decimals like 0.1 are not exact in JavaScript. */
export const marksLost = ({ score, totalMarks }: Marks) =>
  Math.round((totalMarks - score) * 100) / 100;

export const mostLostFirst = <T extends Marks>(rows: T[]) =>
  rows.toSorted((a, b) => marksLost(b) - marksLost(a));
