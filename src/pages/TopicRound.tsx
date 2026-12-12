import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TVButton } from '@/components/TVButton';
import { supabase } from '@/integrations/supabase/client';
import {
  TOPIC_MAX_LENGTH, TOPIC_QUESTION_COUNT, TopicDifficulty,
  askedOnTopic, cleanTopic, createTopicGame, isValidTopic, rememberTopicQuestions, toPlayableQuestions,
} from '@/utils/topicRound';
import { takeTopicReplay, TopicRequestGate, validateTopicReplay, type TopicReplay } from '@/utils/topicReplay';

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
  const initial = useMemo(() => validateTopicReplay(location.state?.topic, location.state?.difficulty), [location.state?.topic, location.state?.difficulty]);
  const [topic, setTopic] = useState<string>(initial?.topic || '');
  const [difficulty, setDifficulty] = useState<TopicDifficulty>(initial?.difficulty || 'medium');
  const [status, setStatus] = useState<Status>('form');
  const [failure, setFailure] = useState(DEFAULT_FAILURE);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const gateRef = useRef(new TopicRequestGate());
  const editRef = useRef(false);
  const ready = isValidTopic(topic);

  useEffect(() => {
    const gate = gateRef.current;
    return () => { gate.cancel(); };
  }, []);
  useEffect(() => {
    if (status === 'writing') cancelRef.current?.focus();
    else if (status === 'failed') retryRef.current?.focus();
    else if (initial && !editRef.current) startRef.current?.focus();
    else inputRef.current?.focus();
  }, [status, initial]);

  const start = useCallback(async (supplied?: TopicReplay) => {
    const payload = supplied || validateTopicReplay(topic, difficulty);
    if (!payload) return;
    const gate = gateRef.current;
    const request = gate.begin();
    if (request === undefined) return;
    setStatus('writing');
    try {
      const { data, error } = await supabase.functions.invoke('generate-trivia', {
        body: { topic: payload.topic, difficulty: payload.difficulty, avoid: askedOnTopic(payload.topic) },
      });
      if (!gate.owns(request)) return;
      if (error) {
        let code = '';
        try { code = (await (error as { context?: Response }).context?.json())?.error || ''; } catch { /* no body */ }
        if (!gate.owns(request)) return;
        setFailure(FAILURE_COPY[code] || DEFAULT_FAILURE);
        setStatus('failed');
        return;
      }
      const questions = toPlayableQuestions(data, payload.difficulty);
      if (!gate.owns(request)) return;
      rememberTopicQuestions(payload.topic, questions.map((q) => q.text));
      navigate('/question', {
        state: { gameState: createTopicGame(payload.topic, payload.difficulty), preloadedQuestions: questions },
      });
    } catch (err) {
      if (!gate.owns(request)) return;
      console.error('Topic round failed:', err);
      setFailure(DEFAULT_FAILURE);
      setStatus('failed');
    } finally {
      gate.finish(request);
    }
  }, [topic, difficulty, navigate]);

  useEffect(() => {
    const token = location.state?.replayToken;
    if (!token) return;
    const payload = takeTopicReplay(token);
    // Replace, do not push: Back/Forward can only return to ordinary setup.
    navigate('/topic', { replace: true, state: initial ? { topic: initial.topic, difficulty: initial.difficulty } : null });
    if (payload) void start(payload);
  }, [location.state?.replayToken, navigate, start, initial]);

  const backToForm = () => { gateRef.current.cancel(); editRef.current = true; setStatus('form'); };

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
          <TVButton ref={retryRef} onClick={() => void start()}>Try Again</TVButton>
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
        <TVButton ref={startRef} size="large" disabled={!ready} onClick={() => void start()} className="disabled:opacity-50">
          Start Round
        </TVButton>
        <TVButton variant="secondary" size="large" onClick={() => navigate('/')}>Home</TVButton>
      </div>
    </div>
  );
};

export default TopicRound;
