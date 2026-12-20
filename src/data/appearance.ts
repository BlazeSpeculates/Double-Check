export type PieceSetId =
  | 'cburnett'
  | 'merida'
  | 'chessnut'
  | 'spatial'
  | 'celtic'
  | 'rhosgfx';

export type BoardThemeId = 'brown' | 'green' | 'blue' | 'grey' | 'olive' | 'marble';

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
  /** Optional subtle CSS background-image overlay (used for Marble) */
  textureLight?: string;
  textureDark?: string;
}

export const DEFAULT_PIECE_SET: PieceSetId = 'cburnett';
export const DEFAULT_BOARD_THEME: BoardThemeId = 'brown';

export const PIECE_SET_STORAGE_KEY = 'dc_piece_set';
export const BOARD_THEME_STORAGE_KEY = 'dc_board_theme';

/**
 * Six curated FOSS chess piece sets stored locally under public/pieces/{id}/.
 * Zero non-commercial (NC) sets included.
 */
export const PIECE_SETS: PieceSetOption[] = [
  {
    id: 'cburnett',
    label: 'Classic (Cburnett)',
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
    author: 'maurimo',
    description: 'Clean sculpted shadows & lines',
  },
  {
    id: 'celtic',
    label: 'Celtic',
    license: 'MIT',
    author: 'maurimo',
    description: 'Bold beveled geometric style',
  },
  {
    id: 'rhosgfx',
    label: 'Rhosgfx',
    license: 'CC0',
    author: 'Rhosgfx',
    description: 'Minimalist bold silhouettes',
  },
];

/**
 * Six clean CSS-only board themes (no heavy bitmap image assets).
 */
export const BOARD_THEMES: BoardThemeOption[] = [
  {
    id: 'brown',
    label: 'Brown / Wood',
    lightBg: '#f0d9b5',
    darkBg: '#b58863',
    lightCoord: '#8c6239',
    darkCoord: '#f0d9b5',
    border: '#2c251e',
    lastMoveLight: 'rgba(218, 178, 72, 0.44)',
    lastMoveDark: 'rgba(218, 178, 72, 0.36)',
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
    textureLight:
      'linear-gradient(124deg, rgba(255,255,255,0.52) 0%, rgba(168,176,180,0.34) 24%, rgba(255,255,255,0.42) 32%, rgba(215,220,222,0.12) 48%, rgba(145,154,158,0.32) 63%, rgba(255,255,255,0.48) 71%, rgba(190,196,199,0.18) 100%), linear-gradient(38deg, rgba(255,255,255,0.22) 0%, rgba(140,149,153,0.24) 44%, rgba(255,255,255,0.35) 52%, transparent 78%)',
    textureDark:
      'linear-gradient(132deg, rgba(235,242,245,0.22) 0%, rgba(44,54,58,0.28) 26%, rgba(230,238,242,0.26) 35%, rgba(56,68,72,0.12) 55%, rgba(36,46,50,0.34) 68%, rgba(232,240,244,0.20) 76%, rgba(44,54,58,0.22) 100%), linear-gradient(42deg, rgba(255,255,255,0.12) 0%, rgba(34,44,48,0.26) 46%, rgba(240,246,248,0.18) 54%, transparent 80%)',
  },
];

export function isValidPieceSet(value: string | null | undefined): value is PieceSetId {
  return PIECE_SETS.some((s) => s.id === value);
}

export function isValidBoardTheme(value: string | null | undefined): value is BoardThemeId {
  return BOARD_THEMES.some((t) => t.id === value);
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

export function loadSavedPieceSet(): PieceSetId {
  try {
    const raw = window.localStorage.getItem(PIECE_SET_STORAGE_KEY);
    return isValidPieceSet(raw) ? raw : DEFAULT_PIECE_SET;
  } catch {
    return DEFAULT_PIECE_SET;
  }
}

export function savePieceSet(setId: PieceSetId): void {
  try {
    window.localStorage.setItem(PIECE_SET_STORAGE_KEY, setId);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSavedBoardTheme(): BoardThemeId {
  try {
    const raw = window.localStorage.getItem(BOARD_THEME_STORAGE_KEY);
    return isValidBoardTheme(raw) ? raw : DEFAULT_BOARD_THEME;
  } catch {
    return DEFAULT_BOARD_THEME;
  }
}

export function saveBoardTheme(themeId: BoardThemeId): void {
  try {
    window.localStorage.setItem(BOARD_THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export const SHOW_COORDS_STORAGE_KEY = 'dc_show_coords';
export const SHOW_KEY_HINTS_STORAGE_KEY = 'dc_show_key_hints';

export function loadSavedShowCoords(): boolean {
  try {
    const raw = window.localStorage.getItem(SHOW_COORDS_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function saveShowCoords(val: boolean): void {
  try {
    window.localStorage.setItem(SHOW_COORDS_STORAGE_KEY, val ? '1' : '0');
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSavedShowKeyHints(): boolean {
  try {
    const raw = window.localStorage.getItem(SHOW_KEY_HINTS_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function saveShowKeyHints(val: boolean): void {
  try {
    window.localStorage.setItem(SHOW_KEY_HINTS_STORAGE_KEY, val ? '1' : '0');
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
 * 2) All 6 Appearance-drawer preview silhouettes (wK, bQ, wR, bB, wN, bP) across all 6 sets
 * 3) Remaining SVGs across the other 5 sets (72 unique SVGs total)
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

  // 3. Remaining SVGs across all 6 sets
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
 * Silently warms browser HTTP & Image caches for all bundled FOSS piece SVG assets.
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


