import { expect, test } from 'bun:test';
import { selectFreshRound } from './selection.ts';

const bank = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));

test('a round never contains more than the requested number of questions', () => {
  expect(selectFreshRound(bank, 3, [], [], () => 0)).toHaveLength(3);
});

test('questions already used in the current game are excluded', () => {
  const selected = selectFreshRound(bank, 5, ['a', 'c'], [], () => 0);
  expect(selected.map((question) => question.id).sort()).toEqual(['b', 'd', 'e']);
});

test('unseen questions come first and exhausted questions return longest-ago first', () => {
  const selected = selectFreshRound(bank, 5, [], ['b', 'd'], () => 0);
  expect(selected.slice(0, 3).map((question) => question.id).sort()).toEqual(['a', 'c', 'e']);
  expect(selected.slice(3).map((question) => question.id)).toEqual(['b', 'd']);
});
