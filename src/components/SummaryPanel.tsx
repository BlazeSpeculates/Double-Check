import React from 'react';
import type { GameReview } from '../types';
import { GRADE_META, GRADE_ORDER } from '../analysis/grading';
import { EvalGraph } from './EvalGraph';
import { GradeBadge } from './GradeBadge';

interface SummaryPanelProps {
  review: GameReview;
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

/**
 * Summary metrics panel showing White/Black Accuracy %, badge count grid, and clickable EvalGraph.
 */
export const SummaryPanel: React.FC<SummaryPanelProps> = ({
  review,
  currentPly,
  onSelectPly,
}) => {
  const whiteName = review.game.headers.White || 'White';
  const blackName = review.game.headers.Black || 'Black';

  return (
    <div className="space-y-4">
      {/* White & Black Accuracy strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[#14171B] border border-[#262C35] rounded-lg px-3.5 py-2.5 flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-[#9AA4B2]">
              <span
                className="w-2.5 h-2.5 rounded-sm bg-[#F5F2EB] border border-[#444] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{whiteName}</span>
            </div>
            <div className="text-[11px] text-[#7D8796] mt-0.5">
              {review.playerSide === 'w' ? 'White · You' : 'White'}
            </div>
          </div>
          <div className="text-right pl-2">
            <div
              className="font-mono tabular-nums text-xl font-semibold text-[#F5F2EB]"
              data-testid="white-accuracy"
            >
              {review.whiteAccuracy}%
            </div>
            <div className="text-[10px] text-[#7D8796]">Accuracy</div>
          </div>
        </div>

        <div className="bg-[#14171B] border border-[#262C35] rounded-lg px-3.5 py-2.5 flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-[#9AA4B2]">
              <span
                className="w-2.5 h-2.5 rounded-sm bg-[#272C33] border border-[#5A6473] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{blackName}</span>
            </div>
            <div className="text-[11px] text-[#7D8796] mt-0.5">
              {review.playerSide === 'b' ? 'Black · You' : 'Black'}
            </div>
          </div>
          <div className="text-right pl-2">
            <div
              className="font-mono tabular-nums text-xl font-semibold text-[#F5F2EB]"
              data-testid="black-accuracy"
            >
              {review.blackAccuracy}%
            </div>
            <div className="text-[10px] text-[#7D8796]">Accuracy</div>
          </div>
        </div>
      </div>

      {/* Clickable tug-of-war Eval Graph */}
      <EvalGraph
        initialWhiteWinPct={review.initialWhiteWinPct}
        moves={review.moves}
        currentPly={currentPly}
        onSelectPly={onSelectPly}
      />

      {/* Badge Count Grid (all 10 grades) */}
      <div>
        <div className="grid grid-cols-[1fr_44px_44px] items-center text-[11px] text-[#7D8796] pb-1.5 border-b border-[#232830]">
          <span>Move grade</span>
          <span className="text-center font-mono">W</span>
          <span className="text-center font-mono">B</span>
        </div>
        <div className="divide-y divide-[#1F242B]">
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
                  <span className="truncate text-[#D7DCE3]">{meta.label}</span>
                </div>
                <span className="text-center font-mono tabular-nums text-[#EDEFF2]">
                  {wCount}
                </span>
                <span className="text-center font-mono tabular-nums text-[#EDEFF2]">
                  {bCount}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
