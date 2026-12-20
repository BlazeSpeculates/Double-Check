import test from 'node:test';
import assert from 'node:assert/strict';
import {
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

test('classifies Brilliant sacrifice (SEE < 0 + top move + >= +200cp)', () => {
  // Position where White plays Bxh7+ sacrificing bishop into pawn/king? Use real Greek Gift-like sacrifice:
  // White B on d3, Black K on g8, pawn h7 undefended except by king
  const fen = 'r1bq1rk1/ppp2ppp/2n2n2/3pp3/8/3B1N2/PPPP1PPP/RNBQ1RK1 w - - 0 1';
  const res = classifyMove(
    makeInput({
      fenBefore: fen,
      uci: 'd3h7',
      from: 'd3',
      to: 'h7',
      bestMoveUci: 'd3h7',
      evalBeforeWhite: { cp: 320 },
      evalAfterWhite: { cp: 350 },
      winPctBefore: 76,
      winPctAfter: 78,
    })
  );
  assert.equal(res.grade, 'brilliant');
});

test('classifies Excellent, Good, Inaccuracy, Mistake, and Blunder boundaries cleanly', () => {
  assert.equal(classifyMove(makeInput({ winPctBefore: 60, winPctAfter: 58 })).grade, 'excellent'); // 2%
  assert.equal(classifyMove(makeInput({ winPctBefore: 60, winPctAfter: 57.5 })).grade, 'good'); // 2.5%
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

test('countGradesForSide tallies badges per side accurately', () => {
  const counts = countGradesForSide(
    [
      { side: 'w', grade: 'book' },
      { side: 'w', grade: 'best' },
      { side: 'w', grade: 'blunder' },
      { side: 'b', grade: 'mistake' },
    ],
    'w'
  );
  assert.equal(counts.book, 1);
  assert.equal(counts.best, 1);
  assert.equal(counts.blunder, 1);
  assert.equal(counts.mistake, 0);
});
