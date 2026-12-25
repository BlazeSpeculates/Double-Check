import type { ParsedGame, Side } from '../types';
import { normalizeCastlingNotation } from '../analysis/reviewPipeline';

export const ACTIVE_GAME_STORAGE_KEY = 'dc_active_play_game';
export const SAVED_GAMES_STORAGE_KEY = 'dc_saved_games';
export const ACTIVE_TAB_STORAGE_KEY = 'dc_active_tab';
export const MAX_SAVED_GAMES = 50;

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface StoredMove {
  from: string;
  to: string;
  promotion?: string;
}

export interface SavedGameEndState {
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
  winner: Side | null;
}

export interface ActivePlayGame {
  id: string;
  playerSide: Side;
  level: number;
  flipped: boolean;
  moves: StoredMove[];
  endState: SavedGameEndState | null;
  savedToHistory: boolean;
  updatedAt: number;
}

export interface SavedGameRecord {
  id: string;
  createdAt: number;
  whiteName: string;
  blackName: string;
  playerSide: Side;
  result: string;
  reason: string;
  moveCount: number; // total plies
  openingEco: string | null;
  openingName: string | null;
  pgn: string;
  source: 'play' | 'review';
  botLevel?: number;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createGameId(prefix = 'game'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function loadActiveTab(storage: StorageLike | null = getDefaultStorage()): 'play' | 'review' {
  if (!storage) return 'review';
  try {
    const val = storage.getItem(ACTIVE_TAB_STORAGE_KEY);
    return val === 'play' || val === 'review' ? val : 'review';
  } catch {
    return 'review';
  }
}

export function saveActiveTab(
  tab: 'play' | 'review',
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_TAB_STORAGE_KEY, tab);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function isValidEndState(value: unknown): value is SavedGameEndState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  const validResult = v.result === '1-0' || v.result === '0-1' || v.result === '1/2-1/2';
  const validReason = typeof v.reason === 'string';
  const validWinner = v.winner === null || v.winner === 'w' || v.winner === 'b';
  return validResult && validReason && validWinner;
}

export function loadActivePlayGame(
  storage: StorageLike | null = getDefaultStorage()
): ActivePlayGame | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(ACTIVE_GAME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.id !== 'string' || !parsed.id) return null;
    if (parsed.playerSide !== 'w' && parsed.playerSide !== 'b') return null;
    if (typeof parsed.level !== 'number' || parsed.level < 1 || parsed.level > 8) return null;
    if (typeof parsed.flipped !== 'boolean') return null;
    if (!Array.isArray(parsed.moves)) return null;

    const moves: StoredMove[] = [];
    for (const m of parsed.moves) {
      if (!m || typeof m !== 'object') return null;
      const moveObj = m as Record<string, unknown>;
      if (typeof moveObj.from !== 'string' || typeof moveObj.to !== 'string') return null;
      const entry: StoredMove = { from: moveObj.from, to: moveObj.to };
      if (typeof moveObj.promotion === 'string') {
        entry.promotion = moveObj.promotion;
      }
      moves.push(entry);
    }

    const endState =
      parsed.endState === null || parsed.endState === undefined
        ? null
        : isValidEndState(parsed.endState)
          ? parsed.endState
          : null;

    return {
      id: parsed.id,
      playerSide: parsed.playerSide,
      level: Math.round(parsed.level),
      flipped: parsed.flipped,
      moves,
      endState,
      savedToHistory: Boolean(parsed.savedToHistory),
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveActivePlayGame(
  game: ActivePlayGame,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_GAME_STORAGE_KEY, JSON.stringify(game));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clearActivePlayGame(storage: StorageLike | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(ACTIVE_GAME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function isValidSavedGameRecord(value: unknown): value is SavedGameRecord {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    typeof v.createdAt === 'number' &&
    typeof v.whiteName === 'string' &&
    typeof v.blackName === 'string' &&
    (v.playerSide === 'w' || v.playerSide === 'b') &&
    typeof v.result === 'string' &&
    typeof v.reason === 'string' &&
    typeof v.moveCount === 'number' &&
    (v.openingEco === null || typeof v.openingEco === 'string') &&
    (v.openingName === null || typeof v.openingName === 'string') &&
    typeof v.pgn === 'string' &&
    v.pgn.length > 0 &&
    (v.source === 'play' || v.source === 'review')
  );
}

export function loadSavedGames(
  storage: StorageLike | null = getDefaultStorage()
): SavedGameRecord[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(SAVED_GAMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSavedGameRecord).sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export function upsertSavedGame(
  record: SavedGameRecord,
  storage: StorageLike | null = getDefaultStorage()
): SavedGameRecord[] {
  const existing = loadSavedGames(storage);
  const filtered = existing.filter((g) => g.id !== record.id);
  const next = [record, ...filtered]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_SAVED_GAMES);
  if (storage) {
    try {
      storage.setItem(SAVED_GAMES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return next;
}

export function deleteSavedGame(
  id: string,
  storage: StorageLike | null = getDefaultStorage()
): SavedGameRecord[] {
  const existing = loadSavedGames(storage);
  const next = existing.filter((g) => g.id !== id);
  if (storage) {
    try {
      storage.setItem(SAVED_GAMES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return next;
}

export function buildPgnFromParsedGame(game: ParsedGame, resultOverride?: string): string {
  const result = resultOverride || game.result || game.headers.Result || '*';
  const headers: Record<string, string> = {
    Event: game.headers.Event || 'Double Check ++ Game',
    Site: game.headers.Site || 'Local Browser',
    Date: game.headers.Date || new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
    White: game.headers.White || 'White',
    Black: game.headers.Black || 'Black',
    Result: result,
  };
  if (
    game.initialFen &&
    game.initialFen !== 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  ) {
    headers.SetUp = '1';
    headers.FEN = game.initialFen;
  }

  const headerLines = Object.entries(headers).map(([k, v]) => `[${k} "${v.replace(/"/g, "'")}"]`);

  const moveParts: string[] = [];
  for (let i = 0; i < game.plies.length; i++) {
    const p = game.plies[i];
    const san = normalizeCastlingNotation(p.san);
    if (p.side === 'w') {
      moveParts.push(`${p.moveNumber}. ${san}`);
    } else if (i === 0) {
      moveParts.push(`${p.moveNumber}... ${san}`);
    } else {
      moveParts.push(san);
    }
  }

  return [...headerLines, '', `${moveParts.join(' ')} ${result}`.trim()].join('\n');
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

export function formatSavedGameFilename(
  whiteName: string,
  blackName: string,
  timestamp = Date.now()
): string {
  const w = slugify(whiteName) || 'white';
  const b = slugify(blackName) || 'black';
  const dateStr = new Date(timestamp).toISOString().slice(0, 10);
  return `double-check-${w}-vs-${b}-${dateStr}.pgn`;
}

export function triggerPgnDownload(pgn: string, filename: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([pgn], { type: 'application/x-chess-pgn;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.pgn') ? filename : `${filename}.pgn`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
