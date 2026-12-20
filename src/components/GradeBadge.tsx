import React from 'react';
import type { MoveGrade } from '../types';
import { GRADE_META } from '../analysis/grading';

interface GradeBadgeProps {
  grade: MoveGrade;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
}

/**
 * Original crisp circular SVG glyph centered in a 24x24 viewBox.
 * Shared across move list, summary grid, coach card, and board corner overlays.
 */
export const GradeGlyphSvg: React.FC<{ grade: MoveGrade; className?: string }> = ({
  grade,
  className = 'w-full h-full',
}) => {
  const meta = GRADE_META[grade];
  const ink = meta.ink;

  switch (grade) {
    case 'best':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 3.4l2.55 5.16 5.7.83-4.12 4.02.97 5.68L12 16.4l-5.1 2.69.97-5.68-4.12-4.02 5.7-.83L12 3.4z"
            fill={ink}
            stroke={ink}
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'excellent':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M5.5 12.6l4.1 4.2 8.9-9.1"
            fill="none"
            stroke={ink}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'good':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="4.6" fill={ink} />
        </svg>
      );

    case 'book':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 7.2c-1.7-1.2-3.9-1.6-6.2-1.2v10.6c2.3-.4 4.5 0 6.2 1.2 1.7-1.2 3.9-1.6 6.2-1.2V6c-2.3-.4-4.5 0-6.2 1.2z"
            fill="none"
            stroke={ink}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="12" y1="7.2" x2="12" y2="17.8" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'miss':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M7.2 7.2l9.6 9.6M16.8 7.2l-9.6 9.6"
            fill="none"
            stroke={ink}
            strokeWidth="3.1"
            strokeLinecap="round"
          />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <text
            x="12"
            y="12.8"
            textAnchor="middle"
            dominantBaseline="central"
            fill={ink}
            fontFamily="JetBrains Mono, ui-monospace, monospace"
            fontWeight="800"
            fontSize={meta.symbol.length > 1 ? '12.2' : '15.2'}
            letterSpacing={meta.symbol.length > 1 ? '-0.6' : '0'}
          >
            {meta.symbol}
          </text>
        </svg>
      );
  }
};

/**
 * Original circular move-grade badge combining the v1.1.0 color palette,
 * crisp original SVG icon, and optional text label.
 */
export const GradeBadge: React.FC<GradeBadgeProps> = ({
  grade,
  size = 'sm',
  showLabel = false,
}) => {
  const meta = GRADE_META[grade];

  const circleSize =
    size === 'xs'
      ? 'w-[18px] h-[18px]'
      : size === 'sm'
        ? 'w-[20px] h-[20px]'
        : 'w-[26px] h-[26px]';

  const circleEl = (
    <span
      className={`inline-flex items-center justify-center rounded-full shrink-0 shadow-sm ${circleSize}`}
      style={{
        backgroundColor: meta.color,
        border: '1px solid rgba(15, 18, 22, 0.35)',
      }}
      title={`${meta.label}: ${meta.description}`}
      aria-label={showLabel ? undefined : meta.label}
      aria-hidden={showLabel ? true : undefined}
    >
      <GradeGlyphSvg grade={grade} className="w-[82%] h-[82%]" />
    </span>
  );

  if (showLabel) {
    return (
      <span
        className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0"
        style={{ color: meta.color }}
        title={meta.description}
      >
        {circleEl}
        <span className={size === 'md' ? 'text-sm font-semibold' : 'text-xs font-semibold'}>
          {meta.label}
        </span>
      </span>
    );
  }

  return circleEl;
};
