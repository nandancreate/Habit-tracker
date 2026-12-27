import { useMemo, useState } from 'react';
import { Share2 } from 'lucide-react';
import {
  addDays,
  computeMomentum,
  DAY_MOOD_LABELS,
  logKey,
  normalizeCategory,
  parseDateStr,
  toDateStr,
} from '../utils/behavioral.js';

const CATEGORY_ACCENTS = {
  Mindfulness: 'var(--sage)',
  Movement: 'var(--terracotta)',
  Reading: 'var(--ochre)',
  'Deep Work': 'var(--slateink)',
};

const MOOD_DOT_COLORS = {
  grounded: 'var(--sage)',
  steady: 'var(--ochre)',
  drained: 'var(--terracotta)',
};

const formatHeatmapDate = (dateStr) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parseDateStr(dateStr));

const formatMarkDate = (dateStr) =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parseDateStr(dateStr));

const getHeatLevel = (doneCount, nonSkippedCount) => {
  if (nonSkippedCount <= 0 || doneCount <= 0) return 0;
  const ratio = doneCount / nonSkippedCount;
  if (ratio >= 0.8) return 3;
  if (ratio >= 0.4) return 2;
  return 1;
};

export default function InsightsView({
  habits = [],
  logsMap = {},
  dailyMarks = {},
  activeDate,
  onOpenShare,
}) {
  const [selectedDay, setSelectedDay] = useState(null);
  const endDateStr = toDateStr(activeDate || new Date());

  // 13 weeks x 7 rows = 91 days ending on activeDate
  const heatmapDays = useMemo(() => {
    const days = [];
    for (let offset = 90; offset >= 0; offset--) {
      const dateStr = addDays(endDateStr, -offset);
      let doneCount = 0;
      let nonSkippedCount = 0;

      for (const habit of habits) {
        const log = logsMap?.[logKey(habit.id, dateStr)];
        if (log?.status === 'skipped') continue;

        nonSkippedCount++;
        const isDone =
          log?.status === 'done' ||
          (!log && Array.isArray(habit.done) && habit.done.includes(dateStr));
        if (isDone) doneCount++;
      }

      const pct =
        nonSkippedCount > 0
          ? Math.round((doneCount / nonSkippedCount) * 100)
          : 0;
      const level = getHeatLevel(doneCount, nonSkippedCount);
      const label =
        nonSkippedCount > 0
          ? `${formatHeatmapDate(dateStr)} — ${pct}% completed (${doneCount}/${nonSkippedCount})`
          : `${formatHeatmapDate(dateStr)} — No rituals scheduled`;

      days.push({ dateStr, level, pct, label });
    }
    return days;
  }, [habits, logsMap, endDateStr]);

  const momentumItems = useMemo(
    () =>
      habits.map((habit) => {
        const category = normalizeCategory(habit.category);
        return {
          habit,
          momentum: computeMomentum(habit, logsMap, endDateStr),
          accent: CATEGORY_ACCENTS[category] || 'var(--sage)',
        };
      }),
    [habits, logsMap, endDateStr]
  );

  const recentMarks = useMemo(() => {
    return Object.values(dailyMarks || {})
      .filter((entry) => entry && entry.date && (entry.mood || entry.note?.trim()))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [dailyMarks]);

  return (
    <div>
      <header className="page-header">
        <div>
          <p className="page-eyebrow">LAST 90 DAYS</p>
          <h1 className="page-title font-serif">Rhythm &amp; Marks</h1>
          <p className="page-subtitle">
            90-day consistency, momentum, and daily reflections.
          </p>
        </div>
        <button
          type="button"
          className="secondary-btn"
          onClick={() => onOpenShare?.()}
        >
          <Share2 size={15} strokeWidth={1.75} />
          Share card
        </button>
      </header>

      <section className="heatmap-card" aria-label="90-day ink map">
        <div className="heatmap-header">
          <h2 className="heatmap-title">90-day ink map</h2>
          <div className="heatmap-legend" style={{ marginTop: 0 }}>
            <span>Less</span>
            <span className="heat-cell heat-0" aria-hidden="true" />
            <span className="heat-cell heat-1" aria-hidden="true" />
            <span className="heat-cell heat-2" aria-hidden="true" />
            <span className="heat-cell heat-3" aria-hidden="true" />
            <span>More</span>
          </div>
        </div>

        <div className="heatmap-scroll">
          <div className="heatmap-grid grid-flow-col grid-rows-7">
            {heatmapDays.map((day) => (
              <div
                key={day.dateStr}
                className={`heat-cell heat-${day.level}`}
                title={day.label}
                aria-label={day.label}
                role="button"
                tabIndex={0}
                onMouseEnter={() => setSelectedDay(day)}
                onFocus={() => setSelectedDay(day)}
                onClick={() => setSelectedDay(day)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedDay(day);
                  }
                }}
              />
            ))}
          </div>
        </div>
        <p className="heatmap-readout num-tabular" aria-live="polite">
          {selectedDay ? selectedDay.label : 'Select or hover a day to inspect'}
        </p>
      </section>

      <section className="momentum-breakdown" aria-label="Ritual momentum">
        <h2 className="heatmap-title">Anti-fragile momentum</h2>
        {momentumItems.length === 0 ? (
          <div className="empty-state">
            <p className="font-serif" style={{ fontStyle: 'italic', margin: 0 }}>
              No rituals yet. Add a ritual to begin measuring 30-day momentum.
            </p>
          </div>
        ) : (
          momentumItems.map(({ habit, momentum, accent }) => (
            <div key={habit.id} className="breakdown-row">
              <div className="breakdown-top">
                <span className="breakdown-name">{habit.name}</span>
                <span className="breakdown-stat num-tabular">
                  {momentum}% strong
                </span>
              </div>
              <div className="breakdown-bar-track">
                <div
                  className="breakdown-bar-fill"
                  style={{
                    width: `${momentum}%`,
                    background: accent,
                  }}
                />
              </div>
            </div>
          ))
        )}
      </section>

      <section className="marks-archive" aria-label="Recent marks archive">
        <h2 className="heatmap-title">Recent marks</h2>
        {recentMarks.length === 0 ? (
          <div className="empty-state">
            <p className="font-serif" style={{ fontStyle: 'italic', margin: 0 }}>
              No daily marks saved yet. Close out your day on Today to leave a
              reflection.
            </p>
          </div>
        ) : (
          recentMarks.map((entry) => {
            const moodColor = entry.mood
              ? MOOD_DOT_COLORS[entry.mood] || 'var(--sage)'
              : null;

            return (
              <article key={entry.date} className="mark-entry">
                <div className="mark-entry-head">
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {moodColor && (
                      <span
                        aria-hidden="true"
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: moodColor,
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <span className="mark-entry-date">
                      {formatMarkDate(entry.date)}
                    </span>
                  </div>
                  {entry.mood && (
                    <span className="mark-entry-mood">
                      {DAY_MOOD_LABELS[entry.mood] || entry.mood}
                    </span>
                  )}
                </div>
                {entry.note?.trim() && (
                  <p className="mark-entry-note">{entry.note.trim()}</p>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
