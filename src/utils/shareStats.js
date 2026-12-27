import {
  addDays,
  computeMomentum,
  getDayCompletionDotState,
  logKey,
  toDateStr,
} from './behavioral.js';

const resolveStatus = (habit, logsMap, dateStr) => {
  const log = logsMap?.[logKey(habit.id, dateStr)];
  if (log) return log.status || 'none';
  if (Array.isArray(habit?.done) && habit.done.includes(dateStr)) return 'done';
  return 'none';
};

/**
 * Compute privacy-safe share-card statistics from local state for a given `activeDate`.
 *
 * @param {object} state
 * @param {Date|string} [activeDate]
 * @returns {{
 *   avgMomentum: number,
 *   currentCalmStreak: number,
 *   activeDaysLast30: number,
 *   restDaysHonoredLast30: number,
 *   bounceBacksLast30: number,
 *   heatmap91: Array<{ date: string, state: 'rest'|'high'|'partial'|'empty', doneCount: number, totalCount: number }>,
 *   topHabitSummary: { name: string, category: string, momentum: number } | null,
 *   todayMarkQuote: { date: string, mood: string|null, note: string } | null
 * }}
 */
export const computeShareCardStats = (state = {}, activeDate = new Date()) => {
  const habits = Array.isArray(state?.habits) ? state.habits : [];
  const logsMap = state?.logs || state?.logsMap || {};
  const marksMap = state?.dailyMarks || state?.marksMap || state?.marks || {};
  const activeStr = toDateStr(activeDate);

  // Average rolling 30-day momentum across all habits
  let avgMomentum = 0;
  let topHabitSummary = null;
  if (habits.length > 0) {
    let momentumSum = 0;
    let bestMomentum = -1;
    for (const habit of habits) {
      const m = computeMomentum(habit, logsMap, activeStr);
      momentumSum += m;
      if (m > bestMomentum) {
        bestMomentum = m;
        topHabitSummary = {
          name: habit.name,
          category: habit.category || 'Mindfulness',
          momentum: m,
        };
      }
    }
    avgMomentum = Math.round(momentumSum / habits.length);
  }

  // Current calm streak: consecutive days of 'high', 'partial', or 'rest'
  // (if today has no completions/rest yet, start counting from yesterday)
  let currentCalmStreak = 0;
  if (habits.length > 0) {
    const todayDot = getDayCompletionDotState(habits, logsMap, activeStr);
    let offset = todayDot === 'empty' ? 1 : 0;
    for (let i = offset; i < 365; i++) {
      const d = addDays(activeStr, -i);
      const dot = getDayCompletionDotState(habits, logsMap, d);
      if (dot === 'empty') break;
      currentCalmStreak++;
    }
  }

  // Last 30 days: activeDaysLast30, restDaysHonoredLast30, bounceBacksLast30
  let activeDaysLast30 = 0;
  let restDaysHonoredLast30 = 0;
  let bounceBacksLast30 = 0;

  for (let i = 0; i < 30; i++) {
    const d = addDays(activeStr, -i);
    const prevD = addDays(d, -1);
    let anyDone = false;
    let anySkipped = false;

    for (const habit of habits) {
      const status = resolveStatus(habit, logsMap, d);
      if (status === 'done') {
        anyDone = true;
        const prevStatus = resolveStatus(habit, logsMap, prevD);
        if (prevStatus === 'missed' || prevStatus === 'none') {
          bounceBacksLast30++;
        }
      } else if (status === 'skipped') {
        anySkipped = true;
      }
    }

    if (anyDone) activeDaysLast30++;
    if (anySkipped) restDaysHonoredLast30++;
  }

  // 91-day heatmap (13 weeks x 7 days), oldest -> newest
  const heatmap91 = [];
  for (let i = 90; i >= 0; i--) {
    const d = addDays(activeStr, -i);
    const stateDot = getDayCompletionDotState(habits, logsMap, d);
    let doneCount = 0;
    let totalCount = 0;
    for (const habit of habits) {
      const status = resolveStatus(habit, logsMap, d);
      if (status === 'skipped') continue;
      totalCount++;
      if (status === 'done') doneCount++;
    }
    heatmap91.push({
      date: d,
      state: stateDot,
      doneCount,
      totalCount,
    });
  }

  // Today's DailyMark quote (only if note or mood is present)
  const rawMark = marksMap?.[activeStr];
  const todayMarkQuote =
    rawMark && (rawMark.note?.trim() || rawMark.mood)
      ? {
          date: activeStr,
          mood: rawMark.mood ?? null,
          note: (rawMark.note || '').trim(),
        }
      : null;

  return {
    avgMomentum,
    currentCalmStreak,
    activeDaysLast30,
    restDaysHonoredLast30,
    bounceBacksLast30,
    heatmap91,
    topHabitSummary,
    todayMarkQuote,
  };
};

/**
 * Format share-card statistics as clean plain text.
 * Strictly omits habit names and Today's mark unless explicitly toggled ON.
 *
 * @param {ReturnType<typeof computeShareCardStats>} stats
 * @param {{ name?: string, subtitle?: string }} [user]
 * @param {{ includeHabitNames?: boolean, showHabitNames?: boolean, includeTodayMark?: boolean, showTodayMark?: boolean }} [options]
 * @returns {string}
 */
export const formatSharePlainText = (stats = {}, user = {}, options = {}) => {
  const includeHabitNames = Boolean(
    options?.includeHabitNames ?? options?.showHabitNames
  );
  const includeTodayMark = Boolean(
    options?.includeTodayMark ?? options?.showTodayMark
  );

  const name =
    typeof user?.name === 'string' && user.name.trim() ? user.name.trim() : 'stint';
  const subtitle =
    typeof user?.subtitle === 'string' && user.subtitle.trim()
      ? ` — ${user.subtitle.trim()}`
      : '';

  const lines = [
    `stint · ${name}${subtitle}`,
    `Momentum: ${stats.avgMomentum ?? 0}% · Calm streak: ${stats.currentCalmStreak ?? 0}d`,
    `Last 30 days: ${stats.activeDaysLast30 ?? 0} active · ${stats.restDaysHonoredLast30 ?? 0} rest honored · ${stats.bounceBacksLast30 ?? 0} bounce-backs`,
  ];

  if (includeHabitNames && stats.topHabitSummary?.name) {
    lines.push(
      `Top ritual: ${stats.topHabitSummary.name} (${stats.topHabitSummary.momentum}%)`
    );
  }

  if (includeTodayMark && stats.todayMarkQuote?.note) {
    const moodTag = stats.todayMarkQuote.mood
      ? `[${stats.todayMarkQuote.mood}] `
      : '';
    lines.push(`Today's mark: ${moodTag}"${stats.todayMarkQuote.note}"`);
  }

  return lines.join('\n');
};
