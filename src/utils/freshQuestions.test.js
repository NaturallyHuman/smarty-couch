import { test, expect, beforeEach } from 'bun:test';
import { orderByFreshness, rememberSeen } from './questionFreshness.ts';
import {
  toPlayableQuestions, createTopicGame, askedOnTopic, rememberTopicQuestions, isValidTopic,
  TOPIC_QUESTION_COUNT, TOPIC_ROUND_SECONDS, TOPIC_HISTORY_PER_TOPIC,
} from './topicRound.ts';

beforeEach(() => {
  const data = new Map();
  globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
});
const bank = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }));
const generated = (count = 10) => ({ questions: Array.from({ length: count }, (_, i) => ({
  category: 'Moons', text: `Question ${i}?`, choices: ['Right', 'Wrong 1', 'Wrong 2', 'Wrong 3'], correct_index: 0,
})) });

test('unseen questions are always served before any seen question', () => {
  const order = orderByFreshness(bank, ['b', 'd']).map(q => q.id);
  expect(order.slice(0, 3).sort()).toEqual(['a', 'c', 'e']);
  expect(order.slice(3)).toEqual(['b', 'd']);
});
test('when every question has been seen, the longest-ago one returns first', () => {
  const seen = rememberSeen(['a', 'b', 'c', 'd', 'e'], ['a']);
  expect(orderByFreshness(bank, seen).map(q => q.id)).toEqual(['b', 'c', 'd', 'e', 'a']);
});
test('a topic round is exactly ten questions with four answers and a preserved correct answer', () => {
  expect(TOPIC_QUESTION_COUNT).toBe(10);
  const questions = toPlayableQuestions(generated(), 'hard');
  expect(questions).toHaveLength(10);
  for (const q of questions) {
    expect(q.choices).toHaveLength(4);
    expect(q.choices[q.correctIndex]).toBe('Right');
    expect(q.difficulty).toBe(3);
  }
  expect(new Set(questions.map(q => q.id)).size).toBe(10);
});
test('rounds with the wrong count or duplicate answers are rejected', () => {
  expect(() => toPlayableQuestions(generated(9), 'easy')).toThrow();
  const bad = generated(); bad.questions[4].choices = ['Same', 'same', 'Other', 'Another'];
  expect(() => toPlayableQuestions(bad, 'easy')).toThrow();
  const outOfRange = generated(); outOfRange.questions[0].correct_index = 4;
  expect(() => toPlayableQuestions(outOfRange, 'easy')).toThrow();
});
test('a topic game is one fresh solo round with its own clock', () => {
  const game = createTopicGame('  Moons   of Jupiter ', 'medium');
  expect(game.totalRounds).toBe(1);
  expect(game.topic).toBe('Moons of Jupiter');
  expect(game.roundSeconds).toBe(TOPIC_ROUND_SECONDS);
  expect(game.players[0].totalScore).toBe(0);
  expect(isValidTopic(' a ')).toBe(false);
});
test('asked topic questions are remembered per topic, ignoring case, up to the cap', () => {
  rememberTopicQuestions('Space', ['Q1', 'Q2']);
  rememberTopicQuestions('space', ['Q3']);
  expect(askedOnTopic('SPACE')).toEqual(['Q1', 'Q2', 'Q3']);
  expect(askedOnTopic('Movies')).toEqual([]);
  rememberTopicQuestions('Space', Array.from({ length: 80 }, (_, i) => `N${i}`));
  expect(askedOnTopic('space')).toHaveLength(TOPIC_HISTORY_PER_TOPIC);
  expect(askedOnTopic('space').at(-1)).toBe('N79');
});
