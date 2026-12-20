import React from 'react';
import type { AnalyzedMove } from '../types';
import { GRADE_META } from '../analysis/grading';

interface EvalGraphProps {
  initialWhiteWinPct: number;
  moves: AnalyzedMove[];
  currentPly: number; // 0 = start, 1..N = after ply
  onSelectPly: (ply: number) => void;
}

/**
 * Clickable tug-of-war evaluation graph plotting White's win probability (0..100%) across all plies.
 */
export const EvalGraph: React.FC<EvalGraphProps> = ({
  initialWhiteWinPct,
  moves,
  currentPly,
  onSelectPly,
}) => {
  const width = 420;
  const height = 88;
  const padY = 6;
  const innerH = height - padY * 2;

  const points = [initialWhiteWinPct, ...moves.map((m) => m.whiteWinPctAfter)];
  const totalSteps = Math.max(1, points.length - 1);

  const toX = (idx: number) => (idx / totalSteps) * width;
  const toY = (pct: number) => padY + ((100 - Math.max(0, Math.min(100, pct))) / 100) * innerH;

  const lineCoords = points.map((pct, i) => `${toX(i).toFixed(1)},${toY(pct).toFixed(1)}`).join(' ');
  const areaPath =
    `M 0,${height} ` +
    points.map((pct, i) => `L ${toX(i).toFixed(1)},${toY(pct).toFixed(1)}`).join(' ') +
    ` L ${width},${height} Z`;

  const midY = toY(50);
  const activeX = toX(Math.min(currentPly, points.length - 1));
  const activeY = toY(points[Math.min(currentPly, points.length - 1)]);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ply = Math.round(relX * totalSteps);
    onSelectPly(Math.max(0, Math.min(moves.length, ply)));
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-[11px] text-[#9AA4B2] mb-1.5">
        <span>Advantage over game</span>
        <span className="font-mono tabular-nums">
          {currentPly === 0 ? 'Start' : `Move ${Math.ceil(currentPly / 2)}`}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        onClick={handleSvgClick}
        className="w-full h-[88px] rounded bg-[#14171B] border border-[#262C35] cursor-pointer block"
        role="img"
        aria-label="Clickable evaluation graph showing White and Black winning chances across the game"
      >
        {/* White area fill */}
        <path d={areaPath} fill="#EFECE5" opacity="0.88" />

        {/* Even 50% center line */}
        <line
          x1="0"
          y1={midY}
          x2={width}
          y2={midY}
          stroke="#64748B"
          strokeWidth="0.8"
          strokeDasharray="3 3"
          opacity="0.7"
        />

        {/* Crisp evaluation edge line */}
        <polyline
          points={lineCoords}
          fill="none"
          stroke="#D4A24C"
          strokeWidth="1.5"
          strokeLinejoin="round"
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
              stroke="#121518"
              strokeWidth="0.9"
            />
          );
        })}

        {/* Active ply vertical indicator */}
        <line
          x1={activeX}
          y1="0"
          x2={activeX}
          y2={height}
          stroke="#D4A24C"
          strokeWidth="1.6"
          opacity="0.9"
        />
        <circle
          cx={activeX}
          cy={activeY}
          r="3.8"
          fill="#D4A24C"
          stroke="#121518"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
};
