import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AnswerChoice } from '@/components/AnswerChoice';
import { TimerBar } from '@/components/TimerBar';
import { selectQuestions, markQuestionsSeen } from '@/utils/questionSelector';
import { calculateScore } from '@/utils/scoring';
import { Question as QuestionType, GameState } from '@/types/game';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { TVButton } from '@/components/TVButton';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { audioManager } from '@/utils/audioManager';
import { ANSWER_REVEAL_MS, remainingReveal, canAcceptAnswer } from '@/utils/gameSession';

const DEFAULT_ROUND_TIME = 60; // seconds — the entire round is one 60s sprint
const QUESTION_POOL_SIZE = 30; // fetched up front so we never run out
const FEEDBACK_DELAY = ANSWER_REVEAL_MS;

type AnswerDirection = 0 | 1 | 2 | 3 | null;

const DPAD_ARROWS = [
  { index: 0, Icon: ArrowUp, position: 'left-1/2 top-0 -translate-x-1/2 rounded-t-lg' },
  { index: 1, Icon: ArrowLeft, position: 'left-0 top-1/2 -translate-y-1/2 rounded-l-lg' },
  { index: 3, Icon: ArrowRight, position: 'right-0 top-1/2 -translate-y-1/2 rounded-r-lg' },
  { index: 2, Icon: ArrowDown, position: 'bottom-0 left-1/2 -translate-x-1/2 rounded-b-lg' },
] as const;

const Question = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const gameState = location.state?.gameState as GameState;
  const preloadedQuestions = location.state?.preloadedQuestions as QuestionType[] | undefined;
  const category = gameState?.category || 'All';
  const ROUND_TIME = gameState?.roundSeconds ?? DEFAULT_ROUND_TIME;

  const [questions, setQuestions] = useState<QuestionType[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [highlightedAnswer, setHighlightedAnswer] = useState<AnswerDirection>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<AnswerDirection>(null);
  const [feedbackState, setFeedbackState] = useState<'correct' | 'incorrect' | null>(null);
  const [timeRemaining, setTimeRemaining] = useState(ROUND_TIME);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [attemptedCount, setAttemptedCount] = useState(0);
  const [correctByCategory, setCorrectByCategory] = useState<{ [key: string]: number }>({});
  const [attemptedByCategory, setAttemptedByCategory] = useState<{ [key: string]: number }>({});
  const [showPauseDialog, setShowPauseDialog] = useState(false);
  const [streakBonus, setStreakBonus] = useState(0);
  const [endedOnWrong, setEndedOnWrong] = useState(false);
  const [streakLostFlash, setStreakLostFlash] = useState(false);
  const [scorePopup, setScorePopup] = useState<{ base: number; bonus: number; key: number } | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const correctSoundRef = useRef<HTMLAudioElement | null>(null);
  const incorrectSoundRef = useRef<HTMLAudioElement | null>(null);
  const roundEndedRef = useRef(false);
  const revealDeadlineRef = useRef(0);
  const revealRemainingRef = useRef(0);
  const revealingRef = useRef(false);
  const timeRemainingRef = useRef(ROUND_TIME);
  const lastWasWrongRef = useRef(false);
  const roundStartScoreRef = useRef(0);

  // Live mirrors of state so handleRoundEnd (called from a stale-closure interval)
  // always reads current values.
  const scoreRef = useRef(0);
  const correctCountRef = useRef(0);
  const attemptedCountRef = useRef(0);
  const maxStreakRef = useRef(0);
  const streakBonusRef = useRef(0);
  const correctByCategoryRef = useRef<{ [key: string]: number }>({});
  const attemptedByCategoryRef = useRef<{ [key: string]: number }>({});
  const currentIndexRef = useRef(0);

  useEffect(() => { timeRemainingRef.current = timeRemaining; }, [timeRemaining]);
  useEffect(() => { scoreRef.current = score; }, [score]);
  useEffect(() => { correctCountRef.current = correctCount; }, [correctCount]);
  useEffect(() => { attemptedCountRef.current = attemptedCount; }, [attemptedCount]);
  useEffect(() => { maxStreakRef.current = maxStreak; }, [maxStreak]);
  useEffect(() => { streakBonusRef.current = streakBonus; }, [streakBonus]);
  useEffect(() => { correctByCategoryRef.current = correctByCategory; }, [correctByCategory]);
  useEffect(() => { attemptedByCategoryRef.current = attemptedByCategory; }, [attemptedByCategory]);
  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);

  useEffect(() => {
    if (!gameState) {
      navigate('/');
      return;
    }

    const initWithQuestions = (selected: QuestionType[]) => {
      setQuestions(selected);
      const baseTotal = (gameState.players[gameState.currentPlayer]?.totalScore || 0);
      roundStartScoreRef.current = baseTotal + gameState.currentRoundScore;
      setScore(baseTotal + gameState.currentRoundScore);
      setStreak(gameState.currentStreak);
      setMaxStreak(gameState.currentMaxStreak);
      setCorrectCount(gameState.currentRoundCorrect);

      audioManager.crossfade('intro', 'question', '/question-music.mp3', {
        volume: 0.35,
        loop: true,
        durationMs: 1200,
      });

      if (!correctSoundRef.current) {
        correctSoundRef.current = new Audio('/correct.mp3');
        correctSoundRef.current.volume = 0.6;
      }
      if (!incorrectSoundRef.current) {
        incorrectSoundRef.current = new Audio('/incorrect.mp3');
        incorrectSoundRef.current.volume = 0.6;
      }
    };

    if (preloadedQuestions && preloadedQuestions.length > 0) {
      initWithQuestions(preloadedQuestions);
      return;
    }

    if (gameState.topic) {
      // Topic rounds are written on the topic screen; without them there is nothing to play.
      navigate('/topic', { state: { topic: gameState.topic, difficulty: gameState.topicDifficulty } });
      return;
    }

    const fetchQuestions = async () => {
      try {
        const selected = await selectQuestions(
          category,
          QUESTION_POOL_SIZE,
          gameState.currentRound,
          gameState.usedQuestionIds || []
        );
        initWithQuestions(selected);
      } catch (error) {
        console.error('Error fetching questions:', error);
        navigate('/');
      }
    };

    fetchQuestions();
  }, [category, gameState, navigate]);

  const currentQuestion = questions[currentIndex];

  // Single round-level timer — drains continuously across all questions.
  useEffect(() => {
    if (questions.length === 0 || showPauseDialog || roundEndedRef.current) return;

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [questions.length, showPauseDialog]);

  // When the timer hits zero, end the round (in an effect, not inside a setState updater).
  useEffect(() => {
    if (timeRemaining === 0 && questions.length > 0 && !roundEndedRef.current) {
      if (!revealingRef.current && !showPauseDialog) handleRoundEnd();
    }
  }, [timeRemaining, questions.length, showPauseDialog]);

  const handleRoundEnd = () => {
    if (roundEndedRef.current) return;
    roundEndedRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);

    if (!gameState) return;

    audioManager.stopTrack('question', 600);

    const currentPlayer = gameState.players[gameState.currentPlayer];
    const roundDelta = scoreRef.current - roundStartScoreRef.current;
    currentPlayer.totalScore += roundDelta;
    currentPlayer.correctAnswers += correctCountRef.current;
    currentPlayer.totalQuestions += attemptedCountRef.current;
    currentPlayer.maxStreak = Math.max(currentPlayer.maxStreak, maxStreakRef.current);
    currentPlayer.roundScores.push(roundDelta);
    currentPlayer.streakBonusTotal = (currentPlayer.streakBonusTotal || 0) + streakBonusRef.current;

    // Merge category aggregates onto the player.
    const mergedCorrect = { ...(currentPlayer.correctByCategory || {}) };
    Object.entries(correctByCategoryRef.current).forEach(([k, v]) => {
      mergedCorrect[k] = (mergedCorrect[k] || 0) + v;
    });
    currentPlayer.correctByCategory = mergedCorrect;

    const mergedAttempted = { ...(currentPlayer.attemptedByCategory || {}) };
    Object.entries(attemptedByCategoryRef.current).forEach(([k, v]) => {
      mergedAttempted[k] = (mergedAttempted[k] || 0) + v;
    });
    currentPlayer.attemptedByCategory = mergedAttempted;

    currentPlayer.endedOnWrong = lastWasWrongRef.current;

    const shownIds = questions.slice(0, currentIndexRef.current + 1).map((q) => q.id);
    markQuestionsSeen(shownIds);
    const usedIds = [...(gameState.usedQuestionIds || []), ...shownIds];

    let nextPlayer = gameState.currentPlayer;
    let nextRound = gameState.currentRound;
    if (gameState.mode === 'two-player') {
      nextPlayer = (gameState.currentPlayer + 1) % gameState.players.length;
      if (nextPlayer === 0) nextRound++;
    } else {
      nextRound++;
    }

    const updatedGameState: GameState = {
      ...gameState,
      players: [...gameState.players],
      currentRound: nextRound,
      currentPlayer: nextPlayer,
      currentRoundScore: 0,
      currentRoundCorrect: 0,
      currentStreak: 0,
      currentMaxStreak: 0,
      usedQuestionIds: usedIds,
    };

    const isGameOver = nextRound > gameState.totalRounds;
    if (isGameOver) {
      navigate('/game-over', { state: { gameState: updatedGameState } });
    } else if (updatedGameState.mode === 'two-player') {
      navigate('/turn-transition', { state: { gameState: updatedGameState } });
    } else {
      navigate('/round-intro', { state: { gameState: updatedGameState } });
    }
  };

  const handleAnswer = (answerIndex: AnswerDirection) => {
    if (
      !canAcceptAnswer(timeRemainingRef.current, revealingRef.current, showPauseDialog, roundEndedRef.current) ||
      answerIndex === null ||
      selectedAnswer !== null ||
      feedbackState !== null ||
      !currentQuestion ||
      roundEndedRef.current
    )
      return;

    revealingRef.current = true;
    setSelectedAnswer(answerIndex);

    const isCorrect = answerIndex === currentQuestion.correctIndex;
    const newStreak = isCorrect ? streak + 1 : 0;

    const { points, breakdown } = calculateScore(isCorrect, 0, ROUND_TIME, newStreak);

    setFeedbackState(isCorrect ? 'correct' : 'incorrect');
    setAttemptedCount((prev) => prev + 1);
    setAttemptedByCategory((prev) => ({
      ...prev,
      [currentQuestion.category]: (prev[currentQuestion.category] || 0) + 1,
    }));
    lastWasWrongRef.current = !isCorrect;

    if (isCorrect) {
      correctSoundRef.current?.play().catch(() => {});
      if (correctSoundRef.current) correctSoundRef.current.currentTime = 0;
      setScore((prev) => prev + points);
      setStreak(newStreak);
      setMaxStreak((prev) => Math.max(prev, newStreak));
      setCorrectCount((prev) => prev + 1);
      setStreakBonus((prev) => prev + breakdown.streak);
      setCorrectByCategory((prev) => ({
        ...prev,
        [currentQuestion.category]: (prev[currentQuestion.category] || 0) + 1,
      }));
      setScorePopup({ base: breakdown.base, bonus: breakdown.streak, key: Date.now() });
    } else {
      incorrectSoundRef.current?.play().catch(() => {});
      if (incorrectSoundRef.current) incorrectSoundRef.current.currentTime = 0;
      const hadStreak = streak >= 2;
      setStreak(0);
      if (hadStreak) {
        setStreakLostFlash(true);
        setTimeout(() => setStreakLostFlash(false), 700);
      }
    }

    revealDeadlineRef.current = Date.now() + FEEDBACK_DELAY;
    feedbackTimeoutRef.current = setTimeout(() => {
      revealingRef.current = false;
      if (timeRemainingRef.current <= 0) handleRoundEnd();
      else moveToNext();
    }, FEEDBACK_DELAY);
  };

  const moveToNext = () => {
    if (roundEndedRef.current) return;
    // If we run out of questions in the pool, end the round early.
    if (currentIndex >= questions.length - 1) {
      handleRoundEnd();
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    setHighlightedAnswer(null);
    setSelectedAnswer(null);
    setFeedbackState(null);
    setScorePopup(null);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showPauseDialog || e.repeat) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (revealingRef.current) {
          if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
          revealRemainingRef.current = remainingReveal(revealDeadlineRef.current, Date.now());
        }
        setShowPauseDialog(true);
        if (timerRef.current) clearInterval(timerRef.current);
        return;
      }

      if (selectedAnswer !== null || feedbackState !== null || !currentQuestion) return;

      const directionMap: { [key: string]: AnswerDirection } = {
        ArrowUp: 0,
        ArrowLeft: 1,
        ArrowDown: 2,
        ArrowRight: 3,
      };

      if (e.key in directionMap) {
        e.preventDefault();
        handleAnswer(directionMap[e.key]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedAnswer, feedbackState, showPauseDialog, currentQuestion]);

  useEffect(() => {
    if (showPauseDialog) {
      audioManager.setTrackVolume('question', 0, 300);
    }
  }, [showPauseDialog]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
      correctSoundRef.current = null;
      incorrectSoundRef.current = null;
    };
  }, []);

  const handleResume = () => {
    setShowPauseDialog(false);
    if (revealingRef.current) {
      revealDeadlineRef.current = Date.now() + revealRemainingRef.current;
      feedbackTimeoutRef.current = setTimeout(() => {
        revealingRef.current = false;
        if (timeRemainingRef.current <= 0) handleRoundEnd();
        else moveToNext();
      }, revealRemainingRef.current);
    }
    audioManager.setTrackVolume('question', 0.35, 500);
  };

  const handleQuit = () => {
    roundEndedRef.current = true;
    markQuestionsSeen(questions.slice(0, currentIndexRef.current + 1).map((q) => q.id));
    audioManager.stopTrack('question', 500);
    navigate('/');
  };

  if (!currentQuestion) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="text-2xl">Loading questions...</div>
      </div>
    );
  }

  return (
    <>
      <div className="question-screen flex h-full w-full flex-col px-[5%] py-[3%]">
        {/* Top row: hourglass + drain bar + cumulative score */}
        <div className="mb-4 flex items-center gap-4">
          <div className="flex-1">
            <TimerBar timeRemaining={timeRemaining} maxTime={ROUND_TIME} />
          </div>
          <div className="relative shrink-0">
            <span key={score} className="score-bump inline-block text-2xl font-bold tabular-nums text-foreground">
              {score.toLocaleString()}
            </span>
            {scorePopup && (
              <span
                key={scorePopup.key}
                className="score-gain pointer-events-none absolute -top-6 right-0 whitespace-nowrap text-sm font-bold text-success"
              >
                +{scorePopup.base}
                {scorePopup.bonus > 0 && (
                  <span className="ml-1 text-warning">+{scorePopup.bonus} bonus</span>
                )}
              </span>
            )}
          </div>
        </div>

        <div className="mb-2 flex items-center justify-center gap-6 text-base">
          <span key={currentQuestion.id} className="question-enter text-primary">{currentQuestion.category}</span>
          {streakLostFlash && (
            <span className="font-bold text-destructive animate-fade-in">💔 Streak lost</span>
          )}
        </div>

        <h1 key={currentQuestion.id} className="question-title question-enter text-center font-semibold leading-tight">
          {currentQuestion.text}
        </h1>

        <div className="answer-stage">
          <div
            key={currentQuestion.id}
            className="answer-grid"
          >
            <div className="answer-vertical answer-enter answer-enter-0 col-span-3 text-center">
              <AnswerChoice
                letter="A"
                text={currentQuestion.choices[0]}
                isSelected={selectedAnswer === 0}
                isHighlighted={highlightedAnswer === 0}
                feedbackState={
                  feedbackState && selectedAnswer === 0
                    ? feedbackState
                    : feedbackState && 0 === currentQuestion.correctIndex
                    ? 'correct'
                    : null
                }
                onClick={() => handleAnswer(0 as AnswerDirection)}
              />
            </div>

            <div className="answer-horizontal answer-left answer-enter answer-enter-1 text-right">
              <AnswerChoice
                letter="B"
                text={currentQuestion.choices[1]}
                isSelected={selectedAnswer === 1}
                isHighlighted={highlightedAnswer === 1}
                feedbackState={
                  feedbackState && selectedAnswer === 1
                    ? feedbackState
                    : feedbackState && 1 === currentQuestion.correctIndex
                    ? 'correct'
                    : null
                }
                onClick={() => handleAnswer(1 as AnswerDirection)}
              />
            </div>

            <div className="dpad-anchor flex shrink-0 items-center justify-center">
              <div className="relative h-full w-full">
                {DPAD_ARROWS.map(({ index, Icon, position }) => {
                  const chosen = feedbackState !== null && selectedAnswer === index;
                  const isAnswer = feedbackState !== null && index === currentQuestion.correctIndex;
                  return (
                    <div
                      key={index}
                      data-arrow-state={chosen ? feedbackState : isAnswer ? 'answer' : undefined}
                      className={`dpad-arrow absolute grid h-10 w-10 place-items-center border-2 ${position} ${
                        chosen && feedbackState === 'correct' ? 'border-success bg-success text-success-foreground'
                        : chosen ? 'border-destructive bg-destructive text-destructive-foreground'
                        : isAnswer ? 'border-success text-success'
                        : 'border-foreground/35 bg-background/20 text-foreground/70'
                      }`}
                    >
                      <span key={chosen ? 'result' : 'idle'} className={chosen ? 'dpad-pop grid place-items-center' : 'grid place-items-center'}>
                        {chosen ? (feedbackState === 'correct' ? <Check className="h-5 w-5 shrink-0" /> : <X className="h-5 w-5 shrink-0" />) : <Icon className="h-5 w-5 shrink-0" />}
                      </span>
                    </div>
                  );
                })}
                <div className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center">
                  {streak >= 2 ? (
                    <span key={streak} className="streak-badge" aria-label={`${streak} in a row`}>{streak}</span>
                  ) : (
                    <span className="h-6 w-6 rounded-full bg-background/30" />
                  )}
                </div>
              </div>
            </div>

            <div className="answer-horizontal answer-right answer-enter answer-enter-2 text-left">
              <AnswerChoice
                letter="D"
                text={currentQuestion.choices[3]}
                isSelected={selectedAnswer === 3}
                isHighlighted={highlightedAnswer === 3}
                feedbackState={
                  feedbackState && selectedAnswer === 3
                    ? feedbackState
                    : feedbackState && 3 === currentQuestion.correctIndex
                    ? 'correct'
                    : null
                }
                onClick={() => handleAnswer(3 as AnswerDirection)}
              />
            </div>

            <div className="answer-vertical answer-enter answer-enter-3 col-span-3 text-center">
              <AnswerChoice
                letter="C"
                text={currentQuestion.choices[2]}
                isSelected={selectedAnswer === 2}
                isHighlighted={highlightedAnswer === 2}
                feedbackState={
                  feedbackState && selectedAnswer === 2
                    ? feedbackState
                    : feedbackState && 2 === currentQuestion.correctIndex
                    ? 'correct'
                    : null
                }
                onClick={() => handleAnswer(2 as AnswerDirection)}
              />
            </div>
          </div>
        </div>
      </div>

      <Dialog open={showPauseDialog} onOpenChange={(open) => { if (!open) handleResume(); }}>
        <DialogContent className="bg-card sm:max-w-md" onKeyDown={(event) => {
          if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
          event.preventDefault();
          event.stopPropagation();
          const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
          const step = ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1;
          buttons[(index + step + buttons.length) % buttons.length]?.focus();
        }}>
          <DialogTitle className="text-3xl">Game Paused</DialogTitle>
          <DialogDescription className="text-xl text-muted-foreground">
            What would you like to do?
          </DialogDescription>
          <div className="mt-6 flex flex-col gap-4">
            <TVButton size="large" onClick={handleResume}>
              Resume
            </TVButton>
            <TVButton size="large" variant="secondary" onClick={handleQuit}>
              Quit to Home
            </TVButton>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default Question;
