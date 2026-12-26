type Random = () => number;

const shuffle = <T>(items: T[], random: Random) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

/**
 * Picks questions at random while spreading them evenly over subjects. Returns the whole pool
 * when it is smaller than `count`, and never repeats a question.
 */
export const selectQuestions = <T extends { subjectId: number }>(
  pool: T[],
  count: number,
  random: Random = Math.random,
) => {
  const bySubject = new Map<number, T[]>();
  for (const question of shuffle(pool, random)) {
    const group = bySubject.get(question.subjectId);
    if (group) group.push(question);
    else bySubject.set(question.subjectId, [question]);
  }

  const groups = shuffle([...bySubject.values()], random);
  const longest = Math.max(0, ...groups.map((group) => group.length));
  const picked: T[] = [];
  for (let round = 0; round < longest && picked.length < count; round += 1) {
    picked.push(...groups.flatMap((group) => group.slice(round, round + 1)));
  }
  return shuffle(picked.slice(0, count), random);
};
