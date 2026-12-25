import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Repeat2,
  FastForward,
  ArrowLeft,
  Download,
} from 'lucide-react';
import type { GameReview, RescueState, VoiceMode } from '../types';
import type { BoardThemeId, PieceSetId } from '../data/appearance';
import {
  buildPgnFromParsedGame,
  formatSavedGameFilename,
  triggerPgnDownload,
} from '../data/gameStorage';
import { GRADE_META, GRADE_ORDER } from '../analysis/grading';
import { pieceName } from '../tactics/see';
import { compareScores, scoreForSide } from '../analysis/winChance';
import { getRescueFeedback } from '../coach/coachEngine';
import {
  createWheelStepState,
  precomputeGameBoardStates,
  processWheelDelta,
} from '../utils/wheelNavigation';
import { ChessgroundBoard, type BoardArrow } from './ChessgroundBoard';
import { AdvantageBar } from './AdvantageBar';
import { CoachCard } from './CoachCard';
import { MoveList } from './MoveList';
import { EvalGraph } from './EvalGraph';
import { SummaryPanel } from './SummaryPanel';
import { GradeBadge } from './GradeBadge';
import { GradeGuide } from './GradeGuide';

interface ReviewWorkspaceProps {
  review: GameReview;
  voice: VoiceMode;
  pieceSet: PieceSetId;
  boardTheme: BoardThemeId;
  showCoords: boolean;
  showKeyHints: boolean;
  onNewGame: () => void;
}

export const ReviewWorkspace: React.FC<ReviewWorkspaceProps> = ({
  review,
  voice,
  pieceSet,
  boardTheme,
  showCoords,
  showKeyHints,
  onNewGame,
}) => {
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [flipped, setFlipped] = useState<boolean>(review.playerSide === 'b');
  const [mobileTab, setMobileTab] = useState<'moves' | 'summary'>('moves');

  // Persistent per-ply 3-Try Rescue state within the active review session
  const [rescueMap, setRescueMap] = useState<Record<number, RescueState>>({});

  // "Show Me Why" PV animation state
  const [pvState, setPvState] = useState<{
    active: boolean;
    fen: string;
    lastMove: { from: string; to: string } | null;
    stepIndex: number;
  }>({ active: false, fen: '', lastMove: null, stepIndex: 0 });
  const pvTimerRef = useRef<number | null>(null);

  const stopPV = useCallback(() => {
    if (pvTimerRef.current !== null) {
      window.clearInterval(pvTimerRef.current);
      pvTimerRef.current = null;
    }
    setPvState({ active: false, fen: '', lastMove: null, stepIndex: 0 });
  }, []);

  useEffect(() => {
    stopPV();
  }, [currentPly, stopPV]);

  useEffect(() => {
    return () => {
      if (pvTimerRef.current !== null) window.clearInterval(pvTimerRef.current);
    };
  }, []);

  const currentMove = currentPly > 0 ? review.moves[currentPly - 1] ?? null : null;

  const isRescueCandidate = Boolean(
    currentMove &&
      currentMove.side === review.playerSide &&
      GRADE_META[currentMove.grade].isRescueCandidate
  );

  const activeRescueState: RescueState | null = useMemo(() => {
    if (!currentMove || !isRescueCandidate) return null;
    return rescueMap[currentMove.ply] ?? { status: 'prompt', triesUsed: 0 };
  }, [currentMove, isRescueCandidate, rescueMap]);

  const keyMomentPlies = useMemo(
    () =>
      review.moves
        .filter((m) => GRADE_META[m.grade].isKeyMoment)
        .map((m) => m.ply),
    [review.moves]
  );

  const navigateToPly = useCallback(
    (ply: number) => {
      const clamped = Math.max(0, Math.min(review.moves.length, ply));
      setCurrentPly(clamped);
    },
    [review.moves.length]
  );

  // Precompute FEN, lastMove, turnColor, and check state for every ply 0..N once when game loads
  const precomputedPositions = useMemo(
    () => precomputeGameBoardStates(review.game.initialFen, review.game.plies),
    [review.game]
  );

  // Smooth Lichess-style native mouse wheel / trackpad navigation over the Review board
  const boardWheelRef = useRef<HTMLDivElement>(null);
  const wheelStateRef = useRef(createWheelStepState());

  useEffect(() => {
    const el = boardWheelRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const step = processWheelDelta(
        wheelStateRef.current,
        e.deltaX,
        e.deltaY,
        e.deltaMode,
        performance.now()
      );
      if (step === 0) return;
      setCurrentPly((p) => Math.max(0, Math.min(review.moves.length, p + step)));
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [review.moves.length]);

  const jumpToNextKeyMoment = useCallback(() => {
    if (keyMomentPlies.length === 0) return;
    const next = keyMomentPlies.find((p) => p > currentPly);
    navigateToPly(next ?? keyMomentPlies[0]);
  }, [currentPly, keyMomentPlies, navigateToPly]);

  // Jump to first move with a given grade (optional click-to-filter helper on left summary grid)
  const jumpToGrade = useCallback(
    (grade: (typeof GRADE_ORDER)[number]) => {
      const candidates = review.moves
        .filter((m) => m.grade === grade)
        .map((m) => m.ply);
      if (candidates.length === 0) return;
      const next = candidates.find((p) => p > currentPly);
      navigateToPly(next ?? candidates[0]);
    },
    [currentPly, navigateToPly, review.moves]
  );

  // Lichess keyboard shortcuts: Left/Right, Up/Down/Home/End, F (flip), Space (Next Key Moment)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateToPly(currentPly - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateToPly(currentPly + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'Home') {
        e.preventDefault();
        navigateToPly(0);
      } else if (e.key === 'ArrowDown' || e.key === 'End') {
        e.preventDefault();
        navigateToPly(review.moves.length);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === ' ') {
        e.preventDefault();
        jumpToNextKeyMoment();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentPly, jumpToNextKeyMoment, navigateToPly, review.moves.length]);

  // "Show Me Why" playback (~800ms per follow-up move through Chessground animations)
  const startPV = useCallback(() => {
    if (!currentMove?.showMeWhy) return;
    const { startFen, uciMoves } = currentMove.showMeWhy;
    if (uciMoves.length === 0) return;

    stopPV();
    const sim = new Chess(startFen);

    const advance = (index: number): boolean => {
      const uci = uciMoves[index];
      if (!uci || uci.length < 4) return false;
      try {
        const mv = sim.move({
          from: uci.slice(0, 2) as Square,
          to: uci.slice(2, 4) as Square,
          promotion: uci.length >= 5 ? (uci[4] as PieceSymbol) : undefined,
        });
        if (!mv) return false;
        setPvState({
          active: true,
          fen: sim.fen(),
          lastMove: { from: mv.from, to: mv.to },
          stepIndex: index + 1,
        });
        return true;
      } catch {
        return false;
      }
    };

    setPvState({ active: true, fen: startFen, lastMove: null, stepIndex: 0 });
    let nextIdx = 0;
    const ok = advance(nextIdx);
    if (!ok) {
      stopPV();
      return;
    }
    nextIdx = 1;

    pvTimerRef.current = window.setInterval(() => {
      if (nextIdx >= uciMoves.length || !advance(nextIdx)) {
        if (pvTimerRef.current !== null) {
          window.clearInterval(pvTimerRef.current);
          pvTimerRef.current = null;
        }
        return;
      }
      nextIdx += 1;
    }, 800);
  }, [currentMove, stopPV]);

  // 3-Try Rescue handlers
  const handleStartRescue = useCallback(() => {
    if (!currentMove) return;
    stopPV();
    setRescueMap((prev) => ({
      ...prev,
      [currentMove.ply]: {
        status: 'trying',
        triesUsed: 0,
        hintOriginSquare: null,
        wrongMoveUci: null,
      },
    }));
  }, [currentMove, stopPV]);

  const handleRevealRescue = useCallback(() => {
    if (!currentMove) return;
    stopPV();
    setRescueMap((prev) => ({
      ...prev,
      [currentMove.ply]: {
        status: 'revealed',
        triesUsed: prev[currentMove.ply]?.triesUsed ?? 0,
        hintOriginSquare: null,
        wrongMoveUci: null,
      },
    }));
  }, [currentMove, stopPV]);

  const handleRescueUserMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (!currentMove || !activeRescueState || activeRescueState.status !== 'trying') return;

      const uci = `${from}${to}${promotion ?? ''}`;
      const bestUci = currentMove.bestMoveUci;

      let isAccepted = bestUci !== null && uci === bestUci;
      if (!isAccepted && currentMove.pvBefore.length >= 2) {
        const pv0 = currentMove.pvBefore[0];
        const matchingAlt = currentMove.pvBefore.find((l) => l.uciMoves[0] === uci);
        if (matchingAlt) {
          const s0 = scoreForSide(pv0.score, currentMove.side);
          const sAlt = scoreForSide(matchingAlt.score, currentMove.side);
          if (
            typeof s0.cp === 'number' &&
            typeof sAlt.cp === 'number' &&
            s0.cp - sAlt.cp <= 30
          ) {
            isAccepted = true;
          } else if (compareScores(sAlt, s0) >= 0) {
            isAccepted = true;
          }
        }
      }

      if (isAccepted) {
        setRescueMap((prev) => ({
          ...prev,
          [currentMove.ply]: {
            status: 'solved',
            triesUsed: activeRescueState.triesUsed + 1,
            hintOriginSquare: null,
            wrongMoveUci: null,
          },
        }));
        return;
      }

      const nextTries = activeRescueState.triesUsed + 1;
      if (nextTries === 1) {
        setRescueMap((prev) => ({
          ...prev,
          [currentMove.ply]: {
            status: 'trying',
            triesUsed: 1,
            lastFeedback: getRescueFeedback(1),
            hintOriginSquare: null,
            wrongMoveUci: uci,
          },
        }));
      } else if (nextTries === 2) {
        const originSq = bestUci ? bestUci.slice(0, 2) : null;
        let originPieceLabel = 'piece';
        if (originSq) {
          try {
            const c = new Chess(currentMove.fenBefore);
            const p = c.get(originSq as Square);
            if (p) originPieceLabel = pieceName(p.type);
          } catch {
            originPieceLabel = 'piece';
          }
        }
        setRescueMap((prev) => ({
          ...prev,
          [currentMove.ply]: {
            status: 'trying',
            triesUsed: 2,
            lastFeedback: getRescueFeedback(2, originPieceLabel, originSq ?? undefined),
            hintOriginSquare: originSq,
            wrongMoveUci: uci,
          },
        }));
      } else {
        setRescueMap((prev) => ({
          ...prev,
          [currentMove.ply]: {
            status: 'revealed',
            triesUsed: 3,
            lastFeedback: getRescueFeedback(3),
            hintOriginSquare: null,
            wrongMoveUci: null,
          },
        }));
      }
    },
    [activeRescueState, currentMove]
  );

  const isRescueTrying = activeRescueState?.status === 'trying';
  const isRescueHidden =
    activeRescueState?.status === 'prompt' || activeRescueState?.status === 'trying';

  const displayFen = pvState.active
    ? pvState.fen
    : isRescueTrying && currentMove
      ? currentMove.fenBefore
      : currentMove
        ? currentMove.fenAfter
        : review.game.initialFen;

  const displayLastMove = pvState.active
    ? pvState.lastMove
    : isRescueTrying
      ? null
      : currentMove
        ? { from: currentMove.from, to: currentMove.to }
        : null;

  const displayGrade =
    pvState.active || isRescueTrying || !currentMove
      ? null
      : currentMove.grade;

  const arrows: BoardArrow[] = useMemo(() => {
    if (pvState.active || !currentMove || isRescueHidden) {
      return [];
    }

    const list: BoardArrow[] = [];
    const isMistakeOrWorse =
      currentMove.grade === 'inaccuracy' ||
      currentMove.grade === 'mistake' ||
      currentMove.grade === 'miss' ||
      currentMove.grade === 'blunder';

    if (isMistakeOrWorse) {
      list.push({ from: currentMove.from, to: currentMove.to, color: 'red' });
      if (currentMove.motif.threatArrow) {
        list.push({
          from: currentMove.motif.threatArrow.from,
          to: currentMove.motif.threatArrow.to,
          color: 'red',
        });
      }
    }

    if (
      currentMove.grade !== 'book' &&
      currentMove.bestMoveFrom &&
      currentMove.bestMoveTo &&
      currentMove.bestMoveUci !== currentMove.uci
    ) {
      list.push({
        from: currentMove.bestMoveFrom,
        to: currentMove.bestMoveTo,
        color: 'green',
      });
    } else if (currentMove.grade === 'brilliant' || currentMove.grade === 'great') {
      list.push({ from: currentMove.from, to: currentMove.to, color: 'green' });
    }

    return list;
  }, [currentMove, isRescueHidden, pvState.active]);

  const evalScore = currentMove ? currentMove.evalAfter : review.initialEval;
  const whiteWinPct = currentMove ? currentMove.whiteWinPctAfter : review.initialWhiteWinPct;
  const checkmateWinner = currentMove?.isCheckmate ? currentMove.side : null;

  const whiteName = review.game.headers.White || 'White';
  const blackName = review.game.headers.Black || 'Black';
  const gameResult = review.game.result && review.game.result !== '*' ? review.game.result : '';
  const engineLabel =
    review.engineSource === 'stockfish-19-lite'
      ? 'SF 19 Lite'
      : review.engineSource === 'stockfish-wasm'
        ? 'SF 10 WASM'
        : 'SF 10 JS';

  const playbackControls = (
    <div
      className="flex items-center justify-between gap-1.5 bg-dc-surface-alt border-t border-dc-border px-2 py-2"
      data-testid="playback-bar"
    >
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => navigateToPly(0)}
          disabled={currentPly === 0}
          aria-label="First move"
          title="First move (↑)"
          className="p-2 rounded hover:bg-dc-surface-hover disabled:opacity-30 text-dc-ink-body transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => navigateToPly(currentPly - 1)}
          disabled={currentPly === 0}
          aria-label="Previous move"
          title="Previous move (←)"
          className="p-2 rounded hover:bg-dc-surface-hover disabled:opacity-30 text-dc-ink-body transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => navigateToPly(currentPly + 1)}
          disabled={currentPly >= review.moves.length}
          aria-label="Next move"
          title="Next move (→)"
          className="p-2 rounded hover:bg-dc-surface-hover disabled:opacity-30 text-dc-ink-body transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => navigateToPly(review.moves.length)}
          disabled={currentPly >= review.moves.length}
          aria-label="Last move"
          title="Last move (↓)"
          className="p-2 rounded hover:bg-dc-surface-hover disabled:opacity-30 text-dc-ink-body transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          aria-label="Flip board"
          title="Flip board (F)"
          className="p-2 rounded hover:bg-dc-surface-hover text-dc-ink-muted hover:text-dc-ink transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center ml-0.5"
        >
          <Repeat2 className="w-4 h-4" />
        </button>
      </div>

      {keyMomentPlies.length > 0 && (
        <button
          type="button"
          onClick={jumpToNextKeyMoment}
          title="Next Key Moment (Space)"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#d4a24c] hover:bg-[#e0b15d] text-[#161512] font-semibold text-xs transition-colors whitespace-nowrap min-h-[32px]"
        >
          <FastForward className="w-3.5 h-3.5" />
          <span>Next Key</span>
        </button>
      )}
    </div>
  );

  const handleExportPgn = useCallback(() => {
    const pgn = buildPgnFromParsedGame(review.game, gameResult || undefined);
    triggerPgnDownload(pgn, formatSavedGameFilename(whiteName, blackName));
  }, [blackName, gameResult, review.game, whiteName]);

  return (
    <main className="w-full max-w-[1380px] mx-auto px-2 sm:px-4 lg:px-6 py-3 sm:py-4">
      {/* Mobile-only compact header strip */}
      <div className="flex lg:hidden items-center justify-between gap-2 text-xs text-dc-ink-muted mb-2 px-1">
        <button
          type="button"
          onClick={onNewGame}
          className="inline-flex items-center gap-1 text-dc-ink-body font-medium whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>New</span>
        </button>
        <span className="truncate font-medium text-dc-ink">
          {whiteName} vs {blackName}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono tabular-nums whitespace-nowrap text-dc-accent-text">
            {review.whiteAccuracy}% / {review.blackAccuracy}%
          </span>
          <button
            type="button"
            onClick={handleExportPgn}
            aria-label="Export PGN"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-dc-surface border border-dc-border text-dc-ink-body text-[10px] font-medium"
          >
            <Download className="w-3 h-3" />
            <span>PGN</span>
          </button>
        </div>
      </div>

      {/* Classic Lichess 3-Zone Desktop Layout: Left Rail | Eval + Chessground Board | Right Move Column */}
      <div className="grid grid-cols-1 lg:grid-cols-[248px_minmax(380px,1fr)_332px] gap-3 lg:gap-4 items-start">
        {/* ZONE 1 — LEFT RAIL (Desktop): Match Card, Accuracy, Badge Grid & Clickable Eval Graph */}
        <aside className="hidden lg:flex flex-col gap-3 min-w-0">
          {/* Match Card */}
          <div className="bg-dc-surface border border-dc-border rounded-lg p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onNewGame}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-dc-ink-muted hover:text-dc-ink transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>New review</span>
              </button>
              <button
                type="button"
                onClick={handleExportPgn}
                data-testid="review-export-pgn-btn"
                title="Export game as PGN"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-dc-surface-raised hover:bg-dc-surface-hover text-dc-ink-body text-[10px] font-medium transition-colors"
              >
                <Download className="w-3 h-3" />
                <span>PGN</span>
              </button>
            </div>
            <div className="text-[10px] font-mono text-dc-ink-subtle">
              {engineLabel} · D{review.analysisDepth}
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#f5f2eb] border border-[#555] shrink-0" />
                  <span className="truncate font-medium text-dc-ink">
                    {whiteName}
                    {review.playerSide === 'w' && whiteName.toLowerCase() !== 'you' ? ' (You)' : ''}
                  </span>
                </div>
                <span
                  className="font-mono tabular-nums font-bold text-dc-ink"
                  data-testid="white-accuracy"
                >
                  {review.whiteAccuracy}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1f1d1a] border border-[#6e6a62] shrink-0" />
                  <span className="truncate font-medium text-dc-ink">
                    {blackName}
                    {review.playerSide === 'b' && blackName.toLowerCase() !== 'you' ? ' (You)' : ''}
                  </span>
                </div>
                <span
                  className="font-mono tabular-nums font-bold text-dc-ink"
                  data-testid="black-accuracy"
                >
                  {review.blackAccuracy}%
                </span>
              </div>
            </div>

            {(review.openingName || gameResult) && (
              <div className="pt-2 border-t border-dc-border space-y-1">
                {gameResult && (
                  <div className="text-[11px] font-mono font-semibold text-dc-accent-text">
                    Result: {gameResult}
                  </div>
                )}
                {review.openingName && (
                  <div className="text-[11px] leading-snug text-dc-ink-muted">
                    {review.openingEco && (
                      <span className="font-mono font-semibold text-dc-ink mr-1.5">
                        {review.openingEco}{' '}
                      </span>
                    )}
                    <span>{review.openingName}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Clickable Evaluation Tug-of-War Graph */}
          <div className="bg-dc-surface border border-dc-border rounded-lg p-3">
            <EvalGraph
              initialWhiteWinPct={review.initialWhiteWinPct}
              moves={review.moves}
              currentPly={currentPly}
              onSelectPly={navigateToPly}
            />
          </div>

          {/* Compact Summary Badge Count Grid (click any non-zero grade to jump!) */}
          <div className="bg-dc-surface border border-dc-border rounded-lg p-3 space-y-1.5">
            <div className="grid grid-cols-[1fr_28px_28px] items-center text-[10px] uppercase tracking-wider text-dc-ink-subtle pb-1 border-b border-dc-border">
              <span className="flex items-center gap-2">
                <span>Grade</span>
                <GradeGuide placement="up" />
              </span>
              <span className="text-center font-mono">W</span>
              <span className="text-center font-mono">B</span>
            </div>
            <div className="space-y-0.5">
              {GRADE_ORDER.map((grade) => {
                const wCount = review.whiteBadges[grade];
                const bCount = review.blackBadges[grade];
                const total = wCount + bCount;
                const meta = GRADE_META[grade];
                return (
                  <button
                    key={grade}
                    type="button"
                    disabled={total === 0}
                    onClick={() => jumpToGrade(grade)}
                    className={`w-full grid grid-cols-[1fr_28px_28px] items-center py-1 px-1 rounded text-xs transition-colors ${
                      total === 0
                        ? 'opacity-40 cursor-default'
                        : 'hover:bg-dc-surface-hover cursor-pointer'
                    }`}
                    title={total > 0 ? `Jump to ${meta.label}` : undefined}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <GradeBadge grade={grade} size="xs" />
                      <span className="truncate text-dc-ink-body text-[11px]">{meta.label}</span>
                    </span>
                    <span className="text-center font-mono tabular-nums text-[11px] text-dc-ink">
                      {wCount}
                    </span>
                    <span className="text-center font-mono tabular-nums text-[11px] text-dc-ink">
                      {bCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* ZONE 2 — CENTER: Slim Vertical Advantage Bar + Chessground Board */}
        <section className="w-full flex flex-col items-center gap-2 min-w-0">
          {/* Mobile horizontal advantage bar */}
          <div className="w-full max-w-[600px] lg:hidden">
            <AdvantageBar
              whiteWinPct={whiteWinPct}
              evalScore={evalScore}
              checkmateWinner={checkmateWinner}
              orientation="horizontal"
            />
          </div>

          <div className="w-full max-w-[640px] flex items-stretch gap-2">
            {/* Desktop vertical advantage bar docked tightly along left edge */}
            <div className="hidden lg:flex">
              <AdvantageBar
                whiteWinPct={whiteWinPct}
                evalScore={evalScore}
                checkmateWinner={checkmateWinner}
                flipped={flipped}
                orientation="vertical"
              />
            </div>

            <div
              ref={boardWheelRef}
              className="flex-1 min-w-0"
              style={{ overscrollBehavior: 'contain' }}
            >
              <ChessgroundBoard
                fen={displayFen}
                flipped={flipped}
                pieceSet={pieceSet}
                boardTheme={boardTheme}
                showCoordinates={showCoords}
                lastMove={displayLastMove}
                lastMoveGrade={displayGrade}
                arrows={arrows}
                hintOriginSquare={isRescueTrying ? activeRescueState?.hintOriginSquare ?? null : null}
                interactive={isRescueTrying}
                precomputedState={
                  !pvState.active && !isRescueTrying
                    ? precomputedPositions[currentPly] ?? null
                    : null
                }
                onUserMove={handleRescueUserMove}
              />
            </div>
          </div>

          {/* Mobile Coach Card directly beneath board */}
          <div className="w-full max-w-[600px] lg:hidden pt-1">
            <CoachCard
              move={currentMove}
              voice={voice}
              openingName={review.openingName}
              initialEval={review.initialEval}
              whiteAccuracy={review.whiteAccuracy}
              blackAccuracy={review.blackAccuracy}
              rescueState={activeRescueState}
              isRescueCandidate={isRescueCandidate}
              onStartRescue={handleStartRescue}
              onRevealRescue={handleRevealRescue}
              isPlayingPV={pvState.active}
              pvStepIndex={pvState.stepIndex}
              onStartPV={startPV}
              onStopPV={stopPV}
              onJumpToFirstKeyMoment={jumpToNextKeyMoment}
              hasKeyMoments={keyMomentPlies.length > 0}
            />
          </div>

          {/* Mobile Playback Bar */}
          <div className="w-full max-w-[600px] lg:hidden rounded-lg overflow-hidden border border-dc-border">
            {playbackControls}
          </div>

          {/* Mobile Tabbed Panel: Moves (default) | Summary & Graph */}
          <div className="w-full max-w-[600px] lg:hidden bg-dc-surface border border-dc-border rounded-lg overflow-hidden">
            <div
              className="grid grid-cols-2 border-b border-dc-border bg-dc-surface-alt"
              role="tablist"
              aria-label="Review panel tabs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === 'moves'}
                onClick={() => setMobileTab('moves')}
                className={`py-2.5 text-xs font-semibold transition-colors ${
                  mobileTab === 'moves'
                    ? 'text-dc-ink border-b-2 border-[#d4a24c] bg-dc-surface-alt'
                    : 'text-dc-ink-muted'
                }`}
              >
                Moves ({review.moves.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === 'summary'}
                onClick={() => setMobileTab('summary')}
                className={`py-2.5 text-xs font-semibold transition-colors ${
                  mobileTab === 'summary'
                    ? 'text-dc-ink border-b-2 border-[#d4a24c] bg-dc-surface-alt'
                    : 'text-dc-ink-muted'
                }`}
              >
                Summary &amp; Graph
              </button>
            </div>
            <div className="p-2.5">
              {mobileTab === 'moves' ? (
                <MoveList
                  moves={review.moves}
                  currentPly={currentPly}
                  onSelectPly={navigateToPly}
                  maxHeightClass="max-h-[260px]"
                />
              ) : (
                <SummaryPanel
                  review={review}
                  currentPly={currentPly}
                  onSelectPly={navigateToPly}
                />
              )}
            </div>
          </div>
        </section>

        {/* ZONE 3 — RIGHT RAIL (Desktop): Lichess Move Column with pinned Coach Card + Scrollable Moves + Playback Bar */}
        <aside className="hidden lg:flex flex-col bg-dc-surface border border-dc-border rounded-lg overflow-hidden h-[min(calc(100vh-112px),680px)] sticky top-[68px]">
          {/* Pinned Compact Coach Card / 3-Try Rescue at top of Right Rail */}
          <div className="shrink-0 border-b border-dc-border max-h-[290px] overflow-y-auto dc-scroll bg-dc-surface">
            <CoachCard
              move={currentMove}
              voice={voice}
              openingName={review.openingName}
              initialEval={review.initialEval}
              whiteAccuracy={review.whiteAccuracy}
              blackAccuracy={review.blackAccuracy}
              rescueState={activeRescueState}
              isRescueCandidate={isRescueCandidate}
              onStartRescue={handleStartRescue}
              onRevealRescue={handleRevealRescue}
              isPlayingPV={pvState.active}
              pvStepIndex={pvState.stepIndex}
              onStartPV={startPV}
              onStopPV={stopPV}
              onJumpToFirstKeyMoment={jumpToNextKeyMoment}
              hasKeyMoments={keyMomentPlies.length > 0}
            />
          </div>

          {/* Scrollable Tabular Move List filling the core vertical body */}
          <MoveList
            moves={review.moves}
            currentPly={currentPly}
            onSelectPly={navigateToPly}
            maxHeightClass="flex-1 min-h-0"
          />

          {/* Docked Lichess-style Playback Control Bar */}
          {playbackControls}

          {/* Subtle Keyboard Hints */}
          {showKeyHints && (
            <div className="bg-dc-surface-inset border-t border-dc-border-subtle px-3 py-1.5 text-[10px] font-mono text-dc-ink-subtle flex items-center justify-between gap-2 select-none">
              <span>← → / scroll · ↑ ↓ ends</span>
              <span>F flip · Space key</span>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
};
