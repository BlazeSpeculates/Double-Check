import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowRight,
  Download,
  Flag,
  PlusCircle,
  Repeat2,
  Shuffle,
  Undo2,
  Loader2,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Side } from '../types';
import type { BoardThemeId, PieceSetId } from '../data/appearance';
import {
  clearActivePlayGame,
  createGameId,
  formatSavedGameFilename,
  loadActivePlayGame,
  saveActivePlayGame,
  triggerPgnDownload,
  type SavedGameRecord,
} from '../data/gameStorage';
import {
  classifyMoveSound,
  playMoveSound,
  type PlayableSoundSetId,
  type SoundSetId,
} from '../utils/sounds';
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
  soundSet: SoundSetId;
  soundVolume: number;
  onChangeSoundSet: (setId: SoundSetId) => void;
  onReviewGame: (pgn: string, playerSide: Side) => void;
  onGameSaved?: (record: SavedGameRecord) => void;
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
  soundSet,
  soundVolume,
  onChangeSoundSet,
  onReviewGame,
  onGameSaved,
}) => {
  // Restore any autosaved game once on mount
  const restoredGame = useMemo(() => {
    const saved = loadActivePlayGame();
    if (!saved) return null;
    const chess = new Chess();
    const replayedMoves: PlayMoveEntry[] = [];
    for (const sm of saved.moves) {
      let mv;
      try {
        mv = chess.move({
          from: sm.from as Square,
          to: sm.to as Square,
          promotion: sm.promotion as PieceSymbol | undefined,
        });
      } catch {
        clearActivePlayGame();
        return null;
      }
      if (!mv) {
        clearActivePlayGame();
        return null;
      }
      const nextFen = chess.fen();
      replayedMoves.push({
        ply: replayedMoves.length + 1,
        moveNumber: Math.floor(replayedMoves.length / 2) + 1,
        side: mv.color as Side,
        san: normalizeCastlingNotation(mv.san),
        fenAfter: nextFen,
        from: mv.from,
        to: mv.to,
        boardState: {
          fen: nextFen,
          lastMove: { from: mv.from, to: mv.to },
          turnColor: chess.turn() === 'w' ? 'white' : 'black',
          inCheck: chess.inCheck(),
        },
      });
    }
    return { saved, chess, replayedMoves };
  }, []);

  // Setup state
  const [phase, setPhase] = useState<'setup' | 'playing'>(restoredGame ? 'playing' : 'setup');
  const [selectedSide, setSelectedSide] = useState<SideChoice>(
    restoredGame ? restoredGame.saved.playerSide : 'w'
  );
  const [selectedLevel, setSelectedLevel] = useState<number>(
    restoredGame ? restoredGame.saved.level : 3
  );

  // Active game state
  const [gameId, setGameId] = useState<string>(
    restoredGame ? restoredGame.saved.id : () => createGameId('play')
  );
  const [playerSide, setPlayerSide] = useState<Side>(
    restoredGame ? restoredGame.saved.playerSide : 'w'
  );
  const [activeLevel, setActiveLevel] = useState<number>(
    restoredGame ? restoredGame.saved.level : 3
  );
  const [flipped, setFlipped] = useState<boolean>(
    restoredGame ? restoredGame.saved.flipped : false
  );
  const [fen, setFen] = useState<string>(
    restoredGame ? restoredGame.chess.fen() : INITIAL_BOARD_STATE.fen
  );
  const [moves, setMoves] = useState<PlayMoveEntry[]>(
    restoredGame ? restoredGame.replayedMoves : []
  );
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [thinking, setThinking] = useState<boolean>(false);
  const [botError, setBotError] = useState<string | null>(null);
  const [endState, setEndState] = useState<GameEndState>(
    restoredGame ? restoredGame.saved.endState : null
  );
  const [premoveCancelKey, setPremoveCancelKey] = useState<number>(0);

  const chessRef = useRef<Chess>(restoredGame ? restoredGame.chess : new Chess());
  const savedToHistoryRef = useRef<boolean>(
    restoredGame ? restoredGame.saved.savedToHistory : false
  );
  const resumedBotRef = useRef<boolean>(false);
  const soundSetRef = useRef<SoundSetId>(soundSet);
  const soundVolumeRef = useRef<number>(soundVolume);
  const lastActiveSoundSetRef = useRef<PlayableSoundSetId>(
    soundSet === 'silent' ? 'sfx' : soundSet
  );
  const premoveRef = useRef<{ from: string; to: string } | null>(null);
  const premoveTimerRef = useRef<number | null>(null);
  const executePlayerMoveRef = useRef<((from: string, to: string, promotion?: string) => void) | null>(
    null
  );
  const engineRef = useRef<StockfishAnalyzer | null>(null);
  const moveListEndRef = useRef<HTMLDivElement | null>(null);
  const gameSessionRef = useRef<number>(0);
  const playBoardWheelRef = useRef<HTMLDivElement | null>(null);
  const wheelStateRef = useRef(createWheelStepState());

  const soundEnabled = soundSet !== 'silent' && soundVolume > 0;

  useEffect(() => {
    soundSetRef.current = soundSet;
    if (soundSet !== 'silent') {
      lastActiveSoundSetRef.current = soundSet;
    }
  }, [soundSet]);

  useEffect(() => {
    soundVolumeRef.current = soundVolume;
  }, [soundVolume]);

  const cancelQueuedPremove = useCallback(() => {
    premoveRef.current = null;
    if (premoveTimerRef.current !== null) {
      window.clearTimeout(premoveTimerRef.current);
      premoveTimerRef.current = null;
    }
    setPremoveCancelKey((k) => k + 1);
  }, []);

  const handleToggleSound = useCallback(() => {
    if (soundSetRef.current === 'silent') {
      onChangeSoundSet(lastActiveSoundSetRef.current);
    } else {
      onChangeSoundSet('silent');
    }
  }, [onChangeSoundSet]);

  const emitMoveSound = useCallback(
    (
      mv: { flags: string; captured?: string; promotion?: string },
      c: Chess,
      end: GameEndState,
      moverPlayerSide: Side
    ) => {
      const outcome = end
        ? end.winner === null
          ? 'draw'
          : end.winner === moverPlayerSide
            ? 'victory'
            : 'defeat'
        : undefined;
      const kind = classifyMoveSound({
        isCheck: c.inCheck(),
        isCheckmate: c.isCheckmate(),
        isCastle: mv.flags.includes('k') || mv.flags.includes('q'),
        isCapture: Boolean(mv.captured),
        isPromotion: Boolean(mv.promotion),
        isGameOver: Boolean(end),
        outcome,
      });
      playMoveSound(kind, soundSetRef.current, soundVolumeRef.current);
    },
    []
  );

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
      if (premoveTimerRef.current !== null) {
        window.clearTimeout(premoveTimerRef.current);
        premoveTimerRef.current = null;
      }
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
    if (c.isDrawByFiftyMoves()) {
      return { result: '1/2-1/2', reason: 'Draw by 50-move rule', winner: null };
    }
    if (c.isDraw()) {
      return { result: '1/2-1/2', reason: 'Draw', winner: null };
    }
    return null;
  }, []);

  const triggerBotTurn = useCallback(
    async (
      sessionId: number,
      currentFen: string,
      targetLevelCfg: BotLevelConfig,
      moverPlayerSide: Side
    ) => {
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
        emitMoveSound(mv, c, end, moverPlayerSide);
        if (end) {
          cancelQueuedPremove();
          setEndState(end);
          return;
        }

        // Execute queued premove cleanly after the bot reply if it is still legal
        const queued = premoveRef.current;
        if (queued) {
          cancelQueuedPremove();
          let promo: string | undefined;
          const piece = c.get(queued.from as Square);
          if (
            piece &&
            piece.type === 'p' &&
            ((piece.color === 'w' && queued.to[1] === '8') ||
              (piece.color === 'b' && queued.to[1] === '1'))
          ) {
            promo = 'q';
          }
          premoveTimerRef.current = window.setTimeout(() => {
            premoveTimerRef.current = null;
            if (sessionId !== gameSessionRef.current) return;
            executePlayerMoveRef.current?.(queued.from, queued.to, promo);
          }, 70);
        }
      } catch (err) {
        if (sessionId !== gameSessionRef.current) return;
        const msg = err instanceof Error ? err.message : 'Engine error';
        if (msg === 'Analysis cancelled') return;
        setThinking(false);
        setBotError(msg);
      }
    },
    [cancelQueuedPremove, checkGameEnd, emitMoveSound]
  );

  // Resume bot turn if a restored active game was waiting on Stockfish
  useEffect(() => {
    if (!restoredGame || resumedBotRef.current) return;
    resumedBotRef.current = true;
    if (!restoredGame.saved.endState && restoredGame.chess.turn() !== restoredGame.saved.playerSide) {
      void triggerBotTurn(
        gameSessionRef.current,
        restoredGame.chess.fen(),
        getBotLevelConfig(restoredGame.saved.level),
        restoredGame.saved.playerSide
      );
    }
  }, [restoredGame, triggerBotTurn]);

  // Autosave active game whenever moves, orientation, or end state changes
  useEffect(() => {
    if (phase !== 'playing') return;
    const history = chessRef.current.history({ verbose: true });
    const storedMoves = history.map((m) =>
      m.promotion
        ? { from: m.from, to: m.to, promotion: m.promotion }
        : { from: m.from, to: m.to }
    );
    const shouldSaveToHistory = Boolean(endState && !savedToHistoryRef.current && moves.length > 0);
    if (shouldSaveToHistory && endState) {
      savedToHistoryRef.current = true;
      const whiteName = playerSide === 'w' ? 'You' : `Stockfish Level ${levelConfig.level}`;
      const blackName = playerSide === 'b' ? 'You' : `Stockfish Level ${levelConfig.level}`;
      const pgn = buildPgnFromMoves(moves, playerSide, levelConfig, endState.result);
      onGameSaved?.({
        id: gameId,
        createdAt: Date.now(),
        whiteName,
        blackName,
        playerSide,
        result: endState.result,
        reason: endState.reason,
        moveCount: moves.length,
        openingEco: liveOpening?.eco ?? null,
        openingName: liveOpening?.name ?? null,
        pgn,
        source: 'play',
        botLevel: levelConfig.level,
      });
    }

    saveActivePlayGame({
      id: gameId,
      playerSide,
      level: activeLevel,
      flipped,
      moves: storedMoves,
      endState,
      savedToHistory: savedToHistoryRef.current,
      updatedAt: Date.now(),
    });
  }, [
    activeLevel,
    endState,
    flipped,
    gameId,
    levelConfig,
    liveOpening,
    moves,
    onGameSaved,
    phase,
    playerSide,
  ]);

  const startNewMatch = useCallback(() => {
    stopEngine();
    cancelQueuedPremove();
    const resolvedSide = resolveSideChoice(selectedSide);
    const fresh = new Chess();
    chessRef.current = fresh;
    savedToHistoryRef.current = false;
    const cfg = getBotLevelConfig(selectedLevel);
    const sessionId = gameSessionRef.current;

    setGameId(createGameId('play'));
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
      void triggerBotTurn(sessionId, fresh.fen(), cfg, resolvedSide);
    }
  }, [cancelQueuedPremove, selectedLevel, selectedSide, stopEngine, triggerBotTurn]);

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
      emitMoveSound(mv, c, end, playerSide);
      if (end) {
        cancelQueuedPremove();
        setEndState(end);
        return;
      }

      void triggerBotTurn(gameSessionRef.current, nextFen, levelConfig, playerSide);
    },
    [cancelQueuedPremove, checkGameEnd, emitMoveSound, endState, levelConfig, playerSide, thinking, triggerBotTurn]
  );

  useEffect(() => {
    executePlayerMoveRef.current = handleUserMove;
  }, [handleUserMove]);

  const handleTakeback = useCallback(() => {
    if (moves.length === 0 || endState) return;
    // Cancel any active bot thinking immediately
    stopEngine();
    cancelQueuedPremove();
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
  }, [cancelQueuedPremove, endState, moves.length, playerSide, stopEngine]);

  const handleResign = useCallback(() => {
    if (endState) return;
    stopEngine();
    cancelQueuedPremove();
    const winner: Side = playerSide === 'w' ? 'b' : 'w';
    playMoveSound('defeat', soundSetRef.current, soundVolumeRef.current);
    setEndState({
      result: winner === 'w' ? '1-0' : '0-1',
      reason: 'You resigned',
      winner,
    });
  }, [cancelQueuedPremove, endState, playerSide, stopEngine]);

  const handleReturnToSetup = useCallback(() => {
    stopEngine();
    cancelQueuedPremove();
    clearActivePlayGame();
    savedToHistoryRef.current = false;
    setPhase('setup');
  }, [cancelQueuedPremove, stopEngine]);

  const handleExportPgn = useCallback(() => {
    if (moves.length === 0) return;
    const res = endState?.result ?? '*';
    const whiteName = playerSide === 'w' ? 'You' : `Stockfish Level ${levelConfig.level}`;
    const blackName = playerSide === 'b' ? 'You' : `Stockfish Level ${levelConfig.level}`;
    const pgn = buildPgnFromMoves(moves, playerSide, levelConfig, res);
    triggerPgnDownload(pgn, formatSavedGameFilename(whiteName, blackName));
  }, [endState, levelConfig, moves, playerSide]);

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
        <div className="bg-dc-surface border border-dc-border rounded-xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="space-y-1.5 text-center">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#d4a24c]/15 text-dc-accent-text mb-1">
              <Swords className="w-5 h-5" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-dc-ink tracking-tight">
              Play vs. Computer
            </h1>
            <p className="text-sm text-dc-ink-muted">
              No mid-game hints or eval bars. Finish your match and jump straight into Post-Game Review.
            </p>
          </div>

          {/* Side Selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-dc-ink-muted text-center">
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
                        ? 'bg-dc-surface-hover border-[#d4a24c] text-dc-ink ring-1 ring-[#d4a24c]/40'
                        : 'bg-dc-surface-inset border-dc-border text-dc-ink-muted hover:text-dc-ink'
                    }`}
                  >
                    {opt.id === 'w' && (
                      <span className="w-3 h-3 rounded-sm bg-[#f5f2eb] border border-[#555]" />
                    )}
                    {opt.id === 'random' && <Shuffle className="w-3.5 h-3.5 text-dc-accent-text" />}
                    {opt.id === 'b' && (
                      <span className="w-3 h-3 rounded-sm bg-[#1f1d1a] border border-[#6e6a62]" />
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
              <span className="font-semibold uppercase tracking-wider text-dc-ink-muted">
                Strength Level
              </span>
              <span className="font-mono text-dc-accent-text font-semibold">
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
                        : 'bg-dc-surface-inset border-dc-border text-dc-ink-muted hover:border-dc-border-strong hover:text-dc-ink'
                    }`}
                  >
                    {lvl.level}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-dc-ink-muted text-center" data-testid="bot-level-desc">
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
              enablePremoves={!isViewingHistory && !endState}
              movableColor={playerSide === 'w' ? 'white' : 'black'}
              premoveCancelKey={premoveCancelKey}
              precomputedState={isViewingHistory ? activeBoardState : null}
              onUserMove={handleUserMove}
              onPremoveSet={(from, to) => {
                premoveRef.current = { from, to };
              }}
              onPremoveUnset={() => {
                premoveRef.current = null;
              }}
            />
          </div>

          {isViewingHistory && (
            <div
              className="w-full max-w-[640px] lg:w-[var(--board-size)] lg:max-w-none flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-dc-surface border border-dc-border-strong text-xs"
              data-testid="play-history-banner"
            >
              <span className="text-dc-ink-muted font-mono">
                Viewing ply {effectivePly} of {moves.length}
              </span>
              <button
                type="button"
                onClick={() => setViewPly(null)}
                className="text-dc-accent-text hover:text-dc-accent-text font-semibold transition-colors"
              >
                Back to live →
              </button>
            </div>
          )}

          {/* End-of-Game Banner with prominent 1-click Review button */}
          {endState && (
            <div
              className="w-full max-w-[640px] lg:w-[var(--board-size)] lg:max-w-none bg-dc-surface border border-[#d4a24c]/55 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              data-testid="game-over-banner"
            >
              <div>
                <div className="font-mono text-sm font-bold text-dc-accent-text">
                  {endState.result} · {endState.reason}
                </div>
                <div className="text-xs text-dc-ink-muted">
                  Ready to see every move graded with plain-English coaching?
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
                {moves.length >= 1 && (
                  <button
                    type="button"
                    onClick={handleExportPgn}
                    data-testid="play-export-pgn-btn"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-dc-surface-raised hover:bg-dc-surface-hover text-dc-ink text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export PGN</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReturnToSetup}
                  className="px-3 py-2 rounded-lg bg-dc-surface-raised hover:bg-dc-surface-hover text-dc-ink text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  New Game
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ZONE 2 — RIGHT PANEL: Match Card + Status + Opening + Move List + Action Bar */}
        <aside
          className="flex flex-col bg-dc-surface border border-dc-border rounded-lg overflow-hidden h-[420px] lg:h-[var(--board-size)]"
          data-testid="play-right-panel"
        >
          {/* Match Summary, Turn Status, Opening Name & Errors */}
          <div className="p-3 border-b border-dc-border space-y-2 shrink-0">
            <div className="flex items-baseline justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-dc-ink-muted">
                  Active Match
                </div>
                <div className="text-sm font-semibold text-dc-ink truncate">
                  You vs Stockfish Level {levelConfig.level}
                </div>
                <div className="text-xs text-dc-ink-muted">
                  {levelConfig.label} · Playing {playerSide === 'w' ? 'White' : 'Black'}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-dc-border flex items-center gap-2 text-xs font-medium">
              {endState ? (
                <span className="text-dc-accent-text font-semibold">{endState.reason}</span>
              ) : thinking ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-dc-accent-text" />
                  <span className="text-dc-ink">Stockfish is thinking…</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-[#81b64c]" />
                  <span className="text-dc-ink">Your turn</span>
                </>
              )}
            </div>

            {liveOpening && (
              <div
                className="pt-2 border-t border-dc-border space-y-0.5"
                data-testid="play-opening-name"
              >
                <div className="text-[10px] uppercase tracking-wider text-dc-ink-subtle">Opening</div>
                <div className="text-xs text-dc-ink-body leading-snug">
                  <span className="font-mono font-semibold text-dc-accent-text mr-1.5">
                    {liveOpening.eco}{' '}
                  </span>
                  <span>{liveOpening.name}</span>
                </div>
              </div>
            )}

            {botError && (
              <div className="rounded bg-[#ca3431]/15 border border-[#ca3431]/40 p-2 text-xs text-[#b42318] dark:text-[#fca5a5]">
                {botError}
              </div>
            )}
          </div>

          <div className="px-3 py-2 border-b border-dc-border bg-dc-surface-alt flex items-center justify-between gap-2 text-xs shrink-0">
            <span className="font-semibold text-dc-ink-body">Moves</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono tabular-nums text-dc-ink-subtle mr-0.5">{moves.length} plies</span>
              <button
                type="button"
                onClick={handleToggleSound}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? 'Mute move sounds' : 'Unmute move sounds'}
                title={soundEnabled ? 'Mute move sounds' : 'Unmute move sounds'}
                data-testid="play-sound-toggle"
                className="inline-flex items-center justify-center p-1 rounded bg-dc-surface-raised hover:bg-dc-surface-hover text-dc-ink-body transition-colors"
              >
                {soundEnabled ? (
                  <Volume2 className="w-3 h-3" />
                ) : (
                  <VolumeX className="w-3 h-3 text-dc-ink-subtle" />
                )}
              </button>
              <button
                type="button"
                onClick={handleExportPgn}
                disabled={moves.length === 0}
                title="Export game as PGN"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-dc-surface-raised hover:bg-dc-surface-hover disabled:opacity-35 text-dc-ink-body text-[10px] font-medium transition-colors"
              >
                <Download className="w-3 h-3" />
                <span>PGN</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto dc-scroll divide-y divide-dc-border-subtle">
            {moveRows.length === 0 ? (
              <div className="p-4 text-xs text-dc-ink-subtle text-center">
                {playerSide === 'w' ? 'Make your first move on the board.' : 'Waiting for Stockfish…'}
              </div>
            ) : (
              moveRows.map((row) => (
                <div
                  key={row.moveNumber}
                  className="grid grid-cols-[36px_1fr_1fr] items-center text-sm"
                >
                  <span className="font-mono tabular-nums text-[12px] text-dc-ink-subtle bg-dc-surface-alt py-1.5 text-right pr-2 select-none">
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
                          ? 'bg-[#2b4865] text-[#ffffff] font-semibold'
                          : 'text-dc-ink-body hover:bg-dc-surface-hover'
                      }`}
                    >
                      {row.white.san}
                    </button>
                  ) : (
                    <span className="font-mono text-[13px] px-2.5 py-1.5 text-dc-ink-subtle">…</span>
                  )}
                  {row.black ? (
                    <button
                      type="button"
                      onClick={() =>
                        setViewPly(row.black!.ply >= moves.length ? null : row.black!.ply)
                      }
                      className={`font-mono text-[13px] px-2.5 py-1.5 text-left transition-colors ${
                        row.black.ply === effectivePly
                          ? 'bg-[#2b4865] text-[#ffffff] font-semibold'
                          : 'text-dc-ink-body hover:bg-dc-surface-hover'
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
          <div className="bg-dc-surface-alt border-t border-dc-border p-2 grid grid-cols-4 gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleTakeback}
              disabled={
                moves.length === 0 ||
                Boolean(endState) ||
                (playerSide === 'b' && moves.length <= 1)
              }
              title="Takeback last move"
              className="flex flex-col items-center justify-center gap-0.5 py-2 rounded hover:bg-dc-surface-hover disabled:opacity-35 text-dc-ink-body text-[10px] font-medium transition-colors"
            >
              <Undo2 className="w-4 h-4" />
              <span>Takeback</span>
            </button>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              title="Flip board (F)"
              className="flex flex-col items-center justify-center gap-0.5 py-2 rounded hover:bg-dc-surface-hover text-dc-ink-body text-[10px] font-medium transition-colors"
            >
              <Repeat2 className="w-4 h-4" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={handleResign}
              disabled={Boolean(endState)}
              title="Resign game"
              className="flex flex-col items-center justify-center gap-0.5 py-2 rounded hover:bg-[#ca3431]/20 disabled:opacity-35 text-[#b42318] dark:text-[#e8a5a3] text-[10px] font-medium transition-colors"
            >
              <Flag className="w-4 h-4" />
              <span>Resign</span>
            </button>
            <button
              type="button"
              onClick={handleReturnToSetup}
              title="Start a new game"
              className="flex flex-col items-center justify-center gap-0.5 py-2 rounded hover:bg-dc-surface-hover text-dc-ink-body text-[10px] font-medium transition-colors"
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
