import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  GRADE_META,
  GRADE_ORDER,
  classifyMove,
  computeSideAccuracy,
  countGradesForSide,
  type ClassifyMoveInput,
} from './grading';

const BASE_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function makeInput(overrides: Partial<ClassifyMoveInput> = {}): ClassifyMoveInput {
  return {
    side: 'w',
    fenBefore: BASE_FEN,
    uci: 'e2e4',
    from: 'e2',
    to: 'e4',
    isCheckmate: false,
    isBookMove: false,
    evalBeforeWhite: { cp: 50 },
    evalAfterWhite: { cp: 50 },
    winPctBefore: 55,
    winPctAfter: 55,
    bestMoveUci: 'd2d4',
    pvBefore: [
      { multipv: 1, score: { cp: 50 }, depth: 12, uciMoves: ['d2d4'] },
      { multipv: 2, score: { cp: 30 }, depth: 12, uciMoves: ['e2e4'] },
    ],
    ...overrides,
  };
}

test('exposes exactly the 9 clean flat 2D grades with exact hex colors and legible ink', () => {
  assert.deepEqual(GRADE_ORDER, [
    'brilliant',
    'great',
    'best',
    'good',
    'book',
    'inaccuracy',
    'mistake',
    'miss',
    'blunder',
  ]);
  assert.equal(GRADE_ORDER.length, 9);
  assert.equal(GRADE_META.brilliant.color, '#26c2a3');
  assert.equal(GRADE_META.great.color, '#6c9bc2');
  assert.equal(GRADE_META.best.color, '#81b64c');
  assert.equal(GRADE_META.good.color, '#95b776');
  assert.equal(GRADE_META.book.color, '#c49e74');
  assert.equal(GRADE_META.inaccuracy.color, '#f7c631');
  assert.equal(GRADE_META.mistake.color, '#ffa459');
  assert.equal(GRADE_META.miss.color, '#ff7769');
  assert.equal(GRADE_META.blunder.color, '#fa412d');
  for (const g of GRADE_ORDER) {
    assert.equal(GRADE_META[g].ink, g === 'inaccuracy' ? '#1f1c18' : '#ffffff');
  }
});

test('classifies Book move', () => {
  const res = classifyMove(makeInput({ isBookMove: true }));
  assert.equal(res.grade, 'book');
  assert.equal(res.deltaWinPct, 0);
});

test('classifies Best move when matching PV[0]', () => {
  const res = classifyMove(makeInput({ uci: 'd2d4', bestMoveUci: 'd2d4' }));
  assert.equal(res.grade, 'best');
});

test('classifies Great move when PV[0] beats PV[1] by >= 200cp', () => {
  const res = classifyMove(
    makeInput({
      uci: 'd2d4',
      bestMoveUci: 'd2d4',
      pvBefore: [
        { multipv: 1, score: { cp: 260 }, depth: 12, uciMoves: ['d2d4'] },
        { multipv: 2, score: { cp: 20 }, depth: 12, uciMoves: ['e2e4'] },
      ],
    })
  );
  assert.equal(res.grade, 'great');
});

test('classifies single-legal-move positions as Best with zero Accuracy penalty', () => {
  // Black king on a8 checked by White rook on d8; pawns block a7/b7 so only ...Rc8 is legal
  const singleFen = 'k2R4/pp6/2r5/8/8/8/8/7K b - - 0 1';
  const sim = new Chess(singleFen);
  assert.deepEqual(sim.moves(), ['Rc8']);

  const res = classifyMove(
    makeInput({
      side: 'b',
      fenBefore: singleFen,
      uci: 'c6c8',
      from: 'c6',
      to: 'c8',
      bestMoveUci: 'a8b7', // even if engine output differed
      winPctBefore: 50,
      winPctAfter: 10, // huge simulated drop must NOT penalize accuracy
    })
  );
  assert.equal(res.grade, 'best');
  assert.equal(res.deltaWinPct, 0);
});

test('classifies Brilliant for sound exchange sac (WCC 2026 Game 6: 13... Rxf3!)', () => {
  const chess = new Chess();
  for (const m of [
    'e4', 'c5', 'Nf3', 'g6', 'd4', 'cxd4', 'Qxd4', 'Nf6',
    'e5', 'Nc6', 'Qa4', 'Nd5', 'Bd2', 'Bg7', 'Nc3', 'Nb6',
    'Qf4', 'O-O', 'O-O-O', 'f6', 'exf6', 'Rxf6', 'Qg3', 'd5',
    'Be3',
  ]) {
    chess.move(m);
  }
  const fenBefore = chess.fen();

  const res = classifyMove(
    makeInput({
      side: 'b',
      fenBefore,
      uci: 'f6f3',
      from: 'f6',
      to: 'f3',
      bestMoveUci: 'd8d7', // not PV[0], still within 2% drop!
      evalBeforeWhite: { cp: 0 }, // 0cp for Black
      evalAfterWhite: { cp: 20 }, // -20cp for Black (>= -50cp, sound!)
      winPctBefore: 50,
      winPctAfter: 48.2, // drop = 1.8% <= 2%
    })
  );
  assert.equal(res.grade, 'brilliant');
});

test('classifies Brilliant for sound apparent sacrifice (leaves friendly non-pawn piece newly hanging)', () => {
  // Moving White bishop from b2 to a3 opens the h8-a1 diagonal, leaving White rook on a1 newly hanging to Black queen on h8
  const fen = '6kq/8/8/8/8/8/1B6/R3K3 w - - 0 1';
  const res = classifyMove(
    makeInput({
      side: 'w',
      fenBefore: fen,
      uci: 'b2a3',
      from: 'b2',
      to: 'a3',
      bestMoveUci: 'b2a3',
      evalBeforeWhite: { cp: 100 },
      evalAfterWhite: { cp: 120 },
      winPctBefore: 59,
      winPctAfter: 61,
    })
  );
  assert.equal(res.grade, 'brilliant');
});

test('rejects Brilliant when already completely winning (+1200cp) or when sac is unsound', () => {
  const greekGiftFen = 'r1bq1rk1/ppp2ppp/2n2n2/3pp3/8/3B1N2/PPPP1PPP/RNBQ1RK1 w - - 0 1';

  // Already up +1200cp -> NOT Brilliant (should be Best)
  const crushing = classifyMove(
    makeInput({
      fenBefore: greekGiftFen,
      uci: 'd3h7',
      from: 'd3',
      to: 'h7',
      bestMoveUci: 'd3h7',
      evalBeforeWhite: { cp: 1200 },
      evalAfterWhite: { cp: 1250 },
      winPctBefore: 98.8,
      winPctAfter: 99,
    })
  );
  assert.equal(crushing.grade, 'best');

  // Unsound sac (eval_after = -180cp, win chance ~34%) -> NOT Brilliant
  const unsound = classifyMove(
    makeInput({
      fenBefore: greekGiftFen,
      uci: 'd3h7',
      from: 'd3',
      to: 'h7',
      bestMoveUci: 'd3h7',
      evalBeforeWhite: { cp: 0 },
      evalAfterWhite: { cp: -180 },
      winPctBefore: 50,
      winPctAfter: 34,
    })
  );
  assert.notEqual(unsound.grade, 'brilliant');

  // Plain equal 1-for-1 trade (SEE === 0, Nc3xe4 defended by pawn on d5 -> 300 - 300 = 0) -> NOT Brilliant
  const equalTradeFen = '4k3/8/8/3p4/4n3/2N5/8/4K3 w - - 0 1';
  const equalTrade = classifyMove(
    makeInput({
      fenBefore: equalTradeFen,
      uci: 'c3e4',
      from: 'c3',
      to: 'e4',
      bestMoveUci: 'c3e4',
      evalBeforeWhite: { cp: 0 },
      evalAfterWhite: { cp: 0 },
      winPctBefore: 50,
      winPctAfter: 50,
    })
  );
  assert.equal(equalTrade.grade, 'best');
  assert.notEqual(equalTrade.grade, 'brilliant');
});

test('classifies Good (<= 5%), Inaccuracy, Mistake, and Blunder boundaries cleanly', () => {
  assert.equal(classifyMove(makeInput({ winPctBefore: 60, winPctAfter: 58 })).grade, 'good'); // 2%
  assert.equal(classifyMove(makeInput({ winPctBefore: 60, winPctAfter: 55 })).grade, 'good'); // 5%
  assert.equal(classifyMove(makeInput({ winPctBefore: 60, winPctAfter: 54.5 })).grade, 'inaccuracy'); // 5.5%
  assert.equal(classifyMove(makeInput({ winPctBefore: 60, winPctAfter: 50 })).grade, 'inaccuracy'); // 10%
  assert.equal(classifyMove(makeInput({ winPctBefore: 60, winPctAfter: 49 })).grade, 'mistake'); // 11%
  assert.equal(classifyMove(makeInput({ winPctBefore: 60, winPctAfter: 40 })).grade, 'mistake'); // 20%
  assert.equal(classifyMove(makeInput({ winPctBefore: 60, winPctAfter: 39 })).grade, 'blunder'); // 21%
});

test('classifies walking into forced mate as Blunder regardless of win% delta', () => {
  const res = classifyMove(
    makeInput({
      evalBeforeWhite: { cp: 100 },
      evalAfterWhite: { mate: -2 },
      winPctBefore: 59,
      winPctAfter: 0.1,
    })
  );
  assert.equal(res.grade, 'blunder');
});

test('classifies Miss when opponent blundered a winning chance and player missed it', () => {
  const res = classifyMove(
    makeInput({
      evalBeforeWhite: { cp: 350 },
      evalAfterWhite: { cp: 10 },
      winPctBefore: 78,
      winPctAfter: 51,
      prevMoveDeltaWinPct: 28,
    })
  );
  assert.equal(res.grade, 'miss');
});

test('computeSideAccuracy excludes Book moves and rounds cleanly', () => {
  const acc = computeSideAccuracy(
    [
      { side: 'w', grade: 'book', deltaWinPct: 10 },
      { side: 'w', grade: 'best', deltaWinPct: 0 },
      { side: 'w', grade: 'best', deltaWinPct: 0 },
      { side: 'b', grade: 'blunder', deltaWinPct: 35 },
    ],
    'w'
  );
  assert.equal(acc, 100);
  const bAcc = computeSideAccuracy(
    [
      { side: 'w', grade: 'best', deltaWinPct: 0 },
      { side: 'b', grade: 'blunder', deltaWinPct: 35 },
    ],
    'b'
  );
  assert.ok(bAcc < 30 && bAcc >= 0);
});

test('countGradesForSide tallies all 9 badges per side accurately', () => {
  const counts = countGradesForSide(
    [
      { side: 'w', grade: 'book' },
      { side: 'w', grade: 'best' },
      { side: 'w', grade: 'blunder' },
      { side: 'b', grade: 'mistake' },
    ],
    'w'
  );
  assert.equal(Object.keys(counts).length, 9);
  assert.equal(counts.book, 1);
  assert.equal(counts.best, 1);
  assert.equal(counts.blunder, 1);
  assert.equal(counts.mistake, 0);
});
