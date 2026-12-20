import React from 'react';
import type { EvalScore, Side } from '../types';
import { formatEval } from '../analysis/winChance';

interface AdvantageBarProps {
  /** White's win probability (0..100) */
  whiteWinPct: number;
  evalScore: EvalScore;
  checkmateWinner?: Side | null;
  flipped?: boolean;
  orientation?: 'vertical' | 'horizontal';
}

/**
 * Clean tug-of-war evaluation bar displayed beside the chessboard.
 */
export const AdvantageBar: React.FC<AdvantageBarProps> = React.memo(({
  whiteWinPct,
  evalScore,
  checkmateWinner = null,
  flipped = false,
  orientation = 'vertical',
}) => {
  const clamped = Math.max(3, Math.min(97, whiteWinPct));
  const label = formatEval(evalScore, checkmateWinner);
  const whiteAhead = whiteWinPct >= 50;

  if (orientation === 'horizontal') {
    return (
      <div
        className="relative w-full h-5 rounded overflow-hidden bg-[#22272E] border border-[#2F3640] flex items-center"
        role="img"
        aria-label={`Position evaluation ${label}`}
      >
        <div
          className="h-full bg-[#EFECE5] transition-all duration-300 ease-out"
          style={{ width: `${clamped}%` }}
        />
        <span
          className={`absolute text-[10px] font-mono tabular-nums font-semibold px-1.5 ${
            whiteAhead ? 'left-0 text-[#1A1E24]' : 'right-0 text-[#EDEFF2]'
          }`}
        >
          {label}
        </span>
      </div>
    );
  }

  // Vertical: when not flipped, Black is on top and White is on bottom.
  // When flipped (Black's view), White is on top and Black is on bottom.
  const whiteStyle = flipped
    ? { top: 0, height: `${clamped}%` }
    : { bottom: 0, height: `${clamped}%` };

  const labelPos = flipped
    ? whiteAhead
      ? 'top-1.5 text-[#1A1E24]'
      : 'bottom-1.5 text-[#EDEFF2]'
    : whiteAhead
      ? 'bottom-1.5 text-[#1A1E24]'
      : 'top-1.5 text-[#EDEFF2]';

  return (
    <div
      className="relative w-7 shrink-0 rounded overflow-hidden bg-[#22272E] border border-[#2F3640] select-none self-stretch"
      role="img"
      aria-label={`Position evaluation ${label}`}
    >
      <div
        className="absolute left-0 right-0 bg-[#EFECE5] transition-all duration-300 ease-out"
        style={whiteStyle}
      />
      <span
        className={`absolute left-0 right-0 text-center text-[10px] font-mono tabular-nums font-semibold leading-none ${labelPos}`}
      >
        {label}
      </span>
    </div>
  );
});

