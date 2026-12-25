export type Side = 'w' | 'b';

export type VoiceMode = 'warm' | 'direct';

export type MoveGrade =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export type MotifType =
  | 'checkmate'
  | 'stalemate'
  | 'draw_repetition'
  | 'draw_insufficient'
  | 'draw_fifty_move'
  | 'draw'
  | 'missed_mate_in_1'
  | 'allowed_mate_in_1'
  | 'back_rank_threat'
  | 'brilliant_sacrifice'
  | 'discovered_attack'
  | 'fork'
  | 'pin'
  | 'skewer'
  | 'removing_defender'
  | 'hanging_piece'
  | 'missed_capture'
  | 'great_only_move'
  | 'passed_pawn_push'
  | 'early_castling'
  | 'repeated_opening_piece'
  | 'book'
  | 'best'
  | 'good'
  | 'fallback';

export type DrawReason =
  | 'stalemate'
  | 'threefold_repetition'
  | 'insufficient_material'
  | 'fifty_move'
  | 'draw';

/**
 * Raw evaluation score from a given perspective.
 * Exactly one of `cp` or `mate` is defined.
 * - `cp`: centipawns (positive = advantage for perspective side)
 * - `mate`: moves to mate (positive = perspective side delivers mate, negative = gets mated; 0 = already mated)
 */
export interface EvalScore {
  cp?: number;
  mate?: number;
}

export interface PVLine {
  multipv: number;
  score: EvalScore; // Normalized to WHITE perspective
  depth: number;
  uciMoves: string[];
}

export interface PositionAnalysis {
  fen: string;
  lines: PVLine[]; // Sorted by multipv (0 = best, 1 = second best)
  depth: number;
  bestMoveUci: string | null;
}

export interface TacticalMotif {
  type: MotifType;
  /** Key variables used by deterministic coaching templates */
  params: {
    playedMove?: string;
    bestMove?: string;
    openingName?: string;
    piece?: string;
    pieceSquare?: string;
    targetPiece?: string;
    targetSquare?: string;
    secondTargetPiece?: string;
    secondTargetSquare?: string;
    sliderPiece?: string;
    sliderSquare?: string;
    opponentReply?: string;
    pinnedPiece?: string;
    pinnedSquare?: string;
    behindPiece?: string;
    behindSquare?: string;
    mateMove?: string;
    gradeLabel?: string;
    side?: string;
    opponentSide?: string;
    pawnSquare?: string;
    defenderSquare?: string;
    defenderPiece?: string;
  };
  /** Optional square highlight hint for arrows/focus */
  focusSquares?: string[];
  threatArrow?: { from: string; to: string };
}

export interface ParsedPly {
  ply: number; // 1-indexed (1 = White's 1st move)
  moveNumber: number; // 1, 1, 2, 2, ...
  side: Side;
  san: string;
  uci: string;
  from: string;
  to: string;
  piece: string;
  captured?: string;
  promotion?: string;
  fenBefore: string;
  fenAfter: string;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate?: boolean;
  isDraw?: boolean;
  drawReason?: DrawReason;
}

export interface ParsedGame {
  headers: Record<string, string>;
  initialFen: string;
  plies: ParsedPly[];
  result: string;
}

export interface CoachingCopy {
  headline: string;
  body: string;
  motif: MotifType;
  grade: MoveGrade;
}

export interface AnalyzedMove extends ParsedPly {
  /** White-perspective score before this move */
  evalBefore: EvalScore;
  /** White-perspective score after this move */
  evalAfter: EvalScore;
  /** Win chance % for the moving side BEFORE this move (0..100) */
  winPctBefore: number;
  /** Win chance % for the moving side AFTER this move (0..100) */
  winPctAfter: number;
  /** White-perspective win chance % after this move (for graph & advantage bar) */
  whiteWinPctAfter: number;
  /** Drop in moving side's win chance % (>= 0) */
  deltaWinPct: number;
  /** Best engine move from fenBefore */
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  bestMoveFrom: string | null;
  bestMoveTo: string | null;
  /** MultiPV lines from fenBefore (for "Show Me Why" & Great move gap) */
  pvBefore: PVLine[];
  /** MultiPV lines from fenAfter (for opponent threat reply / "Show Me Why" on blunders) */
  pvAfter: PVLine[];
  /** Opening name if in built-in opening book */
  openingName?: string;
  grade: MoveGrade;
  motif: TacticalMotif;
  coaching: {
    warm: CoachingCopy;
    direct: CoachingCopy;
  };
  /** Follow-up PV line (UCI moves starting from either fenBefore for better move or fenAfter for threat) */
  showMeWhy: {
    startFen: string;
    label: 'best_line' | 'punishment_line' | 'winning_line' | 'engine_followup';
    uciMoves: string[];
    sanMoves: string[];
  } | null;
}

export type GradeCounts = Record<MoveGrade, number>;

export interface GameReview {
  game: ParsedGame;
  playerSide: Side;
  initialEval: EvalScore;
  initialWhiteWinPct: number;
  moves: AnalyzedMove[];
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteBadges: GradeCounts;
  blackBadges: GradeCounts;
  openingName: string | null;
  openingEco: string | null;
  analysisDepth: number;
  engineSource: 'stockfish-19-lite' | 'stockfish-wasm' | 'stockfish-js';
}

export type RescueStatus = 'prompt' | 'trying' | 'solved' | 'revealed';

export interface RescueState {
  status: RescueStatus;
  triesUsed: number; // 0..3
  lastFeedback?: {
    warm: string;
    direct: string;
  };
  hintOriginSquare?: string | null;
  wrongMoveUci?: string | null;
}

export interface EngineProgress {
  completed: number;
  total: number;
  currentMoveLabel: string;
}

export interface EngineConfig {
  depth: number;
  movetimeMs: number;
  multipv: number;
}
