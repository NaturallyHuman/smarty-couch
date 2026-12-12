import type { LifetimeStats } from '@/types/game';

export interface ReplaySnapshot {
  hasPriorScore: boolean | null;
  previousBest: number;
}

const snapshots = new Map<string, ReplaySnapshot>();
const validScore = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

export const hasSavedScore = (stats: LifetimeStats): boolean =>
  stats.highestScore > 0 || (stats.completedGames || 0) > 0 ||
  stats.recentScores.some(validScore) || (stats.scoreRecords || []).some(record => validScore(record.score));

/** Capture before recording; old records without enough metadata stay neutral. */
export const replaySnapshot = (stats: LifetimeStats, gameId: string): ReplaySnapshot => {
  const cached = snapshots.get(gameId);
  if (cached) return cached;
  const record = stats.scoreRecords?.find(item => item.gameId === gameId);
  const reopened = stats.recordedGameIds?.includes(gameId) || !!record;
  const previousBest = record?.previousBest ?? stats.highestScore;
  const snapshot: ReplaySnapshot = reopened
    ? { previousBest, hasPriorScore: record && validScore(record.previousBest) && record.previousBest > 0 ? true : null }
    : { previousBest: stats.highestScore, hasPriorScore: hasSavedScore(stats) };
  snapshots.set(gameId, snapshot);
  return snapshot;
};

export const compareReplay = (score: number, snapshot: ReplaySnapshot) => {
  if (snapshot.hasPriorScore === null) return { kind: 'unknown' as const, difference: 0 };
  if (!snapshot.hasPriorScore) return { kind: 'first' as const, difference: 0 };
  const difference = score - snapshot.previousBest;
  return {
    kind: difference > 0 ? 'record' as const : difference < 0 ? 'below' as const : 'tied' as const,
    difference: Math.abs(difference),
  };
};