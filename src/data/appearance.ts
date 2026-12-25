import type { StorageLike } from './gameStorage';

export type PieceSetId =
  | 'cburnett'
  | 'merida'
  | 'chessnut'
  | 'spatial'
  | 'celtic'
  | 'rhosgfx'
  | 'fantasy'
  | 'firi'
  | 'kiwen-suwi'
  | 'mpchess'
  | 'pirouetti'
  | 'pixel'
  | 'letter'
  | 'shapes';

export type BoardThemeId =
  | 'brown'
  | 'green'
  | 'blue'
  | 'grey'
  | 'olive'
  | 'purple'
  | 'ic'
  | 'marble'
  | 'wood'
  | 'maple'
  | 'blue-marble'
  | 'newspaper';

export type ColorSchemePreference = 'light' | 'dark' | 'device';
export type ResolvedColorScheme = 'light' | 'dark';

export interface PieceSetOption {
  id: PieceSetId;
  label: string;
  license: string;
  author: string;
  description: string;
}

export interface BoardThemeOption {
  id: BoardThemeId;
  label: string;
  lightBg: string;
  darkBg: string;
  lightCoord: string;
  darkCoord: string;
  border: string;
  lastMoveLight: string;
  lastMoveDark: string;
  license: string;
  /** Optional subtle CSS background-image overlay (used for Marble) */
  textureLight?: string;
  textureDark?: string;
  /** Optional local 2D board asset from lila (AGPLv3+) */
  imageUrl?: string;
}

export const DEFAULT_PIECE_SET: PieceSetId = 'cburnett';
export const DEFAULT_BOARD_THEME: BoardThemeId = 'brown';
export const DEFAULT_COLOR_SCHEME: ColorSchemePreference = 'dark';

export const PIECE_SET_STORAGE_KEY = 'dc_piece_set';
export const BOARD_THEME_STORAGE_KEY = 'dc_board_theme';
export const COLOR_SCHEME_STORAGE_KEY = 'dc_color_scheme';

/**
 * 14 free/libre chess piece sets stored locally under public/pieces/{id}/.
 * Every added set is explicitly licensed free (GPL/AGPL/MIT/Apache/CC0/CC BY/CC BY-SA)
 * in lichess-org/lila COPYING.md. Zero non-commercial (NC) or non-free sets included.
 */
export const PIECE_SETS: PieceSetOption[] = [
  {
    id: 'cburnett',
    label: 'Cburnett',
    license: 'GPLv2+',
    author: 'Colin M.L. Burnett',
    description: 'Crisp default vector standard',
  },
  {
    id: 'merida',
    label: 'Merida',
    license: 'GPLv2+',
    author: 'Armando Hernandez Marroquin',
    description: 'Classic tournament print style',
  },
  {
    id: 'chessnut',
    label: 'Chessnut',
    license: 'Apache 2.0',
    author: 'Alexis Luengas',
    description: 'Balanced modern Staunton curves',
  },
  {
    id: 'spatial',
    label: 'Spatial',
    license: 'MIT',
    author: 'Maurizio Monge',
    description: 'Clean sculpted shadows & lines',
  },
  {
    id: 'celtic',
    label: 'Celtic',
    license: 'MIT',
    author: 'Maurizio Monge',
    description: 'Bold beveled geometric style',
  },
  {
    id: 'rhosgfx',
    label: 'Rhosgfx',
    license: 'CC0 1.0',
    author: 'RhosGFX',
    description: 'Minimalist bold silhouettes',
  },
  {
    id: 'fantasy',
    label: 'Fantasy',
    license: 'MIT',
    author: 'Maurizio Monge',
    description: 'Illustrated classic curves',
  },
  {
    id: 'firi',
    label: 'Firi',
    license: 'CC BY 4.0',
    author: 'James Faure',
    description: 'Clean soft rounded silhouettes',
  },
  {
    id: 'kiwen-suwi',
    label: 'Kiwen-Suwi',
    license: 'CC BY 4.0',
    author: 'neverRare',
    description: 'Playful minimalist flat set',
  },
  {
    id: 'mpchess',
    label: 'MPChess',
    license: 'GPLv3+',
    author: 'Maxime Chupin',
    description: 'Sharp editorial print vectors',
  },
  {
    id: 'pirouetti',
    label: 'Pirouetti',
    license: 'AGPLv3+',
    author: 'pirouetti',
    description: 'Geometric modernist chess set',
  },
  {
    id: 'pixel',
    label: 'Pixel',
    license: 'AGPLv3+',
    author: 'therealqtpi',
    description: 'Retro crisp pixel art pieces',
  },
  {
    id: 'letter',
    label: 'Letter',
    license: 'AGPLv3+',
    author: 'usolando',
    description: 'Clear letter-initial tokens',
  },
  {
    id: 'shapes',
    label: 'Shapes',
    license: 'CC BY-SA 4.0',
    author: 'flugsio',
    description: 'Abstract geometric shapes',
  },
];

/**
 * 12 free 2D-only board themes (8 CSS themes + 4 local AGPLv3+ Lichess boards).
 * Excludes chessboart.svg (CC BY-NC-SA 4.0) and horsey (NC-associated).
 */
export const BOARD_THEMES: BoardThemeOption[] = [
  {
    id: 'brown',
    label: 'Brown',
    lightBg: '#f0d9b5',
    darkBg: '#b58863',
    lightCoord: '#8c6239',
    darkCoord: '#f0d9b5',
    border: '#2c251e',
    lastMoveLight: 'rgba(155, 199, 0, 0.42)',
    lastMoveDark: 'rgba(155, 199, 0, 0.42)',
    license: 'CSS',
  },
  {
    id: 'green',
    label: 'Green',
    lightBg: '#eeeed2',
    darkBg: '#769656',
    lightCoord: '#56703c',
    darkCoord: '#eeeed2',
    border: '#26301d',
    lastMoveLight: 'rgba(246, 246, 105, 0.50)',
    lastMoveDark: 'rgba(186, 202, 43, 0.50)',
    license: 'CSS',
  },
  {
    id: 'blue',
    label: 'Blue',
    lightBg: '#dee3e6',
    darkBg: '#8ca2ad',
    lightCoord: '#556975',
    darkCoord: '#eef2f5',
    border: '#222b31',
    lastMoveLight: 'rgba(104, 184, 232, 0.42)',
    lastMoveDark: 'rgba(104, 184, 232, 0.36)',
    license: 'CSS',
  },
  {
    id: 'grey',
    label: 'Grey',
    lightBg: '#d9d9d9',
    darkBg: '#8c8c8c',
    lightCoord: '#575757',
    darkCoord: '#f0f0f0',
    border: '#2a2a2a',
    lastMoveLight: 'rgba(212, 162, 76, 0.40)',
    lastMoveDark: 'rgba(212, 162, 76, 0.36)',
    license: 'CSS',
  },
  {
    id: 'olive',
    label: 'Olive',
    lightBg: '#e1ddc4',
    darkBg: '#939472',
    lightCoord: '#626347',
    darkCoord: '#f0ede0',
    border: '#2c2d23',
    lastMoveLight: 'rgba(222, 198, 88, 0.44)',
    lastMoveDark: 'rgba(222, 198, 88, 0.36)',
    license: 'CSS',
  },
  {
    id: 'purple',
    label: 'Purple',
    lightBg: '#9f90b0',
    darkBg: '#7d4a8d',
    lightCoord: '#4e2d5a',
    darkCoord: '#efeaf4',
    border: '#2d1e33',
    lastMoveLight: 'rgba(212, 162, 76, 0.40)',
    lastMoveDark: 'rgba(212, 162, 76, 0.36)',
    license: 'CSS',
  },
  {
    id: 'ic',
    label: 'IC',
    lightBg: '#ececec',
    darkBg: '#c1c18e',
    lightCoord: '#636345',
    darkCoord: '#2f2f20',
    border: '#343429',
    lastMoveLight: 'rgba(155, 199, 0, 0.38)',
    lastMoveDark: 'rgba(155, 199, 0, 0.38)',
    license: 'CSS',
  },
  {
    id: 'marble',
    label: 'Marble',
    lightBg: '#e6e4e0',
    darkBg: '#7a8a8e',
    lightCoord: '#4a5559',
    darkCoord: '#eef0f2',
    border: '#252c2f',
    lastMoveLight: 'rgba(212, 162, 76, 0.38)',
    lastMoveDark: 'rgba(212, 162, 76, 0.34)',
    license: 'CSS',
    textureLight:
      'linear-gradient(124deg, rgba(255,255,255,0.52) 0%, rgba(168,176,180,0.34) 24%, rgba(255,255,255,0.42) 32%, rgba(215,220,222,0.12) 48%, rgba(145,154,158,0.32) 63%, rgba(255,255,255,0.48) 71%, rgba(190,196,199,0.18) 100%), linear-gradient(38deg, rgba(255,255,255,0.22) 0%, rgba(140,149,153,0.24) 44%, rgba(255,255,255,0.35) 52%, transparent 78%)',
    textureDark:
      'linear-gradient(132deg, rgba(235,242,245,0.22) 0%, rgba(44,54,58,0.28) 26%, rgba(230,238,242,0.26) 35%, rgba(56,68,72,0.12) 55%, rgba(36,46,50,0.34) 68%, rgba(232,240,244,0.20) 76%, rgba(44,54,58,0.22) 100%), linear-gradient(42deg, rgba(255,255,255,0.12) 0%, rgba(34,44,48,0.26) 46%, rgba(240,246,248,0.18) 54%, transparent 80%)',
  },
  {
    id: 'wood',
    label: 'Wood',
    lightBg: '#d8be98',
    darkBg: '#9a6b3e',
    lightCoord: '#6e4924',
    darkCoord: '#f2e4cc',
    border: '#342416',
    lastMoveLight: 'rgba(155, 199, 0, 0.40)',
    lastMoveDark: 'rgba(155, 199, 0, 0.40)',
    license: 'AGPLv3+',
    imageUrl: '/boards/wood.jpg',
  },
  {
    id: 'maple',
    label: 'Maple',
    lightBg: '#e8cfa6',
    darkBg: '#b87f47',
    lightCoord: '#754e27',
    darkCoord: '#faecd6',
    border: '#3a2815',
    lastMoveLight: 'rgba(155, 199, 0, 0.40)',
    lastMoveDark: 'rgba(155, 199, 0, 0.40)',
    license: 'AGPLv3+',
    imageUrl: '/boards/maple.jpg',
  },
  {
    id: 'blue-marble',
    label: 'Blue Marble',
    lightBg: '#b7c8d1',
    darkBg: '#627a88',
    lightCoord: '#32444f',
    darkCoord: '#e8f0f4',
    border: '#202b32',
    lastMoveLight: 'rgba(212, 162, 76, 0.40)',
    lastMoveDark: 'rgba(212, 162, 76, 0.36)',
    license: 'AGPLv3+',
    imageUrl: '/boards/blue-marble.jpg',
  },
  {
    id: 'newspaper',
    label: 'Newspaper',
    lightBg: '#f6f6f6',
    darkBg: '#c8c8c8',
    lightCoord: '#444444',
    darkCoord: '#1d1d1d',
    border: '#2e2e2e',
    lastMoveLight: 'rgba(212, 162, 76, 0.40)',
    lastMoveDark: 'rgba(212, 162, 76, 0.36)',
    license: 'AGPLv3+',
    imageUrl: '/boards/newspaper.svg',
  },
];

export const COLOR_SCHEMES: ReadonlyArray<{ id: ColorSchemePreference; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'device', label: 'Device' },
];

export function isValidPieceSet(value: string | null | undefined): value is PieceSetId {
  return PIECE_SETS.some((s) => s.id === value);
}

export function isValidBoardTheme(value: string | null | undefined): value is BoardThemeId {
  return BOARD_THEMES.some((t) => t.id === value);
}

export function isValidColorScheme(value: string | null | undefined): value is ColorSchemePreference {
  return value === 'light' || value === 'dark' || value === 'device';
}

export function resolveColorScheme(
  pref: ColorSchemePreference,
  systemPrefersDark: boolean
): ResolvedColorScheme {
  if (pref === 'device') {
    return systemPrefersDark ? 'dark' : 'light';
  }
  return pref;
}

export function getPieceSetOption(id: PieceSetId): PieceSetOption {
  return PIECE_SETS.find((s) => s.id === id) ?? PIECE_SETS[0];
}

export function getBoardThemeOption(id: BoardThemeId): BoardThemeOption {
  return BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0];
}

export function getPieceAssetUrl(
  setId: PieceSetId,
  color: 'w' | 'b',
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
): string {
  return `/pieces/${setId}/${color}${type.toUpperCase()}.svg`;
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

export function loadSavedPieceSet(storage: StorageLike | null = getDefaultStorage()): PieceSetId {
  if (!storage) return DEFAULT_PIECE_SET;
  try {
    const raw = storage.getItem(PIECE_SET_STORAGE_KEY);
    return isValidPieceSet(raw) ? raw : DEFAULT_PIECE_SET;
  } catch {
    return DEFAULT_PIECE_SET;
  }
}

export function savePieceSet(
  setId: PieceSetId,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(PIECE_SET_STORAGE_KEY, setId);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSavedBoardTheme(storage: StorageLike | null = getDefaultStorage()): BoardThemeId {
  if (!storage) return DEFAULT_BOARD_THEME;
  try {
    const raw = storage.getItem(BOARD_THEME_STORAGE_KEY);
    return isValidBoardTheme(raw) ? raw : DEFAULT_BOARD_THEME;
  } catch {
    return DEFAULT_BOARD_THEME;
  }
}

export function saveBoardTheme(
  themeId: BoardThemeId,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(BOARD_THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSavedColorScheme(
  storage: StorageLike | null = getDefaultStorage()
): ColorSchemePreference {
  if (!storage) return DEFAULT_COLOR_SCHEME;
  try {
    const raw = storage.getItem(COLOR_SCHEME_STORAGE_KEY);
    return isValidColorScheme(raw) ? raw : DEFAULT_COLOR_SCHEME;
  } catch {
    return DEFAULT_COLOR_SCHEME;
  }
}

export function saveColorScheme(
  pref: ColorSchemePreference,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(COLOR_SCHEME_STORAGE_KEY, pref);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export const SHOW_COORDS_STORAGE_KEY = 'dc_show_coords';
export const SHOW_KEY_HINTS_STORAGE_KEY = 'dc_show_key_hints';

export function loadSavedShowCoords(storage: StorageLike | null = getDefaultStorage()): boolean {
  if (!storage) return true;
  try {
    const raw = storage.getItem(SHOW_COORDS_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function saveShowCoords(
  val: boolean,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(SHOW_COORDS_STORAGE_KEY, val ? '1' : '0');
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSavedShowKeyHints(storage: StorageLike | null = getDefaultStorage()): boolean {
  if (!storage) return true;
  try {
    const raw = storage.getItem(SHOW_KEY_HINTS_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function saveShowKeyHints(
  val: boolean,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(SHOW_KEY_HINTS_STORAGE_KEY, val ? '1' : '0');
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

const PREVIEW_PIECE_PAIRS: ReadonlyArray<['w' | 'b', 'k' | 'q' | 'r' | 'b' | 'n' | 'p']> = [
  ['w', 'k'],
  ['b', 'q'],
  ['w', 'r'],
  ['b', 'b'],
  ['w', 'n'],
  ['b', 'p'],
];

const ALL_PIECE_TYPES: ReadonlyArray<'k' | 'q' | 'r' | 'b' | 'n' | 'p'> = [
  'k',
  'q',
  'r',
  'b',
  'n',
  'p',
];

/**
 * Builds the deduplicated preload URL list in priority order:
 * 1) Full 12 SVGs of the currently active piece set
 * 2) All 6 Theme-menu preview silhouettes (wK, bQ, wR, bB, wN, bP) across all bundled sets
 * 3) Remaining SVGs across all sets (168 unique SVGs total across 14 sets)
 */
export function getPiecePreloadUrls(activeSetId: PieceSetId): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];

  const pushUnique = (url: string) => {
    if (!seen.has(url)) {
      seen.add(url);
      urls.push(url);
    }
  };

  // 1. Active piece set (all 12 pieces)
  for (const color of ['w', 'b'] as const) {
    for (const type of ALL_PIECE_TYPES) {
      pushUnique(getPieceAssetUrl(activeSetId, color, type));
    }
  }

  // 2. All 6 preview silhouettes across every bundled set
  for (const set of PIECE_SETS) {
    for (const [color, type] of PREVIEW_PIECE_PAIRS) {
      pushUnique(getPieceAssetUrl(set.id, color, type));
    }
  }

  // 3. Remaining SVGs across all sets
  for (const set of PIECE_SETS) {
    for (const color of ['w', 'b'] as const) {
      for (const type of ALL_PIECE_TYPES) {
        pushUnique(getPieceAssetUrl(set.id, color, type));
      }
    }
  }

  return urls;
}

const preloadedImageUrls = new Set<string>();

/**
 * Silently warms browser HTTP & Image caches for all bundled free piece SVG assets.
 */
export function preloadPieceSetAssets(activeSetId: PieceSetId): number {
  if (typeof Image === 'undefined') return 0;
  const urls = getPiecePreloadUrls(activeSetId);
  let scheduled = 0;
  for (const url of urls) {
    if (preloadedImageUrls.has(url)) continue;
    preloadedImageUrls.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    scheduled += 1;
  }
  return scheduled;
}
