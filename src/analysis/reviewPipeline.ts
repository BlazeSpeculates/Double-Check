import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type {
  AnalyzedMove,
  EvalScore,
  GameReview,
  ParsedGame,
  PositionAnalysis,
  Side,
} from '../types';
import { getSideWinPct } from './winChance';
import { classifyMove, computeSideAccuracy, countGradesForSide } from './grading';
import { computeBookOpeningByPly, getGameOpeningMatch } from '../data/openingBook';
import { generateCoaching } from '../coach/coachEngine';

/**
 * Ensures castling notation always uses capital letter O (O-O / O-O-O), never digit zero.
 */
export function normalizeCastlingNotation(san: string): string {
  return san.replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O');
}

/**
 * Converts a sequence of UCI moves from `startFen` into SAN moves (stopping safely if invalid).
 */
export function uciLineToSan(startFen: string, uciMoves: string[], maxMoves = 5): string[] {
  const sim = new Chess(startFen);
  const sans: string[] = [];
  for (let i = 0; i < Math.min(uciMoves.length, maxMoves); i++) {
    const uci = uciMoves[i];
    if (!uci || uci.length < 4) break;
    try {
      const m = sim.move({
        from: uci.slice(0, 2) as Square,
        to: uci.slice(2, 4) as Square,
        promotion: uci.length >= 5 ? (uci[4] as PieceSymbol) : undefined,
      });
      if (!m) break;
      sans.push(normalizeCastlingNotation(m.san));
    } catch {
      break;
    }
  }
  return sans;
}

/**
 * Converts a single UCI move from `fen` to SAN.
 */
function uciToSanSingle(fen: string, uci: string | null): string | null {
  if (!uci || uci.length < 4) return null;
  const arr = uciLineToSan(fen, [uci], 1);
  return arr[0] ?? null;
}

/**
 * Builds a partial or complete GameReview snapshot from `positionAnalyses` where
 * uncompleted positions are `null`. Unanalyzed moves carry `isAnalyzed: false` and
 * are excluded from live Accuracy % and badge counts until both fenBefore and fenAfter finish.
 */
export function buildProgressiveGameReview(
  game: ParsedGame,
  positionAnalyses: Array<PositionAnalysis | null | undefined>,
  playerSide: Side,
  analysisDepth: number,
  engineSource: 'stockfish-19-lite' | 'stockfish-wasm' | 'stockfish-js',
  isAnalyzing: boolean
): GameReview {
  const allSans = game.plies.map((p) => p.san);
  const fensAfterPlies = game.plies.map((p) => p.fenAfter);
  const isStandardStart =
    game.initialFen === 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const openingMatch = isStandardStart ? getGameOpeningMatch(allSans) : null;
  const openingName = openingMatch?.name ?? null;
  const openingEco = openingMatch?.eco ?? null;
  const bookByPly = isStandardStart
    ? computeBookOpeningByPly(fensAfterPlies)
    : new Map<number, { eco: string; name: string }>();

  const initialAnalysis = positionAnalyses[0] ?? null;
  const isInitialAnalyzed = Boolean(initialAnalysis);
  const initialEval: EvalScore = initialAnalysis?.lines[0]?.score ?? { cp: 20 };
  const initialWhiteWinPct = getSideWinPct(initialEval, 'w');

  // Track which piece squares have moved earlier per side to detect repeated opening moves
  const movedDestinations: Record<Side, Set<string>> = {
    w: new Set<string>(),
    b: new Set<string>(),
  };

  const analyzedMoves: AnalyzedMove[] = [];
  let prevDeltaWinPct = 0;
  let analyzedMovesCount = 0;

  for (let i = 0; i < game.plies.length; i++) {
    const ply = game.plies[i];
    const beforeAnalysis = positionAnalyses[i] ?? null;
    const afterAnalysis = positionAnalyses[i + 1] ?? null;

    const bookMatch = bookByPly.get(ply.ply) ?? null;
    const bookName = bookMatch?.name ?? null;
    const isBookMove = bookMatch !== null && isStandardStart;

    const movedSamePieceBefore = movedDestinations[ply.side].has(ply.from);
    movedDestinations[ply.side].delete(ply.from);
    movedDestinations[ply.side].add(ply.to);

    if (!beforeAnalysis || !afterAnalysis) {
      prevDeltaWinPct = 0;
      analyzedMoves.push({
        ...ply,
        evalBefore: { cp: 0 },
        evalAfter: { cp: 0 },
        winPctBefore: 50,
        winPctAfter: 50,
        whiteWinPctAfter: 50,
        deltaWinPct: 0,
        bestMoveUci: null,
        bestMoveSan: null,
        bestMoveFrom: null,
        bestMoveTo: null,
        pvBefore: [],
        pvAfter: [],
        openingName: bookName ?? undefined,
        grade: isBookMove ? 'book' : 'good',
        motif: { type: 'fallback', params: { playedMove: ply.san } },
        coaching: {
          warm: { headline: 'Analyzing move...', body: 'Stockfish is evaluating this position.', motif: 'fallback', grade: 'good' },
          direct: { headline: 'Analyzing...', body: 'Evaluating position.', motif: 'fallback', grade: 'good' },
        },
        showMeWhy: null,
        isAnalyzed: false,
      });
      continue;
    }

    analyzedMovesCount += 1;

    const checkmateWinner: Side | null = ply.isCheckmate ? ply.side : null;
    const evalBefore: EvalScore = beforeAnalysis.lines[0]?.score ?? { cp: 0 };
    const evalAfter: EvalScore = ply.isCheckmate
      ? { mate: 0 }
      : (afterAnalysis.lines[0]?.score ?? evalBefore);

    const winPctBefore = getSideWinPct(evalBefore, ply.side);
    const winPctAfter = getSideWinPct(evalAfter, ply.side, checkmateWinner);
    const whiteWinPctAfter = getSideWinPct(evalAfter, 'w', checkmateWinner);

    const bestMoveUci = beforeAnalysis.bestMoveUci ?? beforeAnalysis.lines[0]?.uciMoves[0] ?? null;
    const bestMoveSan = uciToSanSingle(ply.fenBefore, bestMoveUci);
    const bestMoveFrom = bestMoveUci && bestMoveUci.length >= 4 ? bestMoveUci.slice(0, 2) : null;
    const bestMoveTo = bestMoveUci && bestMoveUci.length >= 4 ? bestMoveUci.slice(2, 4) : null;

    const pvBefore = beforeAnalysis.lines ?? [];
    const pvAfter = afterAnalysis.lines ?? [];

    const { grade, deltaWinPct } = classifyMove({
      side: ply.side,
      fenBefore: ply.fenBefore,
      uci: ply.uci,
      from: ply.from,
      to: ply.to,
      promotion: ply.promotion,
      isCheckmate: ply.isCheckmate,
      isBookMove,
      evalBeforeWhite: evalBefore,
      evalAfterWhite: evalAfter,
      winPctBefore,
      winPctAfter,
      bestMoveUci,
      pvBefore,
      prevMoveDeltaWinPct: prevDeltaWinPct,
    });

    const { motif, coaching } = generateCoaching({
      ply: ply.ply,
      moveNumber: ply.moveNumber,
      side: ply.side,
      san: ply.san,
      uci: ply.uci,
      from: ply.from,
      to: ply.to,
      piece: ply.piece,
      captured: ply.captured,
      promotion: ply.promotion,
      fenBefore: ply.fenBefore,
      fenAfter: ply.fenAfter,
      isCheck: ply.isCheck,
      isCheckmate: ply.isCheckmate,
      evalBeforeWhite: evalBefore,
      evalAfterWhite: evalAfter,
      winPctBefore,
      winPctAfter,
      deltaWinPct,
      grade,
      bestMoveUci,
      bestMoveSan,
      pvBefore,
      pvAfter,
      openingName: bookName ?? undefined,
      movedSamePieceBefore,
    });

    // Build "Show Me Why" PV playback (2–4 follow-up moves) with dynamic grade-appropriate label
    let showMeWhy: AnalyzedMove['showMeWhy'] = null;
    if (grade === 'miss' && pvBefore[0]?.uciMoves.length) {
      const uciSlice = pvBefore[0].uciMoves.slice(0, 4);
      const sanSlice = uciLineToSan(ply.fenBefore, uciSlice, 4);
      if (sanSlice.length >= 1) {
        showMeWhy = {
          startFen: ply.fenBefore,
          label: 'winning_line',
          uciMoves: uciSlice.slice(0, sanSlice.length),
          sanMoves: sanSlice,
        };
      }
    } else if ((grade === 'mistake' || grade === 'blunder') && pvAfter[0]?.uciMoves.length) {
      const uciSlice = pvAfter[0].uciMoves.slice(0, 4);
      const sanSlice = uciLineToSan(ply.fenAfter, uciSlice, 4);
      if (sanSlice.length >= 1) {
        showMeWhy = {
          startFen: ply.fenAfter,
          label: 'punishment_line',
          uciMoves: uciSlice.slice(0, sanSlice.length),
          sanMoves: sanSlice,
        };
      }
    } else if (grade === 'inaccuracy' && pvAfter[0]?.uciMoves.length) {
      const uciSlice = pvAfter[0].uciMoves.slice(0, 4);
      const sanSlice = uciLineToSan(ply.fenAfter, uciSlice, 4);
      if (sanSlice.length >= 1) {
        showMeWhy = {
          startFen: ply.fenAfter,
          label: 'engine_followup',
          uciMoves: uciSlice.slice(0, sanSlice.length),
          sanMoves: sanSlice,
        };
      }
    } else if (pvBefore[0]?.uciMoves.length >= 2) {
      const uciSlice = pvBefore[0].uciMoves.slice(0, 4);
      const sanSlice = uciLineToSan(ply.fenBefore, uciSlice, 4);
      if (sanSlice.length >= 2) {
        const isTopGrade = grade === 'brilliant' || grade === 'great' || grade === 'best';
        showMeWhy = {
          startFen: ply.fenBefore,
          label: isTopGrade ? 'best_line' : 'engine_followup',
          uciMoves: uciSlice.slice(0, sanSlice.length),
          sanMoves: sanSlice,
        };
      }
    }

    analyzedMoves.push({
      ...ply,
      evalBefore,
      evalAfter,
      winPctBefore,
      winPctAfter,
      whiteWinPctAfter,
      deltaWinPct,
      bestMoveUci,
      bestMoveSan,
      bestMoveFrom,
      bestMoveTo,
      pvBefore,
      pvAfter,
      openingName: bookName ?? undefined,
      grade,
      motif,
      coaching,
      showMeWhy,
      isAnalyzed: true,
    });

    prevDeltaWinPct = deltaWinPct;
  }

  const completedMoves = analyzedMoves.filter((m) => m.isAnalyzed !== false);

  return {
    game,
    playerSide,
    initialEval,
    initialWhiteWinPct,
    moves: analyzedMoves,
    whiteAccuracy: computeSideAccuracy(completedMoves, 'w'),
    blackAccuracy: computeSideAccuracy(completedMoves, 'b'),
    whiteBadges: countGradesForSide(completedMoves, 'w'),
    blackBadges: countGradesForSide(completedMoves, 'b'),
    openingName,
    openingEco,
    analysisDepth,
    engineSource,
    isAnalyzing,
    isInitialAnalyzed,
    analyzedMovesCount,
    totalMovesCount: game.plies.length,
  };
}

/**
 * Builds the complete GameReview object purely from a ParsedGame and per-position analyses.
 * `positionAnalyses` has length `game.plies.length + 1` (index 0 = initial FEN, index i = after ply i).
 */
export function buildGameReview(
  game: ParsedGame,
  positionAnalyses: PositionAnalysis[],
  playerSide: Side,
  analysisDepth: number,
  engineSource: 'stockfish-19-lite' | 'stockfish-wasm' | 'stockfish-js'
): GameReview {
  return buildProgressiveGameReview(
    game,
    positionAnalyses,
    playerSide,
    analysisDepth,
    engineSource,
    false
  );
}
