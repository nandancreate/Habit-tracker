import { useEffect } from 'react';
import { Moon, X } from 'lucide-react';
import { SKIP_REASONS, parseDateStr, toDateStr } from '../utils/behavioral.js';

export default function PlannedRestModal({
  open,
  habit,
  log,
  date,
  onClose,
  onSelectReason,
  onClearSkip,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open || !habit) return null;

  const dateStr = toDateStr(date);
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(parseDateStr(dateStr));

  const isSkipped = log?.status === 'skipped';

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="planned-rest-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Moon size={16} strokeWidth={1.6} style={{ color: 'var(--ochre)' }} />
            <h2 id="planned-rest-modal-title" className="modal-title">
              Planned rest
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ink-secondary)' }}>
            Pause <strong style={{ color: 'var(--ink)' }}>{habit.name}</strong> for{' '}
            <span className="num-tabular">{formattedDate}</span> without breaking your
            momentum.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '8px',
            }}
          >
            {SKIP_REASONS.map((reason) => {
              const selected = isSkipped && log?.skipReason === reason;
              return (
                <button
                  key={reason}
                  type="button"
                  className="secondary-btn"
                  onClick={() => onSelectReason?.(reason)}
                  aria-pressed={selected}
                  style={{
                    justifyContent: 'center',
                    height: '40px',
                    borderColor: selected ? 'var(--ochre)' : undefined,
                    background: selected ? 'var(--ochre-soft)' : undefined,
                    color: selected ? 'var(--ochre)' : undefined,
                    fontWeight: selected ? 600 : 500,
                  }}
                >
                  {reason}
                </button>
              );
            })}
          </div>
        </div>

        <div className="modal-footer">
          {isSkipped && (
            <button
              type="button"
              className="secondary-btn"
              onClick={onClearSkip}
              style={{ marginRight: 'auto', color: 'var(--terracotta)' }}
            >
              Remove skip
            </button>
          )}
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
