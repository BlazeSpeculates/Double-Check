import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

export function pieceValue(symbol: string | undefined): number {
  if (!symbol) return 0;
  return PIECE_VALUES[symbol.toLowerCase() as PieceSymbol] ?? 0;
}

export function pieceName(symbol: string | undefined): string {
  if (!symbol) return 'piece';
  return PIECE_NAMES[symbol.toLowerCase() as PieceSymbol] ?? 'piece';
}

export function oppositeColor(color: Color): Color {
  return color === 'w' ? 'b' : 'w';
}

/**
 * Returns a list of squares occupied by `color` attacking `targetSq` using chess.js `attackers`.
 */
export function getAttackers(chess: Chess, targetSq: string, color: Color): Square[] {
  return chess.attackers(targetSq as Square, color);
}

/**
 * Picks the least-valuable attacker from a list of squares (standard SEE ordering).
 */
function pickLeastValuableAttacker(
  chess: Chess,
  squares: Square[]
): { square: Square; piece: PieceSymbol } | null {
  let best: { square: Square; piece: PieceSymbol; val: number } | null = null;
  for (const sq of squares) {
    const p = chess.get(sq);
    if (!p) continue;
    const val = PIECE_VALUES[p.type];
    if (!best || val < best.val) {
      best = { square: sq, piece: p.type, val };
    }
  }
  return best ? { square: best.square, piece: best.piece } : null;
}

/**
 * Computes Static Exchange Evaluation (SEE) in centipawns for a move (UCI `from`+`to`+optional promo)
 * played from `fen`.
 *
 * Positive value => net material gain for the moving side.
 * Negative value => net material loss / sacrifice for the moving side.
 *
 * NOTE: Simulates alternating least-valuable recaptures legally via a cloned Chess board so pins
 * and X-ray attackers are naturally respected after each piece leaves its square.
 */
export function computeMoveSEE(fen: string, from: string, to: string, promotion?: string): number {
  const sim = new Chess(fen);
  const mover = sim.get(from as Square);
  if (!mover) return 0;

  const targetBefore = sim.get(to as Square);
  const promoVal = promotion ? pieceValue(promotion) - PIECE_VALUES.p : 0;

  // Handle en passant capture value
  let initialGain = targetBefore ? PIECE_VALUES[targetBefore.type] : 0;
  if (!targetBefore && mover.type === 'p' && from[0] !== to[0]) {
    initialGain = PIECE_VALUES.p;
  }
  initialGain += promoVal;

  const firstMove = sim.move({
    from: from as Square,
    to: to as Square,
    promotion: (promotion as PieceSymbol | undefined) ?? undefined,
  });
  if (!firstMove) return 0;

  // If the first move delivered checkmate, no recapture is possible
  if (sim.isCheckmate()) return initialGain;

  const gains: number[] = [initialGain];
  let currentPieceValue = promotion ? pieceValue(promotion) : PIECE_VALUES[mover.type];

  // Simulate alternating recaptures up to a safe bound (max 16)
  for (let depth = 1; depth < 16; depth++) {
    const turn = sim.turn();
    // Only consider legal captures onto `to` (respects pins, king safety, checks!)
    const legalCaptures = sim
      .moves({ verbose: true })
      .filter((m) => m.to === to && (m.captured !== undefined || m.isEnPassant()));

    if (legalCaptures.length === 0) break;

    const cheapest = legalCaptures.reduce((best, cur) =>
      PIECE_VALUES[cur.piece] < PIECE_VALUES[best.piece] ? cur : best
    );

    const movedPiece = cheapest.piece;
    const capturePromoGain = cheapest.promotion
      ? pieceValue(cheapest.promotion) - PIECE_VALUES.p
      : 0;

    // Make the recapture
    const rec = sim.move({
      from: cheapest.from,
      to: cheapest.to,
      promotion: cheapest.promotion,
    });
    if (!rec) break;

    gains.push(currentPieceValue + capturePromoGain - gains[depth - 1]);
    currentPieceValue = cheapest.promotion
      ? pieceValue(cheapest.promotion)
      : PIECE_VALUES[movedPiece];

    // If the side capturing just ran out of legal recaptures in check, stop
    if (sim.turn() === turn || sim.isCheckmate()) break;
  }

  // Minimax backward pass: each side stops capturing if recapturing loses material
  for (let d = gains.length - 1; d >= 1; d--) {
    gains[d - 1] = -Math.max(-gains[d - 1], gains[d]);
  }
  return gains[0] === 0 ? 0 : gains[0];
}

/**
 * Checks whether a square is undefended by `color` in the given position.
 */
export function isSquareUndefended(chess: Chess, square: string, ownerColor: Color): boolean {
  const defenders = getAttackers(chess, square, ownerColor);
  return defenders.length === 0;
}

/**
 * Checks whether a move puts a piece on a square where the opponent can win material immediately
 * (i.e. static exchange on `to` after the move is strictly negative).
 */
export function isPieceEnPriseAfterMove(fenAfter: string, targetSquare: string): {
  hanging: boolean;
  bestCaptureUci: string | null;
  bestGainCp: number;
} {
  const sim = new Chess(fenAfter);
  const piece = sim.get(targetSquare as Square);
  if (!piece) return { hanging: false, bestCaptureUci: null, bestGainCp: 0 };

  const legalCaptures = sim
    .moves({ verbose: true })
    .filter((m) => m.to === targetSquare && m.captured !== undefined);

  if (legalCaptures.length === 0) {
    return { hanging: false, bestCaptureUci: null, bestGainCp: 0 };
  }

  let bestGain = -Infinity;
  let bestUci: string | null = null;
  for (const cap of legalCaptures) {
    const see = computeMoveSEE(fenAfter, cap.from, cap.to, cap.promotion);
    if (see > bestGain) {
      bestGain = see;
      bestUci = `${cap.from}${cap.to}${cap.promotion ?? ''}`;
    }
  }

  return {
    hanging: bestGain >= 90,
    bestCaptureUci: bestUci,
    bestGainCp: bestGain > -Infinity ? bestGain : 0,
  };
}

/**
 * Helper used by motif detectors to find the least valuable attacker on a square.
 */
export function getLeastValuableAttacker(
  chess: Chess,
  square: string,
  color: Color
): { square: Square; piece: PieceSymbol } | null {
  return pickLeastValuableAttacker(chess, getAttackers(chess, square, color));
}
