import { Chess } from 'chess.js';
import type { ParsedGame, ParsedPly, Side } from '../types';

export const STANDARD_START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export interface ParsePgnResult {
  ok: true;
  game: ParsedGame;
}

export interface ParsePgnError {
  ok: false;
  error: string;
}

/**
 * Cleans common PGN artifacts from Chess.com/Lichess exports (extra BOM, curly quotes, clock/eval comments handled by chess.js).
 */
function sanitizePgnInput(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
}

/**
 * Parses a PGN string safely with chess.js and builds the full ply-by-ply timeline.
 */
export function parsePgnGame(rawInput: string): ParsePgnResult | ParsePgnError {
  const cleaned = sanitizePgnInput(rawInput);
  if (!cleaned) {
    return {
      ok: false,
      error: 'Please paste a PGN game first, or try one of the two sample games below.',
    };
  }

  const parser = new Chess();
  try {
    parser.loadPgn(cleaned, { strict: false });
  } catch {
    return {
      ok: false,
      error:
        'Could not read that PGN. Make sure it contains valid chess moves (for example: 1. e4 e5 2. Nf3 Nc6) with no broken tags.',
    };
  }

  const history = parser.history({ verbose: true });
  if (history.length === 0) {
    return {
      ok: false,
      error: 'No chess moves were found in that PGN. Paste a full game with at least one move.',
    };
  }

  const rawHeaders = parser.getHeaders();
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawHeaders)) {
    if (typeof v === 'string') headers[k] = v;
  }

  const initialFen = headers.FEN || STANDARD_START_FEN;
  const replay = new Chess();
  try {
    replay.load(initialFen);
  } catch {
    return {
      ok: false,
      error: 'The starting FEN header in this PGN is invalid.',
    };
  }

  const plies: ParsedPly[] = [];
  for (let i = 0; i < history.length; i++) {
    const h = history[i];
    const fenBefore = replay.fen();
    const moveNumber = Math.floor(i / 2) + 1;
    // Account for Black starting FEN if present
    const fullMoveFromFen = Number(fenBefore.split(' ')[5] || moveNumber);
    const executed = replay.move({
      from: h.from,
      to: h.to,
      promotion: h.promotion,
    });
    if (!executed) {
      return {
        ok: false,
        error: `Illegal move detected while replaying move ${moveNumber}: ${h.san}.`,
      };
    }
    const fenAfter = replay.fen();
    const uci = `${executed.from}${executed.to}${executed.promotion ?? ''}`;
    const isCheckmate = replay.isCheckmate();
    const isStalemate = replay.isStalemate();
    const isThreefold = replay.isThreefoldRepetition();
    const isInsufficient = replay.isInsufficientMaterial();
    const isFiftyMove = replay.isDrawByFiftyMoves();
    const isDraw = replay.isDraw();
    const drawReason = isStalemate
      ? 'stalemate'
      : isThreefold
        ? 'threefold_repetition'
        : isInsufficient
          ? 'insufficient_material'
          : isFiftyMove
            ? 'fifty_move'
            : isDraw
              ? 'draw'
              : undefined;
    plies.push({
      ply: i + 1,
      moveNumber: fullMoveFromFen,
      side: executed.color as Side,
      san: executed.san,
      uci,
      from: executed.from,
      to: executed.to,
      piece: executed.piece,
      captured: executed.captured,
      promotion: executed.promotion,
      fenBefore,
      fenAfter,
      isCheck: replay.isCheck(),
      isCheckmate,
      isStalemate,
      isDraw,
      drawReason,
    });
  }

  let result = headers.Result || '*';
  const last = plies[plies.length - 1];
  if (result === '*' && last?.isCheckmate) {
    result = last.side === 'w' ? '1-0' : '0-1';
  } else if (result === '*' && last?.isDraw) {
    result = '1/2-1/2';
  }

  return {
    ok: true,
    game: {
      headers,
      initialFen,
      plies,
      result,
    },
  };
}
