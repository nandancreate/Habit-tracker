import { Check, Moon, Plus, RotateCcw } from 'lucide-react';
import {
  TIME_OF_DAY,
  TIME_OF_DAY_LABELS,
  computeMomentum,
  getDayCompletionDotState,
  getHabitLog,
  getWeeklyCompletions,
  parseDateStr,
  shouldShowBounceBack,
  toDateStr,
} from '../utils/behavioral.js';
import { WEEKDAYS, dateKey } from '../utils/habits.js';
import DailyMarkCard from './DailyMarkCard.jsx';
import StorageNoticeBanner from './StorageNoticeBanner.jsx';

const TIME_OF_DAY_ICONS = {
  morning: '☀',
  afternoon: '◐',
  evening: '☾',
  anytime: '·',
};

const CATEGORY_ACCENT = {
  Mindfulness: { background: 'var(--sage-soft)', color: 'var(--sage)' },
  Movement: { background: 'var(--terracotta-soft)', color: 'var(--terracotta)' },
  Reading: { background: 'var(--ochre-soft)', color: 'var(--ochre)' },
  'Deep Work': { background: 'var(--slateink-soft)', color: 'var(--slateink)' },
};

const getGreeting = (activeStr, userName) => {
  const todayStr = dateKey(new Date());
  if (activeStr !== todayStr) return "Today's sheet";
  const hour = new Date().getHours();
  const name = userName || 'there';
  if (hour < 12) return `Good morning, ${name}.`;
  if (hour < 17) return `Good afternoon, ${name}.`;
  return `Good evening, ${name}.`;
};

export default function TodayView({
  habits = [],
  logsMap = {},
  activeDate,
  onSelectDate,
  weekDates = [],
  categoryFilter = 'All',
  onResetFilter,
  onToggleHabit,
  onStepCounter,
  onOpenRestModal,
  dailyMark,
  onSaveDailyMark,
  onSetMood,
  onOpenNewRitual,
  userName,
  storageRisk,
  onOpenBackup,
  onDismissBackupBanner,
}) {
  const activeStr = toDateStr(activeDate);
  const activeDateObj = parseDateStr(activeStr);

  const eyebrowDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
    .format(activeDateObj)
    .toUpperCase();

  const hasFilter = Boolean(categoryFilter && categoryFilter !== 'All');
  const filteredHabits = hasFilter
    ? habits.filter((h) => h.category === categoryFilter)
    : habits;

  // Summary stats for the header status pill
  let doneCount = 0;
  let skippedCount = 0;
  let momentumSum = 0;

  for (const h of filteredHabits) {
    const log = getHabitLog(h.id, activeStr, logsMap);
    if (log.status === 'done') doneCount++;
    else if (log.status === 'skipped') skippedCount++;
    momentumSum += computeMomentum(h, logsMap, activeStr);
  }

  const totalCount = filteredHabits.length;
  const avgMomentum =
    totalCount > 0 ? Math.round(momentumSum / totalCount) : 0;

  // Group filtered habits by timeOfDay
  const groupedHabits = TIME_OF_DAY.map((bucket) => {
    const items = filteredHabits.filter(
      (h) => (h.timeOfDay || 'anytime') === bucket
    );
    return {
      bucket,
      icon: TIME_OF_DAY_ICONS[bucket] || '·',
      label: TIME_OF_DAY_LABELS[bucket],
      items,
    };
  }).filter((group) => group.items.length > 0);

  return (
    <div>
      {/* Editorial Header */}
      <header className="editorial-header">
        <div>
          <p className="page-eyebrow">{eyebrowDate}</p>
          <h1 className="page-title font-serif">
            {getGreeting(activeStr, userName)}
          </h1>
        </div>

        <div className="header-status-pill" aria-label="Daily momentum summary">
          <div className="header-status-item">
            <span className="header-status-label">TODAY</span>
            <span className="header-status-value num-tabular">
              {doneCount}/{totalCount}
            </span>
            {skippedCount > 0 && (
              <span className="header-status-label num-tabular">
                · {skippedCount} rest
              </span>
            )}
          </div>

          <div className="header-status-divider" aria-hidden="true" />

          <div className="header-status-item">
            <span className="header-status-dot" aria-hidden="true" />
            <span className="header-status-label">30D MOMENTUM</span>
            <span className="header-status-value num-tabular">
              {avgMomentum}%
            </span>
          </div>
        </div>
      </header>

      <StorageNoticeBanner
        storageRisk={storageRisk}
        onSaveBackup={onOpenBackup}
        onDismiss={onDismissBackupBanner}
      />

      {/* 7-Day Date Strip */}
      <div className="week-strip" role="group" aria-label="Week days">
        {weekDates.map((d, idx) => {
          const dStr = toDateStr(d);
          const dObj = parseDateStr(dStr);
          const isActive = dStr === activeStr;
          const fullDateLabel = new Intl.DateTimeFormat('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          }).format(dObj);

          const dotState = getDayCompletionDotState(habits, logsMap, dStr);
          const dotClass =
            dotState === 'high'
              ? 'day-dot has-done'
              : dotState === 'partial'
                ? 'day-dot rested'
                : 'day-dot';

          return (
            <button
              key={dStr}
              type="button"
              aria-pressed={isActive}
              aria-label={fullDateLabel}
              className={`day-btn${isActive ? ' active' : ''}`}
              onClick={() => onSelectDate?.(dStr)}
            >
              <span className="day-label">{WEEKDAYS[idx] || ''}</span>
              <span className="day-num num-tabular">{dObj.getDate()}</span>
              <span
                className={dotClass}
                style={
                  dotState === 'rest'
                    ? { background: 'var(--paper-400)' }
                    : dotState === 'empty' && habits.length > 0
                      ? { background: isActive ? 'var(--slateink)' : 'var(--border)' }
                      : undefined
                }
              />
            </button>
          );
        })}
      </div>

      {/* Active Category Filter Banner */}
      {hasFilter && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            marginBottom: '18px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--paper-muted)',
            border: '1px solid var(--border)',
            fontSize: '12.5px',
            color: 'var(--ink-secondary)',
          }}
        >
          <span>
            Showing <strong style={{ color: 'var(--ink)' }}>{categoryFilter}</strong> rituals
          </span>
          <button
            type="button"
            onClick={onResetFilter}
            style={{
              border: 0,
              background: 'transparent',
              color: 'var(--sage)',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '2px 4px',
            }}
          >
            <RotateCcw size={12} strokeWidth={2} />
            Show all
          </button>
        </div>
      )}

      {/* Time-of-Day Habit Groups or Empty State */}
      {groupedHabits.length === 0 ? (
        <div className="empty-state">
          <p>
            {hasFilter
              ? `No ${categoryFilter} rituals yet.`
              : 'A clean sheet.'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
            {hasFilter && onResetFilter && (
              <button
                type="button"
                className="secondary-btn"
                onClick={onResetFilter}
              >
                Show all
              </button>
            )}
            {onOpenNewRitual && (
              <button
                type="button"
                className="primary-btn"
                onClick={onOpenNewRitual}
              >
                <Plus size={15} strokeWidth={2} />
                Add your first ritual
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="habit-groups">
          {groupedHabits.map((group) => {
            const groupDone = group.items.filter(
              (h) => getHabitLog(h.id, activeStr, logsMap).status === 'done'
            ).length;

            return (
              <section key={group.bucket} className="habit-group">
                <div className="habit-group-header">
                  <h2 className="habit-group-title">
                    <span aria-hidden="true" style={{ marginRight: '6px' }}>
                      {group.icon}
                    </span>
                    {group.label}
                  </h2>
                  <span className="habit-group-count num-tabular">
                    {groupDone}/{group.items.length}
                  </span>
                </div>

                <div className="habit-list">
                  {group.items.map((h) => {
                    const log = getHabitLog(h.id, activeStr, logsMap);
                    const isDone = log.status === 'done';
                    const isSkipped = log.status === 'skipped';
                    const showBounce = shouldShowBounceBack(h, logsMap, activeStr);
                    const targetCount = Math.max(1, Number(h.targetCount) || 1);
                    const isCounter = targetCount > 1;
                    const weeklyTarget = Number(h.weeklyTarget) || 7;
                    const weeklyDone = getWeeklyCompletions(h, logsMap, weekDates);
                    const momentum = computeMomentum(h, logsMap, activeStr);
                    const categoryStyle = CATEGORY_ACCENT[h.category];
                    const weeklyTargetMet = weeklyTarget < 7 && weeklyDone >= weeklyTarget;

                    return (
                      <article
                        key={h.id}
                        className={`habit-card${isDone ? ' completed' : ''}${
                          isSkipped ? ' rested' : ''
                        }`}
                      >
                        <button
                          type="button"
                          className={`stamp-check${
                            isDone
                              ? ' checked animate-stamp'
                              : isSkipped
                                ? ' rested'
                                : ''
                          }`}
                          aria-pressed={isDone}
                          aria-label={`Mark ${h.name} as ${isDone ? 'not done' : 'done'}`}
                          onClick={() => onToggleHabit?.(h.id)}
                        >
                          {isDone ? (
                            <Check size={14} strokeWidth={2.5} />
                          ) : isSkipped ? (
                            <Moon size={12} strokeWidth={1.75} />
                          ) : null}
                        </button>

                        <div className="habit-main">
                          <div className="habit-title-row">
                            <h3 className="habit-title">{h.name}</h3>

                            {isSkipped && (
                              <span className="rest-pill">
                                Rest · {log.skipReason || 'Planned'}
                              </span>
                            )}

                            {!isDone && !isSkipped && showBounce && (
                              <span className="bounce-pill">Bounce back today</span>
                            )}
                          </div>

                          {h.cue && <p className="habit-cue">{h.cue}</p>}

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: '6px',
                              marginTop: '6px',
                            }}
                          >
                            <span className="habit-tag" style={categoryStyle}>
                              {h.category}
                            </span>
                            <span
                              className="num-tabular"
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: '10.5px',
                                color: weeklyTargetMet
                                  ? 'var(--sage)'
                                  : 'var(--slateink-text)',
                                fontWeight: weeklyTargetMet ? 600 : 400,
                              }}
                            >
                              {weeklyTarget === 7
                                ? 'Daily'
                                : `${weeklyDone}/${weeklyTarget} this week`}
                            </span>
                          </div>
                        </div>

                        <div className="habit-controls">
                          {isCounter ? (
                            <div
                              className="habit-counter"
                              title={`${log.count || 0}/${targetCount}${h.unit ? ` ${h.unit}` : ''}`}
                            >
                              <button
                                type="button"
                                className="counter-btn"
                                aria-label={`Decrease ${h.name} (${log.count || 0} of ${targetCount}${h.unit ? ` ${h.unit}` : ''})`}
                                onClick={() => onStepCounter?.(h.id, -1)}
                              >
                                −
                              </button>
                              <span className="counter-value num-tabular">
                                {log.count || 0}/{targetCount}
                              </span>
                              <button
                                type="button"
                                className="counter-btn"
                                aria-label={`Increase ${h.name} (${log.count || 0} of ${targetCount}${h.unit ? ` ${h.unit}` : ''})`}
                                onClick={() => onStepCounter?.(h.id, 1)}
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="mini-week" aria-label="7-day history">
                                {weekDates.map((wd) => {
                                  const wdStr = toDateStr(wd);
                                  const wdLog = getHabitLog(h.id, wdStr, logsMap);
                                  const status = wdLog.status || 'none';
                                  let dotCls = 'mini-dot';
                                  let dotStyle;
                                  let dotTitle = `${wdStr}: No log`;

                                  if (status === 'done') {
                                    dotCls = 'mini-dot filled';
                                    dotTitle = `${wdStr}: Done`;
                                  } else if (status === 'skipped') {
                                    dotCls = 'mini-dot rested';
                                    dotTitle = `${wdStr}: Rest (${wdLog.skipReason || 'Planned'})`;
                                  } else if (status === 'missed') {
                                    dotCls = 'mini-dot missed';
                                    dotStyle = {
                                      background: 'var(--terracotta-soft)',
                                      border: '1px solid var(--terracotta)',
                                    };
                                    dotTitle = `${wdStr}: Missed`;
                                  }

                                  return (
                                    <span
                                      key={wdStr}
                                      className={dotCls}
                                      style={dotStyle}
                                      title={dotTitle}
                                    />
                                  );
                                })}
                              </div>
                              <span
                                className="num-tabular"
                                style={{
                                  fontFamily: 'var(--font-mono)',
                                  fontSize: '11.5px',
                                  color: 'var(--slateink-text)',
                                  minWidth: '34px',
                                  textAlign: 'right',
                                }}
                              >
                                {momentum}%
                              </span>
                            </>
                          )}

                          <button
                            type="button"
                            className={`rest-trigger${isSkipped ? ' active' : ''}`}
                            aria-label={`Planned rest for ${h.name}`}
                            title="Planned rest"
                            onClick={() => onOpenRestModal?.(h, log)}
                          >
                            <Moon size={14} strokeWidth={1.5} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Daily Closeout Reflection */}
      <DailyMarkCard
        date={activeStr}
        mark={dailyMark}
        onSave={onSaveDailyMark}
        onSetMood={onSetMood}
      />
    </div>
  );
}
