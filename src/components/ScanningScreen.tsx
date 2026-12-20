import React from 'react';
import { AlertTriangle, X, RotateCcw } from 'lucide-react';
import type { EngineProgress } from '../types';

interface ScanningScreenProps {
  progress: EngineProgress;
  error: string | null;
  onCancel: () => void;
  onRetry: () => void;
}

export const ScanningScreen: React.FC<ScanningScreenProps> = ({
  progress,
  error,
  onCancel,
  onRetry,
}) => {
  const pct =
    progress.total > 0 ? Math.min(100, Math.round((progress.completed / progress.total) * 100)) : 0;

  if (error) {
    return (
      <main className="w-full max-w-lg mx-auto px-4 py-16">
        <div
          className="rounded-xl bg-[#23211d] border border-[#f87171]/40 p-6 space-y-4"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#f87171] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h1 className="font-display text-xl font-semibold text-[#f5f2eb]">
                Analysis could not start
              </h1>
              <p className="text-sm leading-relaxed text-[#c9c4ba]">{error}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e0b15d] text-[#161512] font-semibold text-sm transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Try Again</span>
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg bg-[#2f2b25] hover:bg-[#3a352f] border border-[#464139] text-[#edeae3] text-sm font-medium transition-colors"
            >
              Back to Home
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="w-full max-w-lg mx-auto px-4 py-16 sm:py-24">
      <div className="rounded-xl bg-[#23211d] border border-[#312e29] p-6 sm:p-8 space-y-6 text-center">
        <div className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#f5f2eb] tracking-tight">
            Reviewing your game
          </h1>
          <p className="text-sm text-[#a8a399]" aria-live="polite">
            {progress.currentMoveLabel}
          </p>
        </div>

        {/* Clean Progress Bar */}
        <div className="space-y-2">
          <div
            className="w-full h-2.5 rounded-full bg-[#161512] border border-[#312e29] overflow-hidden"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Game analysis progress"
          >
            <div
              className="h-full bg-[#d4a24c] transition-all duration-200 ease-out"
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#9e998f]">
            <span>
              {progress.completed} / {progress.total} moves
            </span>
            <span>{pct}%</span>
          </div>
        </div>

        <p className="text-xs text-[#8d887f]">
          Stockfish runs at full strength directly inside your browser. No game data leaves your device.
        </p>

        <div className="pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2f2b25] hover:bg-[#3a352f] text-[#edeae3] text-sm font-medium border border-[#464139] transition-colors"
          >
            <X className="w-4 h-4" />
            <span>Cancel</span>
          </button>
        </div>
      </div>
    </main>
  );
};
