import type { EvalScore, GradeCounts, MoveGrade, PVLine, Side } from '../types';
import { compareScores, moveAccuracyFromDelta, scoreForSide, scoreGapCp } from './winChance';
import { computeMoveSEE } from '../tactics/see';

export interface GradeMeta {
  grade: MoveGrade;
  label: string;
  symbol: string;
  color: string; // foreground / accent hex
  bg: string; // subtle pill background
  isKeyMoment: boolean;
  isRescueCandidate: boolean;
  description: string;
}

export const GRADE_ORDER: MoveGrade[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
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
    color: '#2DD4BF',
    bg: 'rgba(45, 212, 191, 0.14)',
    isKeyMoment: true,
    isRescueCandidate: false,
    description: 'A strong piece sacrifice that matches the top engine move.',
  },
  great: {
    grade: 'great',
    label: 'Great',
    symbol: '!',
    color: '#60A5FA',
    bg: 'rgba(96, 165, 250, 0.14)',
    isKeyMoment: true,
    isRescueCandidate: false,
    description: 'The only move that preserves or wins the position.',
  },
  best: {
    grade: 'best',
    label: 'Best',
    symbol: '★',
    color: '#4ADE80',
    bg: 'rgba(74, 222, 128, 0.14)',
    isKeyMoment: false,
    isRescueCandidate: false,
    description: "Matches Stockfish's top choice.",
  },
  excellent: {
    grade: 'excellent',
    label: 'Excellent',
    symbol: '✓',
    color: '#86EFAC',
    bg: 'rgba(134, 239, 172, 0.12)',
    isKeyMoment: false,
    isRescueCandidate: false,
    description: 'Win-chance loss up to 2%.',
  },
  good: {
    grade: 'good',
    label: 'Good',
    symbol: '○',
    color: '#94A3B8',
    bg: 'rgba(148, 163, 184, 0.12)',
    isKeyMoment: false,
    isRescueCandidate: false,
    description: 'Win-chance loss between 2% and 5%.',
  },
  book: {
    grade: 'book',
    label: 'Book',
    symbol: 'BK',
    color: '#C8A26A',
    bg: 'rgba(200, 162, 106, 0.14)',
    isKeyMoment: false,
    isRescueCandidate: false,
    description: 'Known opening theory from the built-in book.',
  },
  inaccuracy: {
    grade: 'inaccuracy',
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#FACC15',
    bg: 'rgba(250, 204, 21, 0.14)',
    isKeyMoment: true,
    isRescueCandidate: false,
    description: 'Win-chance loss between 5% and 10%.',
  },
  mistake: {
    grade: 'mistake',
    label: 'Mistake',
    symbol: '?',
    color: '#FB923C',
    bg: 'rgba(251, 146, 60, 0.14)',
    isKeyMoment: true,
    isRescueCandidate: true,
    description: 'Win-chance loss between 10% and 20%.',
  },
  miss: {
    grade: 'miss',
    label: 'Miss',
    symbol: '✗',
    color: '#F472B6',
    bg: 'rgba(244, 114, 182, 0.14)',
    isKeyMoment: true,
    isRescueCandidate: true,
    description: 'Passed up a winning tactical or material opportunity.',
  },
  blunder: {
    grade: 'blunder',
    label: 'Blunder',
    symbol: '??',
    color: '#F87171',
    bg: 'rgba(248, 113, 113, 0.15)',
    isKeyMoment: true,
    isRescueCandidate: true,
    description: 'Win-chance loss over 20% or allowed a forced checkmate.',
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

/**
 * Checks if PV[0] beats PV[1] by >= 200cp OR >= 20% win-chance swing (Great / Only Move).
 */
export function isOnlyWinningMove(side: Side, pvBefore: PVLine[]): boolean {
  if (pvBefore.length < 2) return false;
  const pv0 = scoreForSide(pvBefore[0].score, side);
  const pv1 = scoreForSide(pvBefore[1].score, side);
  if (compareScores(pv0, pv1) <= 0) return false;

  const cpGap = scoreGapCp(pv0, pv1);
  if (cpGap >= 200) return true;

  // Also check win-chance gap >= 20%
  const w0 =
    typeof pv0.mate === 'number'
      ? pv0.mate > 0
        ? 100
        : pv0.mate < 0
          ? 0
          : 50
      : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * (pv0.cp ?? 0))) - 1);
  const w1 =
    typeof pv1.mate === 'number'
      ? pv1.mate > 0
        ? 100
        : pv1.mate < 0
          ? 0
          : 50
      : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * (pv1.cp ?? 0))) - 1);
  return w0 - w1 >= 20;
}

/**
 * Checks whether a move qualifies as a Brilliant sacrifice:
 * 1. Initial move sacrifices material (SEE < 0, at least ~a full pawn / piece)
 * 2. Matches the top engine move (PV[0])
 * 3. Position remains strong/winning (>= +200cp or forced mate for mover)
 */
export function isBrilliantSacrifice(input: ClassifyMoveInput): boolean {
  const isTopMove = input.bestMoveUci !== null && input.uci === input.bestMoveUci;
  if (!isTopMove && !input.isCheckmate) return false;

  const see = computeMoveSEE(input.fenBefore, input.from, input.to, input.promotion);
  if (see >= -90) return false; // Not actually sacrificing material

  if (input.isCheckmate) return true;
  const afterForMover = scoreForSide(input.evalAfterWhite, input.side);
  if (typeof afterForMover.mate === 'number' && afterForMover.mate > 0) return true;
  return (afterForMover.cp ?? -9999) >= 200;
}

/**
 * Checks whether the player failed to seize a winning opportunity left by the opponent (Miss).
 * Triggered when:
 * - Before this move, mover had a winning tactical/material chance (>= +150cp or forced mate)
 * - Mover did NOT play the winning move, dropping >= 10% win chance OR dropping below +150cp
 * - AND either the opponent's previous move swung the game significantly (left the chance)
 *   OR the mover missed a forced mate.
 */
export function isMissedOpportunity(input: ClassifyMoveInput, deltaWinPct: number): boolean {
  if (deltaWinPct <= 5) return false;
  const beforeForMover = scoreForSide(input.evalBeforeWhite, input.side);
  const afterForMover = scoreForSide(input.evalAfterWhite, input.side);

  const hadForcedMate = typeof beforeForMover.mate === 'number' && beforeForMover.mate > 0;
  const lostForcedMate =
    hadForcedMate && !(typeof afterForMover.mate === 'number' && afterForMover.mate > 0);
  if (lostForcedMate && deltaWinPct >= 5) return true;

  const hadWinningChance = (beforeForMover.cp ?? -9999) >= 150 || hadForcedMate;
  const prevSwungToUs = (input.prevMoveDeltaWinPct ?? 0) >= 8;

  if (hadWinningChance && prevSwungToUs && deltaWinPct >= 8) {
    // Wait: if the move itself dropped > 20% AND walked into a losing position (< -150cp), classify as blunder;
    // otherwise if player simply missed a tactical win while staying equal/better (or opponent gave a gift), call it Miss!
    const afterCp = typeof afterForMover.mate === 'number' ? (afterForMover.mate > 0 ? 2000 : -2000) : afterForMover.cp ?? 0;
    if (afterCp >= -120) {
      return true;
    }
  }
  return false;
}

/**
 * Deterministic move-grade classifier implementing all 10 grades from DoubleCheckSpec.
 */
export function classifyMove(input: ClassifyMoveInput): {
  grade: MoveGrade;
  deltaWinPct: number;
} {
  const rawDelta = input.winPctBefore - input.winPctAfter;
  const deltaWinPct = Math.max(0, rawDelta);

  // Check Brilliant / Great / Book / Best first
  if (input.isBookMove) {
    return { grade: 'book', deltaWinPct: 0 };
  }

  // Delivering checkmate is always Best (or Brilliant if it's a sacrifice!)
  if (isBrilliantSacrifice(input)) {
    return { grade: 'brilliant', deltaWinPct };
  }

  const isTopMove = input.bestMoveUci !== null && input.uci === input.bestMoveUci;

  if (isTopMove || input.isCheckmate) {
    if (isOnlyWinningMove(input.side, input.pvBefore)) {
      return { grade: 'great', deltaWinPct: 0 };
    }
    return { grade: 'best', deltaWinPct: 0 };
  }

  // Walks into a forced mate => always Blunder
  if (walksIntoForcedMate(input.side, input.evalBeforeWhite, input.evalAfterWhite, input.isCheckmate)) {
    return { grade: 'blunder', deltaWinPct };
  }

  // Miss: opponent left a winning chance (>= +150cp or mate) and player failed to seize it
  if (isMissedOpportunity(input, deltaWinPct)) {
    return { grade: 'miss', deltaWinPct };
  }

  // Pure win-chance drop thresholds
  if (deltaWinPct <= 2) return { grade: 'excellent', deltaWinPct };
  if (deltaWinPct <= 5) return { grade: 'good', deltaWinPct };
  if (deltaWinPct <= 10) return { grade: 'inaccuracy', deltaWinPct };
  if (deltaWinPct <= 20) return { grade: 'mistake', deltaWinPct };
  return { grade: 'blunder', deltaWinPct };
}

export function createEmptyGradeCounts(): GradeCounts {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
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
