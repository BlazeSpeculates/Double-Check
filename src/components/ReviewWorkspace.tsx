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
  Loader2,
  Square as StopIcon,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import type { GameReview, RescueState, VoiceMode } from '../types';
import type { BoardThemeId, PieceSetId } from '../data/appearance';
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
  onPrioritizePly?: (ply: number) => void;
  onStopAnalysis?: () => void;
  engineError?: string | null;
  onRetryAnalysis?: () => void;
}

export const ReviewWorkspace: React.FC<ReviewWorkspaceProps> = ({
  review,
  voice,
  pieceSet,
  boardTheme,
  showCoords,
  showKeyHints,
  onNewGame,
  onPrioritizePly,
  onStopAnalysis,
  engineError = null,
  onRetryAnalysis,
}) => {
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [flipped, setFlipped] = useState<boolean>(review.playerSide === 'b');
  const [mobileTab, setMobileTab] = useState<'moves' | 'summary'>('moves');
  const [waitingForNextKey, setWaitingForNextKey] = useState<boolean>(false);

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
  const isCurrentAnalyzed =
    currentPly === 0
      ? review.isInitialAnalyzed !== false
      : Boolean(currentMove && currentMove.isAnalyzed !== false);

  const isRescueCandidate = Boolean(
    currentMove &&
      currentMove.isAnalyzed !== false &&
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
        .filter((m) => m.isAnalyzed !== false && GRADE_META[m.grade].isKeyMoment)
        .map((m) => m.ply),
    [review.moves]
  );

  // Trigger priority Stockfish evaluation whenever user inspects an unanalyzed ply
  useEffect(() => {
    if (!review.isAnalyzing || !onPrioritizePly) return;
    if (!isCurrentAnalyzed) {
      onPrioritizePly(currentPly);
    }
  }, [currentPly, isCurrentAnalyzed, onPrioritizePly, review.isAnalyzing]);

  const navigateToPly = useCallback(
    (ply: number) => {
      setWaitingForNextKey(false);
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
      setWaitingForNextKey(false);
      setCurrentPly((p) => Math.max(0, Math.min(review.moves.length, p + step)));
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [review.moves.length]);

  const jumpToNextKeyMoment = useCallback(() => {
    const next = keyMomentPlies.find((p) => p > currentPly);
    if (next !== undefined) {
      navigateToPly(next);
      return;
    }
    if (review.isAnalyzing) {
      setWaitingForNextKey(true);
      return;
    }
    if (keyMomentPlies.length > 0) {
      navigateToPly(keyMomentPlies[0]);
    }
  }, [currentPly, keyMomentPlies, navigateToPly, review.isAnalyzing]);

  // Complete a deferred Next Key jump as soon as an upcoming ply finishes scanning
  useEffect(() => {
    if (!waitingForNextKey) return;
    const next = keyMomentPlies.find((p) => p > currentPly);
    if (next !== undefined) {
      setWaitingForNextKey(false);
      setCurrentPly(next);
      return;
    }
    if (!review.isAnalyzing) {
      setWaitingForNextKey(false);
      if (keyMomentPlies.length > 0) {
        setCurrentPly(keyMomentPlies[0]);
      }
    }
  }, [currentPly, keyMomentPlies, review.isAnalyzing, waitingForNextKey]);

  // Jump to first move with a given grade (optional click-to-filter helper on left summary grid)
  const jumpToGrade = useCallback(
    (grade: (typeof GRADE_ORDER)[number]) => {
      const candidates = review.moves
        .filter((m) => m.isAnalyzed !== false && m.grade === grade)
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
    pvState.active || isRescueTrying || !currentMove || currentMove.isAnalyzed === false
      ? null
      : currentMove.grade;

  const arrows: BoardArrow[] = useMemo(() => {
    if (pvState.active || !currentMove || currentMove.isAnalyzed === false || isRescueHidden) {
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

  const evalScore =
    currentMove && currentMove.isAnalyzed !== false ? currentMove.evalAfter : review.initialEval;
  const whiteWinPct =
    currentMove && currentMove.isAnalyzed !== false
      ? currentMove.whiteWinPctAfter
      : review.initialWhiteWinPct;
  const checkmateWinner =
    currentMove?.isAnalyzed !== false && currentMove?.isCheckmate ? currentMove.side : null;

  const analyzedMovesCount =
    review.analyzedMovesCount ?? review.moves.filter((m) => m.isAnalyzed !== false).length;
  const totalMovesCount = review.totalMovesCount ?? review.moves.length;
  const hasAnyAccuracy = !review.isAnalyzing || analyzedMovesCount > 0;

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
      className="flex items-center justify-between gap-1.5 bg-[#1e1c18] border-t border-[#312e29] px-2 py-2"
      data-testid="playback-bar"
    >
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => navigateToPly(0)}
          disabled={currentPly === 0}
          aria-label="First move"
          title="First move (↑)"
          className="p-2 rounded hover:bg-[#312e29] disabled:opacity-30 text-[#dedbd4] transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => navigateToPly(currentPly - 1)}
          disabled={currentPly === 0}
          aria-label="Previous move"
          title="Previous move (←)"
          className="p-2 rounded hover:bg-[#312e29] disabled:opacity-30 text-[#dedbd4] transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => navigateToPly(currentPly + 1)}
          disabled={currentPly >= review.moves.length}
          aria-label="Next move"
          title="Next move (→)"
          className="p-2 rounded hover:bg-[#312e29] disabled:opacity-30 text-[#dedbd4] transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => navigateToPly(review.moves.length)}
          disabled={currentPly >= review.moves.length}
          aria-label="Last move"
          title="Last move (↓)"
          className="p-2 rounded hover:bg-[#312e29] disabled:opacity-30 text-[#dedbd4] transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          aria-label="Flip board"
          title="Flip board (F)"
          className="p-2 rounded hover:bg-[#312e29] text-[#b9b4aa] hover:text-[#f5f2eb] transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center ml-0.5"
        >
          <Repeat2 className="w-4 h-4" />
        </button>
      </div>

      {(keyMomentPlies.length > 0 || review.isAnalyzing) && (
        <button
          type="button"
          onClick={jumpToNextKeyMoment}
          title="Next Key Moment (Space)"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#d4a24c] hover:bg-[#e0b15d] text-[#161512] font-semibold text-xs transition-colors whitespace-nowrap min-h-[32px]"
        >
          {waitingForNextKey ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Scanning...</span>
            </>
          ) : (
            <>
              <FastForward className="w-3.5 h-3.5" />
              <span>Next Key</span>
            </>
          )}
        </button>
      )}
    </div>
  );

  return (
    <main className="w-full max-w-[1380px] mx-auto px-2 sm:px-4 lg:px-6 py-3 sm:py-4">
      {/* Mobile-only compact header strip */}
      <div className="flex lg:hidden items-center justify-between gap-2 text-xs text-[#a8a399] mb-2 px-1">
        <button
          type="button"
          onClick={onNewGame}
          className="inline-flex items-center gap-1 text-[#dad7d0] font-medium whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>New</span>
        </button>
        {review.isAnalyzing ? (
          <div
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#23211d] border border-[#38342e] text-[11px] font-mono text-[#d4a24c]"
            data-testid="analysis-progress-pill-mobile"
          >
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>
              Analyzing {analyzedMovesCount} / {totalMovesCount}...
            </span>
          </div>
        ) : (
          <span className="truncate font-medium text-[#e8e5df]">
            {whiteName} vs {blackName}
          </span>
        )}
        <span className="font-mono tabular-nums whitespace-nowrap text-[#d4a24c]">
          {hasAnyAccuracy ? `${review.whiteAccuracy}% / ${review.blackAccuracy}%` : '— / —'}
        </span>
      </div>

      {/* Inline non-blocking error notice if Stockfish worker fails */}
      {engineError && (
        <div
          role="alert"
          className="mb-3 rounded-lg bg-[#23211d] border border-[#f87171]/40 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2 text-[#fca5a5] min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="truncate">{engineError}</span>
          </div>
          {onRetryAnalysis && (
            <button
              type="button"
              onClick={onRetryAnalysis}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#d4a24c] hover:bg-[#e0b15d] text-[#161512] font-semibold shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      {/* Classic Lichess 3-Zone Desktop Layout: Left Rail | Eval + Chessground Board | Right Move Column */}
      <div className="grid grid-cols-1 lg:grid-cols-[248px_minmax(380px,1fr)_332px] gap-3 lg:gap-4 items-start">
        {/* ZONE 1 — LEFT RAIL (Desktop): Match Card, Accuracy, Badge Grid & Clickable Eval Graph */}
        <aside className="hidden lg:flex flex-col gap-3 min-w-0">
          {/* Match Card */}
          <div className="bg-[#23211d] border border-[#312e29] rounded-lg p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onNewGame}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b9b4aa] hover:text-[#f5f2eb] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>New review</span>
              </button>
              <span className="text-[10px] font-mono text-[#8d887f]">
                {engineLabel} · D{review.analysisDepth}
              </span>
            </div>

            {review.isAnalyzing && (
              <div
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#1a1815] border border-[#38342e] text-[11px]"
                data-testid="analysis-progress-pill"
              >
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#d4a24c]">
                  <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                  <span>
                    Analyzing {analyzedMovesCount} / {totalMovesCount}...
                  </span>
                </span>
                {onStopAnalysis && (
                  <button
                    type="button"
                    onClick={onStopAnalysis}
                    aria-label="Stop analysis"
                    title="Stop background analysis"
                    className="inline-flex items-center gap-1 text-[10px] text-[#9e998f] hover:text-[#f5f2eb] transition-colors"
                  >
                    <StopIcon className="w-2.5 h-2.5 fill-current" />
                    <span>Stop</span>
                  </button>
                )}
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#f5f2eb] border border-[#555] shrink-0" />
                  <span className="truncate font-medium text-[#f0ede6]">
                    {whiteName}
                    {review.playerSide === 'w' && whiteName.toLowerCase() !== 'you' ? ' (You)' : ''}
                  </span>
                </div>
                <span
                  className="font-mono tabular-nums font-bold text-[#f5f2eb]"
                  data-testid="white-accuracy"
                >
                  {hasAnyAccuracy ? `${review.whiteAccuracy}%` : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1f1e1b] border border-[#6e6a62] shrink-0" />
                  <span className="truncate font-medium text-[#f0ede6]">
                    {blackName}
                    {review.playerSide === 'b' && blackName.toLowerCase() !== 'you' ? ' (You)' : ''}
                  </span>
                </div>
                <span
                  className="font-mono tabular-nums font-bold text-[#f5f2eb]"
                  data-testid="black-accuracy"
                >
                  {hasAnyAccuracy ? `${review.blackAccuracy}%` : '—'}
                </span>
              </div>
            </div>

            {(review.openingName || gameResult) && (
              <div className="pt-2 border-t border-[#312e29] space-y-1">
                {gameResult && (
                  <div className="text-[11px] font-mono font-semibold text-[#d4a24c]">
                    Result: {gameResult}
                  </div>
                )}
                {review.openingName && (
                  <div className="text-[11px] leading-snug text-[#b9b4aa]">
                    {review.openingEco && (
                      <span className="font-mono font-semibold text-[#e6e2da] mr-1.5">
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
          <div className="bg-[#23211d] border border-[#312e29] rounded-lg p-3">
            <EvalGraph
              initialWhiteWinPct={review.initialWhiteWinPct}
              isInitialAnalyzed={review.isInitialAnalyzed}
              moves={review.moves}
              currentPly={currentPly}
              onSelectPly={navigateToPly}
            />
          </div>

          {/* Compact Summary Badge Count Grid (click any non-zero grade to jump!) */}
          <div className="bg-[#23211d] border border-[#312e29] rounded-lg p-3 space-y-1.5">
            <div className="grid grid-cols-[1fr_28px_28px] items-center text-[10px] uppercase tracking-wider text-[#8d887f] pb-1 border-b border-[#312e29]">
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
                        : 'hover:bg-[#312e29] cursor-pointer'
                    }`}
                    title={total > 0 ? `Jump to ${meta.label}` : undefined}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <GradeBadge grade={grade} size="xs" />
                      <span className="truncate text-[#d7d3cb] text-[11px]">{meta.label}</span>
                    </span>
                    <span className="text-center font-mono tabular-nums text-[11px] text-[#edeae3]">
                      {wCount}
                    </span>
                    <span className="text-center font-mono tabular-nums text-[11px] text-[#edeae3]">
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
              isAnalyzing={review.isAnalyzing}
              analyzedMovesCount={analyzedMovesCount}
              totalMovesCount={totalMovesCount}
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
          <div className="w-full max-w-[600px] lg:hidden rounded-lg overflow-hidden border border-[#312e29]">
            {playbackControls}
          </div>

          {/* Mobile Tabbed Panel: Moves (default) | Summary & Graph */}
          <div className="w-full max-w-[600px] lg:hidden bg-[#23211d] border border-[#312e29] rounded-lg overflow-hidden">
            <div
              className="grid grid-cols-2 border-b border-[#312e29] bg-[#1e1c18]"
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
                    ? 'text-[#f5f2eb] border-b-2 border-[#d4a24c] bg-[#262420]'
                    : 'text-[#9e998f]'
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
                    ? 'text-[#f5f2eb] border-b-2 border-[#d4a24c] bg-[#262420]'
                    : 'text-[#9e998f]'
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
        <aside className="hidden lg:flex flex-col bg-[#23211d] border border-[#312e29] rounded-lg overflow-hidden h-[min(calc(100vh-112px),680px)] sticky top-[68px]">
          {/* Pinned Compact Coach Card / 3-Try Rescue at top of Right Rail */}
          <div className="shrink-0 border-b border-[#312e29] max-h-[290px] overflow-y-auto dc-scroll bg-[#23211d]">
            <CoachCard
              move={currentMove}
              voice={voice}
              openingName={review.openingName}
              initialEval={review.initialEval}
              whiteAccuracy={review.whiteAccuracy}
              blackAccuracy={review.blackAccuracy}
              isAnalyzing={review.isAnalyzing}
              analyzedMovesCount={analyzedMovesCount}
              totalMovesCount={totalMovesCount}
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
            <div className="bg-[#191714] border-t border-[#2a2722] px-3 py-1.5 text-[10px] font-mono text-[#7d7970] flex items-center justify-between gap-2 select-none">
              <span>← → / scroll · ↑ ↓ ends</span>
              <span>F flip · Space key</span>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
};
