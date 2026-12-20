import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { parsePgnGame } from '../analysis/pgnParser';
import { FORK_DEMO_PGN, SAMPLE_GAMES } from './sampleGames';
import { getGameOpeningName } from './openingBook';
import { detectFork, detectPinOrSkewer } from '../tactics/motifs';
import { isPieceEnPriseAfterMove } from '../tactics/see';

test('all 3 built-in sample PGNs parse cleanly and collectively cover required motifs', () => {
  assert.equal(SAMPLE_GAMES.length, 3);

  let foundBook = false;
  let foundPin = false;
  let foundFork = false;
  let foundHanging = false;
  let foundMissedMate = false;

  for (const sample of SAMPLE_GAMES) {
    const parsed = parsePgnGame(sample.pgn);
    assert.equal(parsed.ok, true, `Sample ${sample.id} failed to parse`);
    if (!parsed.ok) continue;

    const opening = getGameOpeningName(parsed.game.plies.map((p) => p.san));
    if (opening) foundBook = true;

    for (const ply of parsed.game.plies) {
      if (detectPinOrSkewer(ply.fenAfter, ply.to, ply.side, ply.san, 'pin')) {
        foundPin = true;
      }
      if (detectFork(ply.fenAfter, ply.to, ply.side, ply.san)) {
        foundFork = true;
      }
      const hang = isPieceEnPriseAfterMove(ply.fenAfter, ply.to);
      if (hang.hanging && hang.bestGainCp >= 200) {
        foundHanging = true;
      }
      const c = new Chess(ply.fenBefore);
      const mate1 = c.moves({ verbose: true }).find((m) => {
        c.move(m);
        const ok = c.isCheckmate();
        c.undo();
        return ok;
      });
      if (mate1 && !ply.isCheckmate) {
        foundMissedMate = true;
      }
    }
  }

  assert.ok(foundBook, 'Sample games must include opening book moves');
  assert.ok(foundPin, 'Sample games must include a pin');
  assert.ok(foundFork, 'Sample games must include a fork');
  assert.ok(foundHanging, 'Sample games must include a hanging piece');
  assert.ok(foundMissedMate, 'Sample games must include a missed mate in 1');
});

test('FORK_DEMO_PGN also parses and triggers Nxf7 fork', () => {
  const parsed = parsePgnGame(FORK_DEMO_PGN);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const nxf7 = parsed.game.plies.find((p) => p.san === 'Nxf7');
  assert.ok(nxf7);
  const fork = detectFork(nxf7.fenAfter, nxf7.to, nxf7.side, nxf7.san);
  assert.equal(fork?.type, 'fork');
});

test('WCC 2026 Game 6 preview move sequence reaches legal 13... Rxf3 from f6 to f3', () => {
  const chess = new Chess();
  const moves = [
    'e4', 'c5', 'Nf3', 'g6', 'd4', 'cxd4', 'Qxd4', 'Nf6',
    'e5', 'Nc6', 'Qa4', 'Nd5', 'Bd2', 'Bg7', 'Nc3', 'Nb6',
    'Qf4', 'O-O', 'O-O-O', 'f6', 'exf6', 'Rxf6', 'Qg3', 'd5',
    'Be3', 'Rxf3',
  ];
  let last: { san: string; from: string; to: string; color: string } | null = null;
  for (const m of moves) {
    last = chess.move(m);
  }
  assert.ok(last);
  assert.equal(last.color, 'b');
  assert.equal(last.san, 'Rxf3');
  assert.equal(last.from, 'f6');
  assert.equal(last.to, 'f3');

  const wccSample = SAMPLE_GAMES.find((s) => s.id === 'wcc-2026-game-6');
  assert.ok(wccSample);
  assert.equal(wccSample.title, 'WCC 2026: Gukesh vs. Sindarov');
  assert.equal(wccSample.subtitle, 'Black · 25 moves · Sicilian Defense');
  assert.equal(wccSample.playerSide, 'b');
  const parsedWcc = parsePgnGame(wccSample.pgn);
  assert.equal(parsedWcc.ok, true);
  if (parsedWcc.ok) {
    assert.equal(parsedWcc.game.plies.length, 50);
    const ply26 = parsedWcc.game.plies[25];
    assert.equal(ply26.san, 'Rxf3');
    assert.equal(ply26.from, 'f6');
    assert.equal(ply26.to, 'f3');
  }
});

test('invalid and empty PGN inputs return clear user-facing errors', () => {
  assert.equal(parsePgnGame('').ok, false);
  assert.equal(parsePgnGame('   ').ok, false);
  assert.equal(parsePgnGame('not a chess game at all!! 99. Zz9').ok, false);
});
