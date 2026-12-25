import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCoaching, getRescueFeedback, getRescuePrompt } from './coachEngine';
import { parsePgnGame } from '../analysis/pgnParser';
import { buildGameReview } from '../analysis/reviewPipeline';
import type { PositionAnalysis } from '../types';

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

function buildMockPositions(pgn: string): { parsed: Extract<ReturnType<typeof parsePgnGame>, { ok: true }>; analyses: PositionAnalysis[] } {
  const parsed = parsePgnGame(pgn);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) throw new Error('Failed to parse test PGN');
  const analyses: PositionAnalysis[] = [
    {
      fen: parsed.game.initialFen,
      depth: 14,
      bestMoveUci: parsed.game.plies[0].uci,
      lines: [{ multipv: 1, depth: 14, score: { cp: 20 }, uciMoves: [parsed.game.plies[0].uci] }],
    },
    ...parsed.game.plies.map((p, idx) => ({
      fen: p.fenAfter,
      depth: 14,
      bestMoveUci: parsed.game.plies[idx + 1]?.uci ?? null,
      lines: [
        {
          multipv: 1,
          depth: 14,
          score: p.isCheckmate ? { mate: 0 } : { cp: 0 },
          uciMoves: parsed.game.plies[idx + 1] ? [parsed.game.plies[idx + 1].uci] : [],
        },
      ],
    })),
  ];
  return { parsed, analyses };
}

test('checkmate move reports checkmate and ending the game in both Warm and Direct voices', () => {
  // Scholar's Mate (White delivers checkmate)
  const scholars = buildMockPositions('1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#');
  assert.equal(scholars.parsed.game.result, '1-0');
  const scholarsReview = buildGameReview(scholars.parsed.game, scholars.analyses, 'w', 14, 'stockfish-19-lite');
  const mateWhite = scholarsReview.moves[scholarsReview.moves.length - 1];
  assert.equal(mateWhite.motif.type, 'checkmate');
  assert.equal(mateWhite.showMeWhy, null);
  assert.match(mateWhite.coaching.warm.body, /checkmate/i);
  assert.match(mateWhite.coaching.warm.body, /ends the game/i);
  assert.match(mateWhite.coaching.warm.body, /White wins/i);
  assert.match(mateWhite.coaching.direct.body, /checkmate/i);
  assert.match(mateWhite.coaching.direct.body, /ends the game/i);
  assert.match(mateWhite.coaching.direct.body, /White wins/i);

  // Fool's Mate (Black delivers checkmate)
  const fools = buildMockPositions('1. f3 e5 2. g4 Qh4#');
  assert.equal(fools.parsed.game.result, '0-1');
  const foolsReview = buildGameReview(fools.parsed.game, fools.analyses, 'b', 14, 'stockfish-19-lite');
  const mateBlack = foolsReview.moves[foolsReview.moves.length - 1];
  assert.equal(mateBlack.motif.type, 'checkmate');
  assert.match(mateBlack.coaching.warm.body, /checkmate/i);
  assert.match(mateBlack.coaching.warm.body, /ends the game/i);
  assert.match(mateBlack.coaching.warm.body, /Black wins/i);
  assert.match(mateBlack.coaching.direct.body, /checkmate/i);
  assert.match(mateBlack.coaching.direct.body, /ends the game/i);
  assert.match(mateBlack.coaching.direct.body, /Black wins/i);
});

test('stalemate move reports stalemate and draw ending in both Warm and Direct voices', () => {
  // 1. Qg6 gives stalemate with Black king trapped on h8
  const stale = buildMockPositions('[FEN "7k/8/5Q1K/8/8/8/8/8 w - - 0 1"]\n1. Qg6');
  assert.equal(stale.parsed.game.result, '1/2-1/2');
  assert.equal(stale.parsed.game.plies[0].isStalemate, true);
  assert.equal(stale.parsed.game.plies[0].drawReason, 'stalemate');

  // Make it look like a blunder where Qf7 / Qg7 would have won
  stale.analyses[0] = {
    fen: stale.parsed.game.initialFen,
    depth: 14,
    bestMoveUci: 'f6g7',
    lines: [{ multipv: 1, depth: 14, score: { mate: 1 }, uciMoves: ['f6g7'] }],
  };
  const review = buildGameReview(stale.parsed.game, stale.analyses, 'w', 14, 'stockfish-19-lite');
  const mv = review.moves[0];
  assert.equal(mv.motif.type, 'stalemate');
  assert.deepEqual(mv.evalAfter, { cp: 0 });
  assert.match(mv.coaching.warm.body, /stalemate/i);
  assert.match(mv.coaching.warm.body, /ends in a draw/i);
  assert.match(mv.coaching.warm.body, /Qg7/);
  assert.match(mv.coaching.direct.body, /stalemate/i);
  assert.match(mv.coaching.direct.body, /ends the game in a draw/i);
  assert.match(mv.coaching.direct.body, /Qg7/);
});

test('threefold repetition, insufficient material, and 50-move draws are reported in both voices', () => {
  // Threefold repetition
  const rep = buildMockPositions('1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8');
  assert.equal(rep.parsed.game.result, '1/2-1/2');
  const lastRep = rep.parsed.game.plies[rep.parsed.game.plies.length - 1];
  assert.equal(lastRep.isDraw, true);
  assert.equal(lastRep.drawReason, 'threefold_repetition');
  const repReview = buildGameReview(rep.parsed.game, rep.analyses, 'w', 14, 'stockfish-19-lite');
  const repMove = repReview.moves[repReview.moves.length - 1];
  assert.equal(repMove.motif.type, 'draw_repetition');
  assert.match(repMove.coaching.warm.body, /third time/i);
  assert.match(repMove.coaching.warm.body, /draw/i);
  assert.match(repMove.coaching.direct.body, /threefold repetition/i);
  assert.match(repMove.coaching.direct.body, /draw/i);

  // Insufficient material (Kxf7 leaves K+K)
  const insuff = buildMockPositions('[FEN "7k/5p2/4K3/8/8/8/8/8 w - - 0 1"]\n1. Kxf7');
  assert.equal(insuff.parsed.game.result, '1/2-1/2');
  assert.equal(insuff.parsed.game.plies[0].drawReason, 'insufficient_material');
  const insuffReview = buildGameReview(insuff.parsed.game, insuff.analyses, 'w', 14, 'stockfish-19-lite');
  const insuffMove = insuffReview.moves[0];
  assert.equal(insuffMove.motif.type, 'draw_insufficient');
  assert.match(insuffMove.coaching.warm.body, /insufficient material/i);
  assert.match(insuffMove.coaching.direct.body, /insufficient material/i);

  // 50-move rule (halfmove clock reaches 100)
  const fifty = buildMockPositions('[FEN "4k3/8/8/8/8/8/R7/4K3 w - - 99 60"]\n60. Ra7');
  assert.equal(fifty.parsed.game.result, '1/2-1/2');
  assert.equal(fifty.parsed.game.plies[0].drawReason, 'fifty_move');
  const fiftyReview = buildGameReview(fifty.parsed.game, fifty.analyses, 'w', 14, 'stockfish-19-lite');
  const fiftyMove = fiftyReview.moves[0];
  assert.equal(fiftyMove.motif.type, 'draw_fifty_move');
  assert.match(fiftyMove.coaching.warm.body, /50 moves/i);
  assert.match(fiftyMove.coaching.direct.body, /50-move rule/i);
});

test('coaching templates contain no generic unverified filler claims', async () => {
  const { renderCoaching } = await import('./templates');
  const banned = [
    /keeps maximum pressure/i,
    /keep that rhythm/i,
    /loses momentum/i,
    /breathing room/i,
    /tighter control/i,
    /eased the pressure/i,
    /breaks the position wide open/i,
    /marching straight toward promotion/i,
    /makes everything easier/i,
    /gets more of your army/i,
    /firmly ahead/i,
    /well-tested theory/i,
  ];
  const motifs = [
    'checkmate',
    'stalemate',
    'draw_repetition',
    'draw_insufficient',
    'draw_fifty_move',
    'draw',
    'book',
    'best',
    'good',
    'great_only_move',
    'brilliant_sacrifice',
    'missed_mate_in_1',
    'allowed_mate_in_1',
    'back_rank_threat',
    'discovered_attack',
    'fork',
    'pin',
    'skewer',
    'removing_defender',
    'hanging_piece',
    'missed_capture',
    'passed_pawn_push',
    'early_castling',
    'repeated_opening_piece',
    'fallback',
  ] as const;
  const grades = ['brilliant', 'great', 'best', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'] as const;

  for (const type of motifs) {
    for (const grade of grades) {
      for (const moveNum of [1, 2, 3]) {
        const rendered = renderCoaching(
          {
            type,
            params: {
              playedMove: 'Qh5',
              bestMove: 'Nf3',
              openingName: 'Italian Game',
              piece: 'knight',
              pieceSquare: 'f3',
              targetPiece: 'rook',
              targetSquare: 'a8',
              secondTargetPiece: 'king',
              secondTargetSquare: 'e8',
              sliderPiece: 'bishop',
              sliderSquare: 'c4',
              opponentReply: 'Nxf3',
              pinnedPiece: 'knight',
              pinnedSquare: 'f6',
              behindPiece: 'queen',
              behindSquare: 'd8',
              mateMove: 'Qh4#',
              side: 'White',
              opponentSide: 'Black',
              pawnSquare: 'e6',
              defenderPiece: 'knight',
            },
          },
          grade,
          moveNum
        );
        for (const text of [
          rendered.warm.headline,
          rendered.warm.body,
          rendered.direct.headline,
          rendered.direct.body,
        ]) {
          for (const pattern of banned) {
            assert.ok(!pattern.test(text), `Banned claim ${pattern} found in ${type}/${grade}: ${text}`);
          }
        }
      }
    }
  }
});
