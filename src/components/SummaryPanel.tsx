import React from 'react';
import type { GameReview } from '../types';
import { GRADE_META, GRADE_ORDER } from '../analysis/grading';
import { EvalGraph } from './EvalGraph';
import { GradeBadge } from './GradeBadge';
import { GradeGuide } from './GradeGuide';

interface SummaryPanelProps {
  review: GameReview;
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

/**
 * Summary metrics panel showing White/Black Accuracy %, 9-grade badge count grid,
 * Grade Guide legend, and clickable EvalGraph.
 */
export const SummaryPanel: React.FC<SummaryPanelProps> = React.memo(({
  review,
  currentPly,
  onSelectPly,
}) => {
  const whiteName = review.game.headers.White || 'White';
  const blackName = review.game.headers.Black || 'Black';
  const hasAnyAnalyzed = !review.isAnalyzing || (review.analyzedMovesCount ?? 0) > 0;

  return (
    <div className="space-y-4">
      {/* White & Black Accuracy strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[#1a1815] border border-[#312e29] rounded-lg px-3.5 py-2.5 flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-[#a8a399]">
              <span
                className="w-2.5 h-2.5 rounded-sm bg-[#f5f2eb] border border-[#444] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{whiteName}</span>
            </div>
            <div className="text-[11px] text-[#8d887f] mt-0.5">
              {review.playerSide === 'w' ? 'White · You' : 'White'}
            </div>
          </div>
          <div className="text-right pl-2">
            <div
              className="font-mono tabular-nums text-xl font-semibold text-[#f5f2eb]"
              data-testid="white-accuracy"
            >
              {hasAnyAnalyzed ? `${review.whiteAccuracy}%` : '—'}
            </div>
            <div className="text-[10px] text-[#8d887f]">Accuracy</div>
          </div>
        </div>

        <div className="bg-[#1a1815] border border-[#312e29] rounded-lg px-3.5 py-2.5 flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-[#a8a399]">
              <span
                className="w-2.5 h-2.5 rounded-sm bg-[#2d2a25] border border-[#6e6a62] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{blackName}</span>
            </div>
            <div className="text-[11px] text-[#8d887f] mt-0.5">
              {review.playerSide === 'b' ? 'Black · You' : 'Black'}
            </div>
          </div>
          <div className="text-right pl-2">
            <div
              className="font-mono tabular-nums text-xl font-semibold text-[#f5f2eb]"
              data-testid="black-accuracy"
            >
              {hasAnyAnalyzed ? `${review.blackAccuracy}%` : '—'}
            </div>
            <div className="text-[10px] text-[#8d887f]">Accuracy</div>
          </div>
        </div>
      </div>

      {/* Clickable tug-of-war Eval Graph */}
      <EvalGraph
        initialWhiteWinPct={review.initialWhiteWinPct}
        isInitialAnalyzed={review.isInitialAnalyzed}
        moves={review.moves}
        currentPly={currentPly}
        onSelectPly={onSelectPly}
      />

      {/* Badge Count Grid (all 9 flat 2D grades) */}
      <div>
        <div className="grid grid-cols-[1fr_44px_44px] items-center text-[11px] text-[#9e998f] pb-1.5 border-b border-[#2e2b26]">
          <span className="flex items-center gap-2">
            <span>Move grade</span>
            <GradeGuide />
          </span>
          <span className="text-center font-mono">W</span>
          <span className="text-center font-mono">B</span>
        </div>
        <div className="divide-y divide-[#2a2722]">
          {GRADE_ORDER.map((grade) => {
            const wCount = review.whiteBadges[grade];
            const bCount = review.blackBadges[grade];
            const meta = GRADE_META[grade];
            const dim = wCount === 0 && bCount === 0;
            return (
              <div
                key={grade}
                className={`grid grid-cols-[1fr_44px_44px] items-center py-1.5 text-xs ${
                  dim ? 'opacity-45' : 'opacity-100'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <GradeBadge grade={grade} size="xs" />
                  <span className="truncate text-[#d7d3cb]">{meta.label}</span>
                </div>
                <span className="text-center font-mono tabular-nums text-[#edeae3]">
                  {wCount}
                </span>
                <span className="text-center font-mono tabular-nums text-[#edeae3]">
                  {bCount}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
