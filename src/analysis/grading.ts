import { Chess, type Square } from 'chess.js';
import type { EvalScore, GradeCounts, MoveGrade, PVLine, Side } from '../types';
import { compareScores, moveAccuracyFromDelta, scoreForSide, scoreToWinPct } from './winChance';
import { computeMoveSEE, isPieceEnPriseAfterMove } from '../tactics/see';

export const GRADE_THRESHOLDS = {
  inaccuracy: 10,
  mistake: 20,
  blunder: 30,
} as const;

export const GREAT_MIN_GAP = 20;
export const WINNING_ZONE = 70;
export const LOSING_ZONE = 30;
export const MISS_OPPONENT_SWING = 20;

export interface GradeMeta {
  grade: MoveGrade;
  label: string;
  symbol: string;
  color: string; // flat 2D solid badge hex
  ink: string; // crisp centered white icon/glyph inside flat 2D circular badge
  bg: string; // subtle tint background
  isKeyMoment: boolean;
  isRescueCandidate: boolean;
  description: string;
}

export const GRADE_ORDER: MoveGrade[] = [
  'brilliant',
  'great',
  'best',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

export const GRADE_META: Record<MoveGrade, GradeMeta> = {
  brilliant: {
    grade: 'brilliant',
    label: 'Brilliant',
    symbol: '!!',
    color: '#26c2a3',
    ink: '#ffffff',
    bg: 'rgba(38, 194, 163, 0.16)',
    isKeyMoment: true,
    isRescueCandidate: false,
    description: 'A sound piece sacrifice that is best or nearly best (not already winning by over +6).',
  },
  great: {
    grade: 'great',
    label: 'Great',
    symbol: '!',
    color: '#6c9bc2',
    ink: '#ffffff',
    bg: 'rgba(108, 155, 194, 0.18)',
    isKeyMoment: true,
    isRescueCandidate: false,
    description: 'The only move that preserves or wins the position.',
  },
  best: {
    grade: 'best',
    label: 'Best',
    symbol: '★',
    color: '#81b64c',
    ink: '#ffffff',
    bg: 'rgba(129, 182, 76, 0.16)',
    isKeyMoment: false,
    isRescueCandidate: false,
    description: "Matches Stockfish's top choice (or the sole legal move).",
  },
  good: {
    grade: 'good',
    label: 'Good',
    symbol: '✓',
    color: '#95b776',
    ink: '#ffffff',
    bg: 'rgba(149, 183, 118, 0.15)',
    isKeyMoment: false,
    isRescueCandidate: false,
    description: 'Solid move with win-chance loss under 10%.',
  },
  book: {
    grade: 'book',
    label: 'Book',
    symbol: 'BK',
    color: '#c49e74',
    ink: '#ffffff',
    bg: 'rgba(196, 158, 116, 0.16)',
    isKeyMoment: false,
    isRescueCandidate: false,
    description: 'Known opening theory from the built-in Lichess CC0 book.',
  },
  inaccuracy: {
    grade: 'inaccuracy',
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#f7c631',
    ink: '#1f1c18',
    bg: 'rgba(247, 198, 49, 0.16)',
    isKeyMoment: true,
    isRescueCandidate: false,
    description: 'Win-chance loss 10–20%.',
  },
  mistake: {
    grade: 'mistake',
    label: 'Mistake',
    symbol: '?',
    color: '#ffa459',
    ink: '#ffffff',
    bg: 'rgba(255, 164, 89, 0.16)',
    isKeyMoment: true,
    isRescueCandidate: true,
    description: 'Win-chance loss 20–30%.',
  },
  miss: {
    grade: 'miss',
    label: 'Miss',
    symbol: '×',
    color: '#ff7769',
    ink: '#ffffff',
    bg: 'rgba(255, 119, 105, 0.16)',
    isKeyMoment: true,
    isRescueCandidate: true,
    description: 'Passed up a winning tactical or material opportunity.',
  },
  blunder: {
    grade: 'blunder',
    label: 'Blunder',
    symbol: '??',
    color: '#fa412d',
    ink: '#ffffff',
    bg: 'rgba(250, 65, 45, 0.18)',
    isKeyMoment: true,
    isRescueCandidate: true,
    description: 'Win-chance loss 30% or more, or allowed a forced checkmate.',
  },
};

export interface ClassifyMoveInput {
  side: Side;
  fenBefore: string;
  uci: string;
  from: string;
  to: string;
  promotion?: string;
  isCheckmate: boolean;
  isBookMove: boolean;
  evalBeforeWhite: EvalScore;
  evalAfterWhite: EvalScore;
  winPctBefore: number;
  winPctAfter: number;
  bestMoveUci: string | null;
  pvBefore: PVLine[]; // Sorted by multipv (0 = best, 1 = second best)
  /** Opponent's previous move delta (used to recognize a "Miss" when opponent left a winning chance) */
  prevMoveDeltaWinPct?: number;
  /** Opponent's previous move metadata (used to filter obvious recaptures from Great) */
  prevMove?: { to: string; wasCapture: boolean };
}

/**
 * Checks whether the position before the move has only a single legal move.
 */
export function isSingleLegalMove(fenBefore: string): boolean {
  try {
    const chess = new Chess(fenBefore);
    return chess.moves().length === 1;
  } catch {
    return false;
  }
}

/**
 * Checks whether the played move allows a forced mate for the opponent that wasn't already forced before.
 */
export function walksIntoForcedMate(
  side: Side,
  evalBeforeWhite: EvalScore,
  evalAfterWhite: EvalScore,
  isCheckmate: boolean
): boolean {
  if (isCheckmate) return false;
  const afterForMover = scoreForSide(evalAfterWhite, side);
  const beforeForMover = scoreForSide(evalBeforeWhite, side);
  const forcedMateAfter = typeof afterForMover.mate === 'number' && afterForMover.mate < 0;
  const forcedMateBefore = typeof beforeForMover.mate === 'number' && beforeForMover.mate < 0;
  return forcedMateAfter && !forcedMateBefore;
}

function getOutcomeZone(winPct: number): 0 | 1 | 2 {
  if (winPct <= LOSING_ZONE) return 0; // losing
  if (winPct >= WINNING_ZONE) return 2; // winning
  return 1; // equal
}

/**
 * Checks if the played top move qualifies as Great (!):
 * 1. Win% gap between PV1 and PV2 is >= GREAT_MIN_GAP (20).
 * 2. PV1 is in a strictly better outcome zone (winning >= 70, losing <= 30, else equal) than PV2.
 * 3. Not an obvious recapture on the square where the opponent just captured.
 * 4. Not escaping check with <= 2 legal moves.
 */
export function isOnlyWinningMove(input: ClassifyMoveInput): boolean {
  const { side, pvBefore } = input;
  if (pvBefore.length < 2) return false;
  const pv0 = scoreForSide(pvBefore[0].score, side);
  const pv1 = scoreForSide(pvBefore[1].score, side);
  if (compareScores(pv0, pv1) <= 0) return false;

  const w0 = scoreToWinPct(pv0);
  const w1 = scoreToWinPct(pv1);
  if (w0 - w1 < GREAT_MIN_GAP) return false;
  if (getOutcomeZone(w0) <= getOutcomeZone(w1)) return false;

  try {
    const chess = new Chess(input.fenBefore);
    if (chess.inCheck() && chess.moves().length <= 2) {
      return false;
    }
    if (input.prevMove?.wasCapture && input.prevMove.to === input.to) {
      const mv = chess.move({
        from: input.from as Square,
        to: input.to as Square,
        promotion: input.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
      });
      if (mv?.captured) {
        return false;
      }
    }
  } catch {
    // Ignore parse errors on synthetic FENs
  }

  return true;
}

/**
 * Flips side-to-move on a FEN (clearing en passant) to test whether a friendly piece was
 * already hanging to a positive opponent capture before the current move was played.
 */
function flipFenTurn(fen: string): string | null {
  const parts = fen.split(' ');
  if (parts.length < 4) return null;
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  return parts.join(' ');
}

/**
 * Checks whether the played move leaves any friendly non-pawn piece (N/B/R/Q)
 * newly hanging or underdefended for a positive opponent capture (apparent sacrifice).
 */
function leavesPieceNewlyHanging(input: ClassifyMoveInput): boolean {
  let fenAfter: string;
  let moverColor: 'w' | 'b';
  try {
    const sim = new Chess(input.fenBefore);
    const mv = sim.move({
      from: input.from as Square,
      to: input.to as Square,
      promotion: input.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
    });
    if (!mv) return false;
    // Checkmate leaves no opponent capture
    if (sim.isCheckmate()) return false;
    moverColor = mv.color;
    fenAfter = sim.fen();
  } catch {
    return false;
  }

  let flippedBefore: string | null = null;
  const candidateFlipped = flipFenTurn(input.fenBefore);
  if (candidateFlipped) {
    try {
      // Confirm chess.js accepts the flipped FEN (e.g. mover's opponent is not already in check)
      new Chess(candidateFlipped);
      flippedBefore = candidateFlipped;
    } catch {
      flippedBefore = null;
    }
  }

  const afterBoard = new Chess(fenAfter);
  const board = afterBoard.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const piece = board[r][f];
      if (!piece || piece.color !== moverColor) continue;
      // Non-pawn, non-king pieces only
      if (piece.type === 'p' || piece.type === 'k') continue;

      const sq = piece.square;
      // The moved piece on `input.to` is already evaluated accurately via `computeMoveSEE <= -90`,
      // which subtracts any captured material on `input.to` and rejects equal 1-for-1 trades (SEE === 0).
      if (sq === input.to) continue;

      const afterHang = isPieceEnPriseAfterMove(fenAfter, sq);
      if (!afterHang.hanging || afterHang.bestGainCp < 90) continue;

      // Verify this other piece was NOT already hanging before this move
      if (flippedBefore) {
        const beforeHang = isPieceEnPriseAfterMove(flippedBefore, sq);
        if (!beforeHang.hanging || beforeHang.bestGainCp < 90) {
          return true;
        }
      }
    }
  }

  return false;
}

/**
 * Checks whether a move qualifies as a Brilliant (!!) sacrifice:
 * 1. Best or nearly best: played move matches PV[0] OR win-chance drop <= 2%
 * 2. Real or apparent non-pawn piece sacrifice:
 *    - Direct sacrifice: moved piece is non-pawn AND SEE < 0 (<= -90cp), OR
 *    - Apparent sacrifice: leaves a friendly non-pawn piece (N/B/R/Q) newly hanging/underdefended
 *      for a positive opponent capture
 * 3. Position stays sound: eval_after >= -50cp OR win chance >= 45% (or forced mate / checkmate)
 * 4. Not already completely winning: eval_before <= +600cp AND not already forced mate for mover
 */
export function isBrilliantSacrifice(input: ClassifyMoveInput, deltaWinPct?: number): boolean {
  const drop = deltaWinPct ?? Math.max(0, input.winPctBefore - input.winPctAfter);
  const isTopMove = input.bestMoveUci !== null && input.uci === input.bestMoveUci;
  if (!isTopMove && drop > 2 && !input.isCheckmate) return false;

  // Reject if already completely winning (> +600cp or already forced mate before move)
  const beforeForMover = scoreForSide(input.evalBeforeWhite, input.side);
  if (typeof beforeForMover.mate === 'number' && beforeForMover.mate > 0) return false;
  if (typeof beforeForMover.cp === 'number' && beforeForMover.cp > 600) return false;

  // Position must stay sound after the sacrifice (eval_after >= -50cp or win chance >= 45%)
  const afterForMover = scoreForSide(input.evalAfterWhite, input.side);
  const hasMateAfter =
    input.isCheckmate || (typeof afterForMover.mate === 'number' && afterForMover.mate > 0);
  const isSoundAfter =
    hasMateAfter ||
    (typeof afterForMover.cp === 'number' && afterForMover.cp >= -50) ||
    input.winPctAfter >= 45;
  if (!isSoundAfter) return false;

  // Must be a real OR apparent non-pawn piece sacrifice
  let isDirectNonPawnSac = false;
  try {
    const sim = new Chess(input.fenBefore);
    const mover = sim.get(input.from as Square);
    if (mover && mover.type !== 'p') {
      const see = computeMoveSEE(input.fenBefore, input.from, input.to, input.promotion);
      isDirectNonPawnSac = see <= -90;
    }
  } catch {
    isDirectNonPawnSac = false;
  }

  if (isDirectNonPawnSac) return true;
  return leavesPieceNewlyHanging(input);
}

/**
 * Checks whether the player failed to seize a winning opportunity left by the opponent (Miss).
 */
export function isMissedOpportunity(input: ClassifyMoveInput, deltaWinPct: number): boolean {
  if (deltaWinPct < GRADE_THRESHOLDS.inaccuracy) return false;
  const beforeForMover = scoreForSide(input.evalBeforeWhite, input.side);
  const afterForMover = scoreForSide(input.evalAfterWhite, input.side);

  const afterCp =
    typeof afterForMover.mate === 'number'
      ? afterForMover.mate > 0
        ? 2000
        : -2000
      : afterForMover.cp ?? 0;
  if (afterCp < -120) return false;

  const hadForcedMate = typeof beforeForMover.mate === 'number' && beforeForMover.mate > 0;
  const lostForcedMate =
    hadForcedMate && !(typeof afterForMover.mate === 'number' && afterForMover.mate > 0);
  if (lostForcedMate) return true;

  const hadWinningChance = (beforeForMover.cp ?? -9999) >= 150 || hadForcedMate;
  const prevSwungToUs = (input.prevMoveDeltaWinPct ?? 0) >= MISS_OPPONENT_SWING;

  return hadWinningChance && prevSwungToUs;
}

/**
 * Deterministic 9-grade classifier:
 * Brilliant, Great, Best, Good, Book, Inaccuracy, Mistake, Miss, Blunder.
 */
export function classifyMove(input: ClassifyMoveInput): {
  grade: MoveGrade;
  deltaWinPct: number;
} {
  const rawDelta = input.winPctBefore - input.winPctAfter;
  const deltaWinPct = Math.max(0, rawDelta);

  // Known opening book theory
  if (input.isBookMove) {
    return { grade: 'book', deltaWinPct: 0 };
  }

  // Single-legal-move positions: classify cleanly as Best and never penalize Accuracy %
  if (isSingleLegalMove(input.fenBefore)) {
    return { grade: 'best', deltaWinPct: 0 };
  }

  // Brilliant sacrifice (top move or <= 2% drop + sound real/apparent non-pawn sac + not already winning)
  if (isBrilliantSacrifice(input, deltaWinPct)) {
    return { grade: 'brilliant', deltaWinPct };
  }

  const isTopMove = input.bestMoveUci !== null && input.uci === input.bestMoveUci;

  if (isTopMove || input.isCheckmate) {
    if (isOnlyWinningMove(input)) {
      return { grade: 'great', deltaWinPct: 0 };
    }
    return { grade: 'best', deltaWinPct: 0 };
  }

  // Walks into a forced mate => always Blunder
  if (
    walksIntoForcedMate(input.side, input.evalBeforeWhite, input.evalAfterWhite, input.isCheckmate)
  ) {
    return { grade: 'blunder', deltaWinPct };
  }

  // Miss: opponent left a winning chance (>= +150cp or mate) and player failed to seize it
  if (isMissedOpportunity(input, deltaWinPct)) {
    return { grade: 'miss', deltaWinPct };
  }

  // Lichess win-chance drop thresholds (boundaries belong to the worse grade)
  if (deltaWinPct < GRADE_THRESHOLDS.inaccuracy) return { grade: 'good', deltaWinPct };
  if (deltaWinPct < GRADE_THRESHOLDS.mistake) return { grade: 'inaccuracy', deltaWinPct };
  if (deltaWinPct < GRADE_THRESHOLDS.blunder) return { grade: 'mistake', deltaWinPct };
  return { grade: 'blunder', deltaWinPct };
}

export function createEmptyGradeCounts(): GradeCounts {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}

/**
 * Computes rounded 0–100% accuracy for a side across all non-book moves.
 * Returns 100 if there were no non-book moves.
 */
export function computeSideAccuracy(
  moves: Array<{ side: Side; grade: MoveGrade; deltaWinPct: number }>,
  side: Side
): number {
  const relevant = moves.filter((m) => m.side === side && m.grade !== 'book');
  if (relevant.length === 0) return 100;
  const total = relevant.reduce((sum, m) => sum + moveAccuracyFromDelta(m.deltaWinPct), 0);
  return Math.round(Math.max(0, Math.min(100, total / relevant.length)));
}

export function countGradesForSide(
  moves: Array<{ side: Side; grade: MoveGrade }>,
  side: Side
): GradeCounts {
  const counts = createEmptyGradeCounts();
  for (const m of moves) {
    if (m.side === side) {
      counts[m.grade] += 1;
    }
  }
  return counts;
}
