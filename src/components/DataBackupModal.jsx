import { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  HardDrive,
  Link2,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { validateAndParseBackup } from '../utils/backupUtils.js';

export default function DataBackupModal({
  open,
  onClose,
  user,
  state,
  storagePersisted,
  onUpdateName,
  onExport,
  onImportMerge,
  onImportReplace,
  onGenerateHash,
  onSaveToFile,
  onResetAll,
  onOpenShare,
  onToast,
}) {
  const fileInputRef = useRef(null);
  const [nameDraft, setNameDraft] = useState(user?.name || '');
  const [parsedPreview, setParsedPreview] = useState(null);
  const [importError, setImportError] = useState('');
  const [recoveryHash, setRecoveryHash] = useState('');
  const [generatingHash, setGeneratingHash] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const supportsFilePicker =
    typeof window !== 'undefined' && 'showSaveFilePicker' in window;

  useEffect(() => {
    if (!open) {
      setParsedPreview(null);
      setImportError('');
      setRecoveryHash('');
      setConfirmReset(false);
      return undefined;
    }
    setNameDraft(user?.name || '');

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, user?.name, onClose]);

  if (!open) return null;

  const habitCount = Array.isArray(state?.habits) ? state.habits.length : 0;
  const logCount = Object.keys(state?.logs || state?.logsMap || {}).length;
  const markCount = Object.keys(
    state?.dailyMarks || state?.marksMap || state?.marks || {}
  ).length;

  const handleSaveName = (e) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    onUpdateName?.(trimmed);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError('');
    setParsedPreview(null);
    try {
      const text = await file.text();
      const parsed = validateAndParseBackup(text);
      setParsedPreview(parsed);
    } catch (err) {
      setImportError(err?.message || 'Invalid or corrupt backup file.');
    }
  };

  const handleGenerateHash = async () => {
    if (!onGenerateHash) return;
    setGeneratingHash(true);
    try {
      const result = await onGenerateHash();
      if (typeof result === 'string') {
        setRecoveryHash(result);
      }
    } catch (err) {
      onToast?.(err?.message || 'Could not generate recovery link');
    } finally {
      setGeneratingHash(false);
    }
  };

  const handleCopyHash = async () => {
    if (!recoveryHash) return;
    try {
      await navigator.clipboard.writeText(recoveryHash);
      onToast?.('Recovery link copied');
    } catch {
      onToast?.('Unable to copy recovery link');
    }
  };

  const previewHabits = parsedPreview?.data?.habits?.length ?? 0;
  const previewLogs = Object.keys(parsedPreview?.data?.logs || {}).length;
  const previewMarks = Object.keys(parsedPreview?.data?.dailyMarks || {}).length;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="data-backup-title"
        style={{ maxWidth: '560px', maxHeight: '90vh', overflowY: 'auto' }}
      >
        <div className="modal-header">
          <h2 id="data-backup-title" className="modal-title">
            Local data &amp; backup
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="modal-body">
          {/* Profile & Privacy Status */}
          <section className="backup-section">
            <div className="backup-section-header">
              <div>
                <h3>Profile &amp; privacy</h3>
                <p>
                  Stored locally on this device — no accounts, no cloud sync.{' '}
                  {storagePersisted
                    ? 'Persistent storage is active.'
                    : 'Browser storage may be cleared under disk pressure.'}
                </p>
              </div>
              {onOpenShare && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    onClose?.();
                    onOpenShare();
                  }}
                >
                  <Share2 size={14} strokeWidth={1.75} />
                  Share card
                </button>
              )}
            </div>

            <form
              onSubmit={handleSaveName}
              style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}
            >
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label" htmlFor="backup-display-name">
                  Display name
                </label>
                <input
                  id="backup-display-name"
                  type="text"
                  className="form-input"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={60}
                  placeholder="Your name"
                />
              </div>
              <button
                type="submit"
                className="secondary-btn"
                disabled={!nameDraft.trim()}
              >
                Save
              </button>
            </form>

            <span className="backup-meta num-tabular">
              Current snapshot: {habitCount} rituals · {logCount} logs ·{' '}
              {markCount} marks
            </span>
          </section>

          {/* Export & Restore */}
          <section className="backup-section">
            <div className="backup-section-header">
              <div>
                <h3>Export &amp; restore</h3>
                <p>
                  Download a portable <code>.stint.json</code> snapshot or
                  restore from a previous file.
                </p>
              </div>
            </div>

            <div className="backup-actions">
              <button
                type="button"
                className="primary-btn"
                onClick={() => onExport?.()}
              >
                <Download size={14} strokeWidth={1.75} />
                Export .stint.json
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} strokeWidth={1.75} />
                Restore file
              </button>

              {supportsFilePicker && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => onSaveToFile?.()}
                >
                  <HardDrive size={14} strokeWidth={1.75} />
                  Local File Auto-Save
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                style={{ display: 'none' }}
                aria-label="Choose backup JSON file"
              />
            </div>

            {importError && (
              <p
                role="alert"
                style={{
                  margin: 0,
                  fontSize: '12.5px',
                  color: 'var(--terracotta)',
                }}
              >
                {importError}
              </p>
            )}

            {parsedPreview && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--paper-100)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <span className="backup-meta num-tabular">
                  Ready to import: {previewHabits} rituals · {previewLogs} logs
                  · {previewMarks} marks
                </span>
                <div className="backup-actions">
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      onImportMerge?.(parsedPreview);
                      setParsedPreview(null);
                    }}
                  >
                    Merge
                  </button>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      onImportReplace?.(parsedPreview);
                      setParsedPreview(null);
                    }}
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setParsedPreview(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Recovery Link */}
          <section className="backup-section">
            <div className="backup-section-header">
              <div>
                <h3>Recovery link</h3>
                <p>
                  Encode your snapshot into a <code>#stint=v1:...</code> link to
                  move between devices without a server.
                </p>
              </div>
            </div>

            <div className="backup-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={handleGenerateHash}
                disabled={generatingHash}
              >
                <Link2 size={14} strokeWidth={1.75} />
                {generatingHash ? 'Generating…' : 'Generate recovery link'}
              </button>
              {recoveryHash && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleCopyHash}
                >
                  <Copy size={14} strokeWidth={1.75} />
                  Copy link
                </button>
              )}
            </div>

            {recoveryHash && (
              <>
                <div className="hash-box" aria-label="Generated recovery link">
                  {recoveryHash}
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: '12px',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  Privacy note: anyone with this link can read your rituals and
                  reflections. Store it privately.
                </p>
              </>
            )}
          </section>

          {/* Danger Zone */}
          <section className="danger-zone">
            <div>
              <h3>Reset all data</h3>
              <p>
                Permanently erase all rituals, logs, daily marks, and profile
                settings from this browser.
              </p>
            </div>

            {!confirmReset ? (
              <div className="danger-zone-actions">
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => setConfirmReset(true)}
                >
                  <Trash2 size={14} strokeWidth={1.75} />
                  Reset all data
                </button>
              </div>
            ) : (
              <div className="danger-zone-actions">
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => {
                    onResetAll?.();
                    setConfirmReset(false);
                  }}
                >
                  Yes, erase everything
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </section>
        </div>

        <div className="modal-footer">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
