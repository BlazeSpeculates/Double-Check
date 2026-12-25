import React from 'react';
import { Eye, Lightbulb, Play, RotateCcw, CheckCircle2, ArrowRight } from 'lucide-react';
import type { AnalyzedMove, EvalScore, RescueState, VoiceMode } from '../types';
import { formatEval, scoreForSide } from '../analysis/winChance';
import { GRADE_META } from '../analysis/grading';
import { GradeBadge } from './GradeBadge';
import { getRescuePrompt, getRescueSolvedCopy } from '../coach/coachEngine';

interface CoachCardProps {
  move: AnalyzedMove | null;
  voice: VoiceMode;
  openingName: string | null;
  initialEval: EvalScore;
  whiteAccuracy: number;
  blackAccuracy: number;
  rescueState: RescueState | null;
  isRescueCandidate: boolean;
  onStartRescue: () => void;
  onRevealRescue: () => void;
  isPlayingPV: boolean;
  pvStepIndex: number; // 0..N moves played so far
  onStartPV: () => void;
  onStopPV: () => void;
  onJumpToFirstKeyMoment: () => void;
  hasKeyMoments: boolean;
}

export const CoachCard: React.FC<CoachCardProps> = React.memo(({
  move,
  voice,
  openingName,
  initialEval,
  whiteAccuracy,
  blackAccuracy,
  rescueState,
  isRescueCandidate,
  onStartRescue,
  onRevealRescue,
  isPlayingPV,
  pvStepIndex,
  onStartPV,
  onStopPV,
  onJumpToFirstKeyMoment,
  hasKeyMoments,
}) => {
  // Starting position (ply 0)
  if (!move) {
    return (
      <div
        className="bg-dc-surface lg:bg-transparent p-3.5 sm:p-4 space-y-2.5 rounded-lg lg:rounded-none border border-dc-border lg:border-0"
        data-testid="coach-card"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-dc-ink tracking-tight">
            Ready to review
          </h2>
          <span className="font-mono tabular-nums text-xs text-dc-ink-muted">
            {formatEval(initialEval)}
          </span>
        </div>
        <p className="text-xs sm:text-[13px] leading-relaxed text-dc-ink-body">
          {voice === 'warm'
            ? openingName
              ? `This game opened with ${openingName}. White scored ${whiteAccuracy}% and Black scored ${blackAccuracy}%. Step through or jump to key moments.`
              : `White scored ${whiteAccuracy}% accuracy and Black scored ${blackAccuracy}%. Step through or jump to your first turning point.`
            : openingName
              ? `${openingName}. White ${whiteAccuracy}% · Black ${blackAccuracy}%.`
              : `White ${whiteAccuracy}% · Black ${blackAccuracy}%. Review complete.`}
        </p>
        {hasKeyMoments && (
          <div className="pt-0.5">
            <button
              type="button"
              onClick={onJumpToFirstKeyMoment}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#d4a24c] hover:bg-[#e0b15d] text-[#161512] font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <span>First Key Moment</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  const moveLabel = `${move.moveNumber}${move.side === 'w' ? '.' : '...'} ${move.san}`;

  const evalBeforeStr = formatEval(move.evalBefore);
  const evalAfterStr = formatEval(move.evalAfter, move.isCheckmate ? move.side : null);

  // Active 3-Try Rescue: hide green arrow & full tactical explanation until solved or revealed
  const showRescueGate =
    isRescueCandidate &&
    rescueState !== null &&
    (rescueState.status === 'prompt' || rescueState.status === 'trying');

  if (showRescueGate) {
    const promptCopy = getRescuePrompt(move.grade);
    const meta = GRADE_META[move.grade];
    const triesLeft = Math.max(0, 3 - rescueState.triesUsed);

    return (
      <div
        className="bg-dc-surface lg:bg-transparent p-3.5 sm:p-4 space-y-3 rounded-lg lg:rounded-none border border-dc-border lg:border-0"
        data-testid="coach-card"
        data-rescue-status={rescueState.status}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span className="font-mono font-semibold text-base text-dc-ink">{moveLabel}</span>
            <GradeBadge grade={move.grade} size="sm" showLabel />
          </div>
          <span className="font-mono tabular-nums text-xs text-dc-ink-muted">
            {evalBeforeStr} → {evalAfterStr}
          </span>
        </div>

        {rescueState.status === 'prompt' ? (
          <>
            <div className="space-y-1">
              <h3 className="text-[15px] font-semibold text-dc-ink">
                {promptCopy[voice]}
              </h3>
              <p className="text-xs text-dc-ink-muted">
                {voice === 'warm'
                  ? `You have 3 tries from the position right before ${move.san}.`
                  : `3 attempts from before ${move.san}.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onStartRescue}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4A24C] hover:bg-[#E0B15D] text-[#121518] font-semibold text-sm transition-colors whitespace-nowrap min-h-[42px]"
              >
                <Lightbulb className="w-4 h-4" />
                <span>Try Finding It Myself</span>
              </button>
              <button
                type="button"
                onClick={onRevealRescue}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-dc-surface-raised hover:bg-dc-surface-hover text-dc-ink font-medium text-sm border border-dc-border-strong transition-colors whitespace-nowrap min-h-[42px]"
              >
                <Eye className="w-4 h-4" />
                <span>Show Me the Move</span>
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-dc-accent-text font-semibold">
                Find the stronger move on the board
              </span>
              <span className="font-mono tabular-nums text-dc-ink-muted">
                {triesLeft} {triesLeft === 1 ? 'try' : 'tries'} left
              </span>
            </div>

            {rescueState.lastFeedback ? (
              <p
                className="text-sm leading-relaxed rounded-lg px-3.5 py-2.5 bg-dc-surface-inset border border-dc-border text-dc-ink"
                data-testid="rescue-feedback"
              >
                {rescueState.lastFeedback[voice]}
              </p>
            ) : (
              <p className="text-sm text-dc-ink-body">
                {voice === 'warm'
                  ? 'Tap or click a piece on the board to play your better idea.'
                  : 'Select a piece and make a legal move.'}
              </p>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-dc-ink-subtle">
                Move played: <span className="font-mono" style={{ color: meta.color }}>{move.san}</span>
              </span>
              <button
                type="button"
                onClick={onRevealRescue}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-dc-ink-body hover:text-dc-ink bg-dc-surface-raised hover:bg-dc-surface-hover transition-colors whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Show Me the Move</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full Coaching Card (either normal move, solved rescue, or revealed rescue)
  const activeCopy = move.coaching[voice];
  const solvedBanner = rescueState?.status === 'solved' ? getRescueSolvedCopy()[voice] : null;
  const pvAvailable = move.showMeWhy !== null && move.showMeWhy.sanMoves.length > 0;
  const pvLabelPrefix =
    move.showMeWhy?.label === 'punishment_line'
      ? 'Punishment line'
      : move.showMeWhy?.label === 'winning_line'
        ? 'Winning line'
        : move.showMeWhy?.label === 'engine_followup'
          ? 'Engine follow-up'
          : 'Best line';

  const beforeForMover = scoreForSide(move.evalBefore, move.side);
  const afterForMover = scoreForSide(move.evalAfter, move.side);
  const droppedForcedMate =
    typeof beforeForMover.mate === 'number' &&
    beforeForMover.mate > 0 &&
    !(typeof afterForMover.mate === 'number' && afterForMover.mate > 0);
  const roundedDrop = Math.max(1, Math.round(move.deltaWinPct));
  const winDropLabel = droppedForcedMate
    ? 'drops forced mate'
    : `−${roundedDrop}% win chance`;

  return (
    <div
      className="bg-dc-surface lg:bg-transparent p-3.5 sm:p-4 space-y-2.5 rounded-lg lg:rounded-none border border-dc-border lg:border-0"
      data-testid="coach-card"
      data-rescue-status={rescueState?.status ?? 'none'}
    >
      {/* Solved confirmation strip */}
      {solvedBanner && (
        <div
          className="flex items-center gap-2 text-xs font-semibold text-[#4f7720] dark:text-[#96bc4b] bg-[#96bc4b]/10 border border-[#96bc4b]/25 rounded-lg px-3 py-2"
          data-testid="rescue-solved"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{solvedBanner}</span>
        </div>
      )}

      {/* Header row: SAN + Grade Badge + Eval delta */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className="font-mono font-semibold text-base text-dc-ink">{moveLabel}</span>
          <GradeBadge grade={move.grade} size="sm" showLabel />
        </div>
        <span className="font-mono tabular-nums text-xs text-dc-ink-muted">
          {evalBeforeStr} → {evalAfterStr}
        </span>
      </div>

      {/* Coaching headline & deterministic explanation */}
      <div className="space-y-1">
        <h3 className="text-[15px] font-semibold text-dc-ink" data-testid="coach-headline">
          {activeCopy.headline}
        </h3>
        <p className="text-sm leading-relaxed text-dc-ink-body" data-testid="coach-body">
          {activeCopy.body}
        </p>
      </div>

      {/* Better move note when player didn't play top move and grade is negative */}
      {move.bestMoveSan &&
        move.bestMoveUci !== move.uci &&
        (move.grade === 'inaccuracy' ||
          move.grade === 'mistake' ||
          move.grade === 'miss' ||
          move.grade === 'blunder') && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-dc-ink-muted">
            <span>Best move:</span>
            <span className="font-mono font-semibold text-[#4f7720] dark:text-[#96bc4b]">{move.bestMoveSan}</span>
            {(droppedForcedMate || move.deltaWinPct > 0) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums" data-testid="win-drop-label">
                  {winDropLabel}
                </span>
              </>
            )}
          </div>
        )}

      {/* "Show Me Why" PV Animation Controls */}
      {pvAvailable && move.showMeWhy && (
        <div className="pt-2 border-t border-dc-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          {!isPlayingPV ? (
            <>
              <div className="text-xs text-dc-ink-subtle font-mono sm:truncate sm:max-w-[62%]">
                {pvLabelPrefix}: {move.showMeWhy.sanMoves.join(' ')}
              </div>
              <button
                type="button"
                onClick={onStartPV}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-dc-surface-raised hover:bg-dc-surface-hover text-dc-ink border border-dc-border-strong text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] self-start sm:self-auto"
              >
                <Play className="w-3.5 h-3.5 fill-current text-dc-accent-text" />
                <span>Show Me Why</span>
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-xs font-mono flex-wrap">
                <span className="text-dc-ink-muted mr-1">{pvLabelPrefix}:</span>
                {move.showMeWhy.sanMoves.map((san, idx) => (
                  <span
                    key={`${san}-${idx}`}
                    className={
                      idx < pvStepIndex
                        ? 'text-dc-accent-text font-semibold'
                        : 'text-dc-ink-subtle'
                    }
                  >
                    {san}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={onStopPV}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4A24C] hover:bg-[#E0B15D] text-[#121518] text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Back to Move</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
});
