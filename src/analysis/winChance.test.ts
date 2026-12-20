import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cpToWinPct,
  scoreToWinPct,
  getSideWinPct,
  normalizeScoreToWhite,
  compareScores,
  formatEval,
  moveAccuracyFromDelta,
} from './winChance';

test('cpToWinPct matches exact logistic formula at key points', () => {
  assert.ok(Math.abs(cpToWinPct(0) - 50) < 1e-6, '0cp must equal 50%');
  const p100 = cpToWinPct(100);
  const m100 = cpToWinPct(-100);
  assert.ok(Math.abs(p100 + m100 - 100) < 1e-6, 'Curve must be symmetric around 50%');
  assert.ok(p100 > 58 && p100 < 60, `+100cp should be ~59%, got ${p100}`);
  assert.ok(cpToWinPct(500) > 85 && cpToWinPct(500) < 90, '+500cp should be ~86%');
  assert.ok(cpToWinPct(10000) > 99.9);
  assert.ok(cpToWinPct(-10000) < 0.1);
});

test('forced mate scores map cleanly near 100% / 0% prioritizing shorter mates', () => {
  const m1 = scoreToWinPct({ mate: 1 });
  const m3 = scoreToWinPct({ mate: 3 });
  const m10 = scoreToWinPct({ mate: 10 });
  assert.ok(m1 > m3 && m3 > m10 && m10 >= 99);

  const lm1 = scoreToWinPct({ mate: -1 });
  const lm3 = scoreToWinPct({ mate: -3 });
  const lm10 = scoreToWinPct({ mate: -10 });
  assert.ok(lm1 < lm3 && lm3 < lm10 && lm10 <= 1);
});

test('getSideWinPct handles checkmate delivered and side perspective', () => {
  assert.equal(getSideWinPct({ mate: 0 }, 'w', 'w'), 100);
  assert.equal(getSideWinPct({ mate: 0 }, 'b', 'w'), 0);
  assert.equal(getSideWinPct({ mate: 0 }, 'b', 'b'), 100);
  assert.equal(getSideWinPct({ cp: 200 }, 'w') + getSideWinPct({ cp: 200 }, 'b'), 100);
});

test('normalizeScoreToWhite flips signs for Black to move', () => {
  assert.deepEqual(normalizeScoreToWhite({ cp: 150 }, 'w'), { cp: 150 });
  assert.deepEqual(normalizeScoreToWhite({ cp: 150 }, 'b'), { cp: -150 });
  assert.deepEqual(normalizeScoreToWhite({ mate: 2 }, 'b'), { mate: -2 });
});

test('compareScores ranks shorter mates above longer mates and all mates above cp', () => {
  assert.ok(compareScores({ mate: 1 }, { mate: 3 }) > 0);
  assert.ok(compareScores({ mate: 5 }, { cp: 9000 }) > 0);
  assert.ok(compareScores({ cp: -9000 }, { mate: -5 }) > 0);
  assert.ok(compareScores({ mate: -3 }, { mate: -1 }) > 0);
});

test('formatEval renders clean strings', () => {
  assert.equal(formatEval({ cp: 0 }), '0.0');
  assert.equal(formatEval({ cp: 140 }), '+1.4');
  assert.equal(formatEval({ cp: -235 }), '-2.4');
  assert.equal(formatEval({ mate: 2 }), 'M2');
  assert.equal(formatEval({ mate: -1 }), '-M1');
  assert.equal(formatEval({ mate: 0 }, 'w'), '1–0');
});

test('moveAccuracyFromDelta decreases monotonically from 100%', () => {
  const a0 = moveAccuracyFromDelta(0);
  const a2 = moveAccuracyFromDelta(2);
  const a5 = moveAccuracyFromDelta(5);
  const a10 = moveAccuracyFromDelta(10);
  const a20 = moveAccuracyFromDelta(20);
  assert.equal(Math.round(a0), 100);
  assert.ok(a0 > a2 && a2 > a5 && a5 > a10 && a10 > a20 && a20 > 0);
});
