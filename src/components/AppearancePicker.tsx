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
  onChangePieceSet: (setId: PieceSetId) => void;
  onChangeBoardTheme: (themeId: BoardThemeId) => void;
}

/**
 * Compact Appearance button + popover allowing instant switching between
 * 6 local FOSS vector piece sets and 6 CSS board themes (persisted in localStorage).
 */
export const AppearancePicker: React.FC<AppearancePickerProps> = ({
  pieceSet,
  boardTheme,
  onChangePieceSet,
  onChangeBoardTheme,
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
            ? 'bg-[#252B34] border-[#D4A24C]/70 text-[#F5F2EB]'
            : 'bg-[#191D22] border-[#262C35] text-[#C4CBD5] hover:text-[#F5F2EB] hover:border-[#343C48]'
        }`}
      >
        <Palette className="w-3.5 h-3.5 text-[#D4A24C]" />
        <span className="hidden sm:inline">Theme</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Appearance settings"
          data-testid="appearance-popover"
          className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[68px] sm:top-[calc(100%+10px)] sm:w-[340px] max-h-[calc(100vh-84px)] overflow-y-auto dc-scroll bg-[#191D22] border border-[#2C333D] rounded-xl shadow-2xl p-4 space-y-4 z-50"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#232830]">
            <div>
              <h3 className="text-sm font-semibold text-[#F5F2EB]">Appearance</h3>
              <p className="text-[11px] text-[#8D97A5]">
                Saved automatically in your browser
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close appearance settings"
              className="p-1.5 rounded-md text-[#8D97A5] hover:text-[#F5F2EB] hover:bg-[#252B34] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Piece Set Selector */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8D97A5]">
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
                    className={`flex flex-col items-start gap-1.5 p-2.5 rounded-lg border text-left transition-colors ${
                      selected
                        ? 'bg-[#252B34] border-[#D4A24C] ring-1 ring-[#D4A24C]/40'
                        : 'bg-[#14171B] border-[#262C35] hover:border-[#3A4352]'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-1">
                      <div className="flex items-center gap-0.5 bg-[#e6d5b8]/90 rounded px-1 py-0.5">
                        <img
                          src={getPieceAssetUrl(option.id, 'w', 'k')}
                          alt=""
                          className="w-5 h-5 object-contain"
                          draggable={false}
                        />
                        <img
                          src={getPieceAssetUrl(option.id, 'b', 'n')}
                          alt=""
                          className="w-5 h-5 object-contain"
                          draggable={false}
                        />
                        <img
                          src={getPieceAssetUrl(option.id, 'w', 'p')}
                          alt=""
                          className="w-5 h-5 object-contain"
                          draggable={false}
                        />
                      </div>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" />
                      )}
                    </div>
                    <div className="w-full min-w-0">
                      <div className="text-xs font-semibold text-[#F5F2EB] truncate">
                        {option.label}
                      </div>
                      <div className="text-[10px] text-[#8D97A5] truncate">
                        {option.license}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Board Theme Selector */}
          <div className="space-y-2 pt-1 border-t border-[#232830]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8D97A5]">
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
                        ? 'bg-[#252B34] border-[#D4A24C] ring-1 ring-[#D4A24C]/40'
                        : 'bg-[#14171B] border-[#262C35] hover:border-[#3A4352]'
                    }`}
                  >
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
                    <span className="text-[11px] font-medium text-[#EDEFF2] truncate w-full">
                      {theme.label.replace(' / Wood', '')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
