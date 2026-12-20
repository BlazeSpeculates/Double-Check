import React, { useMemo } from 'react';
import type { AnalyzedMove } from '../types';
import { GRADE_META } from '../analysis/grading';

interface EvalGraphProps {
  initialWhiteWinPct: number;
  isInitialAnalyzed?: boolean;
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
  isInitialAnalyzed = true,
  moves,
  currentPly,
  onSelectPly,
}) => {
  const { points, totalSteps, staticLayers } = useMemo(() => {
    const pts: Array<{ ply: number; pct: number; ready: boolean }> = [
      { ply: 0, pct: initialWhiteWinPct, ready: isInitialAnalyzed },
      ...moves.map((m) => ({
        ply: m.ply,
        pct: m.whiteWinPctAfter,
        ready: m.isAnalyzed !== false,
      })),
    ];

    const steps = Math.max(1, pts.length - 1);
    const toX = (idx: number) => (idx / steps) * WIDTH;

    // Group contiguous analyzed points into segments so unanalyzed gaps never render fake flat 50% lines
    const segments: Array<Array<{ ply: number; pct: number }>> = [];
    let currentSeg: Array<{ ply: number; pct: number }> = [];
    for (const pt of pts) {
      if (pt.ready) {
        currentSeg.push({ ply: pt.ply, pct: pt.pct });
      } else if (currentSeg.length > 0) {
        segments.push(currentSeg);
        currentSeg = [];
      }
    }
    if (currentSeg.length > 0) {
      segments.push(currentSeg);
    }

    const layers = segments.map((seg, idx) => {
      if (seg.length === 1) {
        const p = seg[0];
        return (
          <circle
            key={`seg-dot-${idx}-${p.ply}`}
            cx={toX(p.ply)}
            cy={toY(p.pct)}
            r="2.4"
            fill="#d4a24c"
          />
        );
      }
      const lineCoords = seg
        .map((p) => `${toX(p.ply).toFixed(1)},${toY(p.pct).toFixed(1)}`)
        .join(' ');
      const firstX = toX(seg[0].ply).toFixed(1);
      const lastX = toX(seg[seg.length - 1].ply).toFixed(1);
      const areaPath =
        `M ${firstX},${HEIGHT} ` +
        seg.map((p) => `L ${toX(p.ply).toFixed(1)},${toY(p.pct).toFixed(1)}`).join(' ') +
        ` L ${lastX},${HEIGHT} Z`;

      return (
        <g key={`seg-${idx}-${seg[0].ply}`}>
          <path d={areaPath} fill="#efece5" opacity="0.88" />
          <polyline
            points={lineCoords}
            fill="none"
            stroke="#d4a24c"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>
      );
    });

    return { points: pts, totalSteps: steps, staticLayers: layers };
  }, [initialWhiteWinPct, isInitialAnalyzed, moves]);

  const toX = (idx: number) => (idx / totalSteps) * WIDTH;
  const midY = toY(50);
  const clampedIdx = Math.min(currentPly, points.length - 1);
  const activePoint = points[clampedIdx];
  const activeX = toX(clampedIdx);
  const activeY = toY(activePoint?.ready ? activePoint.pct : 50);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ply = Math.round(relX * totalSteps);
    onSelectPly(Math.max(0, Math.min(moves.length, ply)));
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-[11px] text-[#9e998f] mb-1.5">
        <span>Advantage over game</span>
        <span className="font-mono tabular-nums">
          {currentPly === 0 ? 'Start' : `Move ${Math.ceil(currentPly / 2)}`}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        onClick={handleSvgClick}
        className="w-full h-[88px] rounded bg-[#1a1815] border border-[#312e29] cursor-pointer block"
        role="img"
        aria-label="Clickable evaluation graph showing White and Black winning chances across the game"
      >
        {staticLayers}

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

        {/* Turning-point dots for analyzed Blunder / Mistake / Miss / Brilliant */}
        {moves.map((m) => {
          if (m.isAnalyzed === false) return null;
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
              stroke="#161512"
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
          stroke="#d4a24c"
          strokeWidth="1.6"
          opacity="0.9"
        />
        {activePoint?.ready && (
          <circle
            cx={activeX}
            cy={activeY}
            r="3.8"
            fill="#d4a24c"
            stroke="#161512"
            strokeWidth="1.2"
          />
        )}
      </svg>
    </div>
  );
});
