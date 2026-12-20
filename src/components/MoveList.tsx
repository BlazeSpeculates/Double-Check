import React, { useEffect, useMemo, useRef } from 'react';
import type { AnalyzedMove } from '../types';
import { GradeBadge } from './GradeBadge';

interface MoveListProps {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
  maxHeightClass?: string;
}

/**
 * Scrollable Lichess-style two-column chess move list displaying inline grade badges on every move.
 * Active move is highlighted softly and scrolled cleanly into view without smooth-scroll lag.
 */
export const MoveList: React.FC<MoveListProps> = React.memo(({
  moves,
  currentPly,
  onSelectPly,
  maxHeightClass = 'max-h-[300px] lg:max-h-none lg:flex-1 lg:min-h-0',
}) => {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
  }, [currentPly]);

  // Group plies into full move rows: { moveNumber, white, black }
  const rows = useMemo(() => {
    const grouped: Array<{
      moveNumber: number;
      white?: AnalyzedMove;
      black?: AnalyzedMove;
    }> = [];

    for (const m of moves) {
      const existing = grouped[grouped.length - 1];
      if (m.side === 'w' || !existing || existing.moveNumber !== m.moveNumber) {
        grouped.push({
          moveNumber: m.moveNumber,
          white: m.side === 'w' ? m : undefined,
          black: m.side === 'b' ? m : undefined,
        });
      } else {
        existing.black = m;
      }
    }
    return grouped;
  }, [moves]);

  return (
    <div
      className={`w-full overflow-y-auto dc-scroll divide-y divide-[#2b2925] ${maxHeightClass}`}
      role="list"
      aria-label="Game moves"
      data-testid="move-list"
    >
      {rows.map((row) => (
        <div
          key={`${row.moveNumber}-${row.white?.ply ?? ''}-${row.black?.ply ?? ''}`}
          className="grid grid-cols-[36px_1fr_1fr] items-stretch text-sm"
          role="listitem"
        >
          <span className="font-mono tabular-nums text-[12px] text-[#7e7a72] bg-[#1e1c18] flex items-center justify-end pr-2 select-none">
            {row.moveNumber}
          </span>

          {/* White move */}
          {row.white ? (
            <button
              ref={row.white.ply === currentPly ? activeRef : null}
              type="button"
              onClick={() => onSelectPly(row.white!.ply)}
              aria-current={row.white.ply === currentPly ? 'step' : undefined}
              className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 text-left transition-colors whitespace-nowrap min-h-[32px] ${
                row.white.ply === currentPly
                  ? 'bg-[#364e63]/65 text-[#ffffff] font-semibold'
                  : 'text-[#dad7d0] hover:bg-[#312e29]'
              }`}
            >
              <span className="font-mono text-[13px]">{row.white.san}</span>
              {row.white.isAnalyzed === false ? (
                <span
                  className="w-3.5 h-3.5 rounded-full bg-[#38342e] animate-pulse shrink-0"
                  aria-label="Pending analysis"
                  data-pending="true"
                />
              ) : (
                <GradeBadge grade={row.white.grade} size="xs" />
              )}
            </button>
          ) : (
            <span className="px-2.5 py-1.5 text-[#5b5750] font-mono text-xs flex items-center">…</span>
          )}

          {/* Black move */}
          {row.black ? (
            <button
              ref={row.black.ply === currentPly ? activeRef : null}
              type="button"
              onClick={() => onSelectPly(row.black!.ply)}
              aria-current={row.black.ply === currentPly ? 'step' : undefined}
              className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 text-left transition-colors whitespace-nowrap min-h-[32px] ${
                row.black.ply === currentPly
                  ? 'bg-[#364e63]/65 text-[#ffffff] font-semibold'
                  : 'text-[#dad7d0] hover:bg-[#312e29]'
              }`}
            >
              <span className="font-mono text-[13px]">{row.black.san}</span>
              {row.black.isAnalyzed === false ? (
                <span
                  className="w-3.5 h-3.5 rounded-full bg-[#38342e] animate-pulse shrink-0"
                  aria-label="Pending analysis"
                  data-pending="true"
                />
              ) : (
                <GradeBadge grade={row.black.grade} size="xs" />
              )}
            </button>
          ) : (
            <span />
          )}
        </div>
      ))}
    </div>
  );
});
