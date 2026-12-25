import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  detectDiscoveredAttack,
  detectEarlyCastlingReminder,
  detectFork,
  detectHangingPiece,
  detectMateThreat,
  detectMissedCapture,
  detectPassedPawnPush,
  detectPinOrSkewer,
  detectRemovingDefender,
  detectRepeatedOpeningPiece,
  detectTopMotif,
  type MotifContext,
} from './motifs';
import { computeMoveSEE } from './see';

function baseCtx(overrides: Partial<MotifContext> = {}): MotifContext {
  const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  return {
    ply: 1,
    moveNumber: 1,
    side: 'w',
    san: 'e4',
    uci: 'e2e4',
    from: 'e2',
    to: 'e4',
    piece: 'p',
    fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    fenAfter: fen,
    isCheck: false,
    isCheckmate: false,
    evalBeforeWhite: { cp: 30 },
    evalAfterWhite: { cp: 30 },
    winPctBefore: 52,
    winPctAfter: 52,
    deltaWinPct: 0,
    grade: 'best',
    bestMoveUci: 'e2e4',
    bestMoveSan: 'e4',
    pvBefore: [{ multipv: 1, score: { cp: 30 }, depth: 12, uciMoves: ['e2e4'] }],
    pvAfter: [{ multipv: 1, score: { cp: 30 }, depth: 12, uciMoves: ['e7e5'] }],
    ...overrides,
  };
}

test('SEE computes hanging capture vs equal trade vs sacrifice accurately', () => {
  // Equal trade: 1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. Nc3 Nf6 5. d3 d6 6. Bg5 h6 7. Bh4 Qe7 8. Nd5 Qd8 9. Nxf6+ gxf6 10. c3 Be6
  const c = new Chess();
  ['e4','e5','Nf3','Nc6','Bc4','Bc5','Nc3','Nf6','d3','d6','Bg5','h6','Bh4','Qe7','Nd5','Qd8','Nxf6+','gxf6','c3','Be6'].forEach(m => c.move(m));
  assert.equal(computeMoveSEE(c.fen(), 'c4', 'e6'), 0, 'Bxe6 fxe6 must be SEE 0');

  // Undefended pawn capture
  const c2 = new Chess('4k3/8/8/4p3/8/8/4R3/4K3 w - - 0 1');
  assert.equal(computeMoveSEE(c2.fen(), 'e2', 'e5'), 100);

  // Queen takes pawn defended by rook => negative SEE
  const c3 = new Chess('4rk2/8/8/4p3/8/8/4Q3/4K3 w - - 0 1');
  assert.ok(computeMoveSEE(c3.fen(), 'e2', 'e5') < -500);
});

test('detects Missed Mate in 1 and Allowed Mate in 1', () => {
  // Before 4. Nf3, White can play Qxf7#
  const c = new Chess();
  ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'd6'].forEach((m) => c.move(m));
  const fenBefore = c.fen();
  c.move('Nf3');
  const fenAfter = c.fen();

  const m = detectMateThreat(
    baseCtx({
      fenBefore,
      fenAfter,
      san: 'Nf3',
      uci: 'g1f3',
      from: 'g1',
      to: 'f3',
      piece: 'n',
      evalBeforeWhite: { mate: 1 },
      evalAfterWhite: { cp: 100 },
      grade: 'miss',
      bestMoveUci: 'h5f7',
      bestMoveSan: 'Qxf7#',
    })
  );
  assert.equal(m?.type, 'missed_mate_in_1');
  assert.equal(m?.params.mateMove, 'Qxf7#');

  // Allowed Mate in 1 (Fool's Mate setup: after 1. f3 e5 2. g4, White allows Qh4#)
  const fm = new Chess();
  ['f3', 'e5', 'g4'].forEach((m) => fm.move(m));
  const allowed = detectMateThreat(
    baseCtx({
      fenBefore: 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2',
      fenAfter: fm.fen(),
      san: 'g4',
      uci: 'g2g4',
      from: 'g2',
      to: 'g4',
      piece: 'p',
      evalBeforeWhite: { cp: -60 },
      evalAfterWhite: { mate: -1 },
      grade: 'blunder',
    })
  );
  assert.equal(allowed?.type, 'allowed_mate_in_1');
  assert.equal(allowed?.params.mateMove, 'Qh4#');
});

test('detects Back-Rank Mate Threat when king is trapped behind own pawns', () => {
  // White king on g1 trapped behind f2, g2, h2 pawns; White rook leaves back rank (Rd1->Rd7) allowing Re1#
  const fenBefore = '4r1k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
  const c = new Chess(fenBefore);
  c.move('Rd7');
  const fenAfter = c.fen();
  const m = detectMateThreat(
    baseCtx({
      side: 'w',
      fenBefore,
      fenAfter,
      san: 'Rd7',
      uci: 'd1d7',
      evalBeforeWhite: { cp: 0 },
      evalAfterWhite: { mate: -1 },
      grade: 'blunder',
      pvAfter: [{ multipv: 1, score: { mate: -1 }, depth: 12, uciMoves: ['e8e1'] }],
    })
  );
  assert.equal(m?.type, 'back_rank_threat');
});

test('detects Fork (knight attacking king and rook)', () => {
  // Nc7+ forks e8 king and a8 rook
  const fen = 'r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1';
  const m = detectFork(fen, 'c7', 'w', 'Nc7+');
  assert.equal(m?.type, 'fork');
  const targets = [m?.params.targetSquare, m?.params.secondTargetSquare].sort();
  assert.deepEqual(targets, ['a8', 'e8']);
});

test('detects Pin (bishop pinning knight to queen)', () => {
  // Bg5 pins Nf6 to Qd8
  const c = new Chess();
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3', 'Nf6', 'd3', 'd6', 'Bg5'].forEach((m) => c.move(m));
  const m = detectPinOrSkewer(c.fen(), 'g5', 'w', 'Bg5', 'pin');
  assert.equal(m?.type, 'pin');
  assert.equal(m?.params.pinnedSquare, 'f6');
  assert.equal(m?.params.behindSquare, 'd8');
});

test('detects Skewer (rook checking king with queen behind)', () => {
  // Ra4+ checks Ke4 with Qh4 behind on the 4th rank
  const fen = '8/8/8/8/R3k2q/8/8/4K3 b - - 0 1';
  const m = detectPinOrSkewer(fen, 'a4', 'w', 'Ra4+', 'skewer');
  assert.equal(m?.type, 'skewer');
  assert.equal(m?.params.targetSquare, 'e4');
  assert.equal(m?.params.behindSquare, 'h4');
});

test('detects Discovered Attack/Check when knight vacates rook file', () => {
  // White rook e1, knight e5, black king e8; Knight moves e5->g6 uncovering rook check!
  const before = '4k3/8/8/4N3/8/8/8/4RK2 w - - 0 1';
  const c = new Chess(before);
  c.move('Ng6+');
  const m = detectDiscoveredAttack(before, c.fen(), 'e5', 'g6', 'w', 'Ng6+');
  assert.equal(m?.type, 'discovered_attack');
  assert.equal(m?.params.sliderSquare, 'e1');
  assert.equal(m?.params.targetSquare, 'e8');
});

test('detects Removing the Defender when capture removes sole guard of PV target', () => {
  // Black knight on c6 is sole defender of Black bishop on e7 (king on g8 does NOT defend e7); White Bxc6 removes the sole guard!
  const before = '6k1/4b3/2n5/8/B7/8/4R3/4K3 w - - 0 1';
  const c = new Chess(before);
  c.move('Bxc6');
  const after = c.fen();
  const m = detectRemovingDefender(
    baseCtx({
      fenBefore: before,
      fenAfter: after,
      san: 'Bxc6',
      uci: 'a4c6',
      from: 'a4',
      to: 'c6',
      piece: 'b',
      captured: 'n',
      pvBefore: [
        { multipv: 1, score: { cp: 500 }, depth: 12, uciMoves: ['a4c6', 'g8f8', 'e2e7'] },
      ],
    })
  );
  assert.equal(m?.type, 'removing_defender');
  assert.equal(m?.params.targetSquare, 'e7');
});

test('detects Hanging Piece and Missed Capture', () => {
  // White moves knight to e5 undefended where Black pawn d6 can take it
  const fenAfter = '4k3/8/3p4/4N3/8/8/8/4K3 b - - 0 1';
  const hang = detectHangingPiece(
    baseCtx({
      fenAfter,
      to: 'e5',
      piece: 'n',
      san: 'Ne5',
      deltaWinPct: 25,
      grade: 'blunder',
      pvAfter: [{ multipv: 1, score: { cp: -320 }, depth: 12, uciMoves: ['d6e5'] }],
    })
  );
  assert.equal(hang?.type, 'hanging_piece');
  assert.equal(hang?.params.pieceSquare, 'e5');

  // Missed capture of free knight on c6
  const beforeCap = '4k3/8/2n5/8/4B3/8/8/4K3 w - - 0 1';
  const miss = detectMissedCapture(
    baseCtx({
      fenBefore: beforeCap,
      uci: 'e1f1',
      bestMoveUci: 'e4c6',
      bestMoveSan: 'Bxc6+',
      deltaWinPct: 25,
      grade: 'miss',
    })
  );
  assert.equal(miss?.type, 'missed_capture');
  assert.equal(miss?.params.targetPiece, 'knight');

  // Good move with 7% delta (< 10% inaccuracy threshold) must not be tagged as missed_capture
  const goodMove = detectMissedCapture(
    baseCtx({
      fenBefore: beforeCap,
      uci: 'e1f1',
      bestMoveUci: 'e4c6',
      bestMoveSan: 'Bxc6+',
      deltaWinPct: 7,
      grade: 'good',
    })
  );
  assert.equal(goodMove, null);
});

test('detects Passed Pawn Push, Early Castling Reminder, and Repeated Opening Piece', () => {
  const passed = detectPassedPawnPush(
    '4k3/8/P7/8/8/8/8/4K3 b - - 0 1',
    'a6',
    'w',
    'p',
    { cp: 350 },
    'a6'
  );
  assert.equal(passed?.type, 'passed_pawn_push');

  const castleFen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 5';
  const castle = detectEarlyCastlingReminder(
    baseCtx({
      moveNumber: 7,
      fenBefore: castleFen,
      san: 'd3',
      bestMoveSan: 'O-O',
      bestMoveUci: 'e1g1',
      grade: 'inaccuracy',
    })
  );
  assert.equal(castle?.type, 'early_castling');

  const repeatFen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  const repeat = detectRepeatedOpeningPiece(
    baseCtx({
      moveNumber: 4,
      fenBefore: repeatFen,
      piece: 'n',
      san: 'Ng5',
      movedSamePieceBefore: true,
      grade: 'inaccuracy',
      bestMoveSan: 'Bc4',
    })
  );
  assert.equal(repeat?.type, 'repeated_opening_piece');
});

test('priority order ensures mate threat overrides hanging piece', () => {
  // White has a hanging knight on a4 AND plays g4 allowing legal Qh4# (knight cannot block h4 check!)
  const fenBefore = 'rnbqkbnr/pppp1ppp/8/4p3/N7/5P2/PPPPP1PP/R1BQKBNR w KQkq - 0 3';
  const c = new Chess(fenBefore);
  c.move('g4');
  const motif = detectTopMotif(
    baseCtx({
      fenBefore,
      fenAfter: c.fen(),
      san: 'g4',
      evalBeforeWhite: { cp: -50 },
      evalAfterWhite: { mate: -1 },
      deltaWinPct: 50,
      grade: 'blunder',
      pvAfter: [{ multipv: 1, score: { mate: -1 }, depth: 12, uciMoves: ['d8h4'] }],
    })
  );
  assert.equal(motif.type, 'allowed_mate_in_1');
});
