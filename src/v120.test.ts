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
import { parsePgnGame } from './analysis/pgnParser';
import { buildGameReview } from './analysis/reviewPipeline';
import { SAMPLE_GAMES } from './data/sampleGames';
import {
  COLOR_SCHEME_STORAGE_KEY,
  BOARD_THEME_STORAGE_KEY,
  PIECE_SET_STORAGE_KEY,
  getPiecePreloadUrls,
  isValidColorScheme,
  loadSavedBoardTheme,
  loadSavedColorScheme,
  loadSavedPieceSet,
  resolveColorScheme,
  saveBoardTheme,
  saveColorScheme,
  savePieceSet,
} from './data/appearance';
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

test('v1.4.0 version matches package.json and Stockfish 19 Lite assets are bundled', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
  assert.equal(APP_VERSION, '1.4.0');
  assert.equal(pkg.version, '1.4.0');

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

test('upfront buildGameReview produces complete 100%-graded review with opening ECO, badges, and accuracy', () => {
  const parsed = parsePgnGame(SAMPLE_GAMES[2].pgn);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const game = parsed.game;
  const fullPositions: PositionAnalysis[] = [
    makeMockPositionAnalysis(game.initialFen, 20, game.plies[0].uci),
    ...game.plies.map((p, idx) =>
      makeMockPositionAnalysis(
        p.fenAfter,
        p.side === 'w' ? -15 : 15,
        game.plies[idx + 1]?.uci ?? 'e2e4'
      )
    ),
  ];

  // Make 13... Rxf3 match PV[0] with sound evaluation so it builds cleanly
  fullPositions[25] = makeMockPositionAnalysis(game.plies[24].fenAfter, 0, 'f6f3');
  fullPositions[26] = makeMockPositionAnalysis(game.plies[25].fenAfter, -25, 'd3f3');

  const review = buildGameReview(game, fullPositions, 'b', 12, 'stockfish-19-lite');
  assert.equal(review.moves.length, 50);
  assert.ok(review.openingName && review.openingName.includes('Sicilian Defense'));
  assert.ok(review.openingEco && review.openingEco.startsWith('B'));
  assert.equal(review.moves[25].san, 'Rxf3');
  assert.equal(review.moves[25].grade, 'brilliant');
  assert.ok(review.whiteAccuracy >= 0 && review.whiteAccuracy <= 100);
  assert.ok(review.blackAccuracy >= 0 && review.blackAccuracy <= 100);
  assert.equal(
    Object.values(review.whiteBadges).reduce((a, b) => a + b, 0),
    25
  );
  assert.equal(
    Object.values(review.blackBadges).reduce((a, b) => a + b, 0),
    25
  );
});

test('getPiecePreloadUrls returns 168 deduplicated SVG URLs prioritizing active set and drawer previews', () => {
  const urls = getPiecePreloadUrls('merida');
  assert.equal(urls.length, 168);
  assert.equal(new Set(urls).size, 168);

  for (let i = 0; i < 12; i++) {
    assert.ok(urls[i].startsWith('/pieces/merida/'), `Expected merida first, got ${urls[i]}`);
  }

  const previewBlock = urls.slice(12, 12 + 13 * 6);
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

test('colorScheme, boardTheme, and pieceSet validation and persistence work via storage', () => {
  assert.equal(isValidColorScheme('light'), true);
  assert.equal(isValidColorScheme('dark'), true);
  assert.equal(isValidColorScheme('device'), true);
  assert.equal(isValidColorScheme('sepia'), false);

  assert.equal(resolveColorScheme('light', true), 'light');
  assert.equal(resolveColorScheme('dark', false), 'dark');
  assert.equal(resolveColorScheme('device', true), 'dark');
  assert.equal(resolveColorScheme('device', false), 'light');

  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };

  assert.equal(loadSavedColorScheme(storage), 'dark');
  saveColorScheme('device', storage);
  assert.equal(map.get(COLOR_SCHEME_STORAGE_KEY), 'device');
  assert.equal(loadSavedColorScheme(storage), 'device');

  saveBoardTheme('newspaper', storage);
  assert.equal(map.get(BOARD_THEME_STORAGE_KEY), 'newspaper');
  assert.equal(loadSavedBoardTheme(storage), 'newspaper');

  savePieceSet('pixel', storage);
  assert.equal(map.get(PIECE_SET_STORAGE_KEY), 'pixel');
  assert.equal(loadSavedPieceSet(storage), 'pixel');

  map.set(COLOR_SCHEME_STORAGE_KEY, 'invalid');
  map.set(BOARD_THEME_STORAGE_KEY, 'chessboart');
  map.set(PIECE_SET_STORAGE_KEY, 'california');
  assert.equal(loadSavedColorScheme(storage), 'dark');
  assert.equal(loadSavedBoardTheme(storage), 'brown');
  assert.equal(loadSavedPieceSet(storage), 'cburnett');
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
