import React, { useEffect, useRef } from 'react';
import type { AnalyzedMove } from '../types';
import { GradeBadge } from './GradeBadge';

interface MoveListProps {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

/**
 * Scrollable two-column chess move list displaying color-coded grade badges on every move.
 */
export const MoveList: React.FC<MoveListProps> = ({ moves, currentPly, onSelectPly }) => {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [currentPly]);

  // Group plies into full move rows: { moveNumber, white, black }
  const rows: Array<{
    moveNumber: number;
    white?: AnalyzedMove;
    black?: AnalyzedMove;
  }> = [];

  for (const m of moves) {
    const existing = rows[rows.length - 1];
    if (m.side === 'w' || !existing || existing.moveNumber !== m.moveNumber) {
      rows.push({
        moveNumber: m.moveNumber,
        white: m.side === 'w' ? m : undefined,
        black: m.side === 'b' ? m : undefined,
      });
    } else {
      existing.black = m;
    }
  }

  return (
    <div
      className="w-full max-h-[260px] lg:max-h-[300px] overflow-y-auto dc-scroll divide-y divide-[#20252C]"
      role="list"
      aria-label="Game moves"
    >
      {rows.map((row) => (
        <div
          key={`${row.moveNumber}-${row.white?.ply ?? ''}-${row.black?.ply ?? ''}`}
          className="grid grid-cols-[36px_1fr_1fr] items-center gap-1 py-1 px-1 text-sm"
          role="listitem"
        >
          <span className="font-mono tabular-nums text-xs text-[#7D8796] text-right pr-2 select-none">
            {row.moveNumber}.
          </span>

          {/* White move */}
          {row.white ? (
            <button
              ref={row.white.ply === currentPly ? activeRef : null}
              type="button"
              onClick={() => onSelectPly(row.white!.ply)}
              aria-current={row.white.ply === currentPly ? 'step' : undefined}
              className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded text-left transition-colors whitespace-nowrap min-h-[34px] ${
                row.white.ply === currentPly
                  ? 'bg-[#D4A24C]/20 text-[#F8FAFC] ring-1 ring-[#D4A24C]/60'
                  : 'text-[#DCE1E8] hover:bg-[#232830]'
              }`}
            >
              <span className="font-mono font-medium text-[13px]">{row.white.san}</span>
              <GradeBadge grade={row.white.grade} size="xs" />
            </button>
          ) : (
            <span className="px-2 text-[#525B66] font-mono text-xs">—</span>
          )}

          {/* Black move */}
          {row.black ? (
            <button
              ref={row.black.ply === currentPly ? activeRef : null}
              type="button"
              onClick={() => onSelectPly(row.black!.ply)}
              aria-current={row.black.ply === currentPly ? 'step' : undefined}
              className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded text-left transition-colors whitespace-nowrap min-h-[34px] ${
                row.black.ply === currentPly
                  ? 'bg-[#D4A24C]/20 text-[#F8FAFC] ring-1 ring-[#D4A24C]/60'
                  : 'text-[#DCE1E8] hover:bg-[#232830]'
              }`}
            >
              <span className="font-mono font-medium text-[13px]">{row.black.san}</span>
              <GradeBadge grade={row.black.grade} size="xs" />
            </button>
          ) : (
            <span />
          )}
        </div>
      ))}
    </div>
  );
};
