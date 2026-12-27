import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  CATEGORIES,
  computeMomentum,
  goalToWeeklyTarget,
  normalizeCategory,
  TIME_OF_DAY_LABELS,
} from '../utils/behavioral.js';

const CATEGORY_ACCENTS = {
  Mindfulness: 'var(--sage)',
  Movement: 'var(--terracotta)',
  Reading: 'var(--ochre)',
  'Deep Work': 'var(--slateink)',
};

export default function RitualsView({
  habits = [],
  logsMap = {},
  activeDate,
  onOpenNew,
  onEditHabit,
  onDeleteHabit,
}) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const filterCategories = ['All', ...CATEGORIES];

  const filteredHabits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return habits.filter((habit) => {
      const category = normalizeCategory(habit.category);
      if (selectedCategory !== 'All' && category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const nameMatch = habit.name?.toLowerCase().includes(q);
      const cueMatch = habit.cue?.toLowerCase().includes(q);
      return nameMatch || cueMatch;
    });
  }, [habits, query, selectedCategory]);

  return (
    <div>
      <header className="page-header">
        <div>
          <p className="page-eyebrow">LIBRARY</p>
          <h1 className="page-title font-serif">Your Rituals</h1>
          <p className="page-subtitle">
            Manage your cues, schedules, and weekly cadence.
          </p>
        </div>
        <button type="button" className="primary-btn" onClick={onOpenNew}>
          <Plus size={15} />
          New ritual
        </button>
      </header>

      <div className="rituals-toolbar">
        <div className="search-box">
          <Search size={15} className="search-icon" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search rituals or cues..."
            aria-label="Search rituals"
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="filter-pills" role="group" aria-label="Filter by category">
          {filterCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filteredHabits.length === 0 ? (
        <div className="empty-state">
          {habits.length === 0 ? (
            <>
              <p>No rituals yet. Start with one small anchor.</p>
              <button type="button" className="primary-btn" onClick={onOpenNew}>
                <Plus size={15} />
                New ritual
              </button>
            </>
          ) : (
            <p>No rituals match your current filter.</p>
          )}
        </div>
      ) : (
        <div className="habit-list">
          {filteredHabits.map((habit) => {
            const category = normalizeCategory(habit.category);
            const accent = CATEGORY_ACCENTS[category] || 'var(--sage)';
            const timeLabel =
              TIME_OF_DAY_LABELS[habit.timeOfDay || 'anytime'] || 'Anytime';
            const weeklyTarget =
              habit.weeklyTarget ?? goalToWeeklyTarget(habit.goal);
            const goalLabel =
              weeklyTarget === 7 ? 'Daily' : `${weeklyTarget}x / week`;
            const targetCount = Math.max(1, Number(habit.targetCount) || 1);
            const momentum = computeMomentum(
              habit,
              logsMap,
              activeDate || new Date()
            );

            return (
              <article key={habit.id} className="ritual-card">
                <div className="habit-main">
                  <div className="habit-title-row">
                    <span
                      aria-hidden="true"
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: accent,
                        flexShrink: 0,
                      }}
                    />
                    <h3 className="habit-title">{habit.name}</h3>
                    <span className="habit-tag">{timeLabel}</span>
                    <span className="habit-tag">{goalLabel}</span>
                    {targetCount > 1 && (
                      <span className="habit-tag num-tabular">
                        {targetCount}x / day
                      </span>
                    )}
                    <span className="habit-tag num-tabular">
                      {momentum}% strong
                    </span>
                  </div>
                  {habit.cue && <p className="habit-cue">{habit.cue}</p>}
                </div>

                <div className="ritual-actions">
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => onEditHabit?.(habit)}
                    aria-label={`Edit ${habit.name}`}
                  >
                    <Pencil size={13} />
                    Edit
                  </button>

                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => onDeleteHabit?.(habit.id)}
                    aria-label={`Remove ${habit.name}`}
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
