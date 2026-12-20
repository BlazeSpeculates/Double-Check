import type { Side } from '../types';

export interface SampleGame {
  id: string;
  title: string;
  subtitle: string;
  opening: string;
  playerSide: Side;
  tags: string[];
  pgn: string;
}

/**
 * Two fully verified PGN sample games (validated via chess.js unit tests).
 * Collectively they exercise:
 * - Opening book tags (Italian Game: Giuoco Piano & Two Knights Defense)
 * - Solid moves
 * - Hanging piece
 * - Knight / Queen fork
 * - Bishop pin
 * - Missed mate in 1 (Qxf7#)
 * - Early castling delay
 */
export const SAMPLE_GAMES: SampleGame[] = [
  {
    id: 'italian-pin-and-fork',
    title: 'Club Rapid: Pins & Forks',
    subtitle: 'White · 14 moves · Italian Game',
    opening: 'Italian Game: Giuoco Piano',
    playerSide: 'w',
    tags: ['Book', 'Pin', 'Castling Delay', 'Hanging Piece'],
    pgn: `[Event "Club Rapid — Pins & Tactics"]
[Site "Neighborhood Chess Club"]
[Date "2025.06.14"]
[White "You"]
[Black "Maya"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. Nc3 Nf6 5. d3 d6 6. Bg5 h6 7. Bh4 a6 8. Nd5 Be6 9. Nxf6+ gxf6 10. Bb3 Qd7 11. Bxf6 Rg8 12. g3 Bxb3 13. axb3 Qe6 14. Bh4`,
  },
  {
    id: 'missed-mate-and-fork',
    title: 'Coffeehouse Blitz: Missed Mate & Fork',
    subtitle: 'White · 10 moves · Mate & Fork Tactics',
    opening: 'Open Game',
    playerSide: 'w',
    tags: ['Book', 'Missed Mate', 'Fork', 'Hanging Piece'],
    pgn: `[Event "Coffeehouse Blitz — Missed Mate & Fork"]
[Site "Corner Cafe"]
[Date "2025.09.04"]
[White "You"]
[Black "Devon"]
[Result "1-0"]

1. e4 e5 2. Bc4 Nc6 3. Qh5 d6 4. Nf3 Be7 5. Ng5 g6 6. Qf3 f5 7. Nf7 Qd7 8. Nxh8 fxe4 9. Qf7+ Kd8 10. Qxg8+`,
  },
];

/**
 * Additional classic Italian Two Knights fork game used by unit tests (5. Nxf7 forks Qd8 & Rh8).
 */
export const FORK_DEMO_PGN = `[Event "Italian Two Knights — Fork Showcase"]
[Site "Harbor Club"]
[Date "2025.10.02"]
[White "You"]
[Black "Jordan"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 Bc5 5. Nxf7 Bxf2+ 6. Kxf2 Qe7 7. Nxh8 Qc5+ 8. d4 Qxc4 9. Qh5+ Kd8 10. Nf7+ Ke7 11. Nxe5`;
