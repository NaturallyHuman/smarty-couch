import type { CSSProperties } from 'react';

// Fixed, deterministic layout so the sky never jumps between screens or renders.
const STARS = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  top: (i * 53 + 7) % 100,
  size: 1 + (i % 3),
  delay: -((i * 0.7) % 6),
  duration: 3.5 + (i % 5),
}));
const SHAPES = [
  { left: 9, top: 72, delay: 0, duration: 19, tone: 'warning' },
  { left: 94, top: 42, delay: -6, duration: 23, tone: 'primary' },
  { left: 78, top: 80, delay: -11, duration: 27, tone: 'glow' },
];
const STREAKS = [
  { left: 12, top: 22, delay: 2, duration: 11 },
  { left: 70, top: 58, delay: 7, duration: 14 },
];

/** Decorative moving sky behind every screen. Never affects layout, timing or input. */
export const AmbientBackdrop = () => (
  <div aria-hidden="true" className="ambient-backdrop">
    <div className="ambient-glow ambient-glow-a" />
    <div className="ambient-glow ambient-glow-b" />
    <div className="ambient-stars">
      {STARS.map((star, i) => (
        <span
          key={i}
          className="ambient-star"
          style={{
            left: `${star.left}%`, top: `${star.top}%`, width: star.size, height: star.size,
            animationDelay: `${star.delay}s`, animationDuration: `${star.duration}s`,
          } as CSSProperties}
        />
      ))}
    </div>
    {SHAPES.map((shape, i) => (
      <span
        key={i}
        className={`ambient-shape ambient-shape-${shape.tone}`}
        style={{ left: `${shape.left}%`, top: `${shape.top}%`, animationDelay: `${shape.delay}s`, animationDuration: `${shape.duration}s` }}
      />
    ))}
    {STREAKS.map((streak, i) => (
      <span
        key={i}
        className="ambient-streak"
        style={{ left: `${streak.left}%`, top: `${streak.top}%`, animationDelay: `${streak.delay}s`, animationDuration: `${streak.duration}s` }}
      />
    ))}
  </div>
);
