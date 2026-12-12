import { beforeEach, expect, test } from 'bun:test';
import { compareReplay, hasSavedScore, replaySnapshot } from './replaySummary.ts';
import { loadLifetimeStats, recordGameScore } from './lifetimeStats.ts';
import { issueTopicReplay, takeTopicReplay, validateTopicReplay, TopicRequestGate } from './topicReplay.ts';
import { createTopicGame } from './topicRound.ts';

beforeEach(() => {
  const storage = new Map();
  globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
});

for (const score of [0, 500]) {
  test(`first score ${score} has no invented previous best`, () => {
    const result = recordGameScore(score, 0, crypto.randomUUID());
    expect(compareReplay(score, result.snapshot)).toEqual({ kind: 'first', difference: 0 });
    expect(hasSavedScore(result.stats)).toBe(true);
  });
}
for (const [score, kind, difference] of [[4800,'below',200],[5000,'tied',0],[5200,'record',200]]) {
  test(`score ${score} compares exactly against 5000`, () => {
    expect(compareReplay(score, { hasPriorScore: true, previousBest: 5000 })).toEqual({ kind, difference });
  });
}
test('a saved zero is a target and the next zero is tied', () => {
  recordGameScore(0, 0, crypto.randomUUID());
  expect(hasSavedScore(loadLifetimeStats())).toBe(true);
  const next = recordGameScore(0, 0, crypto.randomUUID());
  expect(compareReplay(0, next.snapshot).kind).toBe('tied');
});
test('positive legacy best without history is not a first score', () => {
  localStorage.setItem('smarty-couch-stats', JSON.stringify({ highestScore: 5000, recentScores: [], timesPlayed: 99 }));
  const result = recordGameScore(4800, 0, crypto.randomUUID());
  expect(compareReplay(4800, result.snapshot)).toEqual({ kind: 'below', difference: 200 });
});
test('legacy round count alone does not create a previous score', () => {
  localStorage.setItem('smarty-couch-stats', JSON.stringify({ highestScore: 0, recentScores: [], timesPlayed: 99 }));
  expect(hasSavedScore(loadLifetimeStats())).toBe(false);
});
test('reopened result keeps original comparison after a newer best', () => {
  recordGameScore(5000, 0, crypto.randomUUID());
  const id = crypto.randomUUID();
  const first = recordGameScore(4800, 0, id);
  recordGameScore(8000, 0, crypto.randomUUID());
  const reopened = recordGameScore(4800, 0, id);
  expect(reopened.snapshot).toEqual(first.snapshot);
  expect(compareReplay(4800, reopened.snapshot).difference).toBe(200);
  expect(reopened.stats.completedGames).toBe(3);
  expect(reopened.stats.scoreRecords.filter(record => record.gameId === id)).toHaveLength(1);
});
test('unrecoverable evicted historical comparisons stay neutral', () => {
  const id = crypto.randomUUID();
  localStorage.setItem('smarty-couch-stats', JSON.stringify({ highestScore: 9000, completedGames: 20, recentScores: [], recordedGameIds: [id] }));
  expect(compareReplay(500, replaySnapshot(loadLifetimeStats(), id)).kind).toBe('unknown');
  expect(recordGameScore(500, 0, id).stats.completedGames).toBe(20);
});
test('reloaded comparisons use stored pre-game best, never reconstruct missing metadata from today', () => {
  const known = crypto.randomUUID(); const legacy = crypto.randomUUID();
  localStorage.setItem('smarty-couch-stats', JSON.stringify({ highestScore: 9000, recentScores: [4800,200], scoreRecords: [
    { gameId: known, score: 4800, previousBest: 5000 }, { gameId: legacy, score: 200 },
  ] }));
  const saved = loadLifetimeStats();
  expect(compareReplay(4800, replaySnapshot(saved, known))).toEqual({ kind: 'below', difference: 200 });
  expect(compareReplay(200, replaySnapshot(saved, legacy)).kind).toBe('unknown');
});
test('retry reloads current scores and preserves intervening games and ranks', () => {
  recordGameScore(1000, 0, crypto.randomUUID());
  const write = localStorage.setItem;
  localStorage.setItem = () => { throw new Error('Simulated unavailable storage'); };
  const id = crypto.randomUUID();
  const pending = recordGameScore(5200, 5, id);
  expect(pending.saved).toBe(false);
  expect(loadLifetimeStats().highestScore).toBe(1000);
  localStorage.setItem = write;
  recordGameScore(8000, 15, crypto.randomUUID());
  const retry = recordGameScore(5200, 5, id);
  expect(retry.saved).toBe(true);
  expect(retry.snapshot).toEqual(pending.snapshot);
  expect(retry.stats.completedGames).toBe(3);
  expect(retry.stats.recentScores).toEqual([5200, 8000, 1000]);
  expect(retry.stats.highestScore).toBe(8000);
  expect(retry.stats.unlockedRankIds).toContain('score-8000');
  expect(recordGameScore(5200, 5, id).stats.completedGames).toBe(3);
});
test('topic replay capability normalizes settings and is usable once only', () => {
  const token = issueTopicReplay('  Space   travel ', 'hard');
  expect(takeTopicReplay(token)).toEqual({ topic: 'Space travel', difficulty: 'hard' });
  expect(takeTopicReplay(token)).toBeUndefined();
  expect(takeTopicReplay('reload-lost-token')).toBeUndefined();
});
test('invalid topic replay cannot authorize generation', () => {
  for (const [topic, difficulty] of [['a','hard'],['Space','invalid'],[{},'easy']]) {
    expect(validateTopicReplay(topic, difficulty)).toBeUndefined();
    expect(issueTopicReplay(topic, difficulty)).toBeUndefined();
  }
});
test('rapid activation is locked and cancelled requests lose ownership', () => {
  const gate = new TopicRequestGate();
  const old = gate.begin();
  expect(gate.begin()).toBeUndefined();
  gate.cancel();
  const next = gate.begin();
  expect(next).not.toBe(old);
  expect(gate.owns(old)).toBe(false);
  gate.finish(old);
  expect(gate.owns(next)).toBe(true);
  gate.finish(next);
  expect(gate.begin()).toBeDefined();
});
test('topic replay initializes fresh identity and score without changing its format', () => {
  const first = createTopicGame('Space', 'hard');
  const replay = createTopicGame('Space', 'hard');
  expect(replay.gameId).not.toBe(first.gameId);
  expect(replay.players[0].totalScore).toBe(0);
  expect(replay.totalRounds).toBe(1);
  expect(replay.topicDifficulty).toBe('hard');
  expect(replay.roundSeconds).toBe(120);
});