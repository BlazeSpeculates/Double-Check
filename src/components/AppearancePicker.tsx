import React, { useEffect, useRef, useState } from 'react';
import { Palette, X, Check } from 'lucide-react';
import {
  BOARD_THEMES,
  PIECE_SETS,
  getPieceAssetUrl,
  type BoardThemeId,
  type PieceSetId,
} from '../data/appearance';

interface AppearancePickerProps {
  pieceSet: PieceSetId;
  boardTheme: BoardThemeId;
  showCoords: boolean;
  showKeyHints: boolean;
  onChangePieceSet: (setId: PieceSetId) => void;
  onChangeBoardTheme: (themeId: BoardThemeId) => void;
  onToggleShowCoords: () => void;
  onToggleShowKeyHints: () => void;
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

/**
 * Compact Appearance button + popover allowing instant switching between
 * 6 local FOSS vector piece sets (showing all 6 unique piece silhouettes)
 * and 6 CSS board themes (persisted in localStorage).
 */
export const AppearancePicker: React.FC<AppearancePickerProps> = ({
  pieceSet,
  boardTheme,
  showCoords,
  showKeyHints,
  onChangePieceSet,
  onChangeBoardTheme,
  onToggleShowCoords,
  onToggleShowKeyHints,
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
        aria-label="Board and piece appearance"
        title="Appearance: piece sets & board themes"
        data-testid="appearance-trigger"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
          open
            ? 'bg-[#2f2b25] border-[#d4a24c]/70 text-[#f5f2eb]'
            : 'bg-[#23211d] border-[#312e29] text-[#c9c4ba] hover:text-[#f5f2eb] hover:border-[#464139]'
        }`}
      >
        <Palette className="w-3.5 h-3.5 text-[#d4a24c]" />
        <span className="hidden sm:inline">Theme</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Appearance settings"
          data-testid="appearance-popover"
          className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[64px] sm:top-[calc(100%+10px)] sm:w-[376px] max-h-[calc(100vh-84px)] overflow-y-auto dc-scroll bg-[#23211d] border border-[#38342e] rounded-xl shadow-2xl p-4 space-y-4 z-50"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#2e2b26]">
            <div>
              <h3 className="text-sm font-semibold text-[#f5f2eb]">Appearance</h3>
              <p className="text-[11px] text-[#9e998f]">
                Saved automatically in your browser
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close appearance settings"
              className="p-1.5 rounded-md text-[#9e998f] hover:text-[#f5f2eb] hover:bg-[#2f2b25] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Piece Set Selector — all 6 unique silhouettes per card */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9e998f]">
              Piece Set
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PIECE_SETS.map((option) => {
                const selected = option.id === pieceSet;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onChangePieceSet(option.id)}
                    aria-pressed={selected}
                    data-testid={`piece-set-${option.id}`}
                    className={`flex flex-col items-start gap-2 p-2 rounded-lg border text-left transition-colors ${
                      selected
                        ? 'bg-[#2f2b25] border-[#d4a24c] ring-1 ring-[#d4a24c]/40'
                        : 'bg-[#1a1815] border-[#312e29] hover:border-[#49443c]'
                    }`}
                  >
                    <div
                      className="w-full grid grid-cols-6 rounded overflow-hidden border border-black/35"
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
                        <div className="text-xs font-semibold text-[#f5f2eb] truncate">
                          {option.label}
                        </div>
                        <div className="text-[10px] text-[#9e998f] truncate">
                          {option.license}
                        </div>
                      </div>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-[#d4a24c] shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Board Theme Selector */}
          <div className="space-y-2 pt-2.5 border-t border-[#2e2b26]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9e998f]">
              Board Theme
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
                    className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border text-center transition-colors ${
                      selected
                        ? 'bg-[#2f2b25] border-[#d4a24c] ring-1 ring-[#d4a24c]/40'
                        : 'bg-[#1a1815] border-[#312e29] hover:border-[#49443c]'
                    }`}
                  >
                    <div
                      className="w-full aspect-[2/1] grid grid-cols-2 rounded overflow-hidden border border-black/35"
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
                    <span className="text-[11px] font-medium text-[#edeae3] truncate w-full">
                      {theme.label.replace(' / Wood', '')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtle Board & Navigation Toggles */}
          <div className="space-y-2 pt-2.5 border-t border-[#2e2b26]">
            <label className="flex items-center justify-between gap-2 text-xs text-[#d6d3cd] cursor-pointer select-none">
              <span>Show Coordinates</span>
              <input
                type="checkbox"
                checked={showCoords}
                onChange={onToggleShowCoords}
                className="accent-[#d4a24c] w-4 h-4 rounded cursor-pointer"
                data-testid="toggle-coords"
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs text-[#d6d3cd] cursor-pointer select-none">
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
