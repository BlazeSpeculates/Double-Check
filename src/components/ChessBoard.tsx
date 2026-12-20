import React, { useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { ChessPiece } from './ChessPieces';
import type { MoveGrade } from '../types';
import { GRADE_META } from '../analysis/grading';

export interface BoardArrow {
  from: string;
  to: string;
  color: 'green' | 'red' | 'gold';
}

interface ChessBoardProps {
  fen: string;
  flipped?: boolean;
  lastMove?: { from: string; to: string } | null;
  lastMoveGrade?: MoveGrade | null;
  arrows?: BoardArrow[];
  /** Gold pulse highlight strictly on origin square (Try-2 Rescue hint) */
  hintOriginSquare?: string | null;
  /** Interactive mode (used during 3-Try Rescue) */
  interactive?: boolean;
  onUserMove?: (from: string, to: string, promotion?: string) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareToViewBoxCenter(sq: string, flipped: boolean): [number, number] | null {
  if (!sq || sq.length < 2) return null;
  const f = FILES.indexOf(sq[0]);
  const r = RANKS.indexOf(sq[1]);
  if (f < 0 || r < 0) return null;
  const col = flipped ? 7 - f : f;
  const row = flipped ? 7 - r : r;
  return [col * 12.5 + 6.25, row * 12.5 + 6.25];
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  flipped = false,
  lastMove = null,
  lastMoveGrade = null,
  arrows = [],
  hintOriginSquare = null,
  interactive = false,
  onUserMove,
}) => {
  const [selectedSq, setSelectedSq] = useState<string | null>(null);

  const boardState = useMemo(() => {
    try {
      const chess = new Chess(fen);
      const grid = chess.board();
      const legalFromSelected =
        interactive && selectedSq
          ? chess.moves({ square: selectedSq as Square, verbose: true })
          : [];
      let checkKingSq: string | null = null;
      if (chess.isCheck()) {
        const turn = chess.turn();
        for (let r = 0; r < 8; r++) {
          for (let f = 0; f < 8; f++) {
            const p = grid[r][f];
            if (p && p.type === 'k' && p.color === turn) {
              checkKingSq = p.square;
            }
          }
        }
      }
      return { chess, grid, legalFromSelected, checkKingSq };
    } catch {
      const fallback = new Chess();
      return {
        chess: fallback,
        grid: fallback.board(),
        legalFromSelected: [],
        checkKingSq: null,
      };
    }
  }, [fen, interactive, selectedSq]);

  // Clear selection whenever interactivity turns off or FEN updates
  React.useEffect(() => {
    setSelectedSq(null);
  }, [fen, interactive]);

  const legalTargets = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const m of boardState.legalFromSelected) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  }, [boardState.legalFromSelected]);

  const handleSquareClick = (sq: string) => {
    if (!interactive || !onUserMove) return;

    const piece = boardState.chess.get(sq as Square);
    const turn = boardState.chess.turn();

    // If a piece is already selected and clicked square is a legal destination, play it!
    if (selectedSq && legalTargets.has(sq)) {
      const movingPiece = boardState.chess.get(selectedSq as Square);
      const isPromo =
        movingPiece?.type === 'p' &&
        ((movingPiece.color === 'w' && sq[1] === '8') ||
          (movingPiece.color === 'b' && sq[1] === '1'));
      setSelectedSq(null);
      onUserMove(selectedSq, sq, isPromo ? 'q' : undefined);
      return;
    }

    // Select own piece (or deselect if clicked again)
    if (piece && piece.color === turn) {
      setSelectedSq((prev) => (prev === sq ? null : sq));
    } else {
      setSelectedSq(null);
    }
  };

  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  const badgeMeta = lastMoveGrade ? GRADE_META[lastMoveGrade] : null;
  const badgeCenter =
    lastMove && badgeMeta ? squareToViewBoxCenter(lastMove.to, flipped) : null;

  return (
    <div
      className="relative w-full aspect-square select-none rounded-md overflow-hidden shadow-lg"
      style={{
        border: '3px solid #2C251E',
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
      }}
      data-testid="chessboard"
      data-fen={fen}
    >
      {/* 8x8 Square Grid */}
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {displayRanks.map((rank, rowIdx) =>
          displayFiles.map((file, colIdx) => {
            const sq = `${file}${rank}`;
            const fileIdx = FILES.indexOf(file);
            const rankIdx = RANKS.indexOf(rank);
            const isLight = (fileIdx + rankIdx) % 2 === 0;
            const piece = boardState.grid[rankIdx][fileIdx];

            const isLastFrom = lastMove?.from === sq;
            const isLastTo = lastMove?.to === sq;
            const isSelected = selectedSq === sq;
            const isHintOrigin = hintOriginSquare === sq;
            const isLegalTarget = legalTargets.has(sq);
            const isLegalCapture = legalTargets.get(sq) === true;
            const isCheckKing = boardState.checkKingSq === sq;

            const baseBg = isLight ? '#F0D9B5' : '#B58863';
            const coordColor = isLight ? '#8E6A47' : '#F0D9B5';

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleSquareClick(sq)}
                aria-label={`${sq}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ' empty'}`}
                data-square={sq}
                className={`relative w-full h-full flex items-center justify-center p-0 m-0 border-0 transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D4A24C] ${
                  interactive ? 'cursor-pointer' : 'cursor-default'
                }`}
                style={{ backgroundColor: baseBg }}
              >
                {/* Last move subtle warm highlight */}
                {(isLastFrom || isLastTo) && (
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundColor: isLight
                        ? 'rgba(218, 178, 72, 0.42)'
                        : 'rgba(218, 178, 72, 0.36)',
                    }}
                  />
                )}

                {/* Selected square highlight */}
                {isSelected && (
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: 'rgba(74, 222, 128, 0.38)' }}
                  />
                )}

                {/* Check glow */}
                {isCheckKing && (
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(239,68,68,0.78) 0%, rgba(239,68,68,0.22) 60%, transparent 78%)',
                    }}
                  />
                )}

                {/* Try-2 Rescue origin-square-only gold pulse */}
                {isHintOrigin && (
                  <span className="absolute inset-0 pointer-events-none dc-hint-origin z-10" />
                )}

                {/* Coordinates (clean, unobtrusive) */}
                {colIdx === 0 && (
                  <span
                    className="absolute top-[3px] left-[4px] text-[10px] leading-none font-mono font-semibold pointer-events-none"
                    style={{ color: coordColor }}
                    aria-hidden="true"
                  >
                    {rank}
                  </span>
                )}
                {rowIdx === 7 && (
                  <span
                    className="absolute bottom-[2px] right-[4px] text-[10px] leading-none font-mono font-semibold pointer-events-none"
                    style={{ color: coordColor }}
                    aria-hidden="true"
                  >
                    {file}
                  </span>
                )}

                {/* Chess piece */}
                {piece && (
                  <span className="relative z-10 w-[82%] h-[82%] flex items-center justify-center pointer-events-none">
                    <ChessPiece color={piece.color} type={piece.type} />
                  </span>
                )}

                {/* Legal target dot or capture ring (interactive rescue mode) */}
                {isLegalTarget && !isLegalCapture && (
                  <span
                    className="absolute w-[28%] h-[28%] rounded-full pointer-events-none z-20"
                    style={{ backgroundColor: 'rgba(18, 21, 24, 0.28)' }}
                  />
                )}
                {isLegalTarget && isLegalCapture && (
                  <span
                    className="absolute inset-[6%] rounded-full pointer-events-none z-20"
                    style={{ border: '4px solid rgba(18, 21, 24, 0.30)' }}
                  />
                )}
              </button>
            );
          })
        )}
      </div>

      {/* SVG Arrow & Last-Move Grade Badge Overlay */}
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        aria-hidden="true"
      >
        <defs>
          <marker
            id="dc-arrow-green"
            markerWidth="2.8"
            markerHeight="2.8"
            refX="1.6"
            refY="1.4"
            orient="auto"
          >
            <path d="M0,0 L2.8,1.4 L0,2.8 Z" fill="#22C55E" />
          </marker>
          <marker
            id="dc-arrow-red"
            markerWidth="2.8"
            markerHeight="2.8"
            refX="1.6"
            refY="1.4"
            orient="auto"
          >
            <path d="M0,0 L2.8,1.4 L0,2.8 Z" fill="#EF4444" />
          </marker>
          <marker
            id="dc-arrow-gold"
            markerWidth="2.8"
            markerHeight="2.8"
            refX="1.6"
            refY="1.4"
            orient="auto"
          >
            <path d="M0,0 L2.8,1.4 L0,2.8 Z" fill="#EAB308" />
          </marker>
        </defs>

        {arrows.map((arrow, idx) => {
          const start = squareToViewBoxCenter(arrow.from, flipped);
          const end = squareToViewBoxCenter(arrow.to, flipped);
          if (!start || !end) return null;
          const [x1, y1] = start;
          const [x2, y2] = end;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const dist = Math.hypot(dx, dy);
          if (dist < 1) return null;
          // Trim cleanly past piece edges so arrowheads & shafts never obscure piece silhouettes
          const trimEnd = 3.5;
          const trimStart = Math.min(4.2, dist * 0.28);
          const sx = x1 + (dx / dist) * trimStart;
          const sy = y1 + (dy / dist) * trimStart;
          const ex = x2 - (dx / dist) * trimEnd;
          const ey = y2 - (dy / dist) * trimEnd;

          const strokeColor =
            arrow.color === 'green'
              ? '#22C55E'
              : arrow.color === 'red'
                ? '#EF4444'
                : '#EAB308';
          const markerId =
            arrow.color === 'green'
              ? 'url(#dc-arrow-green)'
              : arrow.color === 'red'
                ? 'url(#dc-arrow-red)'
                : 'url(#dc-arrow-gold)';

          return (
            <line
              key={`${arrow.from}-${arrow.to}-${arrow.color}-${idx}`}
              x1={sx}
              y1={sy}
              x2={ex}
              y2={ey}
              stroke={strokeColor}
              strokeWidth="1.85"
              strokeLinecap="round"
              opacity="0.78"
              markerEnd={markerId}
            />
          );
        })}

        {/* Corner grade badge on the destination square of the reviewed move */}
        {badgeCenter && badgeMeta && lastMoveGrade !== 'book' && (
          <g
            transform={`translate(${Math.min(93.8, badgeCenter[0] + 4.3)}, ${Math.max(6.2, badgeCenter[1] - 4.3)})`}
          >
            <circle
              cx="0"
              cy="0"
              r="3.6"
              fill={badgeMeta.color}
              stroke="#121518"
              strokeWidth="0.65"
            />
            <text
              x="0"
              y="0.15"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={badgeMeta.symbol.length > 1 ? '3.3' : '4.0'}
              fontWeight="800"
              fontFamily="JetBrains Mono, monospace"
              fill="#121518"
            >
              {badgeMeta.symbol}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
