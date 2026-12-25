import type { StorageLike } from '../data/gameStorage';

export const SOUND_SET_STORAGE_KEY = 'dc_sound_set';
export const SOUND_VOLUME_STORAGE_KEY = 'dc_sound_volume';
/** Legacy key from earlier builds; read only to migrate muted users to 'silent'. */
export const LEGACY_SOUND_ENABLED_STORAGE_KEY = 'dc_sound_enabled';

export type SoundSetId = 'sfx' | 'piano' | 'nes' | 'futuristic' | 'silent';
export type PlayableSoundSetId = Exclude<SoundSetId, 'silent'>;

export interface SoundSetOption {
  id: SoundSetId;
  label: string;
}

export const SOUND_SETS: ReadonlyArray<SoundSetOption> = [
  { id: 'sfx', label: 'SFX' },
  { id: 'piano', label: 'Piano' },
  { id: 'nes', label: 'NES' },
  { id: 'futuristic', label: 'Futuristic' },
  { id: 'silent', label: 'Silent' },
];

export const DEFAULT_SOUND_SET: SoundSetId = 'sfx';
export const DEFAULT_SOUND_VOLUME = 70; // 0..100

export type MoveSoundKind =
  | 'move'
  | 'capture'
  | 'check'
  | 'victory'
  | 'defeat'
  | 'draw'
  | 'gameEnd';

export interface MoveSoundFlags {
  isCheck?: boolean;
  isCheckmate?: boolean;
  isCastle?: boolean;
  isCapture?: boolean;
  isPromotion?: boolean;
  isGameOver?: boolean;
  outcome?: 'victory' | 'defeat' | 'draw';
}

const SOUND_FILE_MAP: Record<MoveSoundKind, string> = {
  move: 'Move.mp3',
  capture: 'Capture.mp3',
  check: 'Check.mp3',
  victory: 'Victory.mp3',
  defeat: 'Defeat.mp3',
  draw: 'Draw.mp3',
  gameEnd: 'Victory.mp3',
};

const ALL_SOUND_FILES = ['Move.mp3', 'Capture.mp3', 'Check.mp3', 'Victory.mp3', 'Defeat.mp3', 'Draw.mp3'] as const;

export function isValidSoundSet(value: string | null | undefined): value is SoundSetId {
  return SOUND_SETS.some((s) => s.id === value);
}

/**
 * Returns the local URL for a Lichess sound effect file, or null when Silent.
 * Note: Lichess's SFX, Piano, NES and Futuristic sets do not ship separate
 * Castle, Promote, or Checkmate audio files (Checkmate.mp3 symlinks to Check.mp3),
 * so castles and non-capturing promotions map to Move.mp3, capturing promotions
 * map to Capture.mp3, and game-end outcomes map to Victory/Defeat/Draw.mp3.
 */
export function getSoundUrl(setId: SoundSetId, kind: MoveSoundKind): string | null {
  if (setId === 'silent') return null;
  const filename = SOUND_FILE_MAP[kind];
  return `/sounds/${setId}/${filename}`;
}

/**
 * Maps move flags to a single sound kind in clear priority order.
 */
export function classifyMoveSound(flags: MoveSoundFlags): MoveSoundKind {
  if (flags.isCheckmate || flags.isGameOver) {
    return flags.outcome ?? 'gameEnd';
  }
  if (flags.isCheck) return 'check';
  if (flags.isCapture) return 'capture';
  return 'move';
}

export function clampSoundVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SOUND_VOLUME;
  return Math.max(0, Math.min(100, Math.round(value)));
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

export function loadSavedSoundSet(storage: StorageLike | null = getDefaultStorage()): SoundSetId {
  if (!storage) return DEFAULT_SOUND_SET;
  try {
    const raw = storage.getItem(SOUND_SET_STORAGE_KEY);
    if (isValidSoundSet(raw)) return raw;
    const legacy = storage.getItem(LEGACY_SOUND_ENABLED_STORAGE_KEY);
    if (legacy === '0') return 'silent';
    return DEFAULT_SOUND_SET;
  } catch {
    return DEFAULT_SOUND_SET;
  }
}

export function saveSoundSet(
  setId: SoundSetId,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(SOUND_SET_STORAGE_KEY, setId);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSavedSoundVolume(storage: StorageLike | null = getDefaultStorage()): number {
  if (!storage) return DEFAULT_SOUND_VOLUME;
  try {
    const raw = storage.getItem(SOUND_VOLUME_STORAGE_KEY);
    if (raw === null) return DEFAULT_SOUND_VOLUME;
    const parsed = Number(raw);
    return clampSoundVolume(parsed);
  } catch {
    return DEFAULT_SOUND_VOLUME;
  }
}

export function saveSoundVolume(
  volume: number,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(SOUND_VOLUME_STORAGE_KEY, String(clampSoundVolume(volume)));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

let sharedAudioCtx: AudioContext | null = null;
const rawBuffers = new Map<string, ArrayBuffer>();
const inflightFetches = new Map<string, Promise<ArrayBuffer | null>>();
const decodedBuffers = new Map<string, AudioBuffer>();
const inflightDecodes = new Map<string, Promise<AudioBuffer | null>>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

async function fetchRawBuffer(url: string): Promise<ArrayBuffer | null> {
  const existing = rawBuffers.get(url);
  if (existing) return existing;

  const inflight = inflightFetches.get(url);
  if (inflight) return inflight;

  if (typeof fetch !== 'function') return null;

  const promise = fetch(url)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((buf) => {
      if (buf) {
        rawBuffers.set(url, buf);
      }
      return buf;
    })
    .catch(() => null)
    .finally(() => {
      inflightFetches.delete(url);
    });

  inflightFetches.set(url, promise);
  return promise;
}

async function fetchAndDecodeBuffer(url: string, ctx: AudioContext): Promise<AudioBuffer | null> {
  const existing = decodedBuffers.get(url);
  if (existing) return existing;

  const inflight = inflightDecodes.get(url);
  if (inflight) return inflight;

  const promise = fetchRawBuffer(url)
    .then((buf) => (buf ? ctx.decodeAudioData(buf.slice(0)) : null))
    .then((decoded) => {
      if (decoded) {
        decodedBuffers.set(url, decoded);
      }
      return decoded;
    })
    .catch(() => null)
    .finally(() => {
      inflightDecodes.delete(url);
    });

  inflightDecodes.set(url, promise);
  return promise;
}

/**
 * Quietly fetches a sound set's MP3 bytes into memory without instantiating an AudioContext
 * before a user gesture (avoids browser autoplay warnings on initial load).
 */
export function preloadSoundSet(setId: SoundSetId): void {
  if (setId === 'silent' || typeof window === 'undefined') return;
  for (const file of ALL_SOUND_FILES) {
    const url = `/sounds/${setId}/${file}`;
    if (!decodedBuffers.has(url) && !rawBuffers.has(url) && !inflightFetches.has(url)) {
      void fetchRawBuffer(url);
    }
  }
}

function playDecodedBuffer(ctx: AudioContext, buffer: AudioBuffer, volumePct: number): void {
  const gainValue = Math.max(0, Math.min(1, clampSoundVolume(volumePct) / 100));
  if (gainValue <= 0) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, ctx.currentTime);
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(ctx.currentTime);
}

function playFallbackAudioElement(url: string, volumePct: number): void {
  if (typeof Audio === 'undefined') return;
  const gainValue = Math.max(0, Math.min(1, clampSoundVolume(volumePct) / 100));
  if (gainValue <= 0) return;
  try {
    const audio = new Audio(url);
    audio.volume = gainValue;
    void audio.play().catch(() => {});
  } catch {
    // Ignore playback errors on restricted devices
  }
}

/**
 * Plays a chess sound from the selected Lichess sound set using Web Audio GainNode
 * so the volume slider works reliably on iOS Safari as well as desktop & Android.
 */
export function playMoveSound(
  kind: MoveSoundKind,
  soundSet: SoundSetId,
  volume: number = DEFAULT_SOUND_VOLUME
): void {
  const url = getSoundUrl(soundSet, kind);
  if (!url) return;
  const clampedVol = clampSoundVolume(volume);
  if (clampedVol <= 0) return;

  const ctx = getAudioContext();
  if (!ctx) {
    playFallbackAudioElement(url, clampedVol);
    return;
  }

  const cached = decodedBuffers.get(url);
  if (cached) {
    try {
      playDecodedBuffer(ctx, cached, clampedVol);
    } catch {
      playFallbackAudioElement(url, clampedVol);
    }
    return;
  }

  void fetchAndDecodeBuffer(url, ctx).then((decoded) => {
    if (decoded && ctx.state !== 'closed') {
      try {
        playDecodedBuffer(ctx, decoded, clampedVol);
      } catch {
        playFallbackAudioElement(url, clampedVol);
      }
    } else {
      playFallbackAudioElement(url, clampedVol);
    }
  });
}

/**
 * Plays a quick preview move sound when changing sound set or adjusting volume.
 */
export function previewSoundSet(soundSet: SoundSetId, volume: number): void {
  if (soundSet === 'silent' || clampSoundVolume(volume) <= 0) return;
  playMoveSound('move', soundSet, volume);
}
