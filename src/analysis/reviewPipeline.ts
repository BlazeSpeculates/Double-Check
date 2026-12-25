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

  const initialAnalysis = positionAnalyses[0];
  const initialEval: EvalScore = initialAnalysis?.lines[0]?.score ?? { cp: 20 };
  const initialWhiteWinPct = getSideWinPct(initialEval, 'w');

  // Track which piece squares have moved earlier per side to detect repeated opening moves
  const movedDestinations: Record<Side, Set<string>> = {
    w: new Set<string>(),
    b: new Set<string>(),
  };

  const analyzedMoves: AnalyzedMove[] = [];
  let prevDeltaWinPct = 0;

  for (let i = 0; i < game.plies.length; i++) {
    const ply = game.plies[i];
    const beforeAnalysis = positionAnalyses[i];
    const afterAnalysis = positionAnalyses[i + 1];

    const checkmateWinner: Side | null = ply.isCheckmate ? ply.side : null;
    const evalBefore: EvalScore = beforeAnalysis?.lines[0]?.score ?? { cp: 0 };
    const evalAfter: EvalScore = ply.isCheckmate
      ? { mate: 0 }
      : ply.isStalemate || ply.isDraw
        ? { cp: 0 }
        : (afterAnalysis?.lines[0]?.score ?? evalBefore);

    const winPctBefore = getSideWinPct(evalBefore, ply.side);
    const winPctAfter = getSideWinPct(evalAfter, ply.side, checkmateWinner);
    const whiteWinPctAfter = getSideWinPct(evalAfter, 'w', checkmateWinner);

    const bestMoveUci = beforeAnalysis?.bestMoveUci ?? beforeAnalysis?.lines[0]?.uciMoves[0] ?? null;
    const bestMoveSan = uciToSanSingle(ply.fenBefore, bestMoveUci);
    const bestMoveFrom = bestMoveUci && bestMoveUci.length >= 4 ? bestMoveUci.slice(0, 2) : null;
    const bestMoveTo = bestMoveUci && bestMoveUci.length >= 4 ? bestMoveUci.slice(2, 4) : null;

    const pvBefore = beforeAnalysis?.lines ?? [];
    const pvAfter = afterAnalysis?.lines ?? [];

    const bookMatch = bookByPly.get(ply.ply) ?? null;
    const bookName = bookMatch?.name ?? null;
    const isBookMove = bookMatch !== null && isStandardStart;

    const prevPly = i > 0 ? game.plies[i - 1] : undefined;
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
      prevMove: prevPly ? { to: prevPly.to, wasCapture: Boolean(prevPly.captured) } : undefined,
    });

    const movedSamePieceBefore = movedDestinations[ply.side].has(ply.from);
    movedDestinations[ply.side].delete(ply.from);
    movedDestinations[ply.side].add(ply.to);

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
      isStalemate: ply.isStalemate,
      isDraw: ply.isDraw,
      drawReason: ply.drawReason,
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
    if (ply.isCheckmate) {
      showMeWhy = null;
    } else if (grade === 'miss' && pvBefore[0]?.uciMoves.length) {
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
    });

    prevDeltaWinPct = deltaWinPct;
  }

  return {
    game,
    playerSide,
    initialEval,
    initialWhiteWinPct,
    moves: analyzedMoves,
    whiteAccuracy: computeSideAccuracy(analyzedMoves, 'w'),
    blackAccuracy: computeSideAccuracy(analyzedMoves, 'b'),
    whiteBadges: countGradesForSide(analyzedMoves, 'w'),
    blackBadges: countGradesForSide(analyzedMoves, 'b'),
    openingName,
    openingEco,
    analysisDepth,
    engineSource,
  };
}
