import type { GameState, Question } from '@/types/game';
import { createGame } from '@/utils/gameSession';
import { shuffled } from '@/utils/questionFreshness';

export type TopicDifficulty = 'easy' | 'medium' | 'hard';
export const TOPIC_QUESTION_COUNT = 10;
export const TOPIC_ROUND_SECONDS = 120;
export const TOPIC_MIN_LENGTH = 2;
export const TOPIC_MAX_LENGTH = 60;
export const TOPIC_HISTORY_PER_TOPIC = 60;
const TOPIC_HISTORY_TOPICS = 30;
const TOPIC_HISTORY_KEY = 'trivia_topic_history';
const DIFFICULTY_LEVEL: Record<TopicDifficulty, number> = { easy: 1, medium: 2, hard: 3 };

export const cleanTopic = (value: string) => value.replace(/\s+/g, ' ').trim().slice(0, TOPIC_MAX_LENGTH);
export const isValidTopic = (value: string) => cleanTopic(value).length >= TOPIC_MIN_LENGTH;

/** Turns the generated round into playable questions; rejects anything but ten sound questions. */
export const toPlayableQuestions = (
  raw: unknown,
  difficulty: TopicDifficulty,
  rand: () => number = Math.random,
): Question[] => {
  const list = (raw as { questions?: unknown })?.questions;
  if (!Array.isArray(list) || list.length !== TOPIC_QUESTION_COUNT) {
    throw new Error('A topic round needs exactly ten questions');
  }
  return list.map((item, index) => {
    const q = item as { category?: unknown; text?: unknown; choices?: unknown; correct_index?: unknown };
    const choices = Array.isArray(q.choices) ? q.choices.map((c) => String(c).trim()) : [];
    const correctIndex = q.correct_index;
    const valid =
      typeof q.text === 'string' && q.text.trim().length > 0 &&
      choices.length === 4 && choices.every(Boolean) &&
      new Set(choices.map((c) => c.toLowerCase())).size === 4 &&
      Number.isInteger(correctIndex) && (correctIndex as number) >= 0 && (correctIndex as number) <= 3;
    if (!valid) throw new Error(`Question ${index + 1} is not playable`);
    const correctAnswer = choices[correctIndex as number];
    const mixed = shuffled(choices, rand);
    return {
      id: `topic-${crypto.randomUUID()}`,
      category: typeof q.category === 'string' && q.category.trim() ? q.category.trim() : 'Topic',
      difficulty: DIFFICULTY_LEVEL[difficulty],
      text: (q.text as string).trim(),
      choices: mixed,
      correctIndex: mixed.indexOf(correctAnswer),
    };
  });
};

export const createTopicGame = (topic: string, difficulty: TopicDifficulty): GameState => ({
  ...createGame(),
  category: cleanTopic(topic),
  totalRounds: 1,
  topic: cleanTopic(topic),
  topicDifficulty: difficulty,
  roundSeconds: TOPIC_ROUND_SECONDS,
});

type TopicHistory = Record<string, string[]>;
const topicKey = (topic: string) => cleanTopic(topic).toLowerCase();
const loadHistory = (): TopicHistory => {
  try {
    const stored = JSON.parse(localStorage.getItem(TOPIC_HISTORY_KEY) || '{}');
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  } catch {
    return {};
  }
};

/** Questions already asked on this topic, sent along so the next round avoids them. */
export const askedOnTopic = (topic: string): string[] => loadHistory()[topicKey(topic)] || [];

export const rememberTopicQuestions = (topic: string, texts: string[]) => {
  const history = loadHistory();
  const key = topicKey(topic);
  const rest = Object.entries(history).filter(([name]) => name !== key).slice(-(TOPIC_HISTORY_TOPICS - 1));
  const next = Object.fromEntries([
    ...rest,
    [key, [...(history[key] || []), ...texts].slice(-TOPIC_HISTORY_PER_TOPIC)],
  ]);
  try {
    localStorage.setItem(TOPIC_HISTORY_KEY, JSON.stringify(next));
  } catch (error) {
    console.error('Could not save topic history:', error);
  }
};
