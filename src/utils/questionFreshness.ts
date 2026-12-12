// Pure freshness rules shared by the question loader and its tests.
export const SEEN_CAP = 3000;

export const shuffled = <T,>(items: T[], rand: () => number = Math.random): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/** Never-seen questions first (shuffled), then seen ones starting with the longest-ago. */
export const orderByFreshness = <T extends { id: string }>(
  pool: T[],
  seenOldestFirst: string[],
  rand: () => number = Math.random,
): T[] => {
  const lastSeen = new Map(seenOldestFirst.map((id, index) => [id, index] as const));
  const unseen = shuffled(pool.filter((q) => !lastSeen.has(q.id)), rand);
  const seen = pool
    .filter((q) => lastSeen.has(q.id))
    .sort((a, b) => lastSeen.get(a.id)! - lastSeen.get(b.id)!);
  return [...unseen, ...seen];
};

/** Moves the given ids to the "most recently seen" end of the list. */
export const rememberSeen = (seenOldestFirst: string[], ids: string[], cap = SEEN_CAP): string[] => {
  const fresh = new Set(ids);
  return [...seenOldestFirst.filter((id) => !fresh.has(id)), ...fresh].slice(-cap);
};
