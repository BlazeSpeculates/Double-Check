import type { EvalScore, Side } from '../types';

/**
 * Exact Lichess/Stockfish logistic centipawn -> win-chance curve specified in DoubleCheckSpec:
 * winPct = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)
 */
export function cpToWinPct(cp: number): number {
  const clamped = Math.max(-10000, Math.min(10000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

/**
 * Converts an EvalScore (from the perspective of the side you want win% for)
 * into a win probability in [0, 100].
 *
 * Forced mate handling:
 * - Winning mate (mate > 0): strictly between 99.0 and 100.0, shorter mates higher.
 * - Already delivered checkmate (mate === 0, winning): 100.0 (pass mateDeliveredBy perspective).
 * - Losing mate (mate < 0): strictly between 0.0 and 1.0, shorter mates closer to 0.
 */
export function scoreToWinPct(score: EvalScore): number {
  if (typeof score.mate === 'number') {
    if (score.mate === 0) {
      // Score normalized to the perspective of the side evaluated:
      // caller should prefer explicit cp/mate signs via getSideWinPct.
      return 50;
    }
    if (score.mate > 0) {
      // M1 -> ~99.95, M2 -> ~99.90, M10 -> ~99.50, M20+ -> >= 99.0
      const penalty = Math.min(0.95, score.mate * 0.05);
      return 100 - penalty;
    }
    // Losing mate: -M1 -> ~0.05, -M2 -> ~0.10, -M10 -> ~0.50, -M20+ -> <= 1.0
    const bump = Math.min(0.95, Math.abs(score.mate) * 0.05);
    return bump;
  }

  return cpToWinPct(score.cp ?? 0);
}

/**
 * Returns the win chance (0..100) for a given side from a WHITE-normalized score.
 * For checkmate already on the board, pass `checkmateWinner` ('w' | 'b') so mate === 0 resolves cleanly to 100/0.
 */
export function getSideWinPct(
  whiteNormalized: EvalScore,
  side: Side,
  checkmateWinner?: Side | null
): number {
  if (checkmateWinner) {
    return checkmateWinner === side ? 100 : 0;
  }
  const whitePct = scoreToWinPct(whiteNormalized);
  return side === 'w' ? whitePct : 100 - whitePct;
}

/**
 * Negates an EvalScore to flip perspective (side-to-move <-> White).
 */
export function negateScore(score: EvalScore): EvalScore {
  if (typeof score.mate === 'number') {
    return { mate: score.mate === 0 ? 0 : -score.mate };
  }
  return { cp: -(score.cp ?? 0) };
}

/**
 * Normalizes a Stockfish side-to-move score into White's perspective.
 */
export function normalizeScoreToWhite(rawScore: EvalScore, sideToMove: Side): EvalScore {
  return sideToMove === 'w' ? { ...rawScore } : negateScore(rawScore);
}

/**
 * Converts a White-normalized score to a specific side's perspective.
 */
export function scoreForSide(whiteNormalized: EvalScore, side: Side): EvalScore {
  return side === 'w' ? { ...whiteNormalized } : negateScore(whiteNormalized);
}

/**
 * Compares two EvalScores from the SAME perspective.
 * Returns > 0 if `a` is strictly better than `b`, < 0 if worse, 0 if equal.
 */
export function compareScores(a: EvalScore, b: EvalScore): number {
  const toRank = (s: EvalScore): number => {
    if (typeof s.mate === 'number') {
      if (s.mate > 0) return 100_000 - s.mate; // M1 (99999) > M2 (99998)
      if (s.mate < 0) return -100_000 - s.mate; // -M1 (-99999) < -M2 (-99998)
      return 0;
    }
    return s.cp ?? 0;
  };
  return toRank(a) - toRank(b);
}

/**
 * Returns the approximate centipawn gap between two scores (same perspective).
 * Large finite values are used when one side has a forced mate.
 */
export function scoreGapCp(better: EvalScore, worse: EvalScore): number {
  const toPseudoCp = (s: EvalScore): number => {
    if (typeof s.mate === 'number') {
      if (s.mate > 0) return 2000 - Math.min(500, s.mate * 10);
      if (s.mate < 0) return -2000 + Math.min(500, Math.abs(s.mate) * 10);
      return 0;
    }
    return s.cp ?? 0;
  };
  return toPseudoCp(better) - toPseudoCp(worse);
}

/**
 * Formats a White-normalized score for UI display (e.g., "+1.4", "-0.3", "M2", "-M1").
 */
export function formatEval(whiteNormalized: EvalScore, checkmateWinner?: Side | null): string {
  if (checkmateWinner) {
    return checkmateWinner === 'w' ? '1–0' : '0–1';
  }
  if (typeof whiteNormalized.mate === 'number') {
    if (whiteNormalized.mate === 0) return '#';
    const prefix = whiteNormalized.mate > 0 ? 'M' : '-M';
    return `${prefix}${Math.abs(whiteNormalized.mate)}`;
  }
  const pawns = (whiteNormalized.cp ?? 0) / 100;
  const rounded = Math.abs(pawns) < 0.05 ? 0 : pawns;
  if (rounded === 0) return '0.0';
  return rounded > 0 ? `+${rounded.toFixed(1)}` : rounded.toFixed(1);
}

/**
 * Computes average move accuracy % from per-move win-chance deltas (0..100).
 * Uses a smooth retention curve calibrated so:
 * - 0% win drop -> 100% accuracy
 * - 2% win drop -> ~91% accuracy
 * - 5% win drop -> ~80% accuracy
 * - 10% win drop -> ~64% accuracy
 * - 20% win drop -> ~40% accuracy
 */
export function moveAccuracyFromDelta(deltaWinPct: number): number {
  const d = Math.max(0, deltaWinPct);
  const raw = 103.1668 * Math.exp(-0.04354 * d) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}
