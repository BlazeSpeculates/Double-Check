export interface BotLevelConfig {
  level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  label: string;
  shortDesc: string;
  /** Depth sent to Stockfish `go depth` */
  depth: number;
  /** Safety movetime cap in ms */
  movetimeMs: number;
  /** MultiPV lines requested from Stockfish */
  multipv: number;
  /** Optional UCI `Skill Level` (0..20) for levels 4-8 */
  skillLevel?: number;
  /** Simulated thinking delay range (ms) so low levels feel natural */
  delayMs: [number, number];
  /** Probability weights for sorted MultiPV candidates (index 0 = strongest) */
  moveWeights?: number[];
}

export const BOT_LEVELS: BotLevelConfig[] = [
  {
    level: 1,
    label: 'Total Beginner',
    shortDesc: 'Depth 1 · plays very forgiving moves',
    depth: 1,
    movetimeMs: 400,
    multipv: 5,
    delayMs: [450, 700],
    // Strongly weighted toward lower-ranked playable moves
    moveWeights: [0.06, 0.14, 0.22, 0.28, 0.30],
  },
  {
    level: 2,
    label: 'Learning',
    shortDesc: 'Depth 1–2 · frequent human-like slips',
    depth: 2,
    movetimeMs: 500,
    multipv: 4,
    delayMs: [450, 680],
    moveWeights: [0.16, 0.28, 0.30, 0.26],
  },
  {
    level: 3,
    label: 'Casual',
    shortDesc: 'Depth 2 · occasional missed threats',
    depth: 2,
    movetimeMs: 600,
    multipv: 3,
    delayMs: [400, 650],
    moveWeights: [0.38, 0.37, 0.25],
  },
  {
    level: 4,
    label: 'Rising Beginner',
    shortDesc: 'Skill Level 2 · depth 4',
    depth: 4,
    movetimeMs: 900,
    multipv: 1,
    skillLevel: 2,
    delayMs: [350, 550],
  },
  {
    level: 5,
    label: 'Club Beginner',
    shortDesc: 'Skill Level 6 · depth 6',
    depth: 6,
    movetimeMs: 1100,
    multipv: 1,
    skillLevel: 6,
    delayMs: [280, 480],
  },
  {
    level: 6,
    label: 'Intermediate',
    shortDesc: 'Skill Level 11 · depth 8',
    depth: 8,
    movetimeMs: 1300,
    multipv: 1,
    skillLevel: 11,
    delayMs: [200, 400],
  },
  {
    level: 7,
    label: 'Tough Challenge',
    shortDesc: 'Skill Level 16 · depth 10',
    depth: 10,
    movetimeMs: 1600,
    multipv: 1,
    skillLevel: 16,
    delayMs: [150, 300],
  },
  {
    level: 8,
    label: 'Boss Mode (Max)',
    shortDesc: 'Skill Level 20 · depth 13',
    depth: 13,
    movetimeMs: 2200,
    multipv: 1,
    skillLevel: 20,
    delayMs: [120, 260],
  },
];

export function getBotLevelConfig(level: number): BotLevelConfig {
  return BOT_LEVELS.find((cfg) => cfg.level === level) ?? BOT_LEVELS[2];
}

export interface BotCandidate {
  uci: string;
  multipv: number;
  cp?: number;
  mate?: number;
}

/**
 * Pure, testable move-selection helper for Play vs. Computer.
 * - Levels 1-3 use weighted sampling across MultiPV candidates (lower-ranked moves weighted higher at L1).
 * - Levels 4-8 always play the engine's top move returned at the configured Skill Level & depth.
 * Accepts a deterministic `randomFn` (`() => number` in [0, 1)) for unit testing.
 */
export function chooseBotMove(
  levelConfig: BotLevelConfig,
  candidates: BotCandidate[],
  fallbackBestMove: string | null,
  randomFn: () => number = Math.random
): string | null {
  const valid = candidates.filter((c) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(c.uci));
  if (valid.length === 0) return fallbackBestMove;

  // Deduplicate by UCI preserving MultiPV order (strongest first)
  const seen = new Set<string>();
  const ordered: BotCandidate[] = [];
  for (const c of [...valid].sort((a, b) => a.multipv - b.multipv)) {
    if (!seen.has(c.uci)) {
      seen.add(c.uci);
      ordered.push(c);
    }
  }

  // Levels 4-8 rely on Stockfish Skill Level + depth and pick PV[0]
  if (!levelConfig.moveWeights || ordered.length === 1) {
    return fallbackBestMove ?? ordered[0].uci;
  }

  // On Level 1-3, never walk straight into an optional forced self-mate in 1 if better exists?
  // No — actually keep candidate pool honest per MultiPV weights so L1 is genuinely forgiving.
  const weights = ordered.map((_, idx) => {
    const w = levelConfig.moveWeights?.[idx];
    return typeof w === 'number' && w > 0 ? w : 0.05;
  });
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const roll = Math.max(0, Math.min(0.999999, randomFn())) * totalWeight;

  let acc = 0;
  for (let i = 0; i < ordered.length; i++) {
    acc += weights[i];
    if (roll < acc) {
      return ordered[i].uci;
    }
  }
  return ordered[ordered.length - 1].uci;
}

/**
 * Computes a natural thinking delay for a bot level using optional `randomFn`.
 */
export function computeBotDelayMs(
  levelConfig: BotLevelConfig,
  randomFn: () => number = Math.random
): number {
  const [min, max] = levelConfig.delayMs;
  return Math.round(min + Math.max(0, Math.min(1, randomFn())) * (max - min));
}
