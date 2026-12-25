import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import type { DrawReason, EvalScore, MoveGrade, PVLine, Side, TacticalMotif } from '../types';
import { GRADE_THRESHOLDS } from '../analysis/grading';
import { scoreForSide } from '../analysis/winChance';
import {
  computeMoveSEE,
  getAttackers,
  isPieceEnPriseAfterMove,
  oppositeColor,
  pieceName,
  pieceValue,
} from './see';

export interface MotifContext {
  ply: number;
  moveNumber: number;
  side: Side;
  san: string;
  uci: string;
  from: string;
  to: string;
  piece: string;
  captured?: string;
  promotion?: string;
  fenBefore: string;
  fenAfter: string;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate?: boolean;
  isDraw?: boolean;
  drawReason?: DrawReason;
  evalBeforeWhite: EvalScore;
  evalAfterWhite: EvalScore;
  winPctBefore: number;
  winPctAfter: number;
  deltaWinPct: number;
  grade: MoveGrade;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  pvBefore: PVLine[];
  pvAfter: PVLine[];
  openingName?: string;
  /** How many times this same piece type/origin lineage moved before in this opening */
  movedSamePieceBefore?: boolean;
}

const FILES = 'abcdefgh';
const RANKS = '12345678';

function sqToCoords(sq: string): [number, number] {
  return [FILES.indexOf(sq[0]), RANKS.indexOf(sq[1])];
}

function coordsToSq(f: number, r: number): Square | null {
  if (f < 0 || f > 7 || r < 0 || r > 7) return null;
  return `${FILES[f]}${RANKS[r]}` as Square;
}

const ORTHO_DIRS: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DIAG_DIRS: Array<[number, number]> = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const ALL_DIRS = [...ORTHO_DIRS, ...DIAG_DIRS];

function sliderDirs(piece: PieceSymbol): Array<[number, number]> {
  if (piece === 'r') return ORTHO_DIRS;
  if (piece === 'b') return DIAG_DIRS;
  if (piece === 'q') return ALL_DIRS;
  return [];
}

function sideLabel(s: Side): string {
  return s === 'w' ? 'White' : 'Black';
}

function findKingSquare(chess: Chess, color: Color): Square | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (cell && cell.type === 'k' && cell.color === color) {
        return cell.square;
      }
    }
  }
  return null;
}

function uciToSan(fen: string, uci: string | null | undefined): string | null {
  if (!uci || uci.length < 4) return null;
  try {
    const c = new Chess(fen);
    const m = c.move({
      from: uci.slice(0, 2) as Square,
      to: uci.slice(2, 4) as Square,
      promotion: uci.length >= 5 ? (uci[4] as PieceSymbol) : undefined,
    });
    return m ? m.san : null;
  } catch {
    return null;
  }
}

/**
 * Checks whether `from` attacks `target` on `chess` (using chess.js `attackers`).
 */
function getAttackedEnemySquares(chess: Chess, attackerSq: string, attackerColor: Color): Square[] {
  const opp = oppositeColor(attackerColor);
  const result: Square[] = [];
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (cell && cell.color === opp) {
        const attackers = getAttackers(chess, cell.square, attackerColor);
        if (attackers.includes(attackerSq as Square)) {
          result.push(cell.square);
        }
      }
    }
  }
  return result;
}

/**
 * 1. Mate Threats:
 * - Missed Mate in 1
 * - Allowed Mate in 1
 * - Back-Rank Mate Threat (mate -1..-3 on rank 1/8 with king trapped behind own pawns)
 */
export function detectMateThreat(ctx: MotifContext): TacticalMotif | null {
  const beforeMover = scoreForSide(ctx.evalBeforeWhite, ctx.side);
  const afterMover = scoreForSide(ctx.evalAfterWhite, ctx.side);
  const bestSan = ctx.bestMoveSan ?? uciToSan(ctx.fenBefore, ctx.bestMoveUci);

  // Missed Mate in 1: exact legal mate-in-1 existed before and wasn't played
  const foundMateMove = findLegalMateIn1(ctx.fenBefore);
  if (!ctx.isCheckmate && (beforeMover.mate === 1 || foundMateMove !== null)) {
    const mateSan = foundMateMove?.san ?? bestSan ?? 'the mating move';
    return {
      type: 'missed_mate_in_1',
      params: {
        playedMove: ctx.san,
        bestMove: mateSan,
        mateMove: mateSan,
        side: sideLabel(ctx.side),
        opponentSide: sideLabel(oppositeColor(ctx.side)),
      },
      focusSquares: foundMateMove ? [foundMateMove.from, foundMateMove.to] : undefined,
    };
  }

  // Allowed Mate in 1: opponent can checkmate on the very next move
  if (!ctx.isCheckmate) {
    const oppMateIn1 = findLegalMateIn1(ctx.fenAfter);
    const backRankCheck = isBackRankMateThreat(ctx.fenAfter, ctx.side, afterMover, oppMateIn1);

    if (backRankCheck && (afterMover.mate === -1 || oppMateIn1 !== null)) {
      return {
        type: 'back_rank_threat',
        params: {
          playedMove: ctx.san,
          mateMove: oppMateIn1?.san ?? uciToSan(ctx.fenAfter, ctx.pvAfter[0]?.uciMoves[0]) ?? 'checkmate',
          side: sideLabel(ctx.side),
          opponentSide: sideLabel(oppositeColor(ctx.side)),
        },
        threatArrow: oppMateIn1 ? { from: oppMateIn1.from, to: oppMateIn1.to } : undefined,
      };
    }

    if (afterMover.mate === -1 || oppMateIn1 !== null) {
      return {
        type: 'allowed_mate_in_1',
        params: {
          playedMove: ctx.san,
          mateMove: oppMateIn1?.san ?? uciToSan(ctx.fenAfter, ctx.pvAfter[0]?.uciMoves[0]) ?? 'checkmate',
          side: sideLabel(ctx.side),
          opponentSide: sideLabel(oppositeColor(ctx.side)),
        },
        threatArrow: oppMateIn1 ? { from: oppMateIn1.from, to: oppMateIn1.to } : undefined,
      };
    }

    // Back-rank mate threat in 2 or 3
    if (backRankCheck && typeof afterMover.mate === 'number' && afterMover.mate >= -3 && afterMover.mate < 0) {
      const threatUci = ctx.pvAfter[0]?.uciMoves[0];
      return {
        type: 'back_rank_threat',
        params: {
          playedMove: ctx.san,
          mateMove: uciToSan(ctx.fenAfter, threatUci) ?? 'a back-rank mate',
          side: sideLabel(ctx.side),
          opponentSide: sideLabel(oppositeColor(ctx.side)),
        },
        threatArrow:
          threatUci && threatUci.length >= 4
            ? { from: threatUci.slice(0, 2), to: threatUci.slice(2, 4) }
            : undefined,
      };
    }
  }

  return null;
}

function findLegalMateIn1(fen: string): { from: string; to: string; san: string } | null {
  try {
    const c = new Chess(fen);
    const moves = c.moves({ verbose: true });
    for (const m of moves) {
      c.move(m);
      const mate = c.isCheckmate();
      c.undo();
      if (mate) {
        return { from: m.from, to: m.to, san: m.san };
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Checks if `defendingColor`'s king is trapped on its back rank (rank 1 for White, rank 8 for Black)
 * behind at least 2 friendly pawns directly in front of it, with a back-rank rook/queen mate looming.
 */
function isBackRankMateThreat(
  fenAfter: string,
  defendingColor: Color,
  afterForDefender: EvalScore,
  oppMateIn1: { from: string; to: string; san: string } | null
): boolean {
  const chess = new Chess(fenAfter);
  const kingSq = findKingSquare(chess, defendingColor);
  if (!kingSq) return false;

  const backRank = defendingColor === 'w' ? '1' : '8';
  const escapeRank = defendingColor === 'w' ? '2' : '7';
  if (kingSq[1] !== backRank) return false;

  const kingFileIdx = FILES.indexOf(kingSq[0]);
  let blockingPawns = 0;
  for (let df = -1; df <= 1; df++) {
    const f = kingFileIdx + df;
    if (f < 0 || f > 7) continue;
    const sq = `${FILES[f]}${escapeRank}` as Square;
    const p = chess.get(sq);
    if (p && p.color === defendingColor && p.type === 'p') {
      blockingPawns++;
    }
  }
  if (blockingPawns < 2) return false;

  if (oppMateIn1) {
    const mover = chess.get(oppMateIn1.from as Square);
    const deliversOnBackRank = oppMateIn1.to[1] === backRank;
    return Boolean(deliversOnBackRank && mover && (mover.type === 'r' || mover.type === 'q'));
  }

  return (
    typeof afterForDefender.mate === 'number' &&
    afterForDefender.mate >= -3 &&
    afterForDefender.mate < 0 &&
    blockingPawns >= 2
  );
}

/**
 * 2a. Discovered Attack / Discovered Check:
 * Moving piece vacates a ray from a friendly slider (B/R/Q) to the enemy king or an undefended / higher-value enemy piece.
 */
export function detectDiscoveredAttack(fenBefore: string, fenAfter: string, from: string, to: string, side: Side, san: string): TacticalMotif | null {
  const before = new Chess(fenBefore);
  const after = new Chess(fenAfter);
  const opp = oppositeColor(side);
  const [fromF, fromR] = sqToCoords(from);

  // Check all 8 rays passing through `from`
  for (const [df, dr] of ALL_DIRS) {
    // Look backward along (-df, -dr) for a friendly slider that can slide along (df, dr)
    let sliderSq: Square | null = null;
    let sliderType: PieceSymbol | null = null;
    for (let step = 1; step < 8; step++) {
      const sq = coordsToSq(fromF - df * step, fromR - dr * step);
      if (!sq) break;
      const p = before.get(sq);
      if (p) {
        if (p.color === side && (p.type === 'r' || p.type === 'b' || p.type === 'q')) {
          const validDir = sliderDirs(p.type).some(([d1, d2]) => d1 === df && d2 === dr);
          if (validDir) {
            sliderSq = sq;
            sliderType = p.type;
          }
        }
        break;
      }
    }
    if (!sliderSq || !sliderType) continue;

    // Make sure the moved piece didn't stay on the same ray blocking it
    const [toF, toR] = sqToCoords(to);
    const sameForwardRay = (() => {
      const dxf = toF - fromF;
      const dyr = toR - fromR;
      if (df !== 0 && dxf * df <= 0) return false;
      if (df === 0 && dxf !== 0) return false;
      if (dr !== 0 && dyr * dr <= 0) return false;
      if (dr === 0 && dyr !== 0) return false;
      if (df !== 0 && dr !== 0) return Math.abs(dxf) === Math.abs(dyr);
      return true;
    })();
    if (sameForwardRay) continue;

    // Look forward along (df, dr) from `from` in `after` for an enemy king or high-value/undefended target
    for (let step = 1; step < 8; step++) {
      const targetSq = coordsToSq(fromF + df * step, fromR + dr * step);
      if (!targetSq) break;
      const target = after.get(targetSq);
      if (target) {
        if (target.color === opp) {
          const isKing = target.type === 'k';
          const targetUndefended = getAttackers(after, targetSq, opp).length === 0;
          const higherValue = pieceValue(target.type) > pieceValue(sliderType);
          const worthyTarget =
            isKing ||
            (target.type !== 'p' && (targetUndefended || higherValue || pieceValue(target.type) >= 500));
          if (worthyTarget) {
            const movedPiece = before.get(from as Square);
            return {
              type: 'discovered_attack',
              params: {
                playedMove: san,
                piece: pieceName(movedPiece?.type),
                pieceSquare: to,
                sliderPiece: pieceName(sliderType),
                sliderSquare: sliderSq,
                targetPiece: pieceName(target.type),
                targetSquare: targetSq,
              },
              focusSquares: [sliderSq, targetSq, to],
            };
          }
        }
        break;
      }
    }
  }
  return null;
}

/**
 * 2b. Fork:
 * The moved piece attacks >= 2 enemy targets (king, undefended piece, or higher-value piece).
 */
export function detectFork(fenAfter: string, to: string, side: Side, san: string): TacticalMotif | null {
  const after = new Chess(fenAfter);
  const mover = after.get(to as Square);
  if (!mover || mover.color !== side) return null;
  const opp = oppositeColor(side);

  // Skip simple queenside/kingside pawn/king nudges unless genuine fork
  const attackedSquares = getAttackedEnemySquares(after, to, side);
  const candidates: Array<{ sq: Square; piece: PieceSymbol; value: number; isKing: boolean }> = [];

  for (const sq of attackedSquares) {
    const target = after.get(sq);
    if (!target || target.color !== opp) continue;
    const isKing = target.type === 'k';
    const targetDefended = getAttackers(after, sq, opp).length > 0;
    const higherValue = pieceValue(target.type) > pieceValue(mover.type);
    const nonPawnUndefended = target.type !== 'p' && !targetDefended;

    if (isKing || higherValue || nonPawnUndefended) {
      candidates.push({
        sq,
        piece: target.type,
        value: pieceValue(target.type),
        isKing,
      });
    }
  }

  if (candidates.length >= 2) {
    // Also verify mover itself isn't simply lost for free on `to` unless it forks the king!
    const checksKing = candidates.some((c) => c.isKing);
    if (!checksKing) {
      const hangingInfo = isPieceEnPriseAfterMove(fenAfter, to);
      if (hangingInfo.hanging && hangingInfo.bestGainCp >= pieceValue(mover.type)) {
        return null;
      }
    }
    candidates.sort((a, b) => b.value - a.value);
    const first = candidates[0];
    const second = candidates[1];
    return {
      type: 'fork',
      params: {
        playedMove: san,
        piece: pieceName(mover.type),
        pieceSquare: to,
        targetPiece: pieceName(first.piece),
        targetSquare: first.sq,
        secondTargetPiece: pieceName(second.piece),
        secondTargetSquare: second.sq,
      },
      focusSquares: [to, first.sq, second.sq],
    };
  }

  return null;
}

/**
 * 2c. Pin & 2d. Skewer (ray scan from the moved slider piece).
 */
export function detectPinOrSkewer(
  fenAfter: string,
  to: string,
  side: Side,
  san: string,
  mode: 'pin' | 'skewer'
): TacticalMotif | null {
  const after = new Chess(fenAfter);
  const mover = after.get(to as Square);
  if (!mover || mover.color !== side) return null;
  if (mover.type !== 'b' && mover.type !== 'r' && mover.type !== 'q') return null;

  const opp = oppositeColor(side);
  const [f0, r0] = sqToCoords(to);
  const dirs = sliderDirs(mover.type);

  for (const [df, dr] of dirs) {
    let first: { sq: Square; piece: PieceSymbol } | null = null;
    let second: { sq: Square; piece: PieceSymbol } | null = null;

    for (let step = 1; step < 8; step++) {
      const sq = coordsToSq(f0 + df * step, r0 + dr * step);
      if (!sq) break;
      const cell = after.get(sq);
      if (!cell) continue;
      if (cell.color !== opp) break; // blocked by own piece
      if (!first) {
        first = { sq, piece: cell.type };
      } else {
        second = { sq, piece: cell.type };
        break;
      }
    }

    if (!first || !second) continue;

    if (mode === 'pin') {
      // Pin: front piece is less valuable than back piece (or back piece is king), and front is non-pawn or pinned to king
      const backIsKing = second.piece === 'k';
      const backMoreValuable = pieceValue(second.piece) > pieceValue(first.piece);
      if ((backIsKing || backMoreValuable) && first.piece !== 'k') {
        if (first.piece === 'p' && !backIsKing) continue;
        // Verify mover isn't trivially capturable for free on `to` unless it's protected or back is king
        const hangingInfo = isPieceEnPriseAfterMove(fenAfter, to);
        if (hangingInfo.hanging && hangingInfo.bestGainCp >= pieceValue(mover.type) - 50) continue;

        return {
          type: 'pin',
          params: {
            playedMove: san,
            piece: pieceName(mover.type),
            pieceSquare: to,
            pinnedPiece: pieceName(first.piece),
            pinnedSquare: first.sq,
            behindPiece: pieceName(second.piece),
            behindSquare: second.sq,
          },
          focusSquares: [to, first.sq, second.sq],
        };
      }
    } else {
      // Skewer: front piece is KING or strictly MORE valuable than back piece (and back is valuable non-pawn)
      const frontIsKing = first.piece === 'k';
      const frontMoreValuable = pieceValue(first.piece) > pieceValue(second.piece);
      const backIsWorthy =
        second.piece !== 'p' &&
        (frontIsKing || pieceValue(second.piece) >= 320);

      if ((frontIsKing || frontMoreValuable) && backIsWorthy) {
        const hangingInfo = isPieceEnPriseAfterMove(fenAfter, to);
        if (hangingInfo.hanging && hangingInfo.bestGainCp >= pieceValue(mover.type) - 50) continue;

        return {
          type: 'skewer',
          params: {
            playedMove: san,
            piece: pieceName(mover.type),
            pieceSquare: to,
            targetPiece: pieceName(first.piece),
            targetSquare: first.sq,
            behindPiece: pieceName(second.piece),
            behindSquare: second.sq,
          },
          focusSquares: [to, first.sq, second.sq],
        };
      }
    }
  }

  return null;
}

/**
 * 2e. Removing the Defender:
 * Capture eliminates the sole defender of an enemy piece that is then attacked and captured on the next ply in PV[0].
 */
export function detectRemovingDefender(ctx: MotifContext): TacticalMotif | null {
  if (!ctx.captured) return null;
  const pv0 = ctx.pvBefore[0];
  if (!pv0 || pv0.uciMoves.length < 3) return null;
  if (pv0.uciMoves[0] !== ctx.uci) return null;

  const before = new Chess(ctx.fenBefore);
  const after = new Chess(ctx.fenAfter);
  const opp = oppositeColor(ctx.side);

  // Follow PV[0]: move 0 = our capture (defender removal), move 1 = opp reply, move 2 = our follow-up capture
  const followUpUci = pv0.uciMoves[2];
  if (!followUpUci || followUpUci.length < 4) return null;
  const followUpTargetSq = followUpUci.slice(2, 4) as Square;
  const targetBefore = before.get(followUpTargetSq);
  if (!targetBefore || targetBefore.color !== opp || targetBefore.type === 'p') return null;

  // Check if `ctx.to` (captured piece) was defending `followUpTargetSq` before, and now it has 0 defenders!
  const defendersBefore = getAttackers(before, followUpTargetSq, opp);
  const defendersAfter = getAttackers(after, followUpTargetSq, opp);
  const wasDefender = defendersBefore.includes(ctx.to as Square);

  if (wasDefender && defendersAfter.length === 0) {
    return {
      type: 'removing_defender',
      params: {
        playedMove: ctx.san,
        defenderPiece: pieceName(ctx.captured),
        defenderSquare: ctx.to,
        targetPiece: pieceName(targetBefore.type),
        targetSquare: followUpTargetSq,
      },
      focusSquares: [ctx.to, followUpTargetSq],
    };
  }
  return null;
}

/**
 * 3a. Hanging Piece:
 * Win drop >= 15-20% (or significant blunder/mistake), and opponent reply captures a piece with positive SEE.
 */
export function detectHangingPiece(ctx: MotifContext): TacticalMotif | null {
  if (ctx.deltaWinPct < 10 && ctx.grade !== 'blunder' && ctx.grade !== 'mistake') return null;

  const after = new Chess(ctx.fenAfter);
  const oppReplyUci = ctx.pvAfter[0]?.uciMoves[0];
  if (oppReplyUci && oppReplyUci.length >= 4) {
    const rFrom = oppReplyUci.slice(0, 2) as Square;
    const rTo = oppReplyUci.slice(2, 4) as Square;
    const rPromo = oppReplyUci.length >= 5 ? oppReplyUci[4] : undefined;
    const victim = after.get(rTo);
    if (victim && victim.color === ctx.side) {
      const see = computeMoveSEE(ctx.fenAfter, rFrom, rTo, rPromo);
      if (see >= 90) {
        const replySan = uciToSan(ctx.fenAfter, oppReplyUci) ?? oppReplyUci;
        return {
          type: 'hanging_piece',
          params: {
            playedMove: ctx.san,
            piece: pieceName(victim.type),
            pieceSquare: rTo,
            opponentReply: replySan,
            side: sideLabel(ctx.side),
            opponentSide: sideLabel(oppositeColor(ctx.side)),
          },
          focusSquares: [rTo],
          threatArrow: { from: rFrom, to: rTo },
        };
      }
    }
  }

  // Fallback check: did the moved piece itself land en prise?
  const movedCheck = isPieceEnPriseAfterMove(ctx.fenAfter, ctx.to);
  if (movedCheck.hanging && movedCheck.bestCaptureUci && ctx.deltaWinPct >= 10) {
    const victim = after.get(ctx.to as Square);
    const replySan = uciToSan(ctx.fenAfter, movedCheck.bestCaptureUci) ?? movedCheck.bestCaptureUci;
    return {
      type: 'hanging_piece',
      params: {
        playedMove: ctx.san,
        piece: pieceName(victim?.type ?? ctx.piece),
        pieceSquare: ctx.to,
        opponentReply: replySan,
        side: sideLabel(ctx.side),
        opponentSide: sideLabel(oppositeColor(ctx.side)),
      },
      focusSquares: [ctx.to],
      threatArrow: {
        from: movedCheck.bestCaptureUci.slice(0, 2),
        to: movedCheck.bestCaptureUci.slice(2, 4),
      },
    };
  }

  return null;
}

/**
 * 3b. Missed Capture:
 * Best move was a positive-SEE capture (>= 1 pawn) and the played move dropped >= inaccuracy threshold (10% win chance) or was Miss/Mistake/Blunder.
 */
export function detectMissedCapture(ctx: MotifContext): TacticalMotif | null {
  if (!ctx.bestMoveUci || ctx.uci === ctx.bestMoveUci) return null;
  if (
    ctx.deltaWinPct < GRADE_THRESHOLDS.inaccuracy &&
    ctx.grade !== 'miss' &&
    ctx.grade !== 'mistake' &&
    ctx.grade !== 'blunder'
  ) {
    return null;
  }

  const before = new Chess(ctx.fenBefore);
  const bFrom = ctx.bestMoveUci.slice(0, 2) as Square;
  const bTo = ctx.bestMoveUci.slice(2, 4) as Square;
  const bPromo = ctx.bestMoveUci.length >= 5 ? ctx.bestMoveUci[4] : undefined;
  const target = before.get(bTo);
  if (!target || target.color === ctx.side) return null;

  const see = computeMoveSEE(ctx.fenBefore, bFrom, bTo, bPromo);
  if (see >= 100) {
    const bestSan = ctx.bestMoveSan ?? uciToSan(ctx.fenBefore, ctx.bestMoveUci) ?? ctx.bestMoveUci;
    return {
      type: 'missed_capture',
      params: {
        playedMove: ctx.san,
        bestMove: bestSan,
        targetPiece: pieceName(target.type),
        targetSquare: bTo,
      },
      focusSquares: [bFrom, bTo],
    };
  }

  return null;
}

/**
 * 4b. Passed Pawn Push:
 * Pawn moves and has no enemy pawns ahead on same or adjacent files, with non-losing eval.
 */
export function detectPassedPawnPush(fenAfter: string, to: string, side: Side, piece: string, evalAfterWhite: EvalScore, san: string): TacticalMotif | null {
  if (piece !== 'p') return null;
  const after = new Chess(fenAfter);
  const opp = oppositeColor(side);
  const [tf, tr] = sqToCoords(to);

  // Only highlight passed pawns that have crossed or reached the 4th/5th rank (pushing forward matters!)
  if (side === 'w' && tr < 3) return null;
  if (side === 'b' && tr > 4) return null;

  const board = after.board();
  for (let f = Math.max(0, tf - 1); f <= Math.min(7, tf + 1); f++) {
    const startR = side === 'w' ? tr + 1 : 0;
    const endR = side === 'w' ? 7 : tr - 1;
    for (let r = startR; r <= endR; r++) {
      const sq = coordsToSq(f, r);
      if (!sq) continue;
      // board row index is 7 - rankIndex
      const cell = board[7 - r][f];
      if (cell && cell.color === opp && cell.type === 'p') {
        return null;
      }
    }
  }

  const afterMover = scoreForSide(evalAfterWhite, side);
  const isStrong =
    (typeof afterMover.mate === 'number' && afterMover.mate > 0) ||
    (afterMover.cp ?? -9999) >= 50;
  if (!isStrong) return null;

  return {
    type: 'passed_pawn_push',
    params: {
      playedMove: san,
      pawnSquare: to,
    },
    focusSquares: [to],
  };
}

/**
 * 4c. Early Castling Reminder:
 * Moves 6–12, castling is legal, best move is O-O or O-O-O, and player didn't castle.
 */
export function detectEarlyCastlingReminder(ctx: MotifContext): TacticalMotif | null {
  if (ctx.moveNumber < 5 || ctx.moveNumber > 14) return null;
  if (ctx.san === 'O-O' || ctx.san === 'O-O-O') return null;

  const bestSan = ctx.bestMoveSan ?? uciToSan(ctx.fenBefore, ctx.bestMoveUci);
  if (bestSan !== 'O-O' && bestSan !== 'O-O-O') return null;

  // Verify castling was actually legal
  const before = new Chess(ctx.fenBefore);
  const canCastle = before.moves().includes(bestSan);
  if (!canCastle) return null;

  return {
    type: 'early_castling',
    params: {
      playedMove: ctx.san,
      bestMove: bestSan,
    },
  };
}

/**
 * 4d. Repeated Piece in Opening:
 * Move <= 10, piece moved before, and >= 2 minor pieces still on home squares.
 */
export function detectRepeatedOpeningPiece(ctx: MotifContext): TacticalMotif | null {
  if (ctx.moveNumber > 10 || !ctx.movedSamePieceBefore) return null;
  if (ctx.piece === 'p' || ctx.piece === 'k') return null;
  if (ctx.grade === 'brilliant' || ctx.grade === 'great' || ctx.grade === 'best' || ctx.grade === 'book') {
    return null;
  }
  if (ctx.captured) return null;

  const before = new Chess(ctx.fenBefore);
  const homeRank = ctx.side === 'w' ? '1' : '8';
  const minorHomeSquares: Square[] = [`b${homeRank}`, `c${homeRank}`, `f${homeRank}`, `g${homeRank}`] as Square[];
  let undeveloped = 0;
  for (const sq of minorHomeSquares) {
    const p = before.get(sq);
    if (p && p.color === ctx.side && (p.type === 'n' || p.type === 'b')) {
      undeveloped++;
    }
  }
  if (undeveloped < 2) return null;

  const bestSan = ctx.bestMoveSan ?? uciToSan(ctx.fenBefore, ctx.bestMoveUci) ?? 'a developing move';
  return {
    type: 'repeated_opening_piece',
    params: {
      playedMove: ctx.san,
      piece: pieceName(ctx.piece),
      bestMove: bestSan,
    },
  };
}

/**
 * Runs ALL tactical and positional motif detectors in the exact DoubleCheckSpec priority order
 * and returns the first match.
 */
export function detectTopMotif(ctx: MotifContext): TacticalMotif {
  const bestSan = ctx.bestMoveSan ?? uciToSan(ctx.fenBefore, ctx.bestMoveUci) ?? undefined;
  const side = sideLabel(ctx.side);
  const opponentSide = sideLabel(oppositeColor(ctx.side));

  // PRIORITY 0: Game-ending moves (Checkmate, Stalemate, Draws) verified from flags or fenAfter
  let fenCheckmate = ctx.isCheckmate;
  let fenStalemate = Boolean(ctx.isStalemate);
  let fenDrawReason: DrawReason | undefined = ctx.drawReason;
  if (!fenCheckmate && (!fenStalemate || !fenDrawReason)) {
    try {
      const afterBoard = new Chess(ctx.fenAfter);
      if (afterBoard.isCheckmate()) {
        fenCheckmate = true;
      } else if (afterBoard.isStalemate()) {
        fenStalemate = true;
        fenDrawReason = 'stalemate';
      } else if (!fenDrawReason && afterBoard.isInsufficientMaterial()) {
        fenDrawReason = 'insufficient_material';
      } else if (!fenDrawReason && afterBoard.isDrawByFiftyMoves()) {
        fenDrawReason = 'fifty_move';
      } else if (ctx.isDraw && !fenDrawReason) {
        fenDrawReason = 'draw';
      }
    } catch {
      if (ctx.isDraw && !fenDrawReason) {
        fenDrawReason = 'draw';
      }
    }
  }

  if (fenCheckmate) {
    return {
      type: 'checkmate',
      params: {
        playedMove: ctx.san,
        side,
        opponentSide,
      },
      focusSquares: [ctx.from, ctx.to],
    };
  }

  if (fenStalemate || fenDrawReason === 'stalemate') {
    return {
      type: 'stalemate',
      params: {
        playedMove: ctx.san,
        bestMove: bestSan && bestSan !== ctx.san ? bestSan : undefined,
        side,
        opponentSide,
      },
      focusSquares: [ctx.from, ctx.to],
    };
  }

  if (fenDrawReason === 'threefold_repetition' || fenDrawReason === 'insufficient_material' || fenDrawReason === 'fifty_move' || fenDrawReason === 'draw' || ctx.isDraw) {
    const motifType =
      fenDrawReason === 'threefold_repetition'
        ? 'draw_repetition'
        : fenDrawReason === 'insufficient_material'
          ? 'draw_insufficient'
          : fenDrawReason === 'fifty_move'
            ? 'draw_fifty_move'
            : 'draw';
    return {
      type: motifType,
      params: {
        playedMove: ctx.san,
        bestMove: bestSan && bestSan !== ctx.san ? bestSan : undefined,
        side,
        opponentSide,
      },
      focusSquares: [ctx.from, ctx.to],
    };
  }

  // Book moves always return book motif
  if (ctx.grade === 'book') {
    return {
      type: 'book',
      params: {
        playedMove: ctx.san,
        openingName: ctx.openingName ?? 'Opening theory',
      },
    };
  }

  // PRIORITY 1: Mate Threats (Missed Mate in 1 → Allowed Mate in 1 → Back-Rank Mate Threat)
  const mateMotif = detectMateThreat(ctx);
  if (mateMotif) return mateMotif;

  // PRIORITY 2: Tactical Motifs
  if (ctx.grade === 'brilliant') {
    return {
      type: 'brilliant_sacrifice',
      params: {
        playedMove: ctx.san,
        piece: pieceName(ctx.piece),
        pieceSquare: ctx.to,
      },
      focusSquares: [ctx.from, ctx.to],
    };
  }

  // For positive/neutral moves (and inaccuracies so we can reframe honestly), check tactical motifs
  if (ctx.grade !== 'blunder' && ctx.grade !== 'mistake') {
    const withBest = (motif: TacticalMotif): TacticalMotif => ({
      ...motif,
      params: {
        ...motif.params,
        bestMove: motif.params.bestMove ?? bestSan,
        side: motif.params.side ?? side,
        opponentSide: motif.params.opponentSide ?? opponentSide,
      },
    });

    const discovered = detectDiscoveredAttack(
      ctx.fenBefore,
      ctx.fenAfter,
      ctx.from,
      ctx.to,
      ctx.side,
      ctx.san
    );
    if (discovered) return withBest(discovered);

    const fork = detectFork(ctx.fenAfter, ctx.to, ctx.side, ctx.san);
    if (fork) return withBest(fork);

    const pin = detectPinOrSkewer(ctx.fenAfter, ctx.to, ctx.side, ctx.san, 'pin');
    if (pin) return withBest(pin);

    const skewer = detectPinOrSkewer(ctx.fenAfter, ctx.to, ctx.side, ctx.san, 'skewer');
    if (skewer) return withBest(skewer);

    const removing = detectRemovingDefender(ctx);
    if (removing) return withBest(removing);
  }

  // PRIORITY 3: Material Swings (Hanging Piece → Missed Capture)
  const hanging = detectHangingPiece(ctx);
  if (hanging) return hanging;

  const missedCap = detectMissedCapture(ctx);
  if (missedCap) return missedCap;

  // PRIORITY 4: Move quality / Positional habits
  if (ctx.grade === 'great') {
    return {
      type: 'great_only_move',
      params: {
        playedMove: ctx.san,
        bestMove: bestSan ?? ctx.san,
      },
      focusSquares: [ctx.from, ctx.to],
    };
  }

  const passedPawn = detectPassedPawnPush(
    ctx.fenAfter,
    ctx.to,
    ctx.side,
    ctx.piece,
    ctx.evalAfterWhite,
    ctx.san
  );
  if (passedPawn && ctx.grade !== 'inaccuracy' && ctx.grade !== 'mistake' && ctx.grade !== 'blunder') {
    return passedPawn;
  }

  const castling = detectEarlyCastlingReminder(ctx);
  if (castling && (ctx.grade === 'inaccuracy' || ctx.grade === 'mistake' || ctx.grade === 'good' || ctx.grade === 'miss')) {
    return castling;
  }

  const repeated = detectRepeatedOpeningPiece(ctx);
  if (repeated) return repeated;

  // Everyday grades when no special tactical motif fired
  if (ctx.grade === 'best') {
    return {
      type: 'best',
      params: { playedMove: ctx.san, bestMove: bestSan ?? ctx.san },
    };
  }
  if (ctx.grade === 'good') {
    return {
      type: 'good',
      params: { playedMove: ctx.san, bestMove: bestSan ?? ctx.san },
    };
  }

  // PRIORITY 5: Honest plain-English fallback referencing played_move and best_move
  return {
    type: 'fallback',
    params: {
      playedMove: ctx.san,
      bestMove: bestSan,
      side,
      opponentSide,
    },
  };
}
