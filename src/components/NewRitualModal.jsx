import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORIES,
  goalToWeeklyTarget,
  normalizeCategory,
  TIME_OF_DAY,
  TIME_OF_DAY_LABELS,
  WEEKLY_GOALS,
  WEEKLY_GOAL_LABELS,
} from '../utils/behavioral.js';

const WEEKLY_TARGET_TO_GOAL = {
  7: 'Every day',
  5: '5 days / week',
  4: '4 days / week',
  3: '3 days / week',
};

export default function NewRitualModal({
  open,
  initialHabit = null,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(initialHabit);
  const nameInputRef = useRef(null);

  const [name, setName] = useState('');
  const [cue, setCue] = useState('');
  const [timeOfDay, setTimeOfDay] = useState('morning');
  const [category, setCategory] = useState('Mindfulness');
  const [weeklyTarget, setWeeklyTarget] = useState(7);
  const [targetCount, setTargetCount] = useState(1);
  const [unit, setUnit] = useState('');

  useEffect(() => {
    if (!open) {
      setName('');
      setCue('');
      setTimeOfDay('morning');
      setCategory('Mindfulness');
      setWeeklyTarget(7);
      setTargetCount(1);
      setUnit('');
      return;
    }

    if (initialHabit) {
      setName(initialHabit.name || '');
      setCue(initialHabit.cue || '');
      setTimeOfDay(initialHabit.timeOfDay || 'anytime');
      setCategory(normalizeCategory(initialHabit.category));
      setWeeklyTarget(
        initialHabit.weeklyTarget ?? goalToWeeklyTarget(initialHabit.goal)
      );
      setTargetCount(Math.min(999, Math.max(1, Number(initialHabit.targetCount) || 1)));
      setUnit(initialHabit.unit || '');
    } else {
      setName('');
      setCue('');
      setTimeOfDay('morning');
      setCategory('Mindfulness');
      setWeeklyTarget(7);
      setTargetCount(1);
      setUnit('');
    }

    const focusTimer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(focusTimer);
  }, [open, initialHabit]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      nameInputRef.current?.focus();
      return;
    }

    const clampedTargetCount = Math.min(
      999,
      Math.max(1, Number(targetCount) || 1)
    );
    const normalizedWeekly = Number(weeklyTarget) || 7;

    onSave?.({
      ...(initialHabit ? { id: initialHabit.id } : {}),
      name: trimmedName,
      cue: cue.trim(),
      timeOfDay,
      category,
      weeklyTarget: normalizedWeekly,
      goal: WEEKLY_TARGET_TO_GOAL[normalizedWeekly] || `${normalizedWeekly} days / week`,
      targetCount: clampedTargetCount,
      unit: Number(clampedTargetCount) > 1 ? unit.trim() : '',
    });
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ritual-modal-title"
      >
        <div className="modal-header">
          <h2 id="ritual-modal-title" className="modal-title">
            {isEditing ? 'Edit ritual' : 'New ritual'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="ritual-name">
                Name
              </label>
              <input
                ref={nameInputRef}
                id="ritual-name"
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Morning pages"
                maxLength={48}
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ritual-cue">
                Cue / Anchor (optional)
              </label>
              <input
                id="ritual-cue"
                type="text"
                className="form-input"
                value={cue}
                onChange={(e) => setCue(e.target.value)}
                placeholder="After morning coffee"
                maxLength={80}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ritual-time">
                Time of Day
              </label>
              <select
                id="ritual-time"
                className="form-select"
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value)}
              >
                {TIME_OF_DAY.map((bucket) => (
                  <option key={bucket} value={bucket}>
                    {TIME_OF_DAY_LABELS[bucket]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ritual-category">
                Focus Area
              </label>
              <select
                id="ritual-category"
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ritual-weekly-goal">
                Weekly Goal
              </label>
              <select
                id="ritual-weekly-goal"
                className="form-select"
                value={weeklyTarget}
                onChange={(e) => setWeeklyTarget(Number(e.target.value))}
              >
                {WEEKLY_GOALS.map((goal) => (
                  <option key={goal} value={goal}>
                    {WEEKLY_GOAL_LABELS[goal]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ritual-target-count">
                Target Count
              </label>
              <input
                id="ritual-target-count"
                type="number"
                className="form-input num-tabular"
                value={targetCount}
                onChange={(e) => setTargetCount(e.target.value)}
                min={1}
                max={999}
                placeholder="1 for check-off, or 8 for glasses"
              />
            </div>

            {Number(targetCount) > 1 && (
              <div className="form-group">
                <label className="form-label" htmlFor="ritual-unit">
                  Unit label (optional)
                </label>
                <input
                  id="ritual-unit"
                  type="text"
                  className="form-input"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="glasses, pages, mins"
                  maxLength={24}
                />
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="primary-btn"
              disabled={!name.trim()}
            >
              {isEditing ? 'Save changes' : 'Create ritual'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
