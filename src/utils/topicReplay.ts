import { cleanTopic, isValidTopic, type TopicDifficulty } from './topicRound';

export interface TopicReplay { topic: string; difficulty: TopicDifficulty }
const capabilities = new Map<string, TopicReplay>();

export const validateTopicReplay = (topic: unknown, difficulty: unknown): TopicReplay | undefined => {
  if (typeof topic !== 'string' || !isValidTopic(topic) ||
      !['easy', 'medium', 'hard'].includes(String(difficulty))) return undefined;
  return { topic: cleanTopic(topic), difficulty: difficulty as TopicDifficulty };
};

export const issueTopicReplay = (topic: unknown, difficulty: unknown): string | undefined => {
  const payload = validateTopicReplay(topic, difficulty);
  if (!payload) return undefined;
  // Only the latest deliberate activation can authorize automatic entry.
  capabilities.clear();
  const token = crypto.randomUUID();
  capabilities.set(token, payload);
  return token;
};

export const takeTopicReplay = (token: unknown): TopicReplay | undefined => {
  if (typeof token !== 'string') return undefined;
  const payload = capabilities.get(token);
  capabilities.delete(token);
  return payload;
};

/** Synchronous ownership guards rapid clicks and every asynchronous continuation. */
export class TopicRequestGate {
  private sequence = 0;
  private active: number | undefined;
  begin(): number | undefined {
    if (this.active !== undefined) return undefined;
    this.active = ++this.sequence;
    return this.active;
  }
  owns(request: number): boolean { return this.active === request; }
  finish(request: number): void { if (this.owns(request)) this.active = undefined; }
  cancel(): void { this.active = undefined; this.sequence += 1; }
}