import { ShieldAlert, X } from 'lucide-react';

const REASON_COPY = {
  ephemeral:
    'Private window detected — browsers clear local habits when closed. Save a local backup to keep your streak.',
  overdue: '7+ days logged on this device with no recent backup.',
};

export default function StorageNoticeBanner({
  storageRisk,
  onSaveBackup,
  onDismiss,
}) {
  if (!storageRisk?.needsBackupNudge) return null;

  const copy =
    REASON_COPY[storageRisk.reason] ||
    storageRisk.message ||
    REASON_COPY.overdue;

  return (
    <div className="storage-banner" role="status" aria-live="polite">
      <div
        className="storage-banner-body"
        style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}
      >
        <ShieldAlert
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          style={{
            color: 'var(--ochre)',
            flexShrink: 0,
            marginTop: '2px',
          }}
        />
        <span>{copy}</span>
      </div>

      <div className="storage-banner-actions">
        <button
          type="button"
          className="secondary-btn"
          style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
          onClick={onSaveBackup}
        >
          Save backup
        </button>
        <button
          type="button"
          className="storage-banner-dismiss"
          aria-label="Dismiss"
          title="Dismiss"
          onClick={onDismiss}
        >
          <X size={14} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
