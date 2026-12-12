import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { TVButton } from '@/components/TVButton';

const TriviaCredits = () => {
  const navigate = useNavigate();
  const back = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    back.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') navigate('/');
      if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const panel = content.current;
      if (document.activeElement === panel && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
        const canScroll = event.key === 'ArrowDown'
          ? panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1
          : panel.scrollTop > 0;
        if (canScroll) {
          panel.scrollBy({ top: event.key === 'ArrowDown' ? 72 : -72 });
          return;
        }
      }
      const controls = [back.current, ...Array.from(content.current?.querySelectorAll<HTMLElement>('a[href]') || []), panel].filter((control): control is HTMLElement => control !== null);
      const index = controls.indexOf(document.activeElement as HTMLElement);
      const step = ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1;
      controls[(index + step + controls.length) % controls.length]?.focus();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [navigate]);

  const linkClass = 'inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-4';
  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-[5%] py-[3%] text-center">
      <div className="mb-3 flex shrink-0 items-center justify-center gap-4 max-sm:gap-2">
        <h1 className="text-3xl font-bold text-primary max-sm:text-lg">Trivia sources</h1>
        <TVButton ref={back} variant="secondary" className="shrink-0 max-sm:px-3 max-sm:py-2 max-sm:text-sm" onClick={() => navigate('/')}>Back to game</TVButton>
      </div>
      <div ref={content} role="region" aria-label="Source credits" tabIndex={0} className="min-h-0 max-w-3xl space-y-4 overflow-y-auto p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary max-sm:space-y-2 max-sm:text-sm">
        <p>Some regular-game questions come from Open Trivia Database and its contributors.</p>
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-1">
          <a className={linkClass} href="https://opentdb.com/" target="_blank" rel="noopener noreferrer">Open Trivia Database</a>
          <a className={linkClass} href="https://github.com/leakyhose/open-trivia-script-data" target="_blank" rel="noopener noreferrer">Community archive</a>
          <a className={linkClass} href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0 license</a>
        </div>
        <p>These questions and our adaptations are licensed under CC BY-SA 4.0.</p>
        <p>We decoded text, shortened category labels, filtered entries, and rearrange answers for play.</p>
        <p className="text-muted-foreground">Public questions are community-contributed, not independently fact-checked. AI topic rounds are generated separately.</p>
      </div>
    </div>
  );
};

export default TriviaCredits;