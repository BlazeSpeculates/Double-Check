import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCoaching, getRescueFeedback, getRescuePrompt } from './coachEngine';

test('generateCoaching returns both Warm and Direct voices for every motif', () => {
  const res = generateCoaching({
    ply: 1,
    moveNumber: 1,
    side: 'w',
    san: 'e4',
    uci: 'e2e4',
    from: 'e2',
    to: 'e4',
    piece: 'p',
    fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    isCheck: false,
    isCheckmate: false,
    evalBeforeWhite: { cp: 30 },
    evalAfterWhite: { cp: 30 },
    winPctBefore: 52,
    winPctAfter: 52,
    deltaWinPct: 0,
    grade: 'book',
    bestMoveUci: 'e2e4',
    bestMoveSan: 'e4',
    pvBefore: [],
    pvAfter: [],
    openingName: 'Italian Game',
  });
  assert.equal(res.motif.type, 'book');
  assert.ok(res.coaching.warm.body.includes('Italian Game'));
  assert.ok(res.coaching.direct.body.includes('Italian Game'));
  assert.notEqual(res.coaching.warm.body, res.coaching.direct.body);
});

test('everyday Best moves rotate deterministically across 3 wording variations', () => {
  const bodies = new Set<string>();
  for (const moveNumber of [1, 2, 3]) {
    const res = generateCoaching({
      ply: moveNumber * 2,
      moveNumber,
      side: 'w',
      san: 'Nf3',
      uci: 'g1f3',
      from: 'g1',
      to: 'f3',
      piece: 'n',
      fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      fenAfter: 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1',
      isCheck: false,
      isCheckmate: false,
      evalBeforeWhite: { cp: 30 },
      evalAfterWhite: { cp: 30 },
      winPctBefore: 52,
      winPctAfter: 52,
      deltaWinPct: 0,
      grade: 'best',
      bestMoveUci: 'g1f3',
      bestMoveSan: 'Nf3',
      pvBefore: [],
      pvAfter: [],
    });
    bodies.add(res.coaching.warm.body);
  }
  assert.equal(bodies.size, 3, 'Expected 3 distinct warm wording variations for Best moves');
});

test('3-Try Rescue prompts and feedback cover all 3 tries clearly', () => {
  const prompt = getRescuePrompt('blunder');
  assert.ok(prompt.warm.includes('stronger move'));
  assert.ok(prompt.direct.includes('Better move'));

  const try1 = getRescueFeedback(1);
  assert.ok(try1.warm.includes('2 tries left'));

  const try2 = getRescueFeedback(2, 'knight', 'f3');
  assert.ok(try2.warm.includes('knight') && try2.warm.includes('f3'));
  assert.ok(try2.warm.includes('1 try left'));

  const try3 = getRescueFeedback(3);
  assert.ok(try3.direct.includes('revealed'));
});
