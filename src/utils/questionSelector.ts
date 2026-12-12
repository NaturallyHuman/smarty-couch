import { Question } from '@/types/game';
import { supabase } from '@/integrations/supabase/client';
import { orderByFreshness, rememberSeen, shuffled } from '@/utils/questionFreshness';

const USED_QUESTIONS_KEY = 'trivia_used_question_ids';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const getSeenQuestionIds = (): string[] => {
  try {
    const stored = JSON.parse(localStorage.getItem(USED_QUESTIONS_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

/** Record questions the player was actually shown, so they come back last. */
export const markQuestionsSeen = (ids: string[]) => {
  const bankIds = ids.filter((id) => UUID.test(id));
  if (bankIds.length === 0) return;
  try {
    localStorage.setItem(USED_QUESTIONS_KEY, JSON.stringify(rememberSeen(getSeenQuestionIds(), bankIds)));
  } catch (error) {
    console.error('Could not save seen questions:', error);
  }
};

const getDifficultyForRound = (round: number): string => {
  if (round <= 1) return 'easy';
  if (round === 2) return 'medium';
  return 'hard';
};

// The `category` arg is ignored on purpose: every round mixes all categories.
export const selectQuestions = async (
  _category: string,
  count: number = 10,
  round: number = 1,
  excludeIds: string[] = []
): Promise<Question[]> => {
  const difficulty = getDifficultyForRound(round);

  const { data, error } = await supabase
    .from('questions')
    .select('*')
    .eq('difficulty', difficulty);

  if (error) {
    console.error('Error fetching questions:', error);
    throw error;
  }

  const inThisGame = new Set(excludeIds);
  const pool = (data || []).filter((q) => !inThisGame.has(q.id));
  if (pool.length === 0) {
    throw new Error('No questions available');
  }

  // Unseen questions first; once the bank runs dry, the longest-ago ones return first.
  const picked = orderByFreshness(pool, getSeenQuestionIds()).slice(0, count);

  return picked.map((q) => {
    const correctAnswer = q.choices[q.correct_index];
    const newChoices = shuffled(q.choices as string[]);
    return {
      id: q.id,
      category: q.category,
      difficulty: q.difficulty === 'easy' ? 1 : q.difficulty === 'medium' ? 2 : 3,
      text: q.text,
      choices: newChoices,
      correctIndex: newChoices.indexOf(correctAnswer),
    };
  });
};
