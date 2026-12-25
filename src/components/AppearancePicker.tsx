import React, { useEffect, useRef, useState } from 'react';
import { Palette, X, Check, Sun, Moon, Monitor, Volume2, VolumeX } from 'lucide-react';
import {
  BOARD_THEMES,
  COLOR_SCHEMES,
  PIECE_SETS,
  getPieceAssetUrl,
  type BoardThemeId,
  type ColorSchemePreference,
  type PieceSetId,
} from '../data/appearance';
import { SOUND_SETS, previewSoundSet, type SoundSetId } from '../utils/sounds';

interface AppearancePickerProps {
  pieceSet: PieceSetId;
  boardTheme: BoardThemeId;
  colorScheme: ColorSchemePreference;
  showCoords: boolean;
  showKeyHints: boolean;
  soundSet: SoundSetId;
  soundVolume: number;
  onChangePieceSet: (setId: PieceSetId) => void;
  onChangeBoardTheme: (themeId: BoardThemeId) => void;
  onChangeColorScheme: (pref: ColorSchemePreference) => void;
  onToggleShowCoords: () => void;
  onToggleShowKeyHints: () => void;
  onChangeSoundSet: (setId: SoundSetId) => void;
  onChangeSoundVolume: (volume: number) => void;
}

const PREVIEW_PIECES: ReadonlyArray<{
  color: 'w' | 'b';
  type: 'k' | 'q' | 'r' | 'b' | 'n' | 'p';
  isLight: boolean;
}> = [
  { color: 'w', type: 'k', isLight: true },
  { color: 'b', type: 'q', isLight: false },
  { color: 'w', type: 'r', isLight: true },
  { color: 'b', type: 'b', isLight: false },
  { color: 'w', type: 'n', isLight: true },
  { color: 'b', type: 'p', isLight: false },
];

const SCHEME_ICONS: Record<ColorSchemePreference, React.ReactNode> = {
  light: <Sun className="w-3.5 h-3.5" />,
  dark: <Moon className="w-3.5 h-3.5" />,
  device: <Monitor className="w-3.5 h-3.5" />,
};

/**
 * Lichess-inspired Theme menu with four sections:
 * Sound, Board (2D only), Piece set, and Light / Dark / Device theme.
 * No roundness slider or background image picker.
 */
export const AppearancePicker: React.FC<AppearancePickerProps> = ({
  pieceSet,
  boardTheme,
  colorScheme,
  showCoords,
  showKeyHints,
  soundSet,
  soundVolume,
  onChangePieceSet,
  onChangeBoardTheme,
  onChangeColorScheme,
  onToggleShowCoords,
  onToggleShowKeyHints,
  onChangeSoundSet,
  onChangeSoundVolume,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open]);

  return (
    <div className="relative shrink-0" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Theme, board, pieces, and sound settings"
        title="Theme: Sound, Board, Piece set & Light/Dark"
        data-testid="appearance-trigger"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
          open
            ? 'bg-dc-surface-raised border-[#d4a24c]/70 text-dc-ink'
            : 'bg-dc-surface border-dc-border text-dc-ink-body hover:text-dc-ink hover:border-dc-border-strong'
        }`}
      >
        <Palette className="w-3.5 h-3.5 text-dc-accent-text" />
        <span className="hidden sm:inline">Theme</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Theme settings"
          data-testid="appearance-popover"
          className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[64px] sm:top-[calc(100%+10px)] sm:w-[392px] max-h-[calc(100vh-84px)] overflow-y-auto dc-scroll bg-dc-surface border border-dc-border-strong rounded-xl shadow-2xl p-4 space-y-4 z-50"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-dc-border">
            <div>
              <h3 className="text-sm font-semibold text-dc-ink">Theme</h3>
              <p className="text-[11px] text-dc-ink-muted">
                Saved automatically in your browser
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close theme settings"
              className="p-1.5 rounded-md text-dc-ink-muted hover:text-dc-ink hover:bg-dc-surface-raised transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 1. Light / Dark / Device Theme */}
          <section className="space-y-2" aria-labelledby="theme-mode-heading">
            <div
              id="theme-mode-heading"
              className="text-[11px] font-semibold uppercase tracking-wider text-dc-ink-muted"
            >
              Appearance
            </div>
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-dc-surface-inset border border-dc-border"
              role="radiogroup"
              aria-label="Color theme"
            >
              {COLOR_SCHEMES.map((opt) => {
                const selected = opt.id === colorScheme;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onChangeColorScheme(opt.id)}
                    data-testid={`color-scheme-${opt.id}`}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-dc-surface text-dc-ink shadow-xs border border-dc-border-strong'
                        : 'border border-transparent text-dc-ink-muted hover:text-dc-ink'
                    }`}
                  >
                    {SCHEME_ICONS[opt.id]}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Sound */}
          <section className="space-y-2.5 pt-2.5 border-t border-dc-border" aria-labelledby="theme-sound-heading">
            <div className="flex items-center justify-between gap-2">
              <div
                id="theme-sound-heading"
                className="text-[11px] font-semibold uppercase tracking-wider text-dc-ink-muted"
              >
                Sound
              </div>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] text-dc-ink-muted">
                {soundSet === 'silent' ? (
                  <>
                    <VolumeX className="w-3 h-3" />
                    Muted
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3 h-3" />
                    {soundVolume}%
                  </>
                )}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {SOUND_SETS.map((opt) => {
                const selected = opt.id === soundSet;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSoundSet(opt.id)}
                    aria-pressed={selected}
                    data-testid={`sound-set-${opt.id}`}
                    className={`px-1 py-1.5 rounded-md border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-dc-surface-raised border-[#d4a24c] text-dc-ink'
                        : 'bg-dc-surface-inset border-dc-border text-dc-ink-muted hover:border-dc-border-strong hover:text-dc-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-2.5 text-xs text-dc-ink-body">
              <span className="sr-only">Sound volume</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={soundVolume}
                disabled={soundSet === 'silent'}
                onChange={(e) => onChangeSoundVolume(Number(e.target.value))}
                onPointerUp={() => previewSoundSet(soundSet, soundVolume)}
                onKeyUp={() => previewSoundSet(soundSet, soundVolume)}
                data-testid="sound-volume-slider"
                className="w-full accent-[#d4a24c] disabled:opacity-40 cursor-pointer"
              />
            </label>
          </section>

          {/* 3. Board (2D only) */}
          <section className="space-y-2 pt-2.5 border-t border-dc-border" aria-labelledby="theme-board-heading">
            <div className="flex items-center justify-between gap-2">
              <div
                id="theme-board-heading"
                className="text-[11px] font-semibold uppercase tracking-wider text-dc-ink-muted"
              >
                Board
              </div>
              <span className="text-[10px] text-dc-ink-subtle">2D · {BOARD_THEMES.length} boards</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {BOARD_THEMES.map((theme) => {
                const selected = theme.id === boardTheme;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onChangeBoardTheme(theme.id)}
                    aria-pressed={selected}
                    data-testid={`board-theme-${theme.id}`}
                    className={`flex flex-col items-center gap-1.5 p-1.5 rounded-lg border text-center transition-colors ${
                      selected
                        ? 'bg-dc-surface-raised border-[#d4a24c] ring-1 ring-[#d4a24c]/40'
                        : 'bg-dc-surface-inset border-dc-border hover:border-dc-border-strong'
                    }`}
                  >
                    {theme.imageUrl ? (
                      <div
                        className="w-full aspect-[2/1] rounded overflow-hidden border border-black/30"
                        aria-hidden="true"
                        style={{
                          backgroundColor: theme.lightBg,
                          backgroundImage: `url(${theme.imageUrl})`,
                          backgroundSize: '400% 800%',
                          backgroundPosition: '0% 0%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      />
                    ) : (
                      <div
                        className="w-full aspect-[2/1] grid grid-cols-2 rounded overflow-hidden border border-black/30"
                        aria-hidden="true"
                      >
                        <span
                          style={{
                            backgroundColor: theme.lightBg,
                            backgroundImage: theme.textureLight,
                          }}
                        />
                        <span
                          style={{
                            backgroundColor: theme.darkBg,
                            backgroundImage: theme.textureDark,
                          }}
                        />
                      </div>
                    )}
                    <span className="text-[11px] font-medium text-dc-ink truncate w-full">
                      {theme.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Piece Set (14 free/libre sets) */}
          <section className="space-y-2 pt-2.5 border-t border-dc-border" aria-labelledby="theme-pieces-heading">
            <div className="flex items-center justify-between gap-2">
              <div
                id="theme-pieces-heading"
                className="text-[11px] font-semibold uppercase tracking-wider text-dc-ink-muted"
              >
                Piece set
              </div>
              <span className="text-[10px] text-dc-ink-subtle">{PIECE_SETS.length} free sets</span>
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-[268px] overflow-y-auto dc-scroll pr-0.5">
              {PIECE_SETS.map((option) => {
                const selected = option.id === pieceSet;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onChangePieceSet(option.id)}
                    aria-pressed={selected}
                    data-testid={`piece-set-${option.id}`}
                    className={`flex flex-col items-start gap-1.5 p-2 rounded-lg border text-left transition-colors ${
                      selected
                        ? 'bg-dc-surface-raised border-[#d4a24c] ring-1 ring-[#d4a24c]/40'
                        : 'bg-dc-surface-inset border-dc-border hover:border-dc-border-strong'
                    }`}
                  >
                    <div
                      className="w-full grid grid-cols-6 rounded overflow-hidden border border-black/30"
                      aria-hidden="true"
                    >
                      {PREVIEW_PIECES.map((piece) => (
                        <span
                          key={`${option.id}-${piece.color}${piece.type}`}
                          className="aspect-square flex items-center justify-center p-[1.5px]"
                          style={{
                            backgroundColor: piece.isLight ? '#f0d9b5' : '#b58863',
                          }}
                        >
                          <img
                            src={getPieceAssetUrl(option.id, piece.color, piece.type)}
                            alt=""
                            className="w-full h-full object-contain"
                            draggable={false}
                          />
                        </span>
                      ))}
                    </div>
                    <div className="w-full flex items-center justify-between gap-1.5 min-w-0">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-dc-ink truncate">
                          {option.label}
                        </div>
                        <div className="text-[10px] text-dc-ink-muted truncate">
                          {option.license}
                        </div>
                      </div>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-dc-accent-text shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Subtle Board & Navigation Toggles */}
          <div className="space-y-2 pt-2.5 border-t border-dc-border">
            <label className="flex items-center justify-between gap-2 text-xs text-dc-ink-body cursor-pointer select-none">
              <span>Show Coordinates</span>
              <input
                type="checkbox"
                checked={showCoords}
                onChange={onToggleShowCoords}
                className="accent-[#d4a24c] w-4 h-4 rounded cursor-pointer"
                data-testid="toggle-coords"
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs text-dc-ink-body cursor-pointer select-none">
              <span>Keyboard Hints</span>
              <input
                type="checkbox"
                checked={showKeyHints}
                onChange={onToggleShowKeyHints}
                className="accent-[#d4a24c] w-4 h-4 rounded cursor-pointer"
                data-testid="toggle-key-hints"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
