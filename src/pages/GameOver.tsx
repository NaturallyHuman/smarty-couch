import { useEffect, useRef, useState } from 'react';
import { useCountUp } from '@/hooks/use-count-up';
import { useNavigate, useLocation } from 'react-router-dom';
import { TVButton } from '@/components/TVButton';
import { GameState } from '@/types/game';
import { recordGameScore, loadLifetimeStats } from '@/utils/lifetimeStats';
import { PlayerRanks } from '@/components/PlayerRanks';
import { RoundCelebration } from '@/components/RoundCelebration';
import { createGame, RULES_VERSION } from '@/utils/gameSession';
import { categorySummary, previousScores } from '@/utils/scoreHistory';
import { RANK_TRACKS } from '@/utils/playerRanks';
import { compareReplay, hasSavedScore, replaySnapshot } from '@/utils/replaySummary';
import { issueTopicReplay } from '@/utils/topicReplay';

const GameOver = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const gameState = location.state?.gameState as GameState | undefined;
  const player = gameState?.players[0];
  const gameId = gameState?.gameId || location.key;
  const playAgainRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const recordedRef = useRef(false);
  const [stats, setStats] = useState(loadLifetimeStats);
  const [snapshot, setSnapshot] = useState(() => replaySnapshot(stats, gameId));
  const [durableStats, setDurableStats] = useState(stats);
  const [newlyUnlocked, setNewlyUnlocked] = useState<string[]>([]);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [view, setView] = useState<'final' | 'scores' | 'ranks' | 'stats'>('final');
  const shownScore = useCountUp(player?.totalScore ?? 0);

  const saveResult = () => {
    if (!player) return;
    const result = recordGameScore(player.totalScore, player.maxStreak, gameId);
    setStats(result.stats); setSnapshot(result.snapshot);
    setDurableStats(result.saved ? result.stats : loadLifetimeStats());
    setNewlyUnlocked(result.newlyUnlocked); setSaved(result.saved);
  };

  useEffect(() => {
    if (!player) { navigate('/'); return; }
    if (recordedRef.current) return;
    recordedRef.current = true;
    saveResult();
    // Completion is guarded by the stable game identity, not presentation state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, gameId, navigate]);
  useEffect(() => { playAgainRef.current?.focus(); }, []);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        event.preventDefault();
        const buttons = Array.from(contentRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || []);
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const step = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
        buttons[(index + step + buttons.length) % buttons.length]?.focus();
      } else if (event.key === 'Escape' && view !== 'final') { event.preventDefault(); setView('final'); playAgainRef.current?.focus(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [view]);
  if (!player) return null;
  const score = player.totalScore;
  const tier = [...RANK_TRACKS[1].milestones].reverse().find(rank => score >= rank.threshold)?.name || 'Warm-Up';
  const categories = categorySummary(player);
  const history = previousScores(stats, gameId);
  const comparison = compareReplay(score, snapshot);
  const difference = comparison.difference.toLocaleString();
  const message = comparison.kind === 'first' ? (saved ? 'First score set' : `First score${saved === false ? ' · not saved' : ''}`)
    : comparison.kind === 'record' ? (saved ? `New best · ${difference} points higher` : `You beat the previous best${saved === false ? ' · not saved' : ''}`)
    : comparison.kind === 'tied' ? 'Best score matched'
    : comparison.kind === 'below' ? `${difference} points to match your best`
    : 'Your completed score';
  const detailedStats = <div className="final-stats">
    <div><h2>Best streak</h2><p className="stat-value">{player.maxStreak}</p><p className="stat-detail text-warning">{(player.streakBonusTotal || 0).toLocaleString()} bonus points</p></div>
    <div><h2>Best category</h2><p className="stat-category text-success">{categories.best?.cat || '—'}</p><p className="stat-detail text-muted-foreground">{categories.best ? `${categories.best.correct}/${categories.best.attempted}` : 'Not enough answers'}</p></div>
    <div><h2>Worst category</h2><p className="stat-category text-destructive">{categories.worst?.cat || '—'}</p><p className="stat-detail text-muted-foreground">{categories.worst ? `${categories.worst.correct}/${categories.worst.attempted}` : 'Not enough answers'}</p></div>
  </div>;
  const playAgain = () => {
    if (!gameState?.topic) {
      navigate('/round-intro', { state: { gameState: createGame() } });
      return;
    }
    const replayToken = issueTopicReplay(gameState.topic, gameState.topicDifficulty);
    navigate('/topic', { state: { topic: gameState.topic, difficulty: gameState.topicDifficulty, replayToken } });
  };
  return <div ref={contentRef} className="final-screen relative flex h-full w-full flex-col items-center justify-center px-[5%] py-[3%]">
    <RoundCelebration />
    <div className={`final-content relative z-10 w-full text-center ${view !== 'final' ? 'progress-content' : ''} ${saved === false ? 'result-unsaved' : ''}`}>
      {view === 'final' ? <>
        <h1 className="final-eyebrow text-muted-foreground font-bold">Final Score</h1>
        <div className="final-number round-message text-primary font-bold tabular-nums" aria-label={score.toLocaleString()}>{shownScore.toLocaleString()}</div>
        <p role="status" className={`replay-comparison ${saved && comparison.kind === 'record' ? 'text-warning' : 'text-foreground'}`}>{message}</p>
        <div className="replay-target">
          {hasSavedScore(durableStats) ? <><p className="target-label text-muted-foreground">Score to beat <strong className="text-foreground tabular-nums">{durableStats.highestScore.toLocaleString()}</strong></p><p className="target-caption text-muted-foreground">Best on this device</p></> : <p className="target-caption text-muted-foreground">No saved score yet</p>}
        </div>
        <div className="replay-meta">
          {saved && <p className="replay-tier text-muted-foreground">{tier}</p>}
          {gameState?.topic && <p className="replay-context text-muted-foreground" aria-label="Replay settings"><span className="replay-topic" title={gameState.topic}>{gameState.topic}</span><span className="replay-difficulty"> · {gameState.topicDifficulty === 'hard' ? 'Hard' : gameState.topicDifficulty === 'easy' ? 'Easy' : 'Medium'}</span></p>}
        </div>
        {saved && newlyUnlocked.length > 0 && <p role="status" className="unlock-notice text-warning">{newlyUnlocked.length} new {newlyUnlocked.length === 1 ? 'rank' : 'ranks'} unlocked!</p>}
      </> : <>
        <div className="progress-tabs" role="group" aria-label="Progress view">
          <TVButton variant="view" aria-pressed={view === 'scores'} onClick={() => setView('scores')}>Scores</TVButton>
          <TVButton variant="view" aria-pressed={view === 'ranks'} onClick={() => setView('ranks')}>Ranks</TVButton>
          <TVButton variant="view" aria-pressed={view === 'stats'} onClick={() => setView('stats')}>Stats</TVButton>
        </div>
        {view === 'stats' ? <section aria-label="Round stats" className="round-stats-view"><h1 className="text-2xl font-bold">Round stats</h1>{detailedStats}</section> : view === 'ranks' ? <PlayerRanks progress={{ completedGames: durableStats.completedGames || 0, highestScore: durableStats.highestScore, longestStreak: durableStats.longestStreak, unlockedRankIds: durableStats.unlockedRankIds || [] }} newlyUnlocked={saved ? newlyUnlocked : []} /> : <section aria-label="Previous scores" className="scores-view">
          <h1 className="text-2xl font-bold">Previous scores</h1><p className="text-muted-foreground">This run: {score.toLocaleString()}</p>
          {history.length ? <ol className="score-history">{history.map((record, index) => <li key={record.gameId}>
            <span className="text-muted-foreground">{index + 1}</span><strong className="tabular-nums">{record.score.toLocaleString()}</strong>
            <span className="history-meta text-muted-foreground">{record.completedAt ? new Date(record.completedAt).toLocaleDateString() : 'Earlier run'}{record.rulesVersion !== RULES_VERSION && <span aria-label="Earlier timing"> *</span>}</span>
          </li>)}</ol> : <p className="empty-history text-muted-foreground">Your next completed game will have a score to compare.</p>}
          {history.some(record => record.rulesVersion !== RULES_VERSION) && <p className="history-footnote text-muted-foreground">* Earlier runs used different answer timing.</p>}
        </section>}
      </>}
      {saved === false && <div role="alert" className="save-notice text-warning">This result could not be saved. <TVButton variant="secondary" onClick={saveResult}>Retry Save</TVButton></div>}
      <div className="final-actions">
        <TVButton ref={playAgainRef} size="large" onClick={playAgain}>Play Again</TVButton>
        {gameState?.topic && <TVButton variant="secondary" onClick={() => navigate('/topic', { state: { topic: gameState.topic, difficulty: gameState.topicDifficulty } })}>Change Topic</TVButton>}
        <TVButton variant="secondary" onClick={() => setView(view === 'final' ? 'scores' : 'final')}>{view === 'final' ? 'Progress' : 'Final Score'}</TVButton>
        <TVButton variant="secondary" size="large" onClick={() => navigate('/')}>Home</TVButton>
      </div>
    </div>
  </div>;
};
export default GameOver;
