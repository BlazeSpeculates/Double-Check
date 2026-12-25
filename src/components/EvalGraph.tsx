import React, { useMemo } from 'react';
import type { AnalyzedMove } from '../types';
import { GRADE_META } from '../analysis/grading';

interface EvalGraphProps {
  initialWhiteWinPct: number;
  moves: AnalyzedMove[];
  currentPly: number; // 0 = start, 1..N = after ply
  onSelectPly: (ply: number) => void;
}

const WIDTH = 420;
const HEIGHT = 88;
const PAD_Y = 6;
const INNER_H = HEIGHT - PAD_Y * 2;

const toY = (pct: number) =>
  PAD_Y + ((100 - Math.max(0, Math.min(100, pct))) / 100) * INNER_H;

/**
 * Clickable tug-of-war evaluation graph plotting White's win probability (0..100%) across all plies.
 * Memoizes static geometry across ply scrubs so wheel navigation only repositions the active cursor.
 */
export const EvalGraph: React.FC<EvalGraphProps> = React.memo(({
  initialWhiteWinPct,
  moves,
  currentPly,
  onSelectPly,
}) => {
  const { points, totalSteps, areaPath, lineCoords } = useMemo(() => {
    const pts: Array<{ ply: number; pct: number }> = [
      { ply: 0, pct: initialWhiteWinPct },
      ...moves.map((m) => ({
        ply: m.ply,
        pct: m.whiteWinPctAfter,
      })),
    ];

    const steps = Math.max(1, pts.length - 1);
    const toX = (idx: number) => (idx / steps) * WIDTH;

    const coords = pts
      .map((p) => `${toX(p.ply).toFixed(1)},${toY(p.pct).toFixed(1)}`)
      .join(' ');
    const area =
      `M 0,${HEIGHT} ` +
      pts.map((p) => `L ${toX(p.ply).toFixed(1)},${toY(p.pct).toFixed(1)}`).join(' ') +
      ` L ${WIDTH},${HEIGHT} Z`;

    return { points: pts, totalSteps: steps, areaPath: area, lineCoords: coords };
  }, [initialWhiteWinPct, moves]);

  const toX = (idx: number) => (idx / totalSteps) * WIDTH;
  const midY = toY(50);
  const clampedIdx = Math.min(currentPly, points.length - 1);
  const activePoint = points[clampedIdx];
  const activeX = toX(clampedIdx);
  const activeY = toY(activePoint ? activePoint.pct : 50);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ply = Math.round(relX * totalSteps);
    onSelectPly(Math.max(0, Math.min(moves.length, ply)));
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-[11px] text-dc-ink-muted mb-1.5">
        <span>Advantage over game</span>
        <span className="font-mono tabular-nums">
          {currentPly === 0 ? 'Start' : `Move ${Math.ceil(currentPly / 2)}`}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        onClick={handleSvgClick}
        className="w-full h-[88px] rounded bg-dc-surface-inset border border-dc-border cursor-pointer block"
        role="img"
        aria-label="Clickable evaluation graph showing White and Black winning chances across the game"
      >
        <path d={areaPath} fill="var(--dc-eval-area)" opacity="0.92" />
        <polyline
          points={lineCoords}
          fill="none"
          stroke="var(--dc-eval-line)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Even 50% center line */}
        <line
          x1="0"
          y1={midY}
          x2={WIDTH}
          y2={midY}
          stroke="#757068"
          strokeWidth="0.8"
          strokeDasharray="3 3"
          opacity="0.7"
        />

        {/* Turning-point dots for Blunder / Mistake / Miss / Brilliant */}
        {moves.map((m) => {
          if (
            m.grade !== 'blunder' &&
            m.grade !== 'mistake' &&
            m.grade !== 'miss' &&
            m.grade !== 'brilliant'
          ) {
            return null;
          }
          const meta = GRADE_META[m.grade];
          return (
            <circle
              key={m.ply}
              cx={toX(m.ply)}
              cy={toY(m.whiteWinPctAfter)}
              r={m.ply === currentPly ? 4.2 : 2.8}
              fill={meta.color}
              stroke="var(--dc-eval-dot-stroke)"
              strokeWidth="0.9"
            />
          );
        })}

        {/* Active ply vertical indicator */}
        <line
          x1={activeX}
          y1="0"
          x2={activeX}
          y2={HEIGHT}
          stroke="var(--dc-eval-line)"
          strokeWidth="1.6"
          opacity="0.9"
        />
        <circle
          cx={activeX}
          cy={activeY}
          r="3.8"
          fill="var(--dc-eval-line)"
          stroke="var(--dc-eval-dot-stroke)"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
});
