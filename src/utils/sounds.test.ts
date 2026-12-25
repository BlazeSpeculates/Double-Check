import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_SOUND_SET,
  DEFAULT_SOUND_VOLUME,
  LEGACY_SOUND_ENABLED_STORAGE_KEY,
  SOUND_SETS,
  clampSoundVolume,
  classifyMoveSound,
  getSoundUrl,
  loadSavedSoundSet,
  loadSavedSoundVolume,
  saveSoundSet,
  saveSoundVolume,
} from './sounds';
import type { StorageLike } from '../data/gameStorage';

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

test('SOUND_SETS exposes SFX (default), Piano, NES, Futuristic, and Silent without Standard', () => {
  assert.equal(DEFAULT_SOUND_SET, 'sfx');
  assert.deepEqual(
    SOUND_SETS.map((s) => s.id),
    ['sfx', 'piano', 'nes', 'futuristic', 'silent']
  );
  assert.ok(!fs.existsSync(path.resolve('public/sounds/standard')));
});

test('all 24 Lichess MP3 sound assets exist and are valid non-empty MP3 files', () => {
  const sets = ['sfx', 'piano', 'nes', 'futuristic'] as const;
  const files = ['Move.mp3', 'Capture.mp3', 'Check.mp3', 'Victory.mp3', 'Defeat.mp3', 'Draw.mp3'];
  for (const setId of sets) {
    for (const file of files) {
      const fullPath = path.resolve('public/sounds', setId, file);
      assert.ok(fs.existsSync(fullPath), `Missing sound file: ${fullPath}`);
      const buf = fs.readFileSync(fullPath);
      assert.ok(buf.length > 2000, `Sound file looks empty/symlink: ${fullPath} (${buf.length}B)`);
      const isId3 = buf.slice(0, 3).toString('ascii') === 'ID3';
      const isMpegFrame = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
      assert.ok(isId3 || isMpegFrame, `Sound file does not look like MP3: ${fullPath}`);
    }
  }
});

test('classifyMoveSound and getSoundUrl handle move, capture, check, game outcomes, and silent', () => {
  assert.equal(classifyMoveSound({}), 'move');
  assert.equal(classifyMoveSound({ isCastle: true }), 'move');
  assert.equal(classifyMoveSound({ isPromotion: true }), 'move');
  assert.equal(classifyMoveSound({ isPromotion: true, isCapture: true }), 'capture');
  assert.equal(classifyMoveSound({ isCapture: true }), 'capture');
  assert.equal(classifyMoveSound({ isCheck: true, isCapture: true }), 'check');
  assert.equal(classifyMoveSound({ isCheckmate: true, isCheck: true }), 'gameEnd');
  assert.equal(classifyMoveSound({ isCheckmate: true, outcome: 'victory' }), 'victory');
  assert.equal(classifyMoveSound({ isCheckmate: true, outcome: 'defeat' }), 'defeat');
  assert.equal(classifyMoveSound({ isGameOver: true, outcome: 'draw' }), 'draw');

  assert.equal(getSoundUrl('sfx', 'move'), '/sounds/sfx/Move.mp3');
  assert.equal(getSoundUrl('piano', 'capture'), '/sounds/piano/Capture.mp3');
  assert.equal(getSoundUrl('nes', 'check'), '/sounds/nes/Check.mp3');
  assert.equal(getSoundUrl('futuristic', 'victory'), '/sounds/futuristic/Victory.mp3');
  assert.equal(getSoundUrl('futuristic', 'defeat'), '/sounds/futuristic/Defeat.mp3');
  assert.equal(getSoundUrl('futuristic', 'draw'), '/sounds/futuristic/Draw.mp3');
  assert.equal(getSoundUrl('silent', 'move'), null);
});

test('sound set and volume preferences persist, clamp, and migrate legacy mute flag', () => {
  const storage = createMemoryStorage();
  assert.equal(loadSavedSoundSet(storage), 'sfx');
  assert.equal(loadSavedSoundVolume(storage), DEFAULT_SOUND_VOLUME);

  saveSoundSet('piano', storage);
  assert.equal(loadSavedSoundSet(storage), 'piano');

  saveSoundSet('silent', storage);
  assert.equal(loadSavedSoundSet(storage), 'silent');

  saveSoundVolume(150, storage);
  assert.equal(loadSavedSoundVolume(storage), 100);
  saveSoundVolume(-20, storage);
  assert.equal(loadSavedSoundVolume(storage), 0);
  assert.equal(clampSoundVolume(Number.NaN), DEFAULT_SOUND_VOLUME);

  const legacyStorage = createMemoryStorage();
  legacyStorage.setItem(LEGACY_SOUND_ENABLED_STORAGE_KEY, '0');
  assert.equal(loadSavedSoundSet(legacyStorage), 'silent');
});
