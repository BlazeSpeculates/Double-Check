import { Chess } from 'chess.js';
import type { Color } from '@lichess-org/chessground/types';
import type { ParsedPly } from '../types';

export interface WheelStepState {
  accumulatedDelta: number;
  lastStepAt: number;
  lastEventAt: number;
}

export function createWheelStepState(): WheelStepState {
  return {
    accumulatedDelta: 0,
    lastStepAt: 0,
    lastEventAt: 0,
  };
}

/**
 * Leading-edge wheel step detector tuned for both discrete mouse wheels and trackpads:
 * - Resets stale gesture inertia after 180ms idle
 * - Fires immediately on discrete wheel ticks (deltaMode !== 0 or |deltaY| >= 50)
 *   or as soon as accumulated |deltaY| reaches 35
 * - Uses a brief 38ms guard between steps so scrolling feels crisp and instantaneous
 * Returns +1 (next), -1 (previous), or 0 (wait).
 */
export function processWheelDelta(
  state: WheelStepState,
  deltaX: number,
  deltaY: number,
  deltaMode: number,
  now: number
): -1 | 0 | 1 {
  // Ignore mostly-horizontal gestures with negligible vertical movement
  if (Math.abs(deltaY) < 1 || (Math.abs(deltaX) > Math.abs(deltaY) * 1.5 && Math.abs(deltaY) < 8)) {
    return 0;
  }

  // Clear stale tail after brief pause
  if (now - state.lastEventAt > 180) {
    state.accumulatedDelta = 0;
  }
  state.lastEventAt = now;

  // Brief 38ms guard prevents a single trackpad burst from skipping multiple plies at once
  if (now - state.lastStepAt < 38) {
    return 0;
  }

  // Flipping scroll direction immediately clears prior momentum
  if (
    state.accumulatedDelta !== 0 &&
    Math.sign(deltaY) !== Math.sign(state.accumulatedDelta)
  ) {
    state.accumulatedDelta = 0;
  }

  state.accumulatedDelta += deltaY;

  const isDiscreteTick = deltaMode !== 0 || Math.abs(deltaY) >= 50;
  if (!isDiscreteTick && Math.abs(state.accumulatedDelta) < 35) {
    return 0;
  }

  const direction: -1 | 1 =
    (isDiscreteTick ? deltaY : state.accumulatedDelta) > 0 ? 1 : -1;
  state.accumulatedDelta = 0;
  state.lastStepAt = now;
  return direction;
}

export interface PrecomputedBoardState {
  fen: string;
  lastMove: { from: string; to: string } | null;
  turnColor: Color;
  inCheck: boolean;
}

/**
 * Precomputes FEN, lastMove, turnColor, and check status for every ply `0..N` once per game load,
 * eliminating per-scroll `chess.js` instantiation and replay during rapid wheel navigation.
 */
export function precomputeGameBoardStates(
  initialFen: string,
  plies: ReadonlyArray<Pick<ParsedPly, 'fenAfter' | 'from' | 'to'>>
): PrecomputedBoardState[] {
  const states: PrecomputedBoardState[] = [];

  try {
    const startChess = new Chess(initialFen);
    states.push({
      fen: initialFen,
      lastMove: null,
      turnColor: startChess.turn() === 'w' ? 'white' : 'black',
      inCheck: startChess.inCheck(),
    });
  } catch {
    states.push({
      fen: initialFen,
      lastMove: null,
      turnColor: 'white',
      inCheck: false,
    });
  }

  for (const ply of plies) {
    let turnColor: Color = 'white';
    let inCheck = false;
    try {
      const c = new Chess(ply.fenAfter);
      turnColor = c.turn() === 'w' ? 'white' : 'black';
      inCheck = c.inCheck();
    } catch {
      // Ignore malformed FEN edge cases
    }
    states.push({
      fen: ply.fenAfter,
      lastMove: { from: ply.from, to: ply.to },
      turnColor,
      inCheck,
    });
  }

  return states;
}
