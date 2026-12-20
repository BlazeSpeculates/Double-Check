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
} from 'lucide-react';
import type { GameReview, RescueState, VoiceMode } from '../types';
import type { BoardThemeId, PieceSetId } from '../data/appearance';
import { GRADE_META } from '../analysis/grading';
import { pieceName } from '../tactics/see';
import { compareScores, scoreForSide } from '../analysis/winChance';
import { getRescueFeedback } from '../coach/coachEngine';
import { ChessBoard, type BoardArrow } from './ChessBoard';
import { AdvantageBar } from './AdvantageBar';
import { CoachCard } from './CoachCard';
import { MoveList } from './MoveList';
import { EvalGraph } from './EvalGraph';
import { SummaryPanel } from './SummaryPanel';

interface ReviewWorkspaceProps {
  review: GameReview;
  voice: VoiceMode;
  pieceSet: PieceSetId;
  boardTheme: BoardThemeId;
  onNewGame: () => void;
}

export const ReviewWorkspace: React.FC<ReviewWorkspaceProps> = ({
  review,
  voice,
  pieceSet,
  boardTheme,
  onNewGame,
}) => {
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [flipped, setFlipped] = useState<boolean>(review.playerSide === 'b');
  const [activeTab, setActiveTab] = useState<'moves' | 'summary'>('moves');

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

  // Clean up PV timer when unmounting or changing ply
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

  // Lazy-initialize rescue state for a candidate ply when landed on
  const activeRescueState: RescueState | null = useMemo(() => {
    if (!currentMove || !isRescueCandidate) return null;
    return rescueMap[currentMove.ply] ?? { status: 'prompt', triesUsed: 0 };
  }, [currentMove, isRescueCandidate, rescueMap]);

  const keyMomentPlies = useMemo(
    () => review.moves.filter((m) => GRADE_META[m.grade].isKeyMoment).map((m) => m.ply),
    [review.moves]
  );

  const navigateToPly = useCallback(
    (ply: number) => {
      const clamped = Math.max(0, Math.min(review.moves.length, ply));
      setCurrentPly(clamped);
    },
    [review.moves.length]
  );

  const jumpToNextKeyMoment = useCallback(() => {
    if (keyMomentPlies.length === 0) return;
    const next = keyMomentPlies.find((p) => p > currentPly);
    navigateToPly(next ?? keyMomentPlies[0]);
  }, [currentPly, keyMomentPlies, navigateToPly]);

  // Keyboard navigation (Left / Right / Home / End)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateToPly(currentPly - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateToPly(currentPly + 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        navigateToPly(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        navigateToPly(review.moves.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentPly, navigateToPly, review.moves.length]);

  // "Show Me Why" playback (~800ms per follow-up move)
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

    // Start immediately on step 0, then step every 800ms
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

      // Accept exact top move OR any MultiPV alternative within 30cp of PV[0]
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
        // Highlight ONLY the origin square of the best move's piece (never destination!)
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
        // Try 3 failed -> reveal answer & full coaching card gently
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

  // Determine board FEN, interactivity, last move, arrows & hint square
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
    pvState.active || isRescueTrying || !currentMove ? null : currentMove.grade;

  const arrows: BoardArrow[] = useMemo(() => {
    if (pvState.active || !currentMove) return [];
    // Hide green best-move arrow during 3-Try Rescue prompt/attempt
    if (isRescueHidden) return [];

    const list: BoardArrow[] = [];
    const isMistakeOrWorse =
      currentMove.grade === 'inaccuracy' ||
      currentMove.grade === 'mistake' ||
      currentMove.grade === 'miss' ||
      currentMove.grade === 'blunder';

    // Red arrow for played blunder/mistake
    if (isMistakeOrWorse) {
      list.push({ from: currentMove.from, to: currentMove.to, color: 'red' });
      // Also show opponent threat arrow if motif identified one (and distinct from played move)
      if (currentMove.motif.threatArrow) {
        list.push({
          from: currentMove.motif.threatArrow.from,
          to: currentMove.motif.threatArrow.to,
          color: 'red',
        });
      }
    }

    // Green arrow for best move whenever player didn't play it (and not a book move)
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

  return (
    <main className="w-full max-w-[1180px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
      {/* Compact Review Meta Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9AA4B2]">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <button
            type="button"
            onClick={onNewGame}
            className="inline-flex items-center gap-1.5 text-[#C4CBD5] hover:text-[#F5F2EB] font-medium transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>New Game</span>
          </button>
          <span aria-hidden="true">·</span>
          <span className="truncate text-[#DCE1E8] font-medium">
            {whiteName} vs {blackName}
          </span>
          {review.openingName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{review.openingName}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono tabular-nums whitespace-nowrap">
          <span>White {review.whiteAccuracy}%</span>
          <span aria-hidden="true">·</span>
          <span>Black {review.blackAccuracy}%</span>
        </div>
      </div>

      {/* Main Responsive Layout: Side-by-side Desktop / Stacked Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(360px,540px)_1fr] gap-5 lg:gap-7 items-start">
        {/* Left Column: Board + Advantage Bar (always first on mobile) */}
        <div className="space-y-2.5 w-full max-w-[560px] mx-auto lg:mx-0">
          {/* Mobile horizontal advantage bar */}
          <div className="lg:hidden">
            <AdvantageBar
              whiteWinPct={whiteWinPct}
              evalScore={evalScore}
              checkmateWinner={checkmateWinner}
              orientation="horizontal"
            />
          </div>

          <div className="flex items-stretch gap-2.5">
            {/* Desktop vertical advantage bar */}
            <div className="hidden lg:flex">
              <AdvantageBar
                whiteWinPct={whiteWinPct}
                evalScore={evalScore}
                checkmateWinner={checkmateWinner}
                flipped={flipped}
                orientation="vertical"
              />
            </div>

            <div className="flex-1 min-w-0">
              <ChessBoard
                fen={displayFen}
                flipped={flipped}
                pieceSet={pieceSet}
                boardTheme={boardTheme}
                lastMove={displayLastMove}
                lastMoveGrade={displayGrade}
                arrows={arrows}
                hintOriginSquare={isRescueTrying ? activeRescueState?.hintOriginSquare ?? null : null}
                interactive={isRescueTrying}
                onUserMove={handleRescueUserMove}
              />
            </div>
          </div>

          {/* Mobile Coach Card immediately beneath board for comfortable phone flow */}
          <div className="lg:hidden pt-1">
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

          {/* Transport Controls beneath Board */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => navigateToPly(0)}
                disabled={currentPly === 0}
                aria-label="First move"
                className="p-2 rounded-lg bg-[#191D22] hover:bg-[#232830] disabled:opacity-35 text-[#EDEFF2] border border-[#262C35] transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateToPly(currentPly - 1)}
                disabled={currentPly === 0}
                aria-label="Previous move"
                className="p-2 rounded-lg bg-[#191D22] hover:bg-[#232830] disabled:opacity-35 text-[#EDEFF2] border border-[#262C35] transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateToPly(currentPly + 1)}
                disabled={currentPly >= review.moves.length}
                aria-label="Next move"
                className="p-2 rounded-lg bg-[#191D22] hover:bg-[#232830] disabled:opacity-35 text-[#EDEFF2] border border-[#262C35] transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateToPly(review.moves.length)}
                disabled={currentPly >= review.moves.length}
                aria-label="Last move"
                className="p-2 rounded-lg bg-[#191D22] hover:bg-[#232830] disabled:opacity-35 text-[#EDEFF2] border border-[#262C35] transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                aria-label="Flip board"
                title="Flip board"
                className="p-2 rounded-lg bg-[#191D22] hover:bg-[#232830] text-[#C4CBD5] hover:text-[#F5F2EB] border border-[#262C35] transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center ml-1"
              >
                <Repeat2 className="w-4 h-4" />
              </button>
            </div>

            {keyMomentPlies.length > 0 && (
              <button
                type="button"
                onClick={jumpToNextKeyMoment}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4A24C] hover:bg-[#E0B15D] text-[#121518] font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap min-h-[40px]"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Next Key Moment</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Desktop Coach Card + Tabbed Moves & Summary Panel */}
        <div className="space-y-4 min-w-0">
          {/* Desktop Coach Card */}
          <div className="hidden lg:block">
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

          {/* Moves & Summary Panel */}
          <div className="bg-[#191D22] border border-[#262C35] rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-[#232830]">
              <div
                className="inline-flex items-center p-0.5 rounded-lg bg-[#14171B] border border-[#262C35]"
                role="tablist"
                aria-label="Review panel tabs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'moves'}
                  onClick={() => setActiveTab('moves')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTab === 'moves'
                      ? 'bg-[#252B34] text-[#F5F2EB]'
                      : 'text-[#8D97A5] hover:text-[#EDEFF2]'
                  }`}
                >
                  Moves ({review.moves.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'summary'}
                  onClick={() => setActiveTab('summary')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTab === 'summary'
                      ? 'bg-[#252B34] text-[#F5F2EB]'
                      : 'text-[#8D97A5] hover:text-[#EDEFF2]'
                  }`}
                >
                  Summary
                </button>
              </div>

              <span className="text-[11px] font-mono tabular-nums text-[#7D8796]">
                Depth {review.analysisDepth}
              </span>
            </div>

            <div className="p-3.5 sm:p-4">
              {activeTab === 'moves' ? (
                <div className="space-y-4">
                  <MoveList
                    moves={review.moves}
                    currentPly={currentPly}
                    onSelectPly={navigateToPly}
                  />
                  {/* Keep clickable tug-of-war graph always accessible beneath move list */}
                  <div className="pt-3 border-t border-[#232830]">
                    <EvalGraph
                      initialWhiteWinPct={review.initialWhiteWinPct}
                      moves={review.moves}
                      currentPly={currentPly}
                      onSelectPly={navigateToPly}
                    />
                  </div>
                </div>
              ) : (
                <SummaryPanel
                  review={review}
                  currentPly={currentPly}
                  onSelectPly={navigateToPly}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
