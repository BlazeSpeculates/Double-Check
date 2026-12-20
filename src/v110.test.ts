import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_VERSION } from './version';
import {
  BOARD_THEMES,
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_SET,
  PIECE_SETS,
} from './data/appearance';
import { matchOpeningBook } from './data/openingBook';
import { normalizeCastlingNotation, buildGameReview } from './analysis/reviewPipeline';
import { parsePgnGame } from './analysis/pgnParser';
import { renderCoaching } from './coach/templates';
import { selectConsistentMultiPvLines } from './engine/stockfishWorker';
import type { MoveGrade, PositionAnalysis, PVLine, TacticalMotif } from './types';

test('APP_VERSION matches package.json version (1.1.0)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
  assert.equal(APP_VERSION, '1.1.0');
  assert.equal(pkg.version, APP_VERSION);
});

test('appearance config bundles 6 FOSS piece sets (no NC sets), 6 board themes, and all 72 SVGs exist', () => {
  assert.equal(PIECE_SETS.length, 6);
  assert.equal(DEFAULT_PIECE_SET, 'cburnett');
  assert.equal(BOARD_THEMES.length, 6);
  assert.equal(DEFAULT_BOARD_THEME, 'brown');

  const forbidden = ['california', 'caliente', 'maestro', 'fresca', 'horsey'];
  for (const s of PIECE_SETS) {
    assert.ok(!forbidden.includes(s.id), `Forbidden NC piece set included: ${s.id}`);
    assert.ok(!s.license.toUpperCase().includes('NC'), `Non-commercial license found: ${s.license}`);
    for (const color of ['w', 'b']) {
      for (const piece of ['K', 'Q', 'R', 'B', 'N', 'P']) {
        const filePath = path.resolve(`public/pieces/${s.id}/${color}${piece}.svg`);
        assert.ok(fs.existsSync(filePath), `Missing SVG asset: ${filePath}`);
        const stat = fs.statSync(filePath);
        assert.ok(stat.size > 100, `SVG asset looks empty/invalid: ${filePath}`);
      }
    }
  }
});

test('expanded opening book tags Italian Game / Giuoco Piano moves 4-5 as book, leaving 6. Bg5 for analysis', () => {
  assert.ok(matchOpeningBook(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3'])); // 4. Nc3
  assert.ok(matchOpeningBook(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'Nf6', 'd3'])); // 5. d3
  assert.ok(matchOpeningBook(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'Nf6', 'd3', 'd6'])); // 5... d6
  assert.ok(matchOpeningBook(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6'])); // 4. d3 Nf6
  assert.equal(
    matchOpeningBook(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'Nf6', 'd3', 'd6', 'Bg5']),
    null,
    '6. Bg5 should remain outside the opening book so Stockfish & Pin motif analyze it'
  );
});

test('negative-grade tactical coaching never uses positive praise copy', () => {
  const negativeGrades: MoveGrade[] = ['inaccuracy', 'mistake', 'miss', 'blunder'];
  const forbiddenPhrases = [
    'Nice idea',
    'Great skewer',
    'Clever discovery',
    'Sneaky tactic',
    'Smart tactic',
    'Big push',
  ];

  const motifs: TacticalMotif[] = [
    {
      type: 'pin',
      params: {
        playedMove: 'Bg5',
        bestMove: 'Nd5',
        pinnedPiece: 'knight',
        pinnedSquare: 'f6',
        behindPiece: 'queen',
        behindSquare: 'd8',
      },
    },
    {
      type: 'fork',
      params: {
        playedMove: 'Nd5',
        bestMove: 'O-O',
        targetPiece: 'queen',
        targetSquare: 'd8',
        secondTargetPiece: 'rook',
        secondTargetSquare: 'a8',
      },
    },
    {
      type: 'skewer',
      params: {
        playedMove: 'Bb5',
        bestMove: 'd4',
        targetPiece: 'king',
        targetSquare: 'e8',
        behindPiece: 'rook',
        behindSquare: 'a8',
      },
    },
    {
      type: 'discovered_attack',
      params: {
        playedMove: 'Nf5',
        bestMove: 'Re1',
        sliderPiece: 'bishop',
        sliderSquare: 'c4',
        targetPiece: 'queen',
        targetSquare: 'd8',
      },
    },
    {
      type: 'removing_defender',
      params: {
        playedMove: 'Bxf6',
        bestMove: 'Nxd5',
        defenderPiece: 'knight',
        targetPiece: 'pawn',
        targetSquare: 'd5',
      },
    },
    {
      type: 'passed_pawn_push',
      params: {
        playedMove: 'e6',
        bestMove: 'Rd1',
        pawnSquare: 'e6',
      },
    },
  ];

  for (const motif of motifs) {
    for (const grade of negativeGrades) {
      const rendered = renderCoaching(motif, grade, 6);
      for (const phrase of forbiddenPhrases) {
        assert.ok(
          !rendered.warm.body.includes(phrase) && !rendered.warm.headline.includes(phrase),
          `Found forbidden praise "${phrase}" in warm ${motif.type} for grade ${grade}: ${rendered.warm.body}`
        );
        assert.ok(
          !rendered.direct.body.includes(phrase) && !rendered.direct.headline.includes(phrase),
          `Found forbidden praise "${phrase}" in direct ${motif.type} for grade ${grade}: ${rendered.direct.body}`
        );
      }
      if (motif.params.bestMove) {
        assert.ok(rendered.warm.body.includes(motif.params.bestMove));
        assert.ok(rendered.direct.body.includes(motif.params.bestMove));
      }
    }
  }
});

test('normalizeCastlingNotation converts digit zeros to letter O', () => {
  assert.equal(normalizeCastlingNotation('0-0'), 'O-O');
  assert.equal(normalizeCastlingNotation('0-0+'), 'O-O+');
  assert.equal(normalizeCastlingNotation('0-0-0'), 'O-O-O');
  assert.equal(normalizeCastlingNotation('0-0-0#'), 'O-O-O#');
  assert.equal(normalizeCastlingNotation('O-O'), 'O-O');
});

test('selectConsistentMultiPvLines prefers deepest depth with full MultiPV coverage', () => {
  const mk = (multipv: number, depth: number, cp: number, move: string): PVLine => ({
    multipv,
    depth,
    score: { cp },
    uciMoves: [move],
  });
  const byDepth = new Map<number, Map<number, PVLine>>([
    [
      9,
      new Map([
        [1, mk(1, 9, 42, 'e2e4')],
        [2, mk(2, 9, 28, 'd2d4')],
      ]),
    ],
    [
      10,
      new Map([
        // Incomplete depth 10 (only multipv 1 arrived before stop)
        [1, mk(1, 10, 88, 'e2e4')],
      ]),
    ],
  ]);

  const result = selectConsistentMultiPvLines(byDepth, 2);
  assert.equal(result.depth, 9);
  assert.equal(result.lines.length, 2);
  assert.equal(result.lines[0].depth, 9);
  assert.equal(result.lines[1].depth, 9);
});

test('buildGameReview assigns dynamic showMeWhy labels (best_line, engine_followup, punishment_line, winning_line)', () => {
  const parsed = parsePgnGame('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. Nc3 Nf6 5. d3 d6 6. Bg5 h6');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  // Craft deterministic analyses for plies 11 (6. Bg5) and 12 (6... h6)
  const analyses: PositionAnalysis[] = parsed.game.plies.map((p, idx) => ({
    fen: idx === 0 ? parsed.game.initialFen : parsed.game.plies[idx - 1].fenAfter,
    depth: 12,
    bestMoveUci: p.uci,
    lines: [{ multipv: 1, depth: 12, score: { cp: 30 }, uciMoves: [p.uci, 'a7a6'] }],
  }));
  // Push final position analysis
  const lastPly = parsed.game.plies[parsed.game.plies.length - 1];
  analyses.push({
    fen: lastPly.fenAfter,
    depth: 12,
    bestMoveUci: 'h4g3',
    lines: [{ multipv: 1, depth: 12, score: { cp: 30 }, uciMoves: ['b4a5', 'h4g3'] }],
  });

  // Force 6. Bg5 (index 10 -> after index 11) to look like an inaccuracy (-6% to -8% win chance)
  analyses[10] = {
    fen: parsed.game.plies[10].fenBefore,
    depth: 12,
    bestMoveUci: 'e1g1',
    lines: [{ multipv: 1, depth: 12, score: { cp: 90 }, uciMoves: ['e1g1', 'a7a6'] }],
  };
  analyses[11] = {
    fen: parsed.game.plies[10].fenAfter,
    depth: 12,
    bestMoveUci: 'h7h6',
    lines: [{ multipv: 1, depth: 12, score: { cp: 15 }, uciMoves: ['h7h6', 'g5h4'] }],
  };

  const review = buildGameReview(parsed.game, analyses, 'w', 12, 'stockfish-wasm');
  const bg5 = review.moves[10];
  assert.equal(bg5.grade, 'inaccuracy');
  assert.equal(bg5.showMeWhy?.label, 'engine_followup');
  assert.ok(!bg5.coaching.warm.body.includes('Nice idea'));
  assert.ok(bg5.coaching.warm.body.includes('O-O'));
});
