import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Chess } from 'chess.js';
import { APP_VERSION } from './version';
import { BOT_LEVELS, chooseBotMove, getBotLevelConfig, type BotCandidate } from './engine/botLevels';
import {
  buildOpeningFenMap,
  computeBookOpeningByPly,
  getGameOpeningMatch,
  lookupOpeningByFen,
  parseOpeningsTsv,
} from './data/openingBook';
import { AnalysisPriorityQueue } from './analysis/analysisQueue';
import { parsePgnGame } from './analysis/pgnParser';
import { buildGameReview, buildProgressiveGameReview } from './analysis/reviewPipeline';
import { SAMPLE_GAMES } from './data/sampleGames';
import { getPiecePreloadUrls } from './data/appearance';
import {
  createWheelStepState,
  precomputeGameBoardStates,
  processWheelDelta,
} from './utils/wheelNavigation';
import type { PositionAnalysis } from './types';

function makeMockPositionAnalysis(fen: string, cp: number, bestMove = 'e2e4'): PositionAnalysis {
  return {
    fen,
    depth: 12,
    bestMoveUci: bestMove,
    lines: [
      {
        multipv: 1,
        depth: 12,
        score: { cp },
        uciMoves: [bestMove],
      },
    ],
  };
}

test('v1.2.0 version matches package.json and Stockfish 19 Lite assets are bundled', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
  assert.equal(APP_VERSION, '1.2.0');
  assert.equal(pkg.version, '1.2.0');

  assert.ok(fs.existsSync(path.resolve('public/stockfish/stockfish-19-lite-single.js')));
  assert.ok(fs.existsSync(path.resolve('public/stockfish/stockfish-19-lite-single.wasm')));
  const wasmSize = fs.statSync(path.resolve('public/stockfish/stockfish-19-lite-single.wasm')).size;
  assert.ok(wasmSize > 1_000_000, 'Stockfish 19 Lite WASM should be >1MB');
});

test('BOT_LEVELS covers levels 1-8 with Skill Level mapping on 4-8 and weighted selection on 1-3', () => {
  assert.equal(BOT_LEVELS.length, 8);
  for (let lvl = 1; lvl <= 8; lvl++) {
    const cfg = getBotLevelConfig(lvl);
    assert.equal(cfg.level, lvl);
    if (lvl <= 3) {
      assert.ok(cfg.moveWeights && cfg.moveWeights.length >= 3);
      assert.equal(cfg.skillLevel, undefined);
    } else {
      assert.equal(typeof cfg.skillLevel, 'number');
      assert.ok((cfg.skillLevel ?? -1) >= 2 && (cfg.skillLevel ?? 99) <= 20);
    }
  }

  assert.equal(getBotLevelConfig(4).skillLevel, 2);
  assert.equal(getBotLevelConfig(5).skillLevel, 6);
  assert.equal(getBotLevelConfig(6).skillLevel, 11);
  assert.equal(getBotLevelConfig(7).skillLevel, 16);
  assert.equal(getBotLevelConfig(8).skillLevel, 20);

  const candidates: BotCandidate[] = [
    { uci: 'e2e4', multipv: 1, cp: 40 },
    { uci: 'd2d4', multipv: 2, cp: 30 },
    { uci: 'c2c4', multipv: 3, cp: 15 },
    { uci: 'g2g3', multipv: 4, cp: -10 },
    { uci: 'a2a3', multipv: 5, cp: -55 },
  ];

  assert.equal(chooseBotMove(getBotLevelConfig(1), candidates, 'e2e4', () => 0.95), 'a2a3');
  assert.equal(chooseBotMove(getBotLevelConfig(1), candidates, 'e2e4', () => 0.01), 'e2e4');
  assert.equal(chooseBotMove(getBotLevelConfig(4), candidates, 'e2e4', () => 0.99), 'e2e4');
  assert.equal(chooseBotMove(getBotLevelConfig(8), candidates, 'e2e4', () => 0.50), 'e2e4');
});

test('Lichess CC0 TSV parser loads real c.tsv openings and builds transposition-safe FEN lookup', () => {
  const cTsvPath = path.resolve('public/openings/c.tsv');
  assert.ok(fs.existsSync(cTsvPath));
  const raw = fs.readFileSync(cTsvPath, 'utf8');
  const rows = parseOpeningsTsv(raw);
  assert.ok(rows.length > 1000, `Expected >1000 rows in c.tsv, got ${rows.length}`);

  const fenMap = buildOpeningFenMap(rows.slice(0, 150));
  assert.ok(fenMap.size > 100);

  assert.deepEqual(parseOpeningsTsv(''), []);
  assert.deepEqual(parseOpeningsTsv('eco\tname\tpgn\nbadrow'), []);
});

test('Bundled Lichess CC0 opening DB matches Italian Game / Giuoco Piano through move 6 and transpositions', () => {
  const match1 = getGameOpeningMatch([
    'e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'Nf6', 'd3', 'd6', 'Bg5',
  ]);
  assert.ok(match1);
  assert.equal(match1?.eco, 'C50');
  assert.ok(match1?.name.includes('Italian Game'));

  const c1 = new Chess();
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'Nf6', 'd3'].forEach((m) => c1.move(m));
  const c2 = new Chess();
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'Nc3'].forEach((m) => c2.move(m));
  assert.deepEqual(lookupOpeningByFen(c1.fen()), lookupOpeningByFen(c2.fen()));

  const chess = new Chess();
  const fensAfter: string[] = [];
  for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'Nf6', 'd3', 'd6', 'Bg5', 'h6']) {
    chess.move(m);
    fensAfter.push(chess.fen());
  }
  const bookByPly = computeBookOpeningByPly(fensAfter);
  for (let ply = 1; ply <= 11; ply++) {
    assert.ok(bookByPly.has(ply), `Expected ply ${ply} to be marked as Book`);
  }
  assert.equal(bookByPly.has(12), false, '6... h6 should be analyzed outside the opening book');
});

test('AnalysisPriorityQueue prioritizes user-clicked ply without duplicating completed work', () => {
  const q = new AnalysisPriorityQueue(15);
  assert.equal(q.totalPositions, 16);
  assert.equal(q.isAllDone(), false);

  assert.equal(q.nextIndex(), 0);
  q.markCompleted(0);
  assert.equal(q.nextIndex(), 1);
  q.markCompleted(1);
  assert.equal(q.getCompletedMovesCount(), 1);

  const jumped12 = q.prioritizePly(12);
  assert.deepEqual(jumped12, [11, 12]);
  assert.equal(q.nextIndex(), 11);
  q.markCompleted(11);

  const jumped6 = q.prioritizePly(6);
  assert.deepEqual(jumped6, [5, 6]);
  assert.equal(q.nextIndex(), 5);
  q.markCompleted(5);
  assert.equal(q.nextIndex(), 6);
  q.markCompleted(6);
  assert.equal(q.isPlyReady(6), true);

  assert.equal(q.nextIndex(), 2);

  assert.deepEqual(q.prioritizePly(12), [12]);
  assert.equal(q.nextIndex(), 12);
  q.markCompleted(12);
  assert.equal(q.isPlyReady(12), true);

  const seen = new Set<number>([0, 1, 5, 6, 11, 12]);
  let next = q.nextIndex();
  while (next !== null) {
    assert.equal(seen.has(next), false, `Position ${next} should not repeat`);
    seen.add(next);
    q.markCompleted(next);
    next = q.nextIndex();
  }

  assert.equal(seen.size, 16);
  assert.equal(q.isAllDone(), true);
  assert.equal(q.getCompletedPositionsCount(), 16);
  assert.equal(q.getCompletedMovesCount(), 15);
});

test('buildProgressiveGameReview supports 0ms initial snapshot, priority islands, and full finalization', () => {
  const parsed = parsePgnGame(SAMPLE_GAMES[0].pgn);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const game = parsed.game;
  const totalPlies = game.plies.length;
  const emptyPositions: Array<PositionAnalysis | null> = new Array(totalPlies + 1).fill(null);

  const initialReview = buildProgressiveGameReview(
    game,
    emptyPositions,
    'w',
    12,
    'stockfish-19-lite',
    true
  );
  assert.equal(initialReview.isAnalyzing, true);
  assert.equal(initialReview.isInitialAnalyzed, false);
  assert.equal(initialReview.analyzedMovesCount, 0);
  assert.equal(initialReview.totalMovesCount, totalPlies);
  assert.equal(initialReview.moves.length, totalPlies);
  assert.ok(initialReview.openingName && initialReview.openingName.includes('Italian Game'));
  assert.equal(
    Object.values(initialReview.whiteBadges).reduce((a, b) => a + b, 0),
    0
  );
  assert.equal(
    Object.values(initialReview.blackBadges).reduce((a, b) => a + b, 0),
    0
  );
  assert.ok(initialReview.moves.every((m) => m.isAnalyzed === false));

  const partialPositions = [...emptyPositions];
  partialPositions[0] = makeMockPositionAnalysis(game.initialFen, 25, game.plies[0].uci);
  partialPositions[1] = makeMockPositionAnalysis(game.plies[0].fenAfter, -20, game.plies[1].uci);
  partialPositions[2] = makeMockPositionAnalysis(game.plies[1].fenAfter, 22, game.plies[2].uci);
  partialPositions[11] = makeMockPositionAnalysis(game.plies[10].fenAfter, 10, game.plies[11].uci);
  partialPositions[12] = makeMockPositionAnalysis(game.plies[11].fenAfter, -15, game.plies[12].uci);

  const partialReview = buildProgressiveGameReview(
    game,
    partialPositions,
    'w',
    12,
    'stockfish-19-lite',
    true
  );
  assert.equal(partialReview.isInitialAnalyzed, true);
  assert.equal(partialReview.analyzedMovesCount, 3);
  assert.equal(partialReview.moves[0].isAnalyzed, true);
  assert.equal(partialReview.moves[1].isAnalyzed, true);
  assert.equal(partialReview.moves[2].isAnalyzed, false);
  assert.equal(partialReview.moves[11].isAnalyzed, true);
  assert.ok(partialReview.whiteAccuracy > 0);
  assert.ok(partialReview.blackAccuracy > 0);

  const fullPositions: PositionAnalysis[] = [
    makeMockPositionAnalysis(game.initialFen, 20, game.plies[0].uci),
    ...game.plies.map((p, idx) =>
      makeMockPositionAnalysis(
        p.fenAfter,
        p.side === 'w' ? -20 : 20,
        game.plies[idx + 1]?.uci ?? 'e2e4'
      )
    ),
  ];

  const progressiveDone = buildProgressiveGameReview(
    game,
    fullPositions,
    'w',
    12,
    'stockfish-19-lite',
    false
  );
  const directDone = buildGameReview(game, fullPositions, 'w', 12, 'stockfish-19-lite');

  assert.equal(progressiveDone.isAnalyzing, false);
  assert.equal(progressiveDone.analyzedMovesCount, totalPlies);
  assert.equal(progressiveDone.whiteAccuracy, directDone.whiteAccuracy);
  assert.equal(progressiveDone.blackAccuracy, directDone.blackAccuracy);
  assert.ok(progressiveDone.moves.every((m) => m.isAnalyzed === true));
});

test('getPiecePreloadUrls returns 72 deduplicated SVG URLs prioritizing active set and drawer previews', () => {
  const urls = getPiecePreloadUrls('merida');
  assert.equal(urls.length, 72);
  assert.equal(new Set(urls).size, 72);

  for (let i = 0; i < 12; i++) {
    assert.ok(urls[i].startsWith('/pieces/merida/'), `Expected merida first, got ${urls[i]}`);
  }

  const previewBlock = urls.slice(12, 12 + 30);
  const previewSuffixes = new Set(['wK.svg', 'bQ.svg', 'wR.svg', 'bB.svg', 'wN.svg', 'bP.svg']);
  for (const url of previewBlock) {
    const file = path.basename(url);
    assert.ok(previewSuffixes.has(file), `Expected preview silhouette in priority block, got ${url}`);
  }

  for (const url of urls) {
    const diskPath = path.resolve('public', url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing piece SVG at ${diskPath}`);
  }
});

test('processWheelDelta handles discrete ticks & trackpad accumulation with leading-edge response, and precomputeGameBoardStates caches all plies', () => {
  const state = createWheelStepState();

  // Discrete wheel down fires immediately (+1)
  assert.equal(processWheelDelta(state, 0, 100, 0, 1000), 1);
  // Within 38ms guard ignores inertia echo
  assert.equal(processWheelDelta(state, 0, 100, 0, 1015), 0);
  // Line-mode wheel tick after guard fires immediately (-1)
  assert.equal(processWheelDelta(state, 0, -3, 1, 1060), -1);

  // Trackpad small deltas accumulate to threshold 35
  assert.equal(processWheelDelta(state, 0, 15, 0, 1200), 0);
  assert.equal(processWheelDelta(state, 0, 15, 0, 1216), 0);
  assert.equal(processWheelDelta(state, 0, 10, 0, 1232), 1);

  // Reversing direction clears prior accumulator cleanly
  assert.equal(processWheelDelta(state, 0, 20, 0, 1300), 0);
  assert.equal(processWheelDelta(state, 0, -20, 0, 1316), 0);
  assert.equal(processWheelDelta(state, 0, -20, 0, 1332), -1);

  const parsed = parsePgnGame(SAMPLE_GAMES[2].pgn);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const states = precomputeGameBoardStates(parsed.game.initialFen, parsed.game.plies);
  assert.equal(states.length, parsed.game.plies.length + 1);
  assert.equal(states[0].lastMove, null);
  assert.equal(states[0].turnColor, 'white');
  assert.deepEqual(states[26].lastMove, { from: 'f6', to: 'f3' });
});
