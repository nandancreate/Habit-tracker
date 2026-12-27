import { useEffect } from 'react';
import { Link2, X } from 'lucide-react';

export default function HashImportDialog({
  open,
  payload,
  error,
  onMerge,
  onReplace,
  onIgnore,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onIgnore?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onIgnore]);

  if (!open) return null;

  const habitCount = Array.isArray(payload?.data?.habits)
    ? payload.data.habits.length
    : 0;
  const logCount = Object.keys(payload?.data?.logs || {}).length;
  const markCount = Object.keys(payload?.data?.dailyMarks || {}).length;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onIgnore?.();
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hash-import-title"
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Link2 size={16} strokeWidth={1.75} style={{ color: 'var(--sage)' }} />
            <h2 id="hash-import-title" className="modal-title">
              Recovery link detected
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onIgnore}
            aria-label="Close dialog"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="modal-body">
          {error ? (
            <p
              role="alert"
              style={{
                margin: 0,
                fontSize: '13.5px',
                color: 'var(--terracotta)',
              }}
            >
              This recovery link could not be loaded: {error}
            </p>
          ) : (
            <>
              <p
                style={{
                  margin: 0,
                  fontSize: '13.5px',
                  color: 'var(--ink-secondary)',
                }}
              >
                This link contains a local <strong>stint</strong> snapshot.
                Choose how you would like to apply it on this device.
              </p>

              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--paper-100)',
                  border: '1px solid var(--border)',
                }}
              >
                <span className="backup-meta num-tabular">
                  Snapshot: {habitCount} rituals · {logCount} logs · {markCount}{' '}
                  marks
                </span>
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: '12.5px',
                  color: 'var(--ink-secondary)',
                }}
              >
                <strong>Merge</strong> combines incoming rituals and logs with
                your current data. <strong>Replace</strong> overwrites your
                current browser data with this snapshot.
              </p>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="secondary-btn" onClick={onIgnore}>
            {error ? 'Dismiss' : 'Ignore'}
          </button>
          {!error && payload && (
            <>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onMerge?.(payload)}
              >
                Merge
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={() => onReplace?.(payload)}
              >
                Replace
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
