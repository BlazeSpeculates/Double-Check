import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chessground } from '@lichess-org/chessground';
import type { Api } from '@lichess-org/chessground/api';
import type { Config } from '@lichess-org/chessground/config';
import type { DrawShape } from '@lichess-org/chessground/draw';
import type { Color, Dests, Key } from '@lichess-org/chessground/types';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type { MoveGrade } from '../types';
import { GRADE_META } from '../analysis/grading';
import {
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_SET,
  getBoardThemeOption,
  getPieceAssetUrl,
  type BoardThemeId,
  type PieceSetId,
} from '../data/appearance';
import { GradeGlyphSvg } from './GradeBadge';

export interface BoardArrow {
  from: string;
  to: string;
  color: 'green' | 'red';
}

export interface ChessgroundBoardProps {
  fen: string;
  flipped?: boolean;
  pieceSet?: PieceSetId;
  boardTheme?: BoardThemeId;
  showCoordinates?: boolean;
  lastMove?: { from: string; to: string } | null;
  lastMoveGrade?: MoveGrade | null;
  arrows?: BoardArrow[];
  /** Try-2 rescue hint: gold pulse around origin square ONLY (never destination) */
  hintOriginSquare?: string | null;
  /** Lets the user draw arrows (right-click drag) and circles (right-click) on the board. Default true. */
  allowDrawing?: boolean;
  /** Enables legal drag-and-drop & click-to-move */
  interactive?: boolean;
  /** Enables native Chessground premoves while waiting for the opponent's turn */
  enablePremoves?: boolean;
  /** Restricts movable pieces to one side (defaults to side to move in FEN when interactive) */
  movableColor?: 'white' | 'black' | 'both' | null;
  /** Incremented by parent to programmatically cancel any queued premove */
  premoveCancelKey?: number;
  /** Optional precomputed board metadata (avoids re-parsing FEN on every wheel/step tick) */
  precomputedState?: {
    turnColor: Color;
    inCheck: boolean;
    dests?: Dests;
  } | null;
  onUserMove?: (from: string, to: string, promotion?: string) => void;
  onPremoveSet?: (from: string, to: string) => void;
  onPremoveUnset?: () => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function toCgColor(turn: 'w' | 'b'): Color {
  return turn === 'w' ? 'white' : 'black';
}

function computeLegalDests(chess: Chess): Dests {
  const dests: Dests = new Map();
  const moves = chess.moves({ verbose: true });
  for (const m of moves) {
    const from = m.from as Key;
    const existing = dests.get(from);
    if (existing) {
      if (!existing.includes(m.to as Key)) {
        existing.push(m.to as Key);
      }
    } else {
      dests.set(from, [m.to as Key]);
    }
  }
  return dests;
}

function squareToGridPercent(sq: string, flipped: boolean): { leftPct: number; topPct: number } | null {
  if (!sq || sq.length !== 2) return null;
  const fIdx = FILES.indexOf(sq[0]);
  const rank = parseInt(sq[1], 10);
  if (fIdx < 0 || Number.isNaN(rank) || rank < 1 || rank > 8) return null;
  const col = flipped ? 7 - fIdx : fIdx;
  const row = flipped ? rank - 1 : 8 - rank;
  return { leftPct: col * 12.5, topPct: row * 12.5 };
}

/**
 * React wrapper around Lichess's official `@lichess-org/chessground` board.
 * Syncs strictly with `chess.js`, supports all 6 local piece sets & 6 CSS board themes,
 * renders tucked corner move-grade badges above arrows, gold origin-only Try-2 hints,
 * smooth sliding animations, drag-and-drop, tap-to-move, and pawn promotion picker.
 */
export const ChessgroundBoard: React.FC<ChessgroundBoardProps> = React.memo(({
  fen,
  flipped = false,
  pieceSet = DEFAULT_PIECE_SET,
  boardTheme = DEFAULT_BOARD_THEME,
  showCoordinates = true,
  lastMove = null,
  lastMoveGrade = null,
  arrows = [],
  hintOriginSquare = null,
  allowDrawing = true,
  interactive = false,
  enablePremoves = false,
  movableColor = null,
  premoveCancelKey = 0,
  precomputedState = null,
  onUserMove,
  onPremoveSet,
  onPremoveUnset,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<Api | null>(null);
  const onUserMoveRef = useRef(onUserMove);
  const onPremoveSetRef = useRef(onPremoveSet);
  const onPremoveUnsetRef = useRef(onPremoveUnset);
  const fenRef = useRef(fen);
  const [snappedSize, setSnappedSize] = useState<number>(0);
  const hasSize = snappedSize > 0;
  const [promotionPending, setPromotionPending] = useState<{
    from: string;
    to: string;
    color: 'w' | 'b';
  } | null>(null);

  useEffect(() => {
    onUserMoveRef.current = onUserMove;
  }, [onUserMove]);

  useEffect(() => {
    onPremoveSetRef.current = onPremoveSet;
  }, [onPremoveSet]);

  useEffect(() => {
    onPremoveUnsetRef.current = onPremoveUnset;
  }, [onPremoveUnset]);

  useEffect(() => {
    fenRef.current = fen;
  }, [fen]);

  const theme = getBoardThemeOption(boardTheme);

  const parsedChess = useMemo(() => {
    if (precomputedState && (!interactive || precomputedState.dests)) {
      return null;
    }
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen, interactive, precomputedState]);

  const autoShapes: DrawShape[] = useMemo(() => {
    if (!hasSize) return [];
    return arrows.map((a) => ({
      orig: a.from as Key,
      dest: a.to as Key,
      brush: a.color === 'green' ? 'dcGreen' : 'dcRed',
    }));
  }, [arrows, hasSize]);

  const buildConfig = useMemo(() => {
    return (): Config => {
      const turnColor = precomputedState
        ? precomputedState.turnColor
        : toCgColor((parsedChess ?? new Chess()).turn());
      const inCheck = precomputedState
        ? precomputedState.inCheck
        : (parsedChess ?? new Chess()).inCheck();
      const canInteract = interactive || enablePremoves;
      const dests = interactive
        ? precomputedState?.dests ?? computeLegalDests(parsedChess ?? new Chess())
        : new Map();
      const effectiveMovableColor = canInteract
        ? movableColor ?? turnColor
        : undefined;

      const customClasses = new Map<Key, string>();
      if (hintOriginSquare && /^[a-h][1-8]$/.test(hintOriginSquare)) {
        customClasses.set(hintOriginSquare as Key, 'dc-hint-origin');
      }

      return {
        fen,
        orientation: flipped ? 'black' : 'white',
        turnColor,
        check: inCheck ? turnColor : false,
        lastMove: lastMove ? [lastMove.from as Key, lastMove.to as Key] : undefined,
        coordinates: showCoordinates,
        viewOnly: false,
        disableContextMenu: true,
        animation: {
          enabled: true,
          duration: 135,
        },
        highlight: {
          lastMove: true,
          check: true,
          custom: customClasses,
        },
        movable: {
          free: false,
          color: effectiveMovableColor,
          dests,
          showDests: interactive,
          rookCastle: true,
        },
        premovable: {
          enabled: enablePremoves,
          showDests: enablePremoves,
          castle: true,
          events: {
            set: (orig: Key, dest: Key) => {
              onPremoveSetRef.current?.(orig, dest);
            },
            unset: () => {
              onPremoveUnsetRef.current?.();
            },
          },
        },
        draggable: {
          enabled: canInteract,
          showGhost: true,
        },
        selectable: {
          enabled: canInteract,
        },
        drawable: {
          enabled: allowDrawing,
          visible: true,
          defaultSnapToValidMove: true,
          autoShapes,
          brushes: {
            dcGreen: { key: 'dcGreen', color: '#4ade80', opacity: 0.85, lineWidth: 8 },
            dcRed: { key: 'dcRed', color: '#f87171', opacity: 0.85, lineWidth: 8 },
            green: { key: 'g', color: '#15781B', opacity: 0.85, lineWidth: 8 },
            red: { key: 'r', color: '#882020', opacity: 0.85, lineWidth: 8 },
            blue: { key: 'b', color: '#003088', opacity: 0.85, lineWidth: 8 },
            yellow: { key: 'y', color: '#e68f00', opacity: 0.85, lineWidth: 8 },
          },
        },
      };
    };
  }, [
    allowDrawing,
    autoShapes,
    enablePremoves,
    fen,
    flipped,
    hintOriginSquare,
    interactive,
    lastMove,
    movableColor,
    parsedChess,
    precomputedState,
    showCoordinates,
  ]);

  // Mount Chessground instance once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const api = Chessground(el, {
      ...buildConfig(),
      events: {
        move: () => {
          // Handled cleanly inside movable.events.after
        },
      },
      movable: {
        ...buildConfig().movable,
        events: {
          after: (orig: Key, dest: Key) => {
            const cb = onUserMoveRef.current;
            if (!cb) return;
            const currentFen = fenRef.current;
            let isPromotion = false;
            let promoColor: 'w' | 'b' = 'w';
            try {
              const sim = new Chess(currentFen);
              const piece = sim.get(orig as Square);
              if (piece && piece.type === 'p') {
                const destRank = dest[1];
                if (
                  (piece.color === 'w' && destRank === '8') ||
                  (piece.color === 'b' && destRank === '1')
                ) {
                  isPromotion = true;
                  promoColor = piece.color;
                }
              }
            } catch {
              isPromotion = false;
            }

            if (isPromotion) {
              // Reset Chessground board momentarily while player picks promotion piece
              api.set({ fen: currentFen });
              setPromotionPending({ from: orig, to: dest, color: promoColor });
            } else {
              cb(orig, dest);
            }
          },
        },
      },
    });
    apiRef.current = api;

    // Snap board dimensions to an exact multiple of 8px from the outer fluid slot
    // so every square is an integer pixel width/height and SVG pieces stay crisp.
    const measureTarget = outerRef.current ?? el;
    const updateSize = () => {
      const rect = measureTarget.getBoundingClientRect();
      const raw = Math.min(rect.width, rect.height > 0 ? rect.height : rect.width);
      const snapped = raw >= 64 ? Math.floor(raw / 8) * 8 : 0;
      setSnappedSize((prev) => (prev === snapped ? prev : snapped));
      if (snapped > 0) {
        api.redrawAll();
      }
    };
    updateSize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            updateSize();
          })
        : null;
    if (resizeObserver) resizeObserver.observe(measureTarget);

    return () => {
      resizeObserver?.disconnect();
      api.destroy();
      apiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-run redrawAll() right after React commits the exact snapped 8px-multiple CSS dimensions
  useEffect(() => {
    if (snappedSize > 0) {
      apiRef.current?.redrawAll();
    }
  }, [snappedSize]);

  // Sync config updates without recreating Chessground instance (preserves piece sliding animations!)
  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    const cfg = buildConfig();
    api.set({
      ...cfg,
      movable: {
        ...cfg.movable,
        events: {
          after: (orig: Key, dest: Key) => {
            const cb = onUserMoveRef.current;
            if (!cb) return;
            const currentFen = fenRef.current;
            let isPromotion = false;
            let promoColor: 'w' | 'b' = 'w';
            try {
              const sim = new Chess(currentFen);
              const piece = sim.get(orig as Square);
              if (piece && piece.type === 'p') {
                const destRank = dest[1];
                if (
                  (piece.color === 'w' && destRank === '8') ||
                  (piece.color === 'b' && destRank === '1')
                ) {
                  isPromotion = true;
                  promoColor = piece.color;
                }
              }
            } catch {
              isPromotion = false;
            }

            if (isPromotion) {
              api.set({ fen: currentFen });
              setPromotionPending({ from: orig, to: dest, color: promoColor });
            } else {
              cb(orig, dest);
            }
          },
        },
      },
    });
  }, [buildConfig]);

  // Clear pending promotion if FEN changes externally
  useEffect(() => {
    setPromotionPending(null);
  }, [fen]);

  // Cancel queued premove when parent requests it or premoves are disabled
  const lastCancelKeyRef = useRef(premoveCancelKey);
  useEffect(() => {
    if (!enablePremoves || premoveCancelKey !== lastCancelKeyRef.current) {
      lastCancelKeyRef.current = premoveCancelKey;
      apiRef.current?.cancelPremove();
    }
  }, [enablePremoves, premoveCancelKey]);

  const handleChoosePromotion = (piece: PieceSymbol) => {
    if (!promotionPending) return;
    const { from, to } = promotionPending;
    setPromotionPending(null);
    onUserMove?.(from, to, piece);
  };

  // Destination-square corner grade badge coordinates
  const badgePos =
    lastMove && lastMoveGrade ? squareToGridPercent(lastMove.to, flipped) : null;
  const badgeMeta = lastMoveGrade ? GRADE_META[lastMoveGrade] : null;

  return (
    <div
      ref={outerRef}
      className="w-full aspect-square flex items-center justify-center"
    >
      <div
        className="dc-cg-wrap rounded-[4px] overflow-hidden shadow-2xl"
        data-piece-set={pieceSet}
        data-board-theme={boardTheme}
        data-testid="chessground-board"
        data-snapped-size={snappedSize || undefined}
        style={{
          width: snappedSize > 0 ? `${snappedSize}px` : '100%',
          height: snappedSize > 0 ? `${snappedSize}px` : '100%',
          boxShadow: `0 0 0 1px ${theme.border}, 0 20px 50px rgba(0,0,0,0.45)`,
          overscrollBehavior: 'contain',
        }}
      >
        {/* Chessground mounts into this container */}
        <div ref={containerRef} className="w-full h-full" />

        {/* Synced pointer-events-none Move-Grade Corner Badge Overlay (tucked neatly above arrows) */}
        {badgePos && badgeMeta && lastMoveGrade && (
          <div
            className="absolute pointer-events-none z-20"
            style={{
              left: `${badgePos.leftPct}%`,
              top: `${badgePos.topPct}%`,
              width: '12.5%',
              height: '12.5%',
            }}
          >
            <div
              className="absolute top-[2px] right-[2px] w-[18px] h-[18px] sm:w-[22px] sm:h-[22px] rounded-full flex items-center justify-center"
              style={{
                backgroundColor: badgeMeta.color,
                border: '1px solid rgba(20, 18, 14, 0.35)',
              }}
              data-testid="board-grade-badge"
              title={badgeMeta.label}
            >
              <GradeGlyphSvg grade={lastMoveGrade} className="w-[78%] h-[78%]" />
            </div>
          </div>
        )}

        {/* Pawn Promotion Picker Dialog */}
        {promotionPending && (
          <div
            className="absolute inset-0 z-30 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Choose promotion piece"
            data-testid="promotion-dialog"
          >
            <div className="bg-dc-surface border border-dc-border rounded-xl p-3 shadow-2xl space-y-2">
              <div className="text-xs font-semibold text-dc-ink text-center">
                Promote pawn
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleChoosePromotion(p)}
                    aria-label={`Promote to ${p}`}
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-dc-surface-raised hover:bg-dc-surface-hover border border-dc-border-strong hover:border-[#d4a24c] flex items-center justify-center transition-colors p-1.5"
                  >
                    <img
                      src={getPieceAssetUrl(pieceSet, promotionPending.color, p)}
                      alt={p}
                      className="w-full h-full object-contain"
                      draggable={false}
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPromotionPending(null)}
                className="w-full text-[11px] text-dc-ink-muted hover:text-dc-ink pt-1 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
