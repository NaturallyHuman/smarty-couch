import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TVButton } from '@/components/TVButton';
import { supabase } from '@/integrations/supabase/client';
import {
  TOPIC_MAX_LENGTH, TOPIC_QUESTION_COUNT, TopicDifficulty,
  askedOnTopic, cleanTopic, createTopicGame, isValidTopic, rememberTopicQuestions, toPlayableQuestions,
} from '@/utils/topicRound';

const SUGGESTIONS = ['Space', '90s movies', 'Video games', 'Ancient Rome', 'Dinosaurs', 'World capitals'];
const DIFFICULTIES: { value: TopicDifficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];
const FAILURE_COPY: Record<string, string> = {
  credits: 'Topic rounds are out of AI credits right now.',
  busy: 'The question writer is busy. Give it a moment.',
};
const DEFAULT_FAILURE = "That round couldn't be written.";

type Status = 'form' | 'writing' | 'failed';

const TopicRound = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [topic, setTopic] = useState<string>(location.state?.topic || '');
  const [difficulty, setDifficulty] = useState<TopicDifficulty>(location.state?.difficulty || 'medium');
  const [status, setStatus] = useState<Status>('form');
  const [failure, setFailure] = useState(DEFAULT_FAILURE);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const requestRef = useRef(0);
  const ready = isValidTopic(topic);

  useEffect(() => {
    return () => { requestRef.current += 1; };
  }, []);
  useEffect(() => {
    if (status === 'writing') cancelRef.current?.focus();
    else if (status === 'failed') retryRef.current?.focus();
    else if (location.state?.topic) startRef.current?.focus();
    else inputRef.current?.focus();
  }, [status, location.state?.topic]);

  const start = async () => {
    const cleaned = cleanTopic(topic);
    if (!isValidTopic(cleaned) || status === 'writing') return;
    const request = ++requestRef.current;
    setStatus('writing');
    try {
      const { data, error } = await supabase.functions.invoke('generate-trivia', {
        body: { topic: cleaned, difficulty, avoid: askedOnTopic(cleaned) },
      });
      if (request !== requestRef.current) return;
      if (error) {
        let code = '';
        try { code = (await (error as { context?: Response }).context?.json())?.error || ''; } catch { /* no body */ }
        setFailure(FAILURE_COPY[code] || DEFAULT_FAILURE);
        setStatus('failed');
        return;
      }
      const questions = toPlayableQuestions(data, difficulty);
      rememberTopicQuestions(cleaned, questions.map((q) => q.text));
      navigate('/question', {
        state: { gameState: createTopicGame(cleaned, difficulty), preloadedQuestions: questions },
      });
    } catch (err) {
      console.error('Topic round failed:', err);
      if (request !== requestRef.current) return;
      setFailure(DEFAULT_FAILURE);
      setStatus('failed');
    }
  };

  const backToForm = () => { requestRef.current += 1; setStatus('form'); };

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (status === 'form') navigate('/'); else backToForm();
        return;
      }
      const inInput = document.activeElement === inputRef.current;
      if (inInput && event.key === 'Enter') { event.preventDefault(); start(); return; }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      // Left/right stay with the text cursor while typing.
      if (inInput && ['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const stops = Array.from(
        rootRef.current?.querySelectorAll<HTMLElement>('input, button:not(:disabled)') || [],
      ).filter((el) => el.offsetParent !== null);
      const index = stops.indexOf(document.activeElement as HTMLElement);
      const step = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
      stops[(index + step + stops.length) % stops.length]?.focus();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, topic, difficulty]);

  if (status === 'writing') {
    return (
      <div ref={rootRef} className="topic-screen">
        <p role="status" className="intro-message font-bold leading-tight text-primary">
          Writing {TOPIC_QUESTION_COUNT} fresh questions about {cleanTopic(topic)}…
        </p>
        <div className="writing-dots" aria-hidden="true"><span /><span /><span /></div>
        <p className="topic-hint text-muted-foreground">This can take up to a minute.</p>
        <div className="topic-actions">
          <TVButton ref={cancelRef} variant="secondary" onClick={backToForm}>Cancel</TVButton>
        </div>
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div ref={rootRef} className="topic-screen">
        <p role="alert" className="topic-title text-foreground">{failure}</p>
        <div className="topic-actions">
          <TVButton ref={retryRef} onClick={start}>Try Again</TVButton>
          <TVButton variant="secondary" onClick={backToForm}>Change Topic</TVButton>
          <TVButton variant="secondary" onClick={() => navigate('/')}>Home</TVButton>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="topic-screen">
      <h1 className="topic-title text-primary">Pick a topic</h1>
      <input
        ref={inputRef}
        type="text"
        value={topic}
        maxLength={TOPIC_MAX_LENGTH}
        onChange={(event) => setTopic(event.target.value)}
        placeholder="Type any topic"
        aria-label="Topic"
        autoComplete="off"
        enterKeyHint="go"
        className="topic-input tv-control bg-secondary text-foreground placeholder:text-muted-foreground"
      />
      <div className="topic-chips" aria-label="Topic ideas">
        {SUGGESTIONS.map((idea) => (
          <TVButton key={idea} variant="ghost" className="topic-chip" onClick={() => setTopic(idea)}>
            {idea}
          </TVButton>
        ))}
      </div>
      <div className="topic-row" role="group" aria-label="Difficulty">
        {DIFFICULTIES.map(({ value, label }) => (
          <TVButton
            key={value}
            variant="view"
            aria-pressed={difficulty === value}
            onClick={() => setDifficulty(value)}
          >
            {difficulty === value ? '✓ ' : ''}{label}
          </TVButton>
        ))}
      </div>
      <div className="topic-actions">
        <TVButton ref={startRef} size="large" disabled={!ready} onClick={start} className="disabled:opacity-50">
          Start Round
        </TVButton>
        <TVButton variant="secondary" size="large" onClick={() => navigate('/')}>Home</TVButton>
      </div>
    </div>
  );
};

export default TopicRound;
