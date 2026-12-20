export interface OpeningEntry {
  name: string;
  eco?: string;
  moves: string[]; // SAN move sequence from starting position
}

/**
 * Compact Wave 1 built-in opening book (~28 classic lines).
 * Cleanly structured so Wave 2 can swap in a curated Lichess CC0 opening dataset.
 */
export const OPENING_BOOK: OpeningEntry[] = [
  // Open Games (1. e4 e5)
  {
    name: 'Italian Game: Giuoco Pianissimo',
    eco: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'Nf6', 'd3', 'd6'],
  },
  {
    name: 'Italian Game: Giuoco Pianissimo',
    eco: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'Nc3', 'd6'],
  },
  {
    name: 'Italian Game: Giuoco Piano (c3)',
    eco: 'C53',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6'],
  },
  {
    name: 'Italian Game: Giuoco Pianissimo',
    eco: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'd6', 'c3', 'Nf6'],
  },
  {
    name: 'Italian Game: Giuoco Piano',
    eco: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'Nf6', 'd3', 'd6'],
  },
  {
    name: 'Italian Game: Giuoco Piano',
    eco: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'd6', 'd3', 'Nf6'],
  },
  {
    name: 'Italian Game: Giuoco Piano',
    eco: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
  },
  {
    name: 'Italian Game: Two Knights Defense',
    eco: 'C55',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5', 'Nc3', 'd6'],
  },
  {
    name: 'Italian Game: Two Knights Defense',
    eco: 'C55',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'],
  },
  {
    name: 'Italian Game',
    eco: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
  },
  {
    name: 'Ruy Lopez: Morphy Defense',
    eco: 'C70',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6'],
  },
  {
    name: 'Ruy Lopez: Berlin Defense',
    eco: 'C65',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'],
  },
  {
    name: 'Ruy Lopez',
    eco: 'C60',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
  },
  {
    name: 'Scotch Game',
    eco: 'C45',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4'],
  },
  {
    name: 'Petrov Defense',
    eco: 'C42',
    moves: ['e4', 'e5', 'Nf3', 'Nf6'],
  },
  {
    name: 'Four Knights Game',
    eco: 'C47',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6'],
  },
  {
    name: "King's Gambit",
    eco: 'C30',
    moves: ['e4', 'e5', 'f4'],
  },
  {
    name: 'Vienna Game',
    eco: 'C25',
    moves: ['e4', 'e5', 'Nc3'],
  },
  {
    name: "Bishop's Opening",
    eco: 'C23',
    moves: ['e4', 'e5', 'Bc4'],
  },
  // Semi-Open Games
  {
    name: 'Sicilian Defense: Najdorf Variation',
    eco: 'B90',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
  },
  {
    name: 'Sicilian Defense: Dragon Variation',
    eco: 'B70',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'],
  },
  {
    name: 'Sicilian Defense: Classical',
    eco: 'B30',
    moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4'],
  },
  {
    name: 'Sicilian Defense',
    eco: 'B20',
    moves: ['e4', 'c5'],
  },
  {
    name: 'French Defense: Advance Variation',
    eco: 'C02',
    moves: ['e4', 'e6', 'd4', 'd5', 'e5'],
  },
  {
    name: 'French Defense',
    eco: 'C00',
    moves: ['e4', 'e6', 'd4', 'd5'],
  },
  {
    name: 'Caro-Kann Defense: Classical',
    eco: 'B18',
    moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4'],
  },
  {
    name: 'Caro-Kann Defense',
    eco: 'B10',
    moves: ['e4', 'c6', 'd4', 'd5'],
  },
  {
    name: 'Scandinavian Defense',
    eco: 'B01',
    moves: ['e4', 'd5', 'exd5', 'Qxd5'],
  },
  {
    name: 'Pirc Defense',
    eco: 'B07',
    moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'],
  },
  // Closed & Queen's Pawn Games
  {
    name: "Queen's Gambit Declined",
    eco: 'D30',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'],
  },
  {
    name: "Queen's Gambit Accepted",
    eco: 'D20',
    moves: ['d4', 'd5', 'c4', 'dxc4'],
  },
  {
    name: 'Slav Defense',
    eco: 'D10',
    moves: ['d4', 'd5', 'c4', 'c6'],
  },
  {
    name: 'London System',
    eco: 'D02',
    moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'],
  },
  {
    name: 'London System',
    eco: 'D02',
    moves: ['d4', 'd5', 'Bf4'],
  },
  {
    name: "King's Indian Defense",
    eco: 'E60',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7'],
  },
  {
    name: 'Nimzo-Indian Defense',
    eco: 'E20',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'],
  },
  {
    name: 'English Opening',
    eco: 'A10',
    moves: ['c4', 'e5', 'Nc3', 'Nf6'],
  },
];

/**
 * Matches the played SAN move prefix (length = ply) against the built-in opening book.
 * Returns the opening name only when `sanPrefix` matches a known book line up to its length.
 * For intermediate prefixes shorter than a variation, matches the shortest matching base line
 * (e.g., 1. e4 e5 2. Nf3 Nc6 3. Bc4 -> Italian Game, not Italian Game: Giuoco Piano).
 */
export function matchOpeningBook(sanPrefix: string[]): string | null {
  if (sanPrefix.length === 0) return null;

  // 1) Exact match to a known opening line
  for (const entry of OPENING_BOOK) {
    if (entry.moves.length === sanPrefix.length) {
      let exact = true;
      for (let i = 0; i < sanPrefix.length; i++) {
        if (sanPrefix[i] !== entry.moves[i]) {
          exact = false;
          break;
        }
      }
      if (exact) return entry.name;
    }
  }

  // 2) Only allow prefix book matching after ply 1 if the prefix is strictly inside a known line
  // and give it the label of the shortest matching line (if <= 3 moves longer) or generic opening name.
  if (sanPrefix.length === 1) {
    const m = sanPrefix[0];
    if (m === 'e4') return "King's Pawn Opening";
    if (m === 'd4') return "Queen's Pawn Opening";
    if (m === 'c4') return 'English Opening';
    return null;
  }

  let shortestMatch: OpeningEntry | null = null;
  for (const entry of OPENING_BOOK) {
    if (sanPrefix.length > entry.moves.length) continue;
    let matches = true;
    for (let i = 0; i < sanPrefix.length; i++) {
      if (sanPrefix[i] !== entry.moves[i]) {
        matches = false;
        break;
      }
    }
    if (matches) {
      if (!shortestMatch || entry.moves.length < shortestMatch.moves.length) {
        shortestMatch = entry;
      }
    }
  }

  if (!shortestMatch) return null;
  // Strip variation suffix when still inside a longer line before the defining move
  if (sanPrefix.length < shortestMatch.moves.length) {
    if (sanPrefix.length === 2 && sanPrefix[0] === 'e4' && sanPrefix[1] === 'e5') {
      return 'Open Game';
    }
    if (sanPrefix.length === 2 && sanPrefix[0] === 'd4' && sanPrefix[1] === 'd5') {
      return "Closed Game";
    }
    const base = shortestMatch.name.split(':')[0].trim();
    return base;
  }
  return shortestMatch.name;
}

/**
 * Returns the deepest exact named opening reached during the game (preferring exact matches).
 */
export function getGameOpeningName(allSans: string[]): string | null {
  let latestExact: string | null = null;
  let latestPrefix: string | null = null;
  for (let len = 1; len <= Math.min(allSans.length, 14); len++) {
    const prefix = allSans.slice(0, len);
    for (const entry of OPENING_BOOK) {
      if (entry.moves.length === len && entry.moves.every((mv, idx) => mv === prefix[idx])) {
        latestExact = entry.name;
      }
    }
    const matched = matchOpeningBook(prefix);
    if (matched) latestPrefix = matched;
  }
  return latestExact ?? latestPrefix;
}
