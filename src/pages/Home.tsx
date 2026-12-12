import { useNavigate } from 'react-router-dom';
import { TVButton } from '@/components/TVButton';
import { useEffect, useRef } from 'react';
import { createGame } from '@/utils/gameSession';
import { loadLifetimeStats } from '@/utils/lifetimeStats';
import { hasSavedScore } from '@/utils/replaySummary';

const Home = () => {
  const navigate = useNavigate();
  const playButtonRef = useRef<HTMLButtonElement>(null);
  const stats = loadLifetimeStats();

  useEffect(() => {
    playButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('button'));
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const step = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
      buttons[(index + step + buttons.length) % buttons.length]?.focus();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const handlePlay = () => {
    const gameState = createGame();
    navigate('/round-intro', { state: { gameState } });
  };

  return (
    <div className="home-screen flex h-full w-full flex-col items-center justify-center px-[5%] py-[2%]">
      <div className="text-center">
        <h1 className="home-title mb-2 text-5xl font-bold tracking-tight">
          <span className="text-primary">
            Smarty Couch
          </span>
        </h1>
        {hasSavedScore(stats) ? <div className="home-target home-tagline">
          <p className="target-label text-muted-foreground">Score to beat</p>
          <p className="home-target-number text-foreground font-bold tabular-nums">{stats.highestScore.toLocaleString()}</p>
          <p className="target-caption text-muted-foreground">Best on this device</p>
        </div> : <p className="home-tagline mb-12 text-lg text-muted-foreground">
          Train your brain.
        </p>}

        <div className="home-actions flex flex-col items-center gap-5">
          <TVButton
            ref={playButtonRef}
            size="large"
            onClick={handlePlay}
            className="home-play min-w-[280px]"
          >
            Play
          </TVButton>
          <TVButton
            variant="secondary"
            onClick={() => navigate('/topic')}
            className="min-w-[280px]"
          >
            Pick a Topic
          </TVButton>
          <TVButton variant="ghost" onClick={() => navigate('/credits')}>
            Trivia sources
          </TVButton>
        </div>
      </div>
    </div>
  );
};

export default Home;
