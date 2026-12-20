import type { CoachingCopy, MoveGrade, TacticalMotif } from '../types';
import { GRADE_META } from '../analysis/grading';

type Params = TacticalMotif['params'];

interface VoiceTemplates {
  warm: (p: Params, grade: MoveGrade, moveNumber: number) => { headline: string; body: string };
  direct: (p: Params, grade: MoveGrade, moveNumber: number) => { headline: string; body: string };
}

function pickVariant<T>(variants: T[], seed: number): T {
  const idx = Math.abs(seed) % variants.length;
  return variants[idx];
}

const TEMPLATES: Record<TacticalMotif['type'], VoiceTemplates> = {
  book: {
    warm: (p) => ({
      headline: 'Right from the textbook',
      body: p.openingName
        ? `Great start! ${p.playedMove} follows the classic ${p.openingName}.`
        : `Right from the opening book! ${p.playedMove} is well-tested theory.`,
    }),
    direct: (p) => ({
      headline: 'Book move',
      body: p.openingName ? `Book move: ${p.openingName}.` : `Book move: ${p.playedMove}.`,
    }),
  },

  best: {
    warm: (p, _g, moveNum) =>
      pickVariant(
        [
          {
            headline: 'Spot on',
            body: `${p.playedMove} was the strongest move on the board.`,
          },
          {
            headline: 'Top engine choice',
            body: `Nicely played! ${p.playedMove} keeps maximum pressure in this position.`,
          },
          {
            headline: 'Bullseye',
            body: `You found the exact top move with ${p.playedMove}. Keep that rhythm going!`,
          },
        ],
        moveNum
      ),
    direct: (p, _g, moveNum) =>
      pickVariant(
        [
          { headline: 'Best move', body: `Best move. Keeps maximum pressure.` },
          { headline: 'Best move', body: `${p.playedMove} matches the top engine choice.` },
          { headline: 'Best move', body: `Strongest continuation with ${p.playedMove}.` },
        ],
        moveNum
      ),
  },

  excellent: {
    warm: (p, _g, moveNum) =>
      pickVariant(
        [
          {
            headline: 'Really nice choice',
            body: `${p.playedMove} is nearly just as strong as the top engine move${p.bestMove ? ` (${p.bestMove})` : ''}.`,
          },
          {
            headline: 'Very sharp',
            body: `Great feel for the position—${p.playedMove} stays right in step with the best plan.`,
          },
          {
            headline: 'Smooth move',
            body: `Hard to argue with ${p.playedMove}. Virtually no advantage slipped away.`,
          },
        ],
        moveNum
      ),
    direct: (p, _g, moveNum) =>
      pickVariant(
        [
          { headline: 'Excellent', body: `Virtually equal to the best move.` },
          { headline: 'Excellent', body: `${p.playedMove} loses almost nothing.` },
          { headline: 'Excellent', body: `Strong alternative${p.bestMove ? ` to ${p.bestMove}` : ''}.` },
        ],
        moveNum
      ),
  },

  good: {
    warm: (p, _g, moveNum) =>
      pickVariant(
        [
          {
            headline: 'Solid move',
            body: `${p.playedMove} keeps things steady and playable${p.bestMove ? `, though ${p.bestMove} was slightly crisper` : ''}.`,
          },
          {
            headline: 'Steady choice',
            body: `A sensible move with ${p.playedMove}—just a tiny edge slipped away.`,
          },
          {
            headline: 'Totally fine',
            body: `${p.playedMove} keeps you comfortably in the game.`,
          },
        ],
        moveNum
      ),
    direct: (p, _g, moveNum) =>
      pickVariant(
        [
          { headline: 'Good move', body: `Minor edge lost.` },
          { headline: 'Good move', body: `${p.playedMove} is playable${p.bestMove ? `; ${p.bestMove} was a touch sharper` : ''}.` },
          { headline: 'Good move', body: `Small drop in accuracy.` },
        ],
        moveNum
      ),
  },

  great_only_move: {
    warm: (p) => ({
      headline: 'What a find',
      body: `${p.playedMove} was the only move that really worked here—everything else lost ground.`,
    }),
    direct: (p) => ({
      headline: 'Only move',
      body: `${p.playedMove} holds or wins the game; alternatives lose.`,
    }),
  },

  brilliant_sacrifice: {
    warm: (p) => ({
      headline: 'Bold and brilliant',
      body: `Sacrificing your ${p.piece ?? 'piece'} with ${p.playedMove} breaks the position wide open for a winning attack!`,
    }),
    direct: (p) => ({
      headline: 'Brilliant sacrifice',
      body: `${p.playedMove} gives up material to force a winning advantage.`,
    }),
  },

  missed_mate_in_1: {
    warm: (p) => ({
      headline: 'Checkmate was waiting',
      body: `Checkmate was right there! ${p.mateMove} would have ended the game immediately.`,
    }),
    direct: (p) => ({
      headline: 'Missed mate in 1',
      body: `Missed mate in 1: ${p.mateMove} wins on the spot.`,
    }),
  },

  allowed_mate_in_1: {
    warm: (p) => ({
      headline: 'Watch out for mate',
      body: `Ooh, careful—${p.playedMove} lets ${p.opponentSide ?? 'your opponent'} finish the game right away with ${p.mateMove}.`,
    }),
    direct: (p) => ({
      headline: 'Allows mate in 1',
      body: `Allows mate in 1 (${p.mateMove}).`,
    }),
  },

  back_rank_threat: {
    warm: (p) => ({
      headline: 'Back-rank danger',
      body: `Keep an eye on your back rank! Your king had no escape behind its pawns, allowing ${p.mateMove}.`,
    }),
    direct: (p) => ({
      headline: 'Back-rank threat',
      body: `Back-rank mate threat: ${p.mateMove} catches the trapped king.`,
    }),
  },

  discovered_attack: {
    warm: (p) => ({
      headline: 'Clever discovery',
      body: `Moving your ${p.piece ?? 'piece'} to ${p.pieceSquare} uncovers your ${p.sliderPiece} on ${p.sliderSquare} aimed straight at the ${p.targetPiece} on ${p.targetSquare}.`,
    }),
    direct: (p) => ({
      headline: 'Discovered attack',
      body: `${p.playedMove} opens the ${p.sliderSquare} ${p.sliderPiece} onto the ${p.targetSquare} ${p.targetPiece}.`,
    }),
  },

  fork: {
    warm: (p) => ({
      headline: 'Double attack',
      body: `Sneaky tactic! ${p.playedMove} forks both the ${p.targetPiece} on ${p.targetSquare} and the ${p.secondTargetPiece} on ${p.secondTargetSquare} at the same time.`,
    }),
    direct: (p) => ({
      headline: 'Fork',
      body: `${p.playedMove} attacks the ${p.targetSquare} ${p.targetPiece} and ${p.secondTargetSquare} ${p.secondTargetPiece}.`,
    }),
  },

  pin: {
    warm: (p) => ({
      headline: 'Pinning a defender',
      body: `Nice idea—${p.playedMove} pins the ${p.pinnedPiece} on ${p.pinnedSquare} to the ${p.behindPiece} on ${p.behindSquare}. If it moves, the ${p.behindPiece} falls.`,
    }),
    direct: (p) => ({
      headline: 'Pin',
      body: `${p.playedMove} locks the ${p.pinnedSquare} ${p.pinnedPiece} to the ${p.behindSquare} ${p.behindPiece}.`,
    }),
  },

  skewer: {
    warm: (p) => ({
      headline: 'Sharp skewer',
      body: `Great skewer! ${p.playedMove} forces the ${p.targetPiece} on ${p.targetSquare} aside so you can pick up the ${p.behindPiece} on ${p.behindSquare} right behind it.`,
    }),
    direct: (p) => ({
      headline: 'Skewer',
      body: `${p.playedMove} drives the ${p.targetSquare} ${p.targetPiece} away to target the ${p.behindSquare} ${p.behindPiece}.`,
    }),
  },

  removing_defender: {
    warm: (p) => ({
      headline: 'Clearing away the guard',
      body: `Smart tactic—${p.playedMove} eliminates the ${p.defenderPiece} guarding the ${p.targetPiece} on ${p.targetSquare}, leaving it ready to win next.`,
    }),
    direct: (p) => ({
      headline: 'Removes the defender',
      body: `${p.playedMove} clears the guard on the ${p.targetSquare} ${p.targetPiece}.`,
    }),
  },

  hanging_piece: {
    warm: (p) => ({
      headline: `Left a ${p.piece ?? 'piece'} hanging`,
      body: `Careful—${p.playedMove} left your ${p.piece ?? 'piece'} on ${p.pieceSquare} unprotected, letting ${p.opponentSide ?? 'your opponent'} pick it up with ${p.opponentReply}.`,
    }),
    direct: (p) => ({
      headline: `Hangs the ${p.pieceSquare} ${p.piece ?? 'piece'}`,
      body: `Hangs the ${p.pieceSquare} ${p.piece ?? 'piece'}. ${p.opponentSide ?? 'Opponent'} wins it with ${p.opponentReply}.`,
    }),
  },

  missed_capture: {
    warm: (p) => ({
      headline: 'Free material missed',
      body: `So close! You had a chance to win the ${p.targetPiece} on ${p.targetSquare} with ${p.bestMove}.`,
    }),
    direct: (p) => ({
      headline: `Missed ${p.targetPiece} capture`,
      body: `Missed ${p.targetPiece} on ${p.targetSquare}: ${p.bestMove} wins material.`,
    }),
  },

  passed_pawn_push: {
    warm: (p) => ({
      headline: 'Dangerous passed pawn',
      body: `Big push! Your pawn on ${p.pawnSquare} has no enemy pawns left to block it—it is marching straight toward promotion.`,
    }),
    direct: (p) => ({
      headline: 'Passed pawn push',
      body: `Passed pawn: ${p.pawnSquare} advances with no opposing pawns in front.`,
    }),
  },

  early_castling: {
    warm: (p) => ({
      headline: 'Time to tuck the king away',
      body: `Getting your king safe early makes everything easier! Castling with ${p.bestMove} secures your king and brings your rook into the game.`,
    }),
    direct: (p) => ({
      headline: 'King safety',
      body: `Consider ${p.bestMove} to secure the king and activate the rook.`,
    }),
  },

  repeated_opening_piece: {
    warm: (p) => ({
      headline: 'Develop the rest of your team',
      body: `Try not to move the same ${p.piece ?? 'piece'} twice so early. Bringing out a new piece like ${p.bestMove} gets more of your army into the fight.`,
    }),
    direct: (p) => ({
      headline: 'Opening habit',
      body: `Avoid moving the same ${p.piece ?? 'piece'} twice early. Develop with ${p.bestMove}.`,
    }),
  },

  fallback: {
    warm: (p, grade) => {
      const label = GRADE_META[grade].label.toLowerCase();
      if (grade === 'blunder') {
        return {
          headline: 'Tough turning point',
          body: p.bestMove
            ? `${p.playedMove} gave ${p.opponentSide ?? 'your opponent'} a big chance. ${p.bestMove} would have kept your position much safer.`
            : `${p.playedMove} was a major swing for ${p.opponentSide ?? 'your opponent'}.`,
        };
      }
      if (grade === 'mistake') {
        return {
          headline: 'A stumble here',
          body: p.bestMove
            ? `That ${label} let ${p.opponentSide ?? 'your opponent'} gain ground. ${p.bestMove} was the stronger way to play.`
            : `${p.playedMove} handed ${p.opponentSide ?? 'your opponent'} a real advantage.`,
        };
      }
      if (grade === 'miss') {
        return {
          headline: 'Chance slipped by',
          body: p.bestMove
            ? `You had a winning idea right here! ${p.bestMove} would have put you firmly ahead.`
            : `A strong opportunity slipped past on ${p.playedMove}.`,
        };
      }
      return {
        headline: 'Small slip',
        body: p.bestMove
          ? `Not a big blunder—just gave ${p.opponentSide ?? 'your opponent'} a little more breathing room. ${p.bestMove} kept tighter control.`
          : `${p.playedMove} eased the pressure slightly.`,
      };
    },
    direct: (p, grade) => {
      const label = GRADE_META[grade].label;
      return {
        headline: label,
        body: p.bestMove
          ? `${label}. Loses momentum; ${p.bestMove} was stronger.`
          : `${label}. ${p.playedMove} gave up ground.`,
      };
    },
  },
};

export function renderCoaching(
  motif: TacticalMotif,
  grade: MoveGrade,
  moveNumber: number
): { warm: CoachingCopy; direct: CoachingCopy } {
  const tpl = TEMPLATES[motif.type] ?? TEMPLATES.fallback;
  const warm = tpl.warm(motif.params, grade, moveNumber);
  const direct = tpl.direct(motif.params, grade, moveNumber);
  return {
    warm: { ...warm, motif: motif.type, grade },
    direct: { ...direct, motif: motif.type, grade },
  };
}
