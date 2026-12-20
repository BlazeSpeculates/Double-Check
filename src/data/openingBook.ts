import { Chess } from 'chess.js';
import lichessOpeningsRaw from './lichessOpenings.json';

export interface OpeningMatch {
  eco: string;
  name: string;
}

export interface ParsedOpeningTsvRow {
  eco: string;
  name: string;
  pgn: string;
}

export interface OpeningEntry {
  name: string;
  eco?: string;
  moves: string[]; // SAN move sequence from starting position
}

/**
 * Compact fallback book kept strictly in case the Lichess CC0 database fails to load or parse.
 */
export const FALLBACK_OPENING_BOOK: OpeningEntry[] = [
  { name: 'Italian Game: Giuoco Pianissimo', eco: 'C50', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'Nf6', 'd3', 'd6'] },
  { name: 'Italian Game: Giuoco Pianissimo', eco: 'C50', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'Nc3', 'd6'] },
  { name: 'Italian Game: Giuoco Piano', eco: 'C50', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'] },
  { name: 'Italian Game: Two Knights Defense', eco: 'C55', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'] },
  { name: 'Italian Game', eco: 'C50', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] },
  { name: 'Ruy Lopez', eco: 'C60', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
  { name: "Bishop's Opening", eco: 'C23', moves: ['e4', 'e5', 'Bc4'] },
  { name: 'Sicilian Defense', eco: 'B20', moves: ['e4', 'c5'] },
  { name: 'French Defense', eco: 'C00', moves: ['e4', 'e6', 'd4', 'd5'] },
  { name: 'Caro-Kann Defense', eco: 'B10', moves: ['e4', 'c6', 'd4', 'd5'] },
  { name: "Queen's Gambit Declined", eco: 'D30', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'] },
  { name: 'London System', eco: 'D02', moves: ['d4', 'd5', 'Bf4'] },
];

/**
 * Normalizes a FEN to piece placement + active color + castling rights so transpositions
 * match identically regardless of move numbers or en passant history.
 */
export function normalizeOpeningFen(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.slice(0, 3).join(' ');
}

/**
 * Parses a Lichess CC0 opening TSV string (`eco\tname\tpgn` with header row).
 */
export function parseOpeningsTsv(tsvText: string): ParsedOpeningTsvRow[] {
  if (!tsvText || typeof tsvText !== 'string') return [];
  const lines = tsvText.split(/\r?\n/);
  const rows: ParsedOpeningTsvRow[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = line.split('\t');
    if (cols.length < 3) continue;
    const eco = cols[0].trim();
    const name = cols[1].trim();
    const pgn = cols[2].trim();
    // Skip header row
    if (i === 0 && eco.toLowerCase() === 'eco' && name.toLowerCase() === 'name') {
      continue;
    }
    if (!eco || !name || !pgn) continue;
    rows.push({ eco, name, pgn });
  }
  return rows;
}

/**
 * Builds a normalized-FEN -> OpeningMatch lookup map from parsed TSV rows.
 * Safe against any malformed move row.
 */
export function buildOpeningFenMap(rows: ParsedOpeningTsvRow[]): Map<string, OpeningMatch> {
  const map = new Map<string, OpeningMatch>();
  for (const row of rows) {
    const chess = new Chess();
    const tokens = row.pgn.replace(/\d+\.\s*/g, '').trim().split(/\s+/).filter(Boolean);
    let ok = true;
    for (const tok of tokens) {
      try {
        chess.move(tok);
      } catch {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const key = normalizeOpeningFen(chess.fen());
    if (!map.has(key)) {
      map.set(key, { eco: row.eco, name: row.name });
    }
  }
  return map;
}

const LICHESS_FEN_INDEX = lichessOpeningsRaw as unknown as Record<string, [string, string]>;

/**
 * O(1) transposition-safe lookup against the bundled 3,864-position Lichess CC0 database.
 */
export function lookupOpeningByFen(fen: string): OpeningMatch | null {
  if (!fen) return null;
  const key = normalizeOpeningFen(fen);
  const hit = LICHESS_FEN_INDEX[key];
  if (hit && hit.length === 2) {
    return { eco: hit[0], name: hit[1] };
  }
  return null;
}

/**
 * Returns the deepest matching opening (`{ eco, name }`) along a sequence of FENs
 * (index 0 = position after ply 1, etc.)—matching Lichess's "walk backward until named" rule.
 */
export function getDeepestOpeningFromFens(fensAfterPlies: string[]): OpeningMatch | null {
  for (let i = fensAfterPlies.length - 1; i >= 0; i--) {
    const hit = lookupOpeningByFen(fensAfterPlies[i]);
    if (hit) return hit;
  }
  return null;
}

/**
 * Returns the deepest matching opening (`{ eco, name }`) for a SAN move sequence from standard start.
 * Falls back cleanly to `FALLBACK_OPENING_BOOK` if the index ever misses.
 */
export function getGameOpeningMatch(allSans: string[]): OpeningMatch | null {
  if (allSans.length === 0) return null;

  const chess = new Chess();
  const limit = Math.min(allSans.length, 32);
  let deepest: OpeningMatch | null = null;

  for (let i = 0; i < limit; i++) {
    try {
      const mv = chess.move(allSans[i]);
      if (!mv) break;
    } catch {
      break;
    }
    const hit = lookupOpeningByFen(chess.fen());
    if (hit) {
      deepest = hit;
    }
  }

  if (deepest) return deepest;

  // Fallback book check
  const fallback = matchFallbackOpening(allSans.slice(0, Math.min(allSans.length, 10)));
  if (fallback) return fallback;
  return null;
}

/**
 * Convenience helper returning just the formatted opening name string.
 */
export function getGameOpeningName(allSans: string[]): string | null {
  return getGameOpeningMatch(allSans)?.name ?? null;
}

function matchFallbackOpening(sanPrefix: string[]): OpeningMatch | null {
  if (sanPrefix.length === 0) return null;
  for (const entry of FALLBACK_OPENING_BOOK) {
    if (
      entry.moves.length === sanPrefix.length &&
      entry.moves.every((mv, i) => mv === sanPrefix[i])
    ) {
      return { eco: entry.eco ?? '', name: entry.name };
    }
  }
  if (sanPrefix.length === 1) {
    if (sanPrefix[0] === 'e4') return { eco: 'B00', name: "King's Pawn Game" };
    if (sanPrefix[0] === 'd4') return { eco: 'A40', name: "Queen's Pawn Game" };
    if (sanPrefix[0] === 'c4') return { eco: 'A10', name: 'English Opening' };
  }
  return null;
}

/**
 * Computes which plies (1-indexed) belong to the contiguous opening book phase.
 * Bridges single-ply intermediate developing moves (gap <= 2 plies between exact DB hits)
 * so e.g. 4. Nc3 leading to 4... Nf6 and 5... d6 leading to 6. Bg5 both receive Book tags.
 */
export function computeBookOpeningByPly(
  fensAfterPlies: string[],
  maxOpeningPly = 16
): Map<number, OpeningMatch> {
  const result = new Map<number, OpeningMatch>();
  const exactHits: Array<{ ply: number; match: OpeningMatch }> = [];

  for (let i = 0; i < Math.min(fensAfterPlies.length, maxOpeningPly); i++) {
    const hit = lookupOpeningByFen(fensAfterPlies[i]);
    if (hit) {
      exactHits.push({ ply: i + 1, match: hit });
    }
  }

  if (exactHits.length === 0) return result;

  // Determine the end of the contiguous opening book run (allow gap <= 2 plies between known DB positions)
  let contiguousEndPly = exactHits[0].ply <= 2 ? exactHits[0].ply : 0;
  if (contiguousEndPly === 0) return result;

  let activeMatch = exactHits[0].match;
  for (let i = 1; i < exactHits.length; i++) {
    const prevPly = exactHits[i - 1].ply;
    const cur = exactHits[i];
    if (cur.ply - prevPly <= 2) {
      contiguousEndPly = cur.ply;
    } else {
      break;
    }
  }

  // Populate every ply 1..contiguousEndPly with the most recent known opening label
  let hitIdx = 0;
  for (let ply = 1; ply <= contiguousEndPly; ply++) {
    while (hitIdx < exactHits.length && exactHits[hitIdx].ply <= ply) {
      activeMatch = exactHits[hitIdx].match;
      hitIdx++;
    }
    result.set(ply, activeMatch);
  }

  return result;
}

/**
 * Matches a SAN move prefix against the Lichess CC0 opening database (retains backward compatibility).
 */
export function matchOpeningBook(sanPrefix: string[]): string | null {
  if (sanPrefix.length === 0) return null;
  const chess = new Chess();
  for (const san of sanPrefix) {
    try {
      const mv = chess.move(san);
      if (!mv) return null;
    } catch {
      return null;
    }
  }
  const hit = lookupOpeningByFen(chess.fen());
  if (hit) return hit.name;
  return matchFallbackOpening(sanPrefix)?.name ?? null;
}
