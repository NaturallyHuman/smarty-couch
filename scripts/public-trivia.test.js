import { test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';

const records = JSON.parse(readFileSync(new URL('../data/trivia/opentdb-2026-12.json', import.meta.url), 'utf8'));

test('public trivia candidates fit the TV question and answer limits', () => {
  expect(records.length).toBe(558);
  for (const q of records) {
    expect(q.text.length).toBeGreaterThan(0);
    expect(q.text.length).toBeLessThanOrEqual(130);
    expect(q.choices).toHaveLength(4);
    expect(new Set(q.choices.map(s => s.toLowerCase())).size).toBe(4);
    expect(q.choices.every(s => s.length > 0 && s.length <= 30)).toBe(true);
    expect(q.choices[q.correct_index]).toBeTruthy();
    expect(['easy', 'medium', 'hard']).toContain(q.difficulty);
  }
});

test('public trivia candidates have no normalized-text duplicates', () => {
  const keys = records.map(q => q.text.toLowerCase().replace(/[^a-z0-9]/g, ''));
  expect(new Set(keys).size).toBe(records.length);
});

test('reviewed duplicate facts are excluded from the public import', () => {
  expect(records.filter(q => /piano/i.test(q.text))).toHaveLength(0);
  expect(records.filter(q => /Celsius and Fahrenheit/i.test(q.text))).toHaveLength(0);
  const keySignature = records.find(q => q.text === 'How many sharps are in the key signature of G-sharp minor?');
  expect(keySignature.choices[keySignature.correct_index]).toBe('5');
});