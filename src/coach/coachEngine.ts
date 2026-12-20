import type { CoachingCopy, MoveGrade, TacticalMotif } from '../types';
import { detectTopMotif, type MotifContext } from '../tactics/motifs';
import { renderCoaching } from './templates';

export interface CoachResult {
  motif: TacticalMotif;
  coaching: {
    warm: CoachingCopy;
    direct: CoachingCopy;
  };
}

/**
 * Pure deterministic coaching engine.
 * Selects the highest-priority tactical/positional motif and renders both voice modes.
 */
export function generateCoaching(ctx: MotifContext): CoachResult {
  const motif = detectTopMotif(ctx);
  const coaching = renderCoaching(motif, ctx.grade, ctx.moveNumber);
  return { motif, coaching };
}

/**
 * Helper to fetch the active voice copy from an analyzed move.
 */
export function getRescueFeedback(
  triesUsed: number,
  originPieceName?: string,
  originSquare?: string
): { warm: string; direct: string } {
  if (triesUsed === 1) {
    return {
      warm: 'Not quite — look again at checks, captures, or undefended pieces. (2 tries left)',
      direct: 'Not best. Check checks, captures, and loose pieces. (2 tries left)',
    };
  }
  if (triesUsed === 2) {
    const pieceLabel = originPieceName ?? 'piece';
    const sqLabel = originSquare ?? 'the highlighted square';
    return {
      warm: `Try moving your ${pieceLabel} on ${sqLabel}. (1 try left)`,
      direct: `Hint: move the ${pieceLabel} on ${sqLabel}. (1 try left)`,
    };
  }
  return {
    warm: "Good try! Here's the stronger move and why it works.",
    direct: 'Answer revealed.',
  };
}

export function getRescuePrompt(grade: MoveGrade): { warm: string; direct: string } {
  const label =
    grade === 'miss'
      ? 'There was a winning chance here!'
      : 'There was a stronger move here!';
  return {
    warm: `${label} Want to try finding it, or should I show you?`,
    direct: 'Better move available. Find it yourself or reveal?',
  };
}

export function getRescueSolvedCopy(): { warm: string; direct: string } {
  return {
    warm: 'Nailed it! You found the stronger move on your own.',
    direct: 'Solved. Stronger move found.',
  };
}
