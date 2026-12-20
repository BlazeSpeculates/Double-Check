import React from 'react';
import { BookOpen } from 'lucide-react';
import type { MoveGrade } from '../types';
import { GRADE_META } from '../analysis/grading';

interface GradeBadgeProps {
  grade: MoveGrade;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
}

/**
 * Original, accessible grade badge combining color + distinct symbol + optional text label.
 */
export const GradeBadge: React.FC<GradeBadgeProps> = ({ grade, size = 'sm', showLabel = false }) => {
  const meta = GRADE_META[grade];
  const isBook = grade === 'book';

  const boxSize =
    size === 'xs'
      ? 'h-5 min-w-[20px] px-1 text-[10px]'
      : size === 'sm'
        ? 'h-5 min-w-[22px] px-1.5 text-[11px]'
        : 'h-7 min-w-[28px] px-2 text-xs';

  const iconEl = isBook ? (
    <BookOpen className={size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3'} strokeWidth={2.2} />
  ) : (
    <span className="font-mono font-semibold leading-none">{meta.symbol}</span>
  );

  if (showLabel) {
    return (
      <span
        className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0"
        style={{ color: meta.color }}
        title={meta.description}
      >
        <span
          className={`inline-flex items-center justify-center rounded ${boxSize}`}
          style={{
            backgroundColor: meta.bg,
            color: meta.color,
            border: `1px solid ${meta.color}44`,
          }}
          aria-hidden="true"
        >
          {iconEl}
        </span>
        <span className={size === 'md' ? 'text-sm font-semibold' : 'text-xs font-semibold'}>
          {meta.label}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded shrink-0 ${boxSize}`}
      style={{
        backgroundColor: meta.bg,
        color: meta.color,
        border: `1px solid ${meta.color}44`,
      }}
      title={`${meta.label}: ${meta.description}`}
      aria-label={meta.label}
    >
      {iconEl}
    </span>
  );
};
