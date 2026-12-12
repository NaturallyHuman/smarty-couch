export const shuffled = <T>(items: T[], rand: () => number = Math.random): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/** Return only a round's worth of questions: unseen first, then longest-ago seen. */
export const selectFreshRound = <T extends { id: string }>(
  pool: T[],
  count: number,
  excludeIds: string[],
  seenOldestFirst: string[],
  rand: () => number = Math.random,
): T[] => {
  const excluded = new Set(excludeIds);
  const available = pool.filter((question) => !excluded.has(question.id));
  const lastSeen = new Map(seenOldestFirst.map((id, index) => [id, index] as const));
  const unseen = shuffled(available.filter((question) => !lastSeen.has(question.id)), rand);
  const seen = available
    .filter((question) => lastSeen.has(question.id))
    .sort((a, b) => lastSeen.get(a.id)! - lastSeen.get(b.id)!);
  return [...unseen, ...seen].slice(0, count);
};
