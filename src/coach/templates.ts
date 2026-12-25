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

export function isPositiveGrade(grade: MoveGrade): boolean {
  return (
    grade === 'brilliant' ||
    grade === 'great' ||
    grade === 'best' ||
    grade === 'good' ||
    grade === 'book'
  );
}

function strongerTail(bestMove?: string): string {
  return bestMove ? `, though ${bestMove} was stronger here.` : ', though a stronger move was available.';
}

function directStrongerTail(bestMove?: string): string {
  return bestMove ? `, but ${bestMove} was stronger.` : ', but a stronger move existed.';
}

const TEMPLATES: Record<TacticalMotif['type'], VoiceTemplates> = {
  checkmate: {
    warm: (p) => ({
      headline: 'Checkmate!',
      body: p.side
        ? `${p.playedMove} delivers checkmate and ends the game. ${p.side} wins!`
        : `${p.playedMove} delivers checkmate and ends the game.`,
    }),
    direct: (p) => ({
      headline: 'Checkmate',
      body: p.side
        ? `${p.playedMove} is checkmate and ends the game. ${p.side} wins.`
        : `${p.playedMove} is checkmate and ends the game.`,
    }),
  },

  stalemate: {
    warm: (p, grade) => {
      const tail =
        !isPositiveGrade(grade) && p.bestMove ? ` ${p.bestMove} was the engine's top move.` : '';
      return {
        headline: 'Stalemate — draw',
        body: `${p.playedMove} leaves ${p.opponentSide ?? 'your opponent'} with no legal moves and not in check, so the game ends in a draw by stalemate.${tail}`,
      };
    },
    direct: (p, grade) => {
      const tail = !isPositiveGrade(grade) && p.bestMove ? ` Engine #1: ${p.bestMove}.` : '';
      return {
        headline: 'Stalemate',
        body: `${p.playedMove} is stalemate and ends the game in a draw.${tail}`,
      };
    },
  },

  draw_repetition: {
    warm: (p, grade) => {
      const tail =
        !isPositiveGrade(grade) && p.bestMove ? ` ${p.bestMove} was the engine's top move.` : '';
      return {
        headline: 'Draw by repetition',
        body: `${p.playedMove} repeats the position a third time, ending the game in a draw.${tail}`,
      };
    },
    direct: (p, grade) => {
      const tail = !isPositiveGrade(grade) && p.bestMove ? ` Engine #1: ${p.bestMove}.` : '';
      return {
        headline: 'Threefold repetition',
        body: `${p.playedMove} reaches threefold repetition and ends the game in a draw.${tail}`,
      };
    },
  },

  draw_insufficient: {
    warm: (p, grade) => {
      const tail =
        !isPositiveGrade(grade) && p.bestMove ? ` ${p.bestMove} was the engine's top move.` : '';
      return {
        headline: 'Draw — insufficient material',
        body: `${p.playedMove} leaves insufficient material for either side to checkmate, so the game ends in a draw.${tail}`,
      };
    },
    direct: (p, grade) => {
      const tail = !isPositiveGrade(grade) && p.bestMove ? ` Engine #1: ${p.bestMove}.` : '';
      return {
        headline: 'Insufficient material',
        body: `${p.playedMove} leaves insufficient material and ends the game in a draw.${tail}`,
      };
    },
  },

  draw_fifty_move: {
    warm: (p, grade) => {
      const tail =
        !isPositiveGrade(grade) && p.bestMove ? ` ${p.bestMove} was the engine's top move.` : '';
      return {
        headline: 'Draw — 50-move rule',
        body: `${p.playedMove} completes 50 moves without a pawn move or capture, ending the game in a draw.${tail}`,
      };
    },
    direct: (p, grade) => {
      const tail = !isPositiveGrade(grade) && p.bestMove ? ` Engine #1: ${p.bestMove}.` : '';
      return {
        headline: '50-move rule',
        body: `${p.playedMove} reaches the 50-move rule and ends the game in a draw.${tail}`,
      };
    },
  },

  draw: {
    warm: (p, grade) => {
      const tail =
        !isPositiveGrade(grade) && p.bestMove ? ` ${p.bestMove} was the engine's top move.` : '';
      return {
        headline: 'Draw',
        body: `${p.playedMove} ends the game in a draw.${tail}`,
      };
    },
    direct: (p, grade) => {
      const tail = !isPositiveGrade(grade) && p.bestMove ? ` Engine #1: ${p.bestMove}.` : '';
      return {
        headline: 'Draw',
        body: `${p.playedMove} ends the game in a draw.${tail}`,
      };
    },
  },

  book: {
    warm: (p) => ({
      headline: 'Opening book',
      body: p.openingName
        ? `${p.playedMove} matches the opening book for ${p.openingName}.`
        : `${p.playedMove} is listed in the opening book.`,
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
            headline: 'Top engine move',
            body: `${p.playedMove} matches Stockfish's top choice here.`,
          },
          {
            headline: 'Best move',
            body: `Nice find — ${p.playedMove} is Stockfish's #1 move in this position.`,
          },
          {
            headline: 'Exact match',
            body: `${p.playedMove} is the strongest move according to Stockfish.`,
          },
        ],
        moveNum
      ),
    direct: (p, _g, moveNum) =>
      pickVariant(
        [
          { headline: 'Best move', body: `${p.playedMove} is Stockfish's top move.` },
          { headline: 'Best move', body: `${p.playedMove} matches the #1 engine choice.` },
          { headline: 'Best move', body: `Top engine choice: ${p.playedMove}.` },
        ],
        moveNum
      ),
  },

  good: {
    warm: (p, _g, moveNum) =>
      pickVariant(
        [
          {
            headline: 'Good move',
            body: p.bestMove
              ? `${p.playedMove} stays within 10% win chance of Stockfish's top choice (${p.bestMove}).`
              : `${p.playedMove} stays within 10% win chance of the top engine line.`,
          },
          {
            headline: 'Small gap',
            body: p.bestMove
              ? `${p.playedMove} loses less than 10% win chance. Stockfish preferred ${p.bestMove}.`
              : `${p.playedMove} loses less than 10% win chance.`,
          },
          {
            headline: 'Close to best',
            body: p.bestMove
              ? `Close to the engine line — ${p.bestMove} was Stockfish's #1 move.`
              : `${p.playedMove} stays close to the top engine evaluation.`,
          },
        ],
        moveNum
      ),
    direct: (p, _g, moveNum) =>
      pickVariant(
        [
          {
            headline: 'Good move',
            body: p.bestMove
              ? `Under 10% win-chance loss. Engine #1: ${p.bestMove}.`
              : `Under 10% win-chance loss.`,
          },
          {
            headline: 'Good move',
            body: p.bestMove
              ? `${p.playedMove} is within 10% win chance of ${p.bestMove}.`
              : `${p.playedMove} stays within 10% win chance.`,
          },
          {
            headline: 'Good move',
            body: p.bestMove ? `Minor eval drop. Top move: ${p.bestMove}.` : `Minor eval drop.`,
          },
        ],
        moveNum
      ),
  },

  great_only_move: {
    warm: (p) => ({
      headline: 'Only strong move',
      body: `${p.playedMove} is the engine's top choice, and the next best move drops at least 20% in win chance into a worse outcome zone.`,
    }),
    direct: (p) => ({
      headline: 'Only move',
      body: `${p.playedMove} leads the second-best engine move by at least 20% win chance.`,
    }),
  },

  brilliant_sacrifice: {
    warm: (p) => ({
      headline: 'Sound sacrifice',
      body: `${p.playedMove} sacrifices a ${p.piece ?? 'piece'} while matching or staying within 2% win chance of Stockfish's top move.`,
    }),
    direct: (p) => ({
      headline: 'Brilliant sacrifice',
      body: `${p.playedMove} sacrifices a ${p.piece ?? 'piece'} and stays sound in the engine evaluation.`,
    }),
  },

  missed_mate_in_1: {
    warm: (p) => ({
      headline: 'Mate in 1 missed',
      body: `${p.mateMove} would have delivered checkmate in one move.`,
    }),
    direct: (p) => ({
      headline: 'Missed mate in 1',
      body: `Missed mate in 1: ${p.mateMove} is checkmate.`,
    }),
  },

  allowed_mate_in_1: {
    warm: (p) => ({
      headline: 'Allows mate in 1',
      body: `${p.playedMove} allows ${p.opponentSide ?? 'your opponent'} to deliver checkmate in one move with ${p.mateMove}.`,
    }),
    direct: (p) => ({
      headline: 'Allows mate in 1',
      body: `Allows mate in 1 (${p.mateMove}).`,
    }),
  },

  back_rank_threat: {
    warm: (p) => ({
      headline: 'Back-rank danger',
      body: `${p.playedMove} leaves your king on the back rank behind its pawns, allowing ${p.mateMove} toward a forced checkmate.`,
    }),
    direct: (p) => ({
      headline: 'Back-rank threat',
      body: `Back-rank mate threat: ${p.mateMove} targets the king on the back rank.`,
    }),
  },

  discovered_attack: {
    warm: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Discovery falls short',
          body: `${p.playedMove} opens your ${p.sliderPiece} on ${p.sliderSquare} toward the ${p.targetPiece} on ${p.targetSquare}${strongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Discovered attack',
        body: `Moving your ${p.piece ?? 'piece'} to ${p.pieceSquare} opens the line from your ${p.sliderPiece} on ${p.sliderSquare} to the ${p.targetPiece} on ${p.targetSquare}.`,
      };
    },
    direct: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Discovered attack (inaccurate)',
          body: `Opens ${p.sliderSquare} ${p.sliderPiece} on ${p.targetSquare} ${p.targetPiece}${directStrongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Discovered attack',
        body: `${p.playedMove} opens the ${p.sliderSquare} ${p.sliderPiece} onto the ${p.targetSquare} ${p.targetPiece}.`,
      };
    },
  },

  fork: {
    warm: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Fork falls short',
          body: `${p.playedMove} attacks both the ${p.targetPiece} on ${p.targetSquare} and the ${p.secondTargetPiece} on ${p.secondTargetSquare}${strongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Double attack',
        body: `${p.playedMove} attacks both the ${p.targetPiece} on ${p.targetSquare} and the ${p.secondTargetPiece} on ${p.secondTargetSquare}.`,
      };
    },
    direct: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Fork (suboptimal)',
          body: `Forks ${p.targetSquare} ${p.targetPiece} and ${p.secondTargetSquare} ${p.secondTargetPiece}${directStrongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Fork',
        body: `${p.playedMove} attacks the ${p.targetSquare} ${p.targetPiece} and ${p.secondTargetSquare} ${p.secondTargetPiece}.`,
      };
    },
  },

  pin: {
    warm: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Pin falls short',
          body: `${p.playedMove} pins the ${p.pinnedPiece} on ${p.pinnedSquare} in front of the ${p.behindPiece} on ${p.behindSquare}${strongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Pinning a piece',
        body: `${p.playedMove} pins the ${p.pinnedPiece} on ${p.pinnedSquare} in front of the ${p.behindPiece} on ${p.behindSquare}.`,
      };
    },
    direct: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Pin (suboptimal)',
          body: `Pin on ${p.pinnedSquare} ${p.pinnedPiece}${directStrongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Pin',
        body: `${p.playedMove} pins the ${p.pinnedSquare} ${p.pinnedPiece} in front of the ${p.behindSquare} ${p.behindPiece}.`,
      };
    },
  },

  skewer: {
    warm: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Skewer falls short',
          body: `${p.playedMove} skewers the ${p.targetPiece} on ${p.targetSquare} and the ${p.behindPiece} on ${p.behindSquare}${strongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Skewer',
        body: `${p.playedMove} attacks the ${p.targetPiece} on ${p.targetSquare} with the ${p.behindPiece} on ${p.behindSquare} directly behind it.`,
      };
    },
    direct: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Skewer (suboptimal)',
          body: `Skewer on ${p.targetSquare} ${p.targetPiece}${directStrongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Skewer',
        body: `${p.playedMove} attacks the ${p.targetSquare} ${p.targetPiece} with the ${p.behindSquare} ${p.behindPiece} behind it.`,
      };
    },
  },

  removing_defender: {
    warm: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Trade falls short',
          body: `${p.playedMove} captures the ${p.defenderPiece} guarding the ${p.targetPiece} on ${p.targetSquare}${strongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Removing the defender',
        body: `${p.playedMove} captures the ${p.defenderPiece} guarding the ${p.targetPiece} on ${p.targetSquare}, leaving that square undefended.`,
      };
    },
    direct: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Removes defender (suboptimal)',
          body: `Clears guard on ${p.targetSquare} ${p.targetPiece}${directStrongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Removes the defender',
        body: `${p.playedMove} clears the sole defender of the ${p.targetSquare} ${p.targetPiece}.`,
      };
    },
  },

  hanging_piece: {
    warm: (p) => ({
      headline: `Left a ${p.piece ?? 'piece'} hanging`,
      body: `${p.playedMove} leaves your ${p.piece ?? 'piece'} on ${p.pieceSquare} vulnerable to ${p.opponentReply}, which wins material.`,
    }),
    direct: (p) => ({
      headline: `Hangs the ${p.pieceSquare} ${p.piece ?? 'piece'}`,
      body: `Hangs the ${p.pieceSquare} ${p.piece ?? 'piece'}. ${p.opponentSide ?? 'Opponent'} wins material with ${p.opponentReply}.`,
    }),
  },

  missed_capture: {
    warm: (p) => ({
      headline: 'Missed material capture',
      body: `${p.bestMove} would have won material by capturing the ${p.targetPiece} on ${p.targetSquare}.`,
    }),
    direct: (p) => ({
      headline: `Missed ${p.targetPiece} capture`,
      body: `Missed ${p.targetPiece} on ${p.targetSquare}: ${p.bestMove} wins material.`,
    }),
  },

  passed_pawn_push: {
    warm: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Passed pawn pushed',
          body: `Your pawn on ${p.pawnSquare} has no opposing pawns ahead on its file or adjacent files${strongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Passed pawn',
        body: `Your pawn on ${p.pawnSquare} has no opposing pawns ahead on its file or adjacent files.`,
      };
    },
    direct: (p, grade) => {
      if (!isPositiveGrade(grade)) {
        return {
          headline: 'Passed pawn (suboptimal)',
          body: `Passed pawn on ${p.pawnSquare}${directStrongerTail(p.bestMove)}`,
        };
      }
      return {
        headline: 'Passed pawn push',
        body: `Passed pawn: ${p.pawnSquare} has no opposing pawns ahead on its file or adjacent files.`,
      };
    },
  },

  early_castling: {
    warm: (p) => ({
      headline: 'Castling was best',
      body: `Castling with ${p.bestMove} was legal here and was Stockfish's top move.`,
    }),
    direct: (p) => ({
      headline: 'Castling preferred',
      body: `Top engine move: ${p.bestMove}.`,
    }),
  },

  repeated_opening_piece: {
    warm: (p) => ({
      headline: 'Same piece moved again',
      body: `That ${p.piece ?? 'piece'} had already moved earlier while at least two minor pieces remain on their starting squares. Stockfish preferred ${p.bestMove}.`,
    }),
    direct: (p) => ({
      headline: 'Repeated opening move',
      body: `${p.piece ?? 'Piece'} moved again with minor pieces still on starting squares. Engine #1: ${p.bestMove}.`,
    }),
  },

  fallback: {
    warm: (p, grade) => {
      const label = GRADE_META[grade].label.toLowerCase();
      if (grade === 'blunder') {
        return {
          headline: 'Big evaluation drop',
          body: p.bestMove
            ? `${p.playedMove} dropped significant evaluation for ${p.side ?? 'your side'}. Stockfish preferred ${p.bestMove}.`
            : `${p.playedMove} dropped significant evaluation for ${p.side ?? 'your side'}.`,
        };
      }
      if (grade === 'mistake') {
        return {
          headline: 'Evaluation dropped',
          body: p.bestMove
            ? `${p.playedMove} was a ${label} by engine evaluation. Stockfish preferred ${p.bestMove}.`
            : `${p.playedMove} was a ${label} by engine evaluation.`,
        };
      }
      if (grade === 'miss') {
        return {
          headline: 'Stronger move available',
          body: p.bestMove
            ? `Stockfish preferred ${p.bestMove}, which scored clearly higher than ${p.playedMove}.`
            : `${p.playedMove} missed a higher-scoring engine move.`,
        };
      }
      return {
        headline: 'Small evaluation drop',
        body: p.bestMove
          ? `${p.playedMove} lost some win chance compared to the top engine line. Stockfish preferred ${p.bestMove}.`
          : `${p.playedMove} lost some win chance compared to the top engine line.`,
      };
    },
    direct: (p, grade) => {
      const label = GRADE_META[grade].label;
      return {
        headline: label,
        body: p.bestMove
          ? `${label}. Top engine move: ${p.bestMove}.`
          : `${label}. ${p.playedMove} dropped evaluation.`,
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
