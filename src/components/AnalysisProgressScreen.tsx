import React from 'react';
import { AlertTriangle, Loader2, RotateCcw, X } from 'lucide-react';
import type { EngineProgress, ParsedGame, Side } from '../types';

interface AnalysisProgressScreenProps {
  game: ParsedGame;
  playerSide: Side;
  openingEco: string | null;
  openingName: string | null;
  progress: EngineProgress;
  engineError: string | null;
  onCancel: () => void;
  onRetry: () => void;
}

/**
 * Calm, Lichess-inspired upfront Stockfish scanning screen displayed until 100% of moves
 * are evaluated so Accuracy %, Eval Graph, move badges, and Coaching open completely ready.
 */
export const AnalysisProgressScreen: React.FC<AnalysisProgressScreenProps> = ({
  game,
  playerSide,
  openingEco,
  openingName,
  progress,
  engineError,
  onCancel,
  onRetry,
}) => {
  const whiteName = game.headers.White || 'White';
  const blackName = game.headers.Black || 'Black';
  const total = Math.max(1, progress.total || game.plies.length);
  const completed = Math.max(0, Math.min(total, progress.completed));
  const pct = Math.round((completed / total) * 100);
  const activeMoveNumber = Math.min(total, completed + 1);

  return (
    <main
      className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16"
      data-testid="analysis-progress-screen"
    >
      <div className="w-full max-w-[520px] rounded-xl bg-dc-surface border border-dc-border shadow-2xl p-6 sm:p-7 space-y-5">
        {/* Top pill + side badge */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-2 font-mono text-dc-accent-text">
            <Loader2 className={`w-3.5 h-3.5 ${engineError ? '' : 'animate-spin'}`} />
            <span>Stockfish 19 Lite · Full-Game Scan</span>
          </span>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-dc-surface-inset border border-dc-border text-dc-ink-muted">
            Reviewing {playerSide === 'w' ? 'White' : 'Black'}
          </span>
        </div>

        {/* Matchup & Detected Opening */}
        <div className="space-y-1">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-dc-ink tracking-tight leading-snug">
            {whiteName} vs. {blackName}
          </h1>
          <p className="text-xs sm:text-sm text-dc-ink-muted" data-testid="scanning-opening-label">
            {openingName ? (
              <>
                {openingEco && (
                  <span className="font-mono font-semibold text-dc-accent-text mr-1.5">
                    {openingEco}
                  </span>
                )}
                <span>{openingName}</span>
                <span className="text-dc-ink-subtle mx-1.5">·</span>
                <span>{total} plies</span>
              </>
            ) : (
              <span>{total} half-moves to evaluate</span>
            )}
          </p>
        </div>

        {engineError ? (
          <div
            role="alert"
            className="rounded-lg bg-[#ca3431]/15 border border-[#ca3431]/40 p-3.5 space-y-3"
          >
            <div className="flex items-start gap-2 text-sm text-[#b42318] dark:text-[#fca5a5]">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{engineError}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e0b15d] text-[#161512] font-semibold text-xs transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry Scan</span>
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-dc-surface-raised hover:bg-dc-surface-hover text-dc-ink-body border border-dc-border-strong font-medium text-xs transition-colors"
              >
                <span>Cancel</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Real Progress Bar + Live Counter */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className="font-medium text-dc-ink tabular-nums"
                  data-testid="scanning-move-counter"
                >
                  {completed >= total
                    ? 'Building your coaching report...'
                    : `Analyzing move ${activeMoveNumber} of ${total}...`}
                </span>
                <span className="font-mono tabular-nums font-semibold text-dc-accent-text">
                  {pct}%
                </span>
              </div>

              <div
                className="w-full h-2 rounded-full bg-dc-canvas border border-dc-border overflow-hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={completed}
                aria-label="Stockfish full-game scan progress"
              >
                <div
                  className="h-full bg-[#d4a24c] transition-[width] duration-200 ease-out"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <p className="text-[11px] text-dc-ink-subtle truncate">
                {progress.currentMoveLabel || 'Evaluating positions locally in your browser...'}
              </p>
            </div>

            {/* Footer Cancel Action */}
            <div className="pt-2 border-t border-dc-border flex items-center justify-between gap-3">
              <span className="text-[11px] text-dc-ink-subtle">
                All badges, accuracy %, and key moments open ready at 100%.
              </span>
              <button
                type="button"
                onClick={onCancel}
                data-testid="cancel-analysis-button"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-dc-surface-raised hover:bg-dc-surface-hover text-dc-ink border border-dc-border-strong text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
};
