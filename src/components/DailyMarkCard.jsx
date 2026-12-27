import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { DAY_MOODS, DAY_MOOD_LABELS } from '../utils/behavioral.js';

const MAX_NOTE_LENGTH = 140;

const MOOD_DOT_COLOR = {
  grounded: 'var(--sage)',
  steady: 'var(--ochre)',
  drained: 'var(--terracotta)',
};

export default function DailyMarkCard({ date, mark, onSave, onSetMood }) {
  const [mood, setMood] = useState(mark?.mood ?? null);
  const [note, setNote] = useState(mark?.note ?? '');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    setMood(mark?.mood ?? null);
    setNote(mark?.note ?? '');
    setValidationError('');
  }, [date, mark?.mood, mark?.note, mark?.updatedAt]);

  const trimmedNote = note.trim();
  const savedNote = (mark?.note ?? '').trim();
  const hasSavedNote = Boolean(savedNote);
  const isNoteUnchanged = hasSavedNote && trimmedNote === savedNote;

  const handleMoodClick = (selectedMood) => {
    const nextMood = mood === selectedMood ? null : selectedMood;
    setMood(nextMood);
    onSetMood?.(nextMood);
  };

  const handleSave = () => {
    if (!trimmedNote) {
      setValidationError('Write a short line before stamping.');
      return;
    }
    setValidationError('');
    onSave?.({ mood, note: trimmedNote });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSave();
    }
  };

  return (
    <section className="mark-card" aria-label="Daily closeout reflection">
      <div className="mark-header">
        <h2 className="mark-title font-serif">Today&apos;s mark</h2>
        {hasSavedNote && (
          <span
            className="rest-pill"
            style={{
              background: 'var(--sage-soft)',
              borderColor: 'var(--sage)',
              color: 'var(--sage)',
            }}
          >
            <Check size={11} strokeWidth={2.25} />
            Stamped
          </span>
        )}
      </div>

      <div className="mood-pills" role="group" aria-label="How today felt">
        {DAY_MOODS.map((m) => {
          const active = mood === m;
          return (
            <button
              key={m}
              type="button"
              className={`mood-pill${active ? ' active' : ''}`}
              aria-pressed={active}
              onClick={() => handleMoodClick(m)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                ...(active
                  ? {
                      background: 'var(--ink-900)',
                      borderColor: 'var(--ink-900)',
                      color: 'var(--paper-50)',
                    }
                  : {}),
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: MOOD_DOT_COLOR[m],
                  flexShrink: 0,
                }}
              />
              {DAY_MOOD_LABELS[m]}
            </button>
          );
        })}
      </div>

      <textarea
        className="mark-input"
        rows={1}
        maxLength={MAX_NOTE_LENGTH}
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          if (validationError && e.target.value.trim()) {
            setValidationError('');
          }
        }}
        onKeyDown={handleKeyDown}
        placeholder="One line to remember today by..."
        aria-label="Daily reflection note"
      />

      {validationError && (
        <p
          role="alert"
          style={{
            margin: '6px 0 0',
            fontSize: '12px',
            color: 'var(--terracotta)',
          }}
        >
          {validationError}
        </p>
      )}

      <div className="mark-footer">
        <span className="mark-char-count num-tabular">
          {note.length}/{MAX_NOTE_LENGTH}
        </span>

        <button
          type="button"
          className="stamp-btn"
          onClick={handleSave}
          disabled={isNoteUnchanged && mood === (mark?.mood ?? null)}
        >
          {isNoteUnchanged && mood === (mark?.mood ?? null) ? (
            <>
              <Check size={14} strokeWidth={2.25} />
              Stamped
            </>
          ) : (
            'Stamp'
          )}
        </button>
      </div>
    </section>
  );
}
