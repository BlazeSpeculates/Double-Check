import React, { useState } from 'react';
import { ArrowRight, AlertCircle } from 'lucide-react';
import type { Side } from '../types';
import { SAMPLE_GAMES, type SampleGame } from '../data/sampleGames';
import type { BoardThemeId, PieceSetId } from '../data/appearance';
import { ChessBoard } from './ChessBoard';

interface HomeScreenProps {
  onSubmitPgn: (pgn: string, side: Side) => void;
  validationError: string | null;
  onClearError: () => void;
  pieceSet: PieceSetId;
  boardTheme: BoardThemeId;
}

const PREVIEW_FEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 5';

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onSubmitPgn,
  validationError,
  onClearError,
  pieceSet,
  boardTheme,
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
    onSubmitPgn(sample.pgn, sample.playerSide);
  };

  return (
    <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-14 items-start">
        {/* Left: Primary PGN Input & Actions */}
        <section className="space-y-6">
          <div className="space-y-2.5">
            <h1
              className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#F5F2EB] leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              Understand why every move worked—or didn&apos;t.
            </h1>
            <p className="text-[15px] sm:text-base text-[#9AA4B2] max-w-[58ch] leading-relaxed">
              Paste a game from Chess.com or Lichess. Stockfish runs locally in your browser
              and turns engine lines into clear, plain-English coaching—no accounts, no cloud
              uploads, zero AI guesswork.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pgn-input"
                  className="text-sm font-medium text-[#DCE1E8]"
                >
                  Paste your PGN
                </label>
                {pgn && (
                  <button
                    type="button"
                    onClick={() => {
                      setPgn('');
                      onClearError();
                    }}
                    className="text-xs text-[#8D97A5] hover:text-[#EDEFF2] transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
              <textarea
                id="pgn-input"
                value={pgn}
                onChange={(e) => {
                  setPgn(e.target.value);
                  if (validationError) onClearError();
                }}
                rows={7}
                spellCheck={false}
                placeholder={`[White "You"]\n[Black "Opponent"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 ...`}
                className="w-full rounded-xl bg-[#191D22] border border-[#2C333D] focus:border-[#D4A24C] focus:ring-1 focus:ring-[#D4A24C]/50 px-4 py-3 text-sm font-mono text-[#EDEFF2] placeholder:text-[#5C6673] transition-colors resize-y"
              />
            </div>

            {validationError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg bg-[#F87171]/10 border border-[#F87171]/35 px-3.5 py-2.5 text-sm text-[#FCA5A5]"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
              {/* Player Side Selector */}
              <div className="space-y-1">
                <span className="sr-only">Choose the side you played</span>
                <div
                  className="inline-flex items-center p-1 rounded-lg bg-[#191D22] border border-[#2C333D]"
                  role="radiogroup"
                  aria-label="Which side did you play?"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={side === 'w'}
                    onClick={() => setSide('w')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                      side === 'w'
                        ? 'bg-[#F5F2EB] text-[#15181C]'
                        : 'text-[#9AA4B2] hover:text-[#EDEFF2]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm bg-[#F5F2EB] border border-[#4B5563]"
                      aria-hidden="true"
                    />
                    <span>White</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={side === 'b'}
                    onClick={() => setSide('b')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                      side === 'b'
                        ? 'bg-[#2C333D] text-[#F5F2EB]'
                        : 'text-[#9AA4B2] hover:text-[#EDEFF2]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm bg-[#1A1E24] border border-[#64748B]"
                      aria-hidden="true"
                    />
                    <span>Black</span>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#D4A24C] hover:bg-[#E0B15D] active:bg-[#C6953E] text-[#121518] font-semibold text-sm transition-colors whitespace-nowrap min-h-[44px] sm:ml-auto"
              >
                <span>Review My Game</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Two 1-click Sample Games */}
          <div className="pt-5 border-t border-[#20252C] space-y-3">
            <h2 className="text-sm font-medium text-[#C4CBD5]">Try a sample game</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {SAMPLE_GAMES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSampleClick(sample)}
                  className="group text-left rounded-xl bg-[#191D22] hover:bg-[#20252C] border border-[#262C35] hover:border-[#D4A24C]/50 px-4 py-3.5 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F5F2EB] group-hover:text-[#F8D083] transition-colors">
                      {sample.title}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#6B7685] group-hover:text-[#D4A24C] shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <p className="text-xs text-[#9AA4B2]">{sample.subtitle}</p>
                  <p className="text-[11px] text-[#7D8796]">
                    {sample.tags.join(' · ')}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Quiet Visual Preview Board */}
        <aside className="hidden lg:flex flex-col items-center space-y-4 pt-2">
          <div className="w-full max-w-[400px]">
            <ChessBoard
              fen={PREVIEW_FEN}
              pieceSet={pieceSet}
              boardTheme={boardTheme}
              lastMove={{ from: 'f1', to: 'c4' }}
              arrows={[{ from: 'c4', to: 'f7', color: 'green' }]}
            />
          </div>
          <div className="w-full max-w-[400px] text-center space-y-1">
            <p className="text-xs font-medium text-[#C4CBD5]">
              Italian Game: Giuoco Piano · Deterministic Engine Review
            </p>
            <p className="text-xs text-[#7D8796]">
              10 move grades · 3-Try Rescue · PV animations · Warm or Direct voice
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
};
