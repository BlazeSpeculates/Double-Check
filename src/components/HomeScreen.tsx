import React, { useState } from 'react';
import { ArrowRight, AlertCircle, Download, Swords, Trash2 } from 'lucide-react';
import type { Side } from '../types';
import { SAMPLE_GAMES, type SampleGame } from '../data/sampleGames';
import type { BoardThemeId, PieceSetId } from '../data/appearance';
import type { SavedGameRecord } from '../data/gameStorage';
import { Chess } from 'chess.js';
import { ChessgroundBoard } from './ChessgroundBoard';

interface HomeScreenProps {
  onSubmitPgn: (pgn: string, side: Side, options?: { skipSave?: boolean }) => void;
  onGoToPlay: () => void;
  validationError: string | null;
  onClearError: () => void;
  pieceSet: PieceSetId;
  boardTheme: BoardThemeId;
  showCoords: boolean;
  savedGames: SavedGameRecord[];
  onReviewSavedGame: (record: SavedGameRecord) => void;
  onExportSavedGame: (record: SavedGameRecord) => void;
  onDeleteSavedGame: (id: string) => void;
}

const PREVIEW_MOVES = [
  'e4', 'c5', 'Nf3', 'g6', 'd4', 'cxd4', 'Qxd4', 'Nf6',
  'e5', 'Nc6', 'Qa4', 'Nd5', 'Bd2', 'Bg7', 'Nc3', 'Nb6',
  'Qf4', 'O-O', 'O-O-O', 'f6', 'exf6', 'Rxf6', 'Qg3', 'd5',
  'Be3', 'Rxf3',
] as const;

const PREVIEW_POSITION = (() => {
  const chess = new Chess();
  let lastMove: { from: string; to: string } | null = null;
  for (const san of PREVIEW_MOVES) {
    const mv = chess.move(san);
    if (mv) {
      lastMove = { from: mv.from, to: mv.to };
    }
  }
  return { fen: chess.fen(), lastMove };
})();

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onSubmitPgn,
  onGoToPlay,
  validationError,
  onClearError,
  pieceSet,
  boardTheme,
  showCoords,
  savedGames,
  onReviewSavedGame,
  onExportSavedGame,
  onDeleteSavedGame,
}) => {
  const [pgn, setPgn] = useState('');
  const [side, setSide] = useState<Side>('w');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitPgn(pgn, side);
  };

  const handleSampleClick = (sample: SampleGame) => {
    onClearError();
    setPgn(sample.pgn);
    setSide(sample.playerSide);
    onSubmitPgn(sample.pgn, sample.playerSide, { skipSave: true });
  };

  return (
    <main className="w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-6 lg:pt-6 lg:pb-8">
      <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-6 lg:gap-12 items-start">
        {/* Left: Primary PGN Input & Actions */}
        <section className="space-y-3.5">
          <div className="space-y-1.5">
            <h1
              className="font-display text-3xl sm:text-4xl lg:text-[40px] font-bold tracking-tight text-dc-ink leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              Understand why every move worked—or didn&apos;t.
            </h1>
            <p className="text-sm sm:text-[15px] text-dc-ink-muted max-w-[58ch] leading-relaxed">
              Paste a PGN from Lichess or Chess.com, or play a match against the computer.
              Stockfish runs locally in your browser with zero accounts and zero AI API calls.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pgn-input" className="text-xs font-semibold uppercase tracking-wider text-dc-ink-muted">
                  Paste your PGN
                </label>
                {pgn && (
                  <button
                    type="button"
                    onClick={() => {
                      setPgn('');
                      onClearError();
                    }}
                    className="text-xs text-dc-ink-subtle hover:text-dc-ink transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="rounded-lg bg-dc-surface border border-dc-border focus-within:border-[#d4a24c] focus-within:ring-1 focus-within:ring-[#d4a24c]/50 p-2 transition-colors">
                <textarea
                  id="pgn-input"
                  value={pgn}
                  onChange={(e) => {
                    setPgn(e.target.value);
                    if (validationError) onClearError();
                  }}
                  rows={5}
                  spellCheck={false}
                  placeholder={`[White "You"]\n[Black "Opponent"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 ...`}
                  className="block w-full bg-transparent border-0 outline-none focus:outline-none focus:ring-0 px-1.5 py-0.5 text-sm font-mono text-dc-ink placeholder:text-dc-ink-subtle resize-y overflow-auto"
                />
              </div>
            </div>

            {validationError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg bg-[#ca3431]/15 border border-[#ca3431]/40 px-3.5 py-2.5 text-sm text-[#b42318] dark:text-[#fca5a5]"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <div
                className="inline-flex items-center p-0.5 rounded-lg bg-dc-surface border border-dc-border self-start"
                role="radiogroup"
                aria-label="Which side did you play?"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={side === 'w'}
                  onClick={() => setSide('w')}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap min-h-[34px] border ${
                    side === 'w'
                      ? 'bg-[#f5f2eb] text-[#161512] border-black/20 shadow-xs'
                      : 'border-transparent text-dc-ink-muted hover:text-dc-ink'
                  }`}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
                    <circle cx="8" cy="8" r="6" fill="#f5f2eb" stroke="#55504a" strokeWidth="1.25" />
                  </svg>
                  <span>White</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={side === 'b'}
                  onClick={() => setSide('b')}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap min-h-[34px] ${
                    side === 'b'
                      ? 'bg-dc-surface-hover text-dc-ink'
                      : 'text-dc-ink-muted hover:text-dc-ink'
                  }`}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
                    <circle cx="8" cy="8" r="6" fill="#161512" stroke="#6e6a62" strokeWidth="1.25" />
                  </svg>
                  <span>Black</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <button
                  type="button"
                  onClick={onGoToPlay}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-dc-surface-alt hover:bg-dc-surface-hover text-dc-ink border border-dc-border-strong font-semibold text-sm transition-colors whitespace-nowrap min-h-[42px]"
                >
                  <Swords className="w-4 h-4 text-dc-accent-text" />
                  <span>Play Computer</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e0b15d] text-[#161512] font-semibold text-sm transition-colors whitespace-nowrap min-h-[42px]"
                >
                  <span>Review Game</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </form>

          {/* Sample Games */}
          <div className="pt-3.5 border-t border-dc-border-subtle space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-dc-ink-muted">
              Try a sample game
            </h2>
            <div className="grid sm:grid-cols-3 gap-2.5">
              {SAMPLE_GAMES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSampleClick(sample)}
                  data-testid={`sample-game-${sample.id}`}
                  className="group text-left rounded-lg bg-dc-surface hover:bg-dc-surface-raised border border-dc-border hover:border-[#d4a24c]/55 px-3 py-2.5 transition-colors flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-1.5 min-h-[2.25rem]">
                    <span className="text-[13px] font-semibold text-dc-ink group-hover:text-dc-accent-text transition-colors leading-snug">
                      {sample.title}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 mt-0.5 text-dc-ink-subtle group-hover:text-dc-accent-text shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[11px] text-dc-ink-muted leading-snug">{sample.subtitle}</p>
                    <p className="text-[10px] text-dc-ink-subtle leading-snug">{sample.tags.join(' · ')}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Saved Games (autosaved in browser localStorage) */}
          {savedGames.length > 0 && (
            <div
              className="pt-3.5 border-t border-dc-border-subtle space-y-2.5"
              data-testid="saved-games-section"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-dc-ink-muted">
                  Saved games
                </h2>
                <span className="text-[11px] font-mono text-dc-ink-subtle">
                  {savedGames.length}
                </span>
              </div>
              <div className="max-h-[260px] overflow-y-auto dc-scroll divide-y divide-dc-border-subtle rounded-lg bg-dc-surface border border-dc-border">
                {savedGames.map((rec) => {
                  const dateLabel = new Date(rec.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  });
                  return (
                    <div
                      key={rec.id}
                      data-testid="saved-game-row"
                      className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-dc-surface-raised/70 transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[13px] font-semibold text-dc-ink truncate">
                            {rec.whiteName} vs {rec.blackName}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-dc-accent-text shrink-0">
                            {rec.result}
                          </span>
                        </div>
                        <div className="text-[11px] text-dc-ink-subtle truncate">
                          {rec.openingName
                            ? `${rec.openingEco ? `${rec.openingEco} ` : ''}${rec.openingName}`
                            : rec.reason}{' '}
                          · {rec.moveCount} plies · {dateLabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onReviewSavedGame(rec)}
                          className="px-2.5 py-1.5 rounded bg-[#d4a24c] hover:bg-[#e0b15d] text-[#161512] text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          Review
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportSavedGame(rec)}
                          title="Export PGN"
                          aria-label={`Export PGN for ${rec.whiteName} vs ${rec.blackName}`}
                          className="p-1.5 rounded bg-dc-surface-raised hover:bg-dc-surface-hover text-dc-ink-body transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedGame(rec.id)}
                          title="Delete saved game"
                          aria-label={`Delete ${rec.whiteName} vs ${rec.blackName}`}
                          className="p-1.5 rounded bg-dc-surface-raised hover:bg-[#ca3431]/25 text-dc-ink-muted hover:text-[#b42318] dark:hover:text-[#fca5a5] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right: Clean Chessground Preview Board — WCC 2026 Game 6 */}
        <aside className="hidden lg:flex flex-col items-center pt-1">
          <div className="w-[384px]">
            <ChessgroundBoard
              fen={PREVIEW_POSITION.fen}
              pieceSet={pieceSet}
              boardTheme={boardTheme}
              showCoordinates={showCoords}
              lastMove={PREVIEW_POSITION.lastMove}
              lastMoveGrade="brilliant"
            />
          </div>
          <div className="mt-2.5 text-center space-y-0.5">
            <p className="text-xs font-medium text-dc-ink-muted">
              Gukesh vs. Sindarov · WCC 2026, Game 6
            </p>
            <p className="text-[11px] text-dc-ink-subtle">
              Powered by Chessground · 8 bot levels · 3,864 CC0 openings
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
};
