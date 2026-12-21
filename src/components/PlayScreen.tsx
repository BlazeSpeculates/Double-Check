import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowRight,
  Flag,
  PlusCircle,
  Repeat2,
  Shuffle,
  Undo2,
  Loader2,
  Swords,
} from 'lucide-react';
import type { Side } from '../types';
import type { BoardThemeId, PieceSetId } from '../data/appearance';
import { BOT_LEVELS, getBotLevelConfig, type BotLevelConfig } from '../engine/botLevels';
import { StockfishAnalyzer } from '../engine/stockfishWorker';
import { getDeepestOpeningFromFens } from '../data/openingBook';
import { normalizeCastlingNotation } from '../analysis/reviewPipeline';
import {
  createWheelStepState,
  processWheelDelta,
  type PrecomputedBoardState,
} from '../utils/wheelNavigation';
import { ChessgroundBoard } from './ChessgroundBoard';

interface PlayScreenProps {
  pieceSet: PieceSetId;
  boardTheme: BoardThemeId;
  showCoords: boolean;
  onReviewGame: (pgn: string, playerSide: Side) => void;
}

interface PlayMoveEntry {
  ply: number;
  moveNumber: number;
  side: Side;
  san: string;
  fenAfter: string;
  from: string;
  to: string;
  boardState: PrecomputedBoardState;
}

const INITIAL_BOARD_STATE: PrecomputedBoardState = {
  fen: new Chess().fen(),
  lastMove: null,
  turnColor: 'white',
  inCheck: false,
};

type SideChoice = 'w' | 'b' | 'random';

type GameEndState = {
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
  winner: Side | null;
} | null;

function resolveSideChoice(choice: SideChoice): Side {
  if (choice === 'random') {
    return Math.random() < 0.5 ? 'w' : 'b';
  }
  return choice;
}

function buildPgnFromMoves(
  moves: PlayMoveEntry[],
  playerSide: Side,
  levelConfig: BotLevelConfig,
  result: string
): string {
  const whiteName = playerSide === 'w' ? 'You' : `Stockfish Level ${levelConfig.level}`;
  const blackName = playerSide === 'b' ? 'You' : `Stockfish Level ${levelConfig.level}`;
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '.');

  const parts: string[] = [];
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (m.side === 'w') {
      parts.push(`${m.moveNumber}. ${m.san}`);
    } else if (i === 0) {
      parts.push(`${m.moveNumber}... ${m.san}`);
    } else {
      parts.push(m.san);
    }
  }

  return [
    `[Event "Double Check ++ — vs Stockfish Level ${levelConfig.level}"]`,
    `[Site "Local Browser"]`,
    `[Date "${dateStr}"]`,
    `[White "${whiteName}"]`,
    `[Black "${blackName}"]`,
    `[Result "${result}"]`,
    '',
    `${parts.join(' ')} ${result}`.trim(),
  ].join('\n');
}

export const PlayScreen: React.FC<PlayScreenProps> = ({
  pieceSet,
  boardTheme,
  showCoords,
  onReviewGame,
}) => {
  // Setup state
  const [phase, setPhase] = useState<'setup' | 'playing'>('setup');
  const [selectedSide, setSelectedSide] = useState<SideChoice>('w');
  const [selectedLevel, setSelectedLevel] = useState<number>(3);

  // Active game state
  const [playerSide, setPlayerSide] = useState<Side>('w');
  const [activeLevel, setActiveLevel] = useState<number>(3);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [fen, setFen] = useState<string>(INITIAL_BOARD_STATE.fen);
  const [moves, setMoves] = useState<PlayMoveEntry[]>([]);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [thinking, setThinking] = useState<boolean>(false);
  const [botError, setBotError] = useState<string | null>(null);
  const [endState, setEndState] = useState<GameEndState>(null);

  const chessRef = useRef<Chess>(new Chess());
  const engineRef = useRef<StockfishAnalyzer | null>(null);
  const moveListEndRef = useRef<HTMLDivElement | null>(null);
  const gameSessionRef = useRef<number>(0);
  const playBoardWheelRef = useRef<HTMLDivElement | null>(null);
  const wheelStateRef = useRef(createWheelStepState());

  const levelConfig = useMemo(() => getBotLevelConfig(activeLevel), [activeLevel]);
  const setupLevelConfig = useMemo(() => getBotLevelConfig(selectedLevel), [selectedLevel]);

  // Terminate worker cleanly on unmount (e.g. tab switch to Review)
  const stopEngine = useCallback(() => {
    gameSessionRef.current += 1;
    if (engineRef.current) {
      engineRef.current.cancel();
      engineRef.current = null;
    }
    setThinking(false);
  }, []);

  useEffect(() => {
    return () => {
      stopEngine();
    };
  }, [stopEngine]);

  // Scroll live move list to latest move
  useEffect(() => {
    moveListEndRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [moves.length]);

  // Live opening lookup from Lichess CC0 database
  const liveOpening = useMemo(() => {
    if (moves.length === 0) return null;
    return getDeepestOpeningFromFens(moves.map((m) => m.fenAfter));
  }, [moves]);

  // Detect natural game end
  const checkGameEnd = useCallback((c: Chess): GameEndState => {
    if (c.isCheckmate()) {
      const winner: Side = c.turn() === 'w' ? 'b' : 'w';
      return {
        result: winner === 'w' ? '1-0' : '0-1',
        reason: winner === 'w' ? 'Checkmate · White wins' : 'Checkmate · Black wins',
        winner,
      };
    }
    if (c.isStalemate()) {
      return { result: '1/2-1/2', reason: 'Draw by stalemate', winner: null };
    }
    if (c.isThreefoldRepetition()) {
      return { result: '1/2-1/2', reason: 'Draw by repetition', winner: null };
    }
    if (c.isInsufficientMaterial()) {
      return { result: '1/2-1/2', reason: 'Draw by insufficient material', winner: null };
    }
    if (c.isDraw()) {
      return { result: '1/2-1/2', reason: 'Draw', winner: null };
    }
    return null;
  }, []);

  const triggerBotTurn = useCallback(
    async (sessionId: number, currentFen: string, targetLevelCfg: BotLevelConfig) => {
      if (sessionId !== gameSessionRef.current) return;
      setThinking(true);
      setBotError(null);

      let engine = engineRef.current;
      if (!engine) {
        engine = new StockfishAnalyzer();
        engineRef.current = engine;
      }

      try {
        const uci = await engine.findBotMove(currentFen, targetLevelCfg);
        if (sessionId !== gameSessionRef.current) return;
        if (!uci || uci.length < 4) {
          setThinking(false);
          return;
        }

        const c = chessRef.current;
        const from = uci.slice(0, 2) as Square;
        const to = uci.slice(2, 4) as Square;
        const promotion = uci.length >= 5 ? (uci[4] as PieceSymbol) : undefined;
        const mv = c.move({ from, to, promotion });
        if (!mv) {
          setThinking(false);
          return;
        }

        const nextFen = c.fen();
        const boardState: PrecomputedBoardState = {
          fen: nextFen,
          lastMove: { from: mv.from, to: mv.to },
          turnColor: c.turn() === 'w' ? 'white' : 'black',
          inCheck: c.inCheck(),
        };

        setMoves((prev) => [
          ...prev,
          {
            ply: prev.length + 1,
            moveNumber: Math.floor(prev.length / 2) + 1,
            side: mv.color as Side,
            san: normalizeCastlingNotation(mv.san),
            fenAfter: nextFen,
            from: mv.from,
            to: mv.to,
            boardState,
          },
        ]);
        setFen(nextFen);
        setViewPly(null);
        setThinking(false);

        const end = checkGameEnd(c);
        if (end) setEndState(end);
      } catch (err) {
        if (sessionId !== gameSessionRef.current) return;
        const msg = err instanceof Error ? err.message : 'Engine error';
        if (msg === 'Analysis cancelled') return;
        setThinking(false);
        setBotError(msg);
      }
    },
    [checkGameEnd]
  );

  const startNewMatch = useCallback(() => {
    stopEngine();
    const resolvedSide = resolveSideChoice(selectedSide);
    const fresh = new Chess();
    chessRef.current = fresh;
    const cfg = getBotLevelConfig(selectedLevel);
    const sessionId = gameSessionRef.current;

    setPlayerSide(resolvedSide);
    setActiveLevel(selectedLevel);
    setFlipped(resolvedSide === 'b');
    setFen(fresh.fen());
    setMoves([]);
    setViewPly(null);
    setEndState(null);
    setBotError(null);
    setPhase('playing');

    if (resolvedSide === 'b') {
      void triggerBotTurn(sessionId, fresh.fen(), cfg);
    }
  }, [selectedLevel, selectedSide, stopEngine, triggerBotTurn]);

  const handleUserMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (endState || thinking) return;
      const c = chessRef.current;
      if (c.turn() !== playerSide) return;

      let mv;
      try {
        mv = c.move({
          from: from as Square,
          to: to as Square,
          promotion: promotion as PieceSymbol | undefined,
        });
      } catch {
        return;
      }
      if (!mv) return;

      const nextFen = c.fen();
      const boardState: PrecomputedBoardState = {
        fen: nextFen,
        lastMove: { from: mv.from, to: mv.to },
        turnColor: c.turn() === 'w' ? 'white' : 'black',
        inCheck: c.inCheck(),
      };
      setMoves((prev) => [
        ...prev,
        {
          ply: prev.length + 1,
          moveNumber: Math.floor(prev.length / 2) + 1,
          side: mv.color as Side,
          san: normalizeCastlingNotation(mv.san),
          fenAfter: nextFen,
          from: mv.from,
          to: mv.to,
          boardState,
        },
      ]);
      setFen(nextFen);
      setViewPly(null);

      const end = checkGameEnd(c);
      if (end) {
        setEndState(end);
        return;
      }

      void triggerBotTurn(gameSessionRef.current, nextFen, levelConfig);
    },
    [checkGameEnd, endState, levelConfig, playerSide, thinking, triggerBotTurn]
  );

  const handleTakeback = useCallback(() => {
    if (moves.length === 0 || endState) return;
    // Cancel any active bot thinking immediately
    stopEngine();
    const c = chessRef.current;
    let undoCount = 0;

    if (c.turn() === playerSide && moves.length >= 2) {
      // Undo both bot's reply and player's last move
      c.undo();
      c.undo();
      undoCount = 2;
    } else if (c.turn() !== playerSide && moves.length >= 1) {
      // Bot was thinking — undo only player's last move
      c.undo();
      undoCount = 1;
    } else if (moves.length >= 1 && playerSide === 'b') {
      // Keep bot's first move intact? Wait, if 1 move played by bot, don't leave player stranded
      return;
    }

    if (undoCount > 0) {
      setMoves((prev) => prev.slice(0, prev.length - undoCount));
      setFen(c.fen());
      setViewPly(null);
    }
  }, [endState, moves.length, playerSide, stopEngine]);

  const handleResign = useCallback(() => {
    if (endState) return;
    stopEngine();
    const winner: Side = playerSide === 'w' ? 'b' : 'w';
    setEndState({
      result: winner === 'w' ? '1-0' : '0-1',
      reason: 'You resigned',
      winner,
    });
  }, [endState, playerSide, stopEngine]);

  const handleReturnToSetup = useCallback(() => {
    stopEngine();
    setPhase('setup');
  }, [stopEngine]);

  const handleReviewClick = useCallback(() => {
    stopEngine();
    const res = endState?.result ?? '*';
    const pgn = buildPgnFromMoves(moves, playerSide, levelConfig, res);
    onReviewGame(pgn, playerSide);
  }, [endState, levelConfig, moves, onReviewGame, playerSide, stopEngine]);

  // Native passive:false mouse wheel handler over Play board to browse move history & lock page scroll
  useEffect(() => {
    if (phase !== 'playing') return;
    const el = playBoardWheelRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (moves.length === 0) return;

      const step = processWheelDelta(
        wheelStateRef.current,
        e.deltaX,
        e.deltaY,
        e.deltaMode,
        performance.now()
      );
      if (step === 0) return;

      setViewPly((prev) => {
        const current = prev === null ? moves.length : prev;
        const next = Math.max(0, Math.min(moves.length, current + step));
        return next >= moves.length ? null : next;
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [moves.length, phase]);

  // Keyboard shortcuts: F (flip), Left/Right to browse move history
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowLeft' && moves.length > 0) {
        e.preventDefault();
        setViewPly((prev) => {
          const cur = prev === null ? moves.length : prev;
          return Math.max(0, cur - 1);
        });
      } else if (e.key === 'ArrowRight' && moves.length > 0) {
        e.preventDefault();
        setViewPly((prev) => {
          if (prev === null) return null;
          const next = Math.min(moves.length, prev + 1);
          return next >= moves.length ? null : next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moves.length, phase]);

  // Group moves for tabular Lichess display
  const moveRows = useMemo(() => {
    const rows: Array<{ moveNumber: number; white?: PlayMoveEntry; black?: PlayMoveEntry }> = [];
    for (const m of moves) {
      const last = rows[rows.length - 1];
      if (m.side === 'w' || !last || last.moveNumber !== m.moveNumber) {
        rows.push({
          moveNumber: m.moveNumber,
          white: m.side === 'w' ? m : undefined,
          black: m.side === 'b' ? m : undefined,
        });
      } else {
        last.black = m;
      }
    }
    return rows;
  }, [moves]);

  // Pre-Game Setup Panel (clean, centered card)
  if (phase === 'setup') {
    return (
      <main className="w-full max-w-[720px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bg-[#23211d] border border-[#312e29] rounded-xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="space-y-1.5 text-center">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#d4a24c]/15 text-[#d4a24c] mb-1">
              <Swords className="w-5 h-5" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#f5f2eb] tracking-tight">
              Play vs. Computer
            </h1>
            <p className="text-sm text-[#a8a399]">
              No mid-game hints or eval bars. Finish your match and jump straight into Post-Game Review.
            </p>
          </div>

          {/* Side Selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#9e998f] text-center">
              Choose your side
            </div>
            <div
              className="grid grid-cols-3 gap-2 max-w-[360px] mx-auto"
              role="radiogroup"
              aria-label="Choose your side"
            >
              {(
                [
                  { id: 'w', label: 'White' },
                  { id: 'random', label: 'Random' },
                  { id: 'b', label: 'Black' },
                ] as const
              ).map((opt) => {
                const active = selectedSide === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedSide(opt.id)}
                    data-testid={`play-side-${opt.id}`}
                    className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[#35322c] border-[#d4a24c] text-[#f5f2eb] ring-1 ring-[#d4a24c]/40'
                        : 'bg-[#1a1815] border-[#2e2b26] text-[#a8a399] hover:text-[#f5f2eb]'
                    }`}
                  >
                    {opt.id === 'w' && (
                      <span className="w-3 h-3 rounded-sm bg-[#f5f2eb] border border-[#555]" />
                    )}
                    {opt.id === 'random' && <Shuffle className="w-3.5 h-3.5 text-[#d4a24c]" />}
                    {opt.id === 'b' && (
                      <span className="w-3 h-3 rounded-sm bg-[#161512] border border-[#6e6a62]" />
                    )}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8-Level Difficulty Ladder */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-[#9e998f]">
                Strength Level
              </span>
              <span className="font-mono text-[#d4a24c] font-semibold">
                Level {setupLevelConfig.level} · {setupLevelConfig.label}
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5" role="radiogroup" aria-label="Difficulty level">
              {BOT_LEVELS.map((lvl) => {
                const active = selectedLevel === lvl.level;
                return (
                  <button
                    key={lvl.level}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedLevel(lvl.level)}
                    data-testid={`bot-level-${lvl.level}`}
                    className={`py-2.5 rounded-lg border font-mono text-sm font-bold transition-colors ${
                      active
                        ? 'bg-[#d4a24c] border-[#d4a24c] text-[#161512]'
                        : 'bg-[#1a1815] border-[#2e2b26] text-[#b9b4aa] hover:border-[#49443c] hover:text-[#f5f2eb]'
                    }`}
                  >
                    {lvl.level}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#9e998f] text-center" data-testid="bot-level-desc">
              {setupLevelConfig.shortDesc}
            </p>
          </div>

          <button
            type="button"
            onClick={startNewMatch}
            data-testid="start-play-button"
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#d4a24c] hover:bg-[#e0b15d] text-[#161512] font-bold text-sm transition-colors"
          >
            <span>Start Game</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </main>
    );
  }

  const effectivePly =
    viewPly === null ? moves.length : Math.max(0, Math.min(moves.length, viewPly));
  const isViewingHistory = effectivePly < moves.length;
  const activeBoardState =
    effectivePly === 0 ? INITIAL_BOARD_STATE : moves[effectivePly - 1].boardState;
  const displayFen = isViewingHistory ? activeBoardState.fen : fen;
  const displayLastMove = activeBoardState.lastMove;
  const isPlayerTurn =
    !isViewingHistory && !endState && !thinking && chessRef.current.turn() === playerSide;

  return (
    <main className="w-full max-w-[1440px] mx-auto px-2 sm:px-4 lg:px-6 py-2 sm:py-3">
      <div
        className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-3 lg:gap-4 items-start lg:[--board-size:min(calc(100dvh-156px),calc(100vw-404px),900px)]"
        data-testid="play-grid"
      >
        {/* ZONE 1 — BOARD AREA (No Eval Bar in Play Mode) */}
        <section className="w-full flex flex-col items-center gap-2.5 min-w-0">
          <div
            ref={playBoardWheelRef}
            className="w-full max-w-[640px] lg:w-[var(--board-size)] lg:max-w-none overscroll-contain"
            data-testid="play-board-wrapper"
          >
            <ChessgroundBoard
              fen={displayFen}
              flipped={flipped}
              pieceSet={pieceSet}
              boardTheme={boardTheme}
              showCoordinates={showCoords}
              lastMove={displayLastMove}
              interactive={isPlayerTurn}
              movableColor={playerSide === 'w' ? 'white' : 'black'}
              precomputedState={isViewingHistory ? activeBoardState : null}
              onUserMove={handleUserMove}
            />
          </div>

          {isViewingHistory && (
            <div
              className="w-full max-w-[640px] lg:w-[var(--board-size)] lg:max-w-none flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#23211d] border border-[#38342e] text-xs"
              data-testid="play-history-banner"
            >
              <span className="text-[#b9b4aa] font-mono">
                Viewing ply {effectivePly} of {moves.length}
              </span>
              <button
                type="button"
                onClick={() => setViewPly(null)}
                className="text-[#d4a24c] hover:text-[#f8d083] font-semibold transition-colors"
              >
                Back to live →
              </button>
            </div>
          )}

          {/* End-of-Game Banner with prominent 1-click Review button */}
          {endState && (
            <div
              className="w-full max-w-[640px] lg:w-[var(--board-size)] lg:max-w-none bg-[#23211d] border border-[#d4a24c]/55 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              data-testid="game-over-banner"
            >
              <div>
                <div className="font-mono text-sm font-bold text-[#d4a24c]">
                  {endState.result} · {endState.reason}
                </div>
                <div className="text-xs text-[#b9b4aa]">
                  Ready to see every move graded with plain-English coaching?
                </div>
              </div>
              <div className="flex items-center gap-2">
                {moves.length >= 1 && (
                  <button
                    type="button"
                    onClick={handleReviewClick}
                    data-testid="review-this-game-btn"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e0b15d] text-[#161512] font-bold text-xs sm:text-sm transition-colors whitespace-nowrap"
                  >
                    <span>Review This Game</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReturnToSetup}
                  className="px-3 py-2 rounded-lg bg-[#2e2b26] hover:bg-[#3a3630] text-[#edeae3] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  New Game
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ZONE 2 — RIGHT PANEL: Match Card + Status + Opening + Move List + Action Bar */}
        <aside
          className="flex flex-col bg-[#23211d] border border-[#312e29] rounded-lg overflow-hidden h-[420px] lg:h-[var(--board-size)]"
          data-testid="play-right-panel"
        >
          {/* Match Summary, Turn Status, Opening Name & Errors */}
          <div className="p-3 border-b border-[#312e29] space-y-2 shrink-0">
            <div className="flex items-baseline justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9e998f]">
                  Active Match
                </div>
                <div className="text-sm font-semibold text-[#f5f2eb] truncate">
                  You vs Stockfish Level {levelConfig.level}
                </div>
                <div className="text-xs text-[#a8a399]">
                  {levelConfig.label} · Playing {playerSide === 'w' ? 'White' : 'Black'}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#312e29] flex items-center gap-2 text-xs font-medium">
              {endState ? (
                <span className="text-[#d4a24c] font-semibold">{endState.reason}</span>
              ) : thinking ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#d4a24c]" />
                  <span className="text-[#e8e5df]">Stockfish is thinking…</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-[#81b64c]" />
                  <span className="text-[#e8e5df]">Your turn</span>
                </>
              )}
            </div>

            {liveOpening && (
              <div
                className="pt-2 border-t border-[#312e29] space-y-0.5"
                data-testid="play-opening-name"
              >
                <div className="text-[10px] uppercase tracking-wider text-[#8d887f]">Opening</div>
                <div className="text-xs text-[#dad7d0] leading-snug">
                  <span className="font-mono font-semibold text-[#d4a24c] mr-1.5">
                    {liveOpening.eco}{' '}
                  </span>
                  <span>{liveOpening.name}</span>
                </div>
              </div>
            )}

            {botError && (
              <div className="rounded bg-[#ca3431]/15 border border-[#ca3431]/40 p-2 text-xs text-[#fca5a5]">
                {botError}
              </div>
            )}
          </div>

          <div className="px-3 py-2 border-b border-[#312e29] bg-[#1e1c18] flex items-center justify-between text-xs shrink-0">
            <span className="font-semibold text-[#dad7d0]">Moves</span>
            <span className="font-mono tabular-nums text-[#8d887f]">{moves.length} plies</span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto dc-scroll divide-y divide-[#2b2925]">
            {moveRows.length === 0 ? (
              <div className="p-4 text-xs text-[#7e7a72] text-center">
                {playerSide === 'w' ? 'Make your first move on the board.' : 'Waiting for Stockfish…'}
              </div>
            ) : (
              moveRows.map((row) => (
                <div
                  key={row.moveNumber}
                  className="grid grid-cols-[36px_1fr_1fr] items-center text-sm"
                >
                  <span className="font-mono tabular-nums text-[12px] text-[#7e7a72] bg-[#1e1c18] py-1.5 text-right pr-2 select-none">
                    {row.moveNumber}
                  </span>
                  {row.white ? (
                    <button
                      type="button"
                      onClick={() =>
                        setViewPly(row.white!.ply >= moves.length ? null : row.white!.ply)
                      }
                      className={`font-mono text-[13px] px-2.5 py-1.5 text-left transition-colors ${
                        row.white.ply === effectivePly
                          ? 'bg-[#364e63]/65 text-white font-semibold'
                          : 'text-[#dad7d0] hover:bg-[#312e29]'
                      }`}
                    >
                      {row.white.san}
                    </button>
                  ) : (
                    <span className="font-mono text-[13px] px-2.5 py-1.5 text-[#5b5750]">…</span>
                  )}
                  {row.black ? (
                    <button
                      type="button"
                      onClick={() =>
                        setViewPly(row.black!.ply >= moves.length ? null : row.black!.ply)
                      }
                      className={`font-mono text-[13px] px-2.5 py-1.5 text-left transition-colors ${
                        row.black.ply === effectivePly
                          ? 'bg-[#364e63]/65 text-white font-semibold'
                          : 'text-[#dad7d0] hover:bg-[#312e29]'
                      }`}
                    >
                      {row.black.san}
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              ))
            )}
            <div ref={moveListEndRef} />
          </div>

          {/* Docked Action Bar: Takeback, Flip, Resign, New Game */}
          <div className="bg-[#1e1c18] border-t border-[#312e29] p-2 grid grid-cols-4 gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleTakeback}
              disabled={moves.length === 0 || Boolean(endState)}
              title="Takeback last move"
              className="flex flex-col items-center justify-center gap-0.5 py-2 rounded hover:bg-[#312e29] disabled:opacity-35 text-[#dedbd4] text-[10px] font-medium transition-colors"
            >
              <Undo2 className="w-4 h-4" />
              <span>Takeback</span>
            </button>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              title="Flip board (F)"
              className="flex flex-col items-center justify-center gap-0.5 py-2 rounded hover:bg-[#312e29] text-[#dedbd4] text-[10px] font-medium transition-colors"
            >
              <Repeat2 className="w-4 h-4" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={handleResign}
              disabled={Boolean(endState)}
              title="Resign game"
              className="flex flex-col items-center justify-center gap-0.5 py-2 rounded hover:bg-[#ca3431]/20 disabled:opacity-35 text-[#e8a5a3] text-[10px] font-medium transition-colors"
            >
              <Flag className="w-4 h-4" />
              <span>Resign</span>
            </button>
            <button
              type="button"
              onClick={handleReturnToSetup}
              title="Start a new game"
              className="flex flex-col items-center justify-center gap-0.5 py-2 rounded hover:bg-[#312e29] text-[#dedbd4] text-[10px] font-medium transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span>New</span>
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
