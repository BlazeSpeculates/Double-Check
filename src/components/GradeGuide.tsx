import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { GRADE_META, GRADE_ORDER } from '../analysis/grading';
import { GradeBadge } from './GradeBadge';

interface GradeGuideProps {
  placement?: 'down' | 'up';
}

/**
 * Compact Grade Guide legend popover showing all 9 flat 2D move classifications.
 */
export const GradeGuide: React.FC<GradeGuideProps> = ({ placement = 'down' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const positionClass =
    placement === 'up'
      ? 'left-0 bottom-[calc(100%+8px)]'
      : 'left-0 top-[calc(100%+8px)]';

  return (
    <div className="relative normal-case tracking-normal" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Open grade guide"
        data-testid="grade-guide-trigger"
        className="inline-flex items-center gap-1 text-[10px] font-medium text-dc-ink-muted hover:text-dc-ink transition-colors"
      >
        <HelpCircle className="w-3 h-3" />
        <span>Guide</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Move grade guide"
          data-testid="grade-guide-popover"
          className={`absolute ${positionClass} w-[290px] sm:w-[320px] max-h-[min(340px,calc(100vh-120px))] overflow-y-auto dc-scroll bg-dc-surface border border-dc-border-strong rounded-xl p-3 space-y-2 z-50 text-left normal-case tracking-normal`}
          style={{ boxShadow: '0 16px 40px rgba(0, 0, 0, 0.55)' }}
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-dc-border">
            <div>
              <h3 className="text-xs font-semibold text-dc-ink">Grade Guide</h3>
              <p className="text-[10px] text-dc-ink-muted">9 classifications · flat 2D badges</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close grade guide"
              className="p-1 rounded text-dc-ink-muted hover:text-dc-ink hover:bg-dc-surface-raised transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <ul className="space-y-1.5">
            {GRADE_ORDER.map((grade) => {
              const meta = GRADE_META[grade];
              return (
                <li key={grade} className="flex items-start gap-2">
                  <div className="pt-0.5 shrink-0">
                    <GradeBadge grade={grade} size="xs" />
                  </div>
                  <div className="min-w-0 leading-snug">
                    <div className="text-xs font-semibold text-dc-ink">{meta.label}</div>
                    <div className="text-[11px] text-dc-ink-muted">{meta.description}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};
