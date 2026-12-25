import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPgnFromParsedGame,
  clearActivePlayGame,
  deleteSavedGame,
  formatSavedGameFilename,
  loadActivePlayGame,
  loadActiveTab,
  loadSavedGames,
  MAX_SAVED_GAMES,
  saveActivePlayGame,
  saveActiveTab,
  upsertSavedGame,
  type ActivePlayGame,
  type SavedGameRecord,
  type StorageLike,
} from './gameStorage';
import { parsePgnGame } from '../analysis/pgnParser';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('active play game saves, reloads, clears, and survives corrupt JSON', () => {
  const storage = createMemoryStorage();
  assert.equal(loadActivePlayGame(storage), null);

  const active: ActivePlayGame = {
    id: 'play-1',
    playerSide: 'w',
    level: 4,
    flipped: false,
    moves: [
      { from: 'e2', to: 'e4' },
      { from: 'e7', to: 'e5' },
    ],
    endState: null,
    savedToHistory: false,
    updatedAt: 12345,
  };
  saveActivePlayGame(active, storage);
  assert.deepEqual(loadActivePlayGame(storage), active);

  clearActivePlayGame(storage);
  assert.equal(loadActivePlayGame(storage), null);

  storage.setItem('dc_active_play_game', '{not-json');
  assert.equal(loadActivePlayGame(storage), null);

  storage.setItem('dc_active_play_game', JSON.stringify({ id: 'bad', playerSide: 'x' }));
  assert.equal(loadActivePlayGame(storage), null);
});

test('active tab persists play and review safely', () => {
  const storage = createMemoryStorage();
  assert.equal(loadActiveTab(storage), 'review');
  saveActiveTab('play', storage);
  assert.equal(loadActiveTab(storage), 'play');
  saveActiveTab('review', storage);
  assert.equal(loadActiveTab(storage), 'review');
  storage.setItem('dc_active_tab', 'bogus');
  assert.equal(loadActiveTab(storage), 'review');
});

test('saved games upsert deduplicates by id, sorts newest first, deletes, and enforces cap', () => {
  const storage = createMemoryStorage();
  const base = (i: number): SavedGameRecord => ({
    id: `g-${i}`,
    createdAt: 1000 + i,
    whiteName: 'You',
    blackName: `Stockfish Level ${(i % 8) + 1}`,
    playerSide: 'w',
    result: '1-0',
    reason: 'Checkmate · White wins',
    moveCount: 20,
    openingEco: 'C50',
    openingName: 'Italian Game',
    pgn: '1. e4 e5 2. Nf3 Nc6 1-0',
    source: 'play',
    botLevel: (i % 8) + 1,
  });

  upsertSavedGame(base(1), storage);
  upsertSavedGame(base(2), storage);
  assert.deepEqual(
    loadSavedGames(storage).map((g) => g.id),
    ['g-2', 'g-1']
  );

  // Upsert updates existing record without duplicating
  upsertSavedGame({ ...base(1), createdAt: 5000, result: '0-1' }, storage);
  const afterUpdate = loadSavedGames(storage);
  assert.equal(afterUpdate.length, 2);
  assert.equal(afterUpdate[0].id, 'g-1');
  assert.equal(afterUpdate[0].result, '0-1');

  deleteSavedGame('g-2', storage);
  assert.deepEqual(
    loadSavedGames(storage).map((g) => g.id),
    ['g-1']
  );

  for (let i = 10; i < 10 + MAX_SAVED_GAMES + 10; i++) {
    upsertSavedGame(base(i), storage);
  }
  assert.equal(loadSavedGames(storage).length, MAX_SAVED_GAMES);
});

test('buildPgnFromParsedGame round-trips cleanly and formatSavedGameFilename sanitizes names', () => {
  const parsed = parsePgnGame(
    '[White "Alice"]\n[Black "Bob"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0'
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const pgn = buildPgnFromParsedGame(parsed.game);
  const reparsed = parsePgnGame(pgn);
  assert.equal(reparsed.ok, true);
  if (!reparsed.ok) return;

  assert.equal(reparsed.game.headers.White, 'Alice');
  assert.equal(reparsed.game.headers.Black, 'Bob');
  assert.equal(reparsed.game.plies.length, 7);
  assert.equal(reparsed.game.result, '1-0');

  const filename = formatSavedGameFilename('You', 'Stockfish Level 4', Date.UTC(2026, 11, 21));
  assert.equal(filename, 'double-check-you-vs-stockfish-level-4-2026-12-21.pgn');
});
