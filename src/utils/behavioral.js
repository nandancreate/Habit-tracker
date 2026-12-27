import { STORAGE_KEYS, dateKey, getWeekDates, migrateStorageKeys } from './habits.js';

/**
 * Time-of-day buckets for scheduling habits.
 * @type {readonly ['morning', 'afternoon', 'evening', 'anytime']}
 */
export const TIME_OF_DAY = ['morning', 'afternoon', 'evening', 'anytime'];

/**
 * Display labels for {@link TIME_OF_DAY}.
 * @type {Record<string, string>}
 */
export const TIME_OF_DAY_LABELS = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  anytime: 'Anytime',
};

/**
 * Supported habit categories.
 * @type {readonly ['Mindfulness', 'Movement', 'Reading', 'Deep Work']}
 */
export const CATEGORIES = ['Mindfulness', 'Movement', 'Reading', 'Deep Work'];

const LEGACY_CATEGORY_MAP = {
  Health: 'Movement',
  Learning: 'Reading',
  Personal: 'Mindfulness',
};

/**
 * Normalize legacy category names ('Health', 'Learning', 'Personal') to current categories.
 * @param {string|undefined} category
 * @returns {string}
 */
export const normalizeCategory = (category) => {
  if (!category || typeof category !== 'string') return 'Mindfulness';
  return LEGACY_CATEGORY_MAP[category] || category;
};

/**
 * Supported weekly frequency targets (days per week).
 * @type {readonly [7, 5, 4, 3]}
 */
export const WEEKLY_GOALS = [7, 5, 4, 3];

/**
 * Display labels for {@link WEEKLY_GOALS}.
 * @type {Record<number, string>}
 */
export const WEEKLY_GOAL_LABELS = {
  7: 'Daily (7x)',
  5: '5x / week',
  4: '4x / week',
  3: '3x / week',
};

/**
 * Predefined reasons for skipping a habit without breaking momentum.
 * @type {readonly ['Rest day', 'Low energy', 'Travel / Busy', 'Sick']}
 */
export const SKIP_REASONS = ['Rest day', 'Low energy', 'Travel / Busy', 'Sick'];

/**
 * Daily reflection mood options for DailyMark.
 * @type {readonly ['grounded', 'steady', 'drained']}
 */
export const DAY_MOODS = ['grounded', 'steady', 'drained'];

/**
 * Display labels for {@link DAY_MOODS}.
 * @type {Record<string, string>}
 */
export const DAY_MOOD_LABELS = {
  grounded: 'Grounded',
  steady: 'Steady',
  drained: 'Drained',
};

export const BEHAVIORAL_STORAGE_KEYS = {
  HABIT_META: STORAGE_KEYS.HABIT_META,
  LOGS: STORAGE_KEYS.LOGS,
  MARKS: STORAGE_KEYS.MARKS,
  USER_PROFILE: STORAGE_KEYS.USER_PROFILE,
  BACKUP_META: STORAGE_KEYS.BACKUP_META,
};

export const DEFAULT_USER_PROFILE = {
  name: 'zoro',
  initial: 'Z',
  subtitle: 'Anti-fragile mode',
};

export const DEFAULT_BACKUP_META = {
  lastExportAt: null,
  lastBackupSizeBytes: 0,
  lastHashExportAt: null,
  persistentStorageGranted: null,
  dismissedStorageBannerAt: null,
};

export const DEFAULT_HABIT_META = {
  cue: '',
  timeOfDay: 'anytime',
  weeklyTarget: 7,
  targetCount: 1,
  unit: '',
};

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------

/**
 * Normalize a Date or YYYY-MM-DD string to a YYYY-MM-DD string.
 * @param {Date|string} dateOrStr
 * @returns {string}
 */
export const toDateStr = (dateOrStr) => {
  if (typeof dateOrStr === 'string') return dateOrStr.slice(0, 10);
  if (dateOrStr instanceof Date) return dateKey(dateOrStr);
  return dateKey(new Date());
};

/**
 * Parse a YYYY-MM-DD string into a local-midnight Date.
 * @param {string} dateStr
 * @returns {Date}
 */
export const parseDateStr = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/**
 * Shift a Date or YYYY-MM-DD string by `deltaDays` and return YYYY-MM-DD.
 * @param {Date|string} dateOrStr
 * @param {number} deltaDays
 * @returns {string}
 */
export const addDays = (dateOrStr, deltaDays) => {
  const d = parseDateStr(toDateStr(dateOrStr));
  d.setDate(d.getDate() + deltaDays);
  return dateKey(d);
};

/**
 * Convert a legacy goal string (e.g. 'Every day', '5 days / week') to a numeric weeklyTarget.
 * @param {string|number|undefined} goal
 * @returns {number}
 */
export const goalToWeeklyTarget = (goal) => {
  if (typeof goal === 'number' && goal >= 1 && goal <= 7) return goal;
  if (typeof goal !== 'string') return 7;
  const lower = goal.toLowerCase();
  if (lower.includes('5') || lower.includes('weekday')) return 5;
  if (lower.includes('4')) return 4;
  if (lower.includes('3')) return 3;
  return 7;
};

// ---------------------------------------------------------------------------
// Safe localStorage helpers
// ---------------------------------------------------------------------------

const readJsonStorage = (key, fallback = {}) => {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    migrateStorageKeys();
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
};

const writeJsonStorage = (key, value) => {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota or SSR storage errors
  }
};

// ---------------------------------------------------------------------------
// Habit Metadata storage (`stint-habit-meta`)
// ---------------------------------------------------------------------------

/**
 * Load all habit metadata entries from `stint-habit-meta`.
 * @returns {Record<string, { cue: string, timeOfDay: string, weeklyTarget: number, targetCount: number }>}
 */
export const loadHabitMetaMap = () =>
  readJsonStorage(BEHAVIORAL_STORAGE_KEYS.HABIT_META, {});

/**
 * Persist habit metadata map to `stint-habit-meta`.
 * @param {Record<string, object>} metaMap
 */
export const saveHabitMetaMap = (metaMap) => {
  writeJsonStorage(BEHAVIORAL_STORAGE_KEYS.HABIT_META, metaMap || {});
};

/**
 * Get normalized metadata for a single habit id.
 * @param {string|number} habitId
 * @param {Record<string, object>} [metaMap]
 * @returns {{ cue: string, timeOfDay: string, weeklyTarget: number, targetCount: number }}
 */
export const getHabitMeta = (habitId, metaMap = loadHabitMetaMap()) => {
  const entry = metaMap?.[String(habitId)] || {};
  return {
    ...DEFAULT_HABIT_META,
    ...entry,
  };
};

/**
 * Update and persist metadata for a habit id.
 * @param {string|number} habitId
 * @param {Partial<{ cue: string, timeOfDay: string, weeklyTarget: number, targetCount: number }>} partialMeta
 * @returns {Record<string, object>} Updated metadata map
 */
export const setHabitMeta = (habitId, partialMeta) => {
  const current = loadHabitMetaMap();
  const key = String(habitId);
  const next = {
    ...current,
    [key]: {
      ...DEFAULT_HABIT_META,
      ...(current[key] || {}),
      ...partialMeta,
    },
  };
  saveHabitMetaMap(next);
  return next;
};

/**
 * Remove metadata for a deleted habit id.
 * @param {string|number} habitId
 * @returns {Record<string, object>}
 */
export const removeHabitMeta = (habitId) => {
  const current = loadHabitMetaMap();
  const key = String(habitId);
  if (!(key in current)) return current;
  const next = { ...current };
  delete next[key];
  saveHabitMetaMap(next);
  return next;
};

/**
 * Merge an API or local habit object with stored behavioral metadata.
 * @param {object} habit
 * @param {Record<string, object>} [metaMap]
 * @returns {object}
 */
export const mergeHabitWithMeta = (habit, metaMap = loadHabitMetaMap()) => {
  const stored = metaMap?.[String(habit.id)] || {};
  const weeklyTarget =
    stored.weeklyTarget ??
    habit.weeklyTarget ??
    goalToWeeklyTarget(habit.goal);

  return {
    ...habit,
    category: normalizeCategory(stored.category ?? habit.category),
    cue: stored.cue ?? habit.cue ?? '',
    timeOfDay: stored.timeOfDay ?? habit.timeOfDay ?? 'anytime',
    weeklyTarget,
    targetCount: Math.max(1, Number(stored.targetCount ?? habit.targetCount ?? 1)),
    unit: stored.unit ?? habit.unit ?? '',
  };
};

/**
 * Merge a list of habits with stored behavioral metadata.
 * @param {Array<object>} habits
 * @param {Record<string, object>} [metaMap]
 * @returns {Array<object>}
 */
export const mergeHabitsWithMeta = (habits, metaMap = loadHabitMetaMap()) =>
  (habits || []).map((habit) => mergeHabitWithMeta(habit, metaMap));

// ---------------------------------------------------------------------------
// HabitLog storage (`stint-logs`)
// ---------------------------------------------------------------------------

/**
 * Build the canonical key `${habitId}:${date}` for a HabitLog entry.
 * @param {string|number} habitId
 * @param {Date|string} date
 * @returns {string}
 */
export const logKey = (habitId, date) => `${habitId}:${toDateStr(date)}`;

/**
 * Load HabitLog map from `stint-logs`.
 * @returns {Record<string, { habitId: string|number, date: string, status: 'none'|'done'|'skipped'|'missed', count: number, skipReason?: string }>}
 */
export const loadHabitLogs = () =>
  readJsonStorage(BEHAVIORAL_STORAGE_KEYS.LOGS, {});

/**
 * Persist HabitLog map to `stint-logs`.
 * @param {Record<string, object>} logsMap
 */
export const saveHabitLogs = (logsMap) => {
  writeJsonStorage(BEHAVIORAL_STORAGE_KEYS.LOGS, logsMap || {});
};

/**
 * Read a single HabitLog entry, returning a default `'none'` log if absent.
 * @param {string|number} habitId
 * @param {Date|string} date
 * @param {Record<string, object>} [logsMap]
 * @returns {{ habitId: string|number, date: string, status: 'none'|'done'|'skipped'|'missed', count: number, skipReason?: string }}
 */
export const getHabitLog = (habitId, date, logsMap = loadHabitLogs()) => {
  const dateStr = toDateStr(date);
  const existing = logsMap?.[logKey(habitId, dateStr)];
  if (existing) return existing;
  return {
    habitId,
    date: dateStr,
    status: 'none',
    count: 0,
  };
};

/**
 * Return a new logsMap with an updated HabitLog entry for `(habitId, date)`.
 * @param {Record<string, object>} logsMap
 * @param {string|number} habitId
 * @param {Date|string} date
 * @param {Partial<{ status: 'none'|'done'|'skipped'|'missed', count: number, skipReason?: string }>} patch
 * @returns {Record<string, object>}
 */
export const setHabitLog = (logsMap, habitId, date, patch) => {
  const dateStr = toDateStr(date);
  const key = logKey(habitId, dateStr);
  const prev = logsMap?.[key] || {
    habitId,
    date: dateStr,
    status: 'none',
    count: 0,
  };
  const updated = {
    ...prev,
    ...patch,
    habitId,
    date: dateStr,
  };
  if (updated.status !== 'skipped') {
    delete updated.skipReason;
  }
  return {
    ...(logsMap || {}),
    [key]: updated,
  };
};

/**
 * Sync/migrate legacy `habit.done` date arrays into a HabitLog map without
 * overwriting existing `'skipped'` or richer `'done'` entries.
 * @param {Array<object>} habits
 * @param {Record<string, object>} [logsMap]
 * @returns {Record<string, object>}
 */
export const syncHabitDoneToLogs = (habits, logsMap = {}) => {
  const next = { ...(logsMap || {}) };
  for (const habit of habits || []) {
    const targetCount = Math.max(1, Number(habit?.targetCount) || 1);
    for (const rawDate of habit?.done || []) {
      const dateStr = toDateStr(rawDate);
      const key = logKey(habit.id, dateStr);
      const existing = next[key];
      if (!existing || existing.status === 'none' || existing.status === 'missed') {
        next[key] = {
          habitId: habit.id,
          date: dateStr,
          status: 'done',
          count: Math.max(existing?.count || 0, targetCount),
        };
      }
    }
  }
  return next;
};

/**
 * Load `stint-logs`, sync any `habit.done` completions into it, and persist if updated.
 * @param {Array<object>} habits
 * @returns {Record<string, object>}
 */
export const migrateLogsFromHabits = (habits) => {
  const current = loadHabitLogs();
  const synced = syncHabitDoneToLogs(habits, current);
  if (Object.keys(synced).length !== Object.keys(current).length) {
    saveHabitLogs(synced);
  }
  return synced;
};

/**
 * Remove all HabitLog entries belonging to `habitId` from `logsMap`,
 * returning both the filtered `logsMap` and a `savedLogs` snapshot for undo.
 * @param {string|number} habitId
 * @param {Record<string, object>} [logsMap]
 * @returns {{ logsMap: Record<string, object>, savedLogs: Record<string, object> }}
 */
export const removeLogsForHabit = (habitId, logsMap = {}) => {
  const idStr = String(habitId);
  const prefix = `${idStr}:`;
  const next = {};
  const savedLogs = {};

  for (const [key, entry] of Object.entries(logsMap || {})) {
    if (key.startsWith(prefix) || (entry && String(entry.habitId) === idStr)) {
      savedLogs[key] = entry;
    } else {
      next[key] = entry;
    }
  }

  return { logsMap: next, savedLogs };
};

/**
 * Restore previously snapshotted HabitLog entries back into `logsMap`.
 * @param {Record<string, object>|null|undefined} savedLogs
 * @param {Record<string, object>} [logsMap]
 * @returns {Record<string, object>}
 */
export const restoreLogsForHabit = (savedLogs, logsMap = {}) => ({
  ...(logsMap || {}),
  ...(savedLogs || {}),
});

// ---------------------------------------------------------------------------
// DailyMark storage (`stint-marks`)
// ---------------------------------------------------------------------------

/**
 * Load all DailyMark reflections from `stint-marks`.
 * @returns {Record<string, { date: string, mood: string|null, note: string, updatedAt: string|null }>}
 */
export const loadDailyMarks = () =>
  readJsonStorage(BEHAVIORAL_STORAGE_KEYS.MARKS, {});

/**
 * Persist DailyMark map to `stint-marks`.
 * @param {Record<string, object>} marksMap
 */
export const saveDailyMarks = (marksMap) => {
  writeJsonStorage(BEHAVIORAL_STORAGE_KEYS.MARKS, marksMap || {});
};

/**
 * Get the DailyMark entry for a given date.
 * @param {Date|string} date
 * @param {Record<string, object>} [marksMap]
 * @returns {{ date: string, mood: string|null, note: string, updatedAt: string|null }}
 */
export const getDailyMark = (date, marksMap = loadDailyMarks()) => {
  const dateStr = toDateStr(date);
  return (
    marksMap?.[dateStr] || {
      date: dateStr,
      mood: null,
      note: '',
      updatedAt: null,
    }
  );
};

/**
 * Save a DailyMark reflection for a given date and persist to `stint-marks`.
 * @param {Date|string} date
 * @param {{ mood?: string|null, note?: string }} data
 * @param {Record<string, object>} [marksMap]
 * @returns {{ mark: object, marksMap: Record<string, object> }}
 */
export const setDailyMark = (date, data, marksMap = loadDailyMarks()) => {
  const dateStr = toDateStr(date);
  const prev = getDailyMark(dateStr, marksMap);
  const mark = {
    date: dateStr,
    mood: data.mood !== undefined ? data.mood : prev.mood,
    note: data.note !== undefined ? data.note : prev.note,
    updatedAt: new Date().toISOString(),
  };
  const next = {
    ...(marksMap || {}),
    [dateStr]: mark,
  };
  saveDailyMarks(next);
  return { mark, marksMap: next };
};

// ---------------------------------------------------------------------------
// Pure behavioral math functions
// ---------------------------------------------------------------------------

/**
 * Resolve the effective status for a habit on a given date string.
 * Explicit log entries take precedence; falls back to `habit.done` if no log exists.
 * @param {object} habit
 * @param {Record<string, object>} logsMap
 * @param {string} dateStr
 * @returns {'none'|'done'|'skipped'|'missed'}
 */
const resolveDayStatus = (habit, logsMap, dateStr) => {
  const log = logsMap?.[logKey(habit.id, dateStr)];
  if (log) return log.status || 'none';
  if (Array.isArray(habit?.done) && habit.done.includes(dateStr)) return 'done';
  return 'none';
};

/**
 * Compute rolling 30-day behavioral momentum (`0–100`).
 *
 * - Excludes `'skipped'` days from the denominator so planned rest/sick days
 *   never penalize habit strength.
 * - When `weeklyTarget === 7`, evaluates `(doneCount / nonSkippedDaysIn30) * 100`.
 * - When `weeklyTarget < 7` (e.g. 5x, 4x, 3x/week), evaluates weekly attainment
 *   over the last 4 weeks (`min(1, weekDoneCount / effectiveWeeklyTarget)` averaged
 *   across non-fully-skipped weeks, where `effectiveWeeklyTarget` scales down
 *   proportionally if days in that week were skipped).
 *
 * @param {object} habit
 * @param {Record<string, object>} logsMap
 * @param {Date|string} activeDate
 * @returns {number} Integer 0..100
 */
export const computeMomentum = (habit, logsMap, activeDate) => {
  if (!habit) return 0;
  const activeStr = toDateStr(activeDate);
  const weeklyTarget = Math.min(
    7,
    Math.max(1, Number(habit.weeklyTarget ?? goalToWeeklyTarget(habit.goal)) || 7)
  );

  if (weeklyTarget === 7) {
    let doneCount = 0;
    let nonSkippedDays = 0;
    for (let i = 0; i < 30; i++) {
      const d = addDays(activeStr, -i);
      const status = resolveDayStatus(habit, logsMap, d);
      if (status === 'skipped') continue;
      nonSkippedDays++;
      if (status === 'done') doneCount++;
    }
    if (nonSkippedDays === 0) return 0;
    return Math.min(100, Math.max(0, Math.round((doneCount / nonSkippedDays) * 100)));
  }

  // Weekly attainment across the last 4 7-day windows ending on activeDate
  let attainmentSum = 0;
  let activeWeeks = 0;

  for (let w = 0; w < 4; w++) {
    let weekDone = 0;
    let weekSkipped = 0;
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const d = addDays(activeStr, -(w * 7 + dayOffset));
      const status = resolveDayStatus(habit, logsMap, d);
      if (status === 'skipped') weekSkipped++;
      else if (status === 'done') weekDone++;
    }
    const nonSkippedInWeek = 7 - weekSkipped;
    if (nonSkippedInWeek === 0) continue;

    const effectiveWeeklyTarget = weeklyTarget * (nonSkippedInWeek / 7);
    const weekAttainment = Math.min(1, weekDone / effectiveWeeklyTarget);
    attainmentSum += weekAttainment;
    activeWeeks++;
  }

  if (activeWeeks === 0) return 0;
  return Math.min(100, Math.max(0, Math.round((attainmentSum / activeWeeks) * 100)));
};

/**
 * Determine whether to show a gentle "Bounce back" prompt for a habit on `activeDate`.
 *
 * Returns `true` ONLY when:
 * - Today (`activeDate`) has status `'none'`, AND
 * - Yesterday (`activeDate - 1 day`) had status `'none'` or `'missed'` (not `'done'` and not `'skipped'`), AND
 * - For weekly habits (`weeklyTarget < 7`), the user has NOT already reached `weeklyTarget` for the active week, AND
 * - The habit is not brand new today (either `createdAt` is on or before yesterday, or it has at least one prior log/completion before `activeDate`).
 *
 * @param {object} habit
 * @param {Record<string, object>} logsMap
 * @param {Date|string} activeDate
 * @returns {boolean}
 */
export const shouldShowBounceBack = (habit, logsMap, activeDate) => {
  if (!habit) return false;
  const activeStr = toDateStr(activeDate);
  const yesterdayStr = addDays(activeStr, -1);

  const todayStatus = resolveDayStatus(habit, logsMap, activeStr);
  if (todayStatus !== 'none') return false;

  const yesterdayStatus = resolveDayStatus(habit, logsMap, yesterdayStr);
  if (yesterdayStatus === 'done' || yesterdayStatus === 'skipped') return false;

  const weeklyTarget = Math.min(
    7,
    Math.max(1, Number(habit.weeklyTarget ?? goalToWeeklyTarget(habit.goal)) || 7)
  );
  if (weeklyTarget < 7) {
    const activeWeekDates = getWeekDates(parseDateStr(activeStr));
    const weekCompletions = getWeeklyCompletions(habit, logsMap, activeWeekDates);
    if (weekCompletions >= weeklyTarget) return false;
  }

  // Avoid showing "Bounce back" on brand-new habits with zero prior history
  if (habit.createdAt) {
    const createdStr = toDateStr(new Date(habit.createdAt));
    return createdStr <= yesterdayStr;
  }

  const prefix = `${habit.id}:`;
  const hasPriorLog = Object.values(logsMap || {}).some(
    (entry) =>
      entry &&
      String(entry.habitId) === String(habit.id) &&
      entry.date < activeStr &&
      entry.status &&
      entry.status !== 'none'
  ) || Object.keys(logsMap || {}).some((k) => {
    if (!k.startsWith(prefix)) return false;
    const entry = logsMap[k];
    return entry && entry.date < activeStr && entry.status && entry.status !== 'none';
  });

  if (hasPriorLog) return true;

  const hasPriorDone = Array.isArray(habit.done) && habit.done.some((d) => toDateStr(d) < activeStr);
  return hasPriorDone;
};

/**
 * Count `'done'` days for a habit within `weekDates`.
 * @param {object} habit
 * @param {Record<string, object>} logsMap
 * @param {Array<Date|string>} weekDates
 * @returns {number}
 */
export const getWeeklyCompletions = (habit, logsMap, weekDates) => {
  if (!habit || !Array.isArray(weekDates)) return 0;
  let count = 0;
  for (const d of weekDates) {
    if (resolveDayStatus(habit, logsMap, toDateStr(d)) === 'done') {
      count++;
    }
  }
  return count;
};

/**
 * Step a habit's daily counter by `delta` (clamped `0..999`),
 * auto-toggle `status` between `'done'` (`count >= targetCount`) and `'none'` (`count < targetCount`),
 * and clear `skipReason` when incrementing from `'skipped'`.
 *
 * @param {object} habit
 * @param {object|null|undefined} currentLog
 * @param {number} delta
 * @returns {{ habitId: string|number, date?: string, status: 'done'|'none', count: number }}
 */
export const stepHabitCounter = (habit, currentLog, delta) => {
  const targetCount = Math.max(1, Number(habit?.targetCount) || 1);
  const maxCount = 999;
  const prevCount = Math.max(0, Number(currentLog?.count) || 0);
  const nextCount = Math.min(maxCount, Math.max(0, prevCount + delta));
  const nextStatus = nextCount >= targetCount ? 'done' : 'none';

  const nextLog = {
    ...(currentLog || {}),
    habitId: currentLog?.habitId ?? habit?.id,
    status: nextStatus,
    count: nextCount,
  };
  delete nextLog.skipReason;
  return nextLog;
};

/**
 * Compute the completion dot state for a single date across `habits`:
 * - `'rest'` when `habits.length > 0` and all habits are `'skipped'`
 * - `'high'` when completion ratio >= 80%
 * - `'partial'` when completion ratio > 0% and < 80%
 * - `'empty'` when 0 habits or 0% done
 *
 * `'skipped'` habits are excluded from the denominator.
 *
 * @param {Array<object>} habits
 * @param {Record<string, object>} logsMap
 * @param {Date|string} dateOrKey
 * @returns {'rest'|'high'|'partial'|'empty'}
 */
export const getDayCompletionDotState = (habits, logsMap, dateOrKey) => {
  if (!Array.isArray(habits) || habits.length === 0) return 'empty';
  const dateStr = toDateStr(dateOrKey);
  let activeCount = 0;
  let doneCount = 0;

  for (const habit of habits) {
    const status = resolveDayStatus(habit, logsMap, dateStr);
    if (status === 'skipped') continue;
    activeCount++;
    if (status === 'done') doneCount++;
  }

  if (activeCount === 0) return 'rest';
  const ratio = doneCount / activeCount;
  if (ratio >= 0.8) return 'high';
  if (ratio > 0) return 'partial';
  return 'empty';
};

/**
 * Deterministically seed initial behavioral state (`metaMap`, `logsMap`, `marksMap`)
 * for a set of habits over a 90-day window ending on `referenceDate`, plus
 * `dailyMarks` for the past 2 days and today's mood `'grounded'` with an empty note.
 *
 * @param {Array<object>} habits
 * @param {Date|string} [referenceDate]
 * @returns {{ metaMap: Record<string, object>, logsMap: Record<string, object>, marksMap: Record<string, object> }}
 */
export const seedInitialBehavioralState = (habits = [], referenceDate = new Date()) => {
  const todayStr = toDateStr(referenceDate);
  const metaMap = {};
  const logsMap = {};

  (habits || []).forEach((habit, habitIdx) => {
    const weeklyTarget = Math.min(
      7,
      Math.max(1, Number(habit.weeklyTarget ?? goalToWeeklyTarget(habit.goal)) || 7)
    );
    const targetCount = Math.max(1, Number(habit.targetCount) || 1);

    metaMap[String(habit.id)] = {
      cue: habit.cue ?? '',
      timeOfDay: habit.timeOfDay ?? 'anytime',
      weeklyTarget,
      targetCount,
      unit: habit.unit ?? '',
    };

    for (let i = 1; i <= 89; i++) {
      const dateStr = addDays(todayStr, -i);
      const dayOfWeek = parseDateStr(dateStr).getDay(); // 0=Sun..6=Sat
      const key = logKey(habit.id, dateStr);
      const signal = (i * 7 + habitIdx * 13) % 23;

      let isScheduled = true;
      if (weeklyTarget === 5) {
        isScheduled = dayOfWeek >= 1 && dayOfWeek <= 5;
      } else if (weeklyTarget === 3) {
        isScheduled = dayOfWeek === 1 || dayOfWeek === 3 || dayOfWeek === 5;
      } else if (weeklyTarget === 4) {
        isScheduled = dayOfWeek === 1 || dayOfWeek === 2 || dayOfWeek === 4 || dayOfWeek === 6;
      }

      if (!isScheduled) continue;

      if (signal === 0) {
        const reason = SKIP_REASONS[(i + habitIdx) % SKIP_REASONS.length];
        logsMap[key] = {
          habitId: habit.id,
          date: dateStr,
          status: 'skipped',
          count: 0,
          skipReason: reason,
        };
      } else if (signal <= 2) {
        logsMap[key] = {
          habitId: habit.id,
          date: dateStr,
          status: 'missed',
          count: targetCount > 1 ? Math.min(targetCount - 1, (i % 4) + 2) : 0,
        };
      } else {
        logsMap[key] = {
          habitId: habit.id,
          date: dateStr,
          status: 'done',
          count: targetCount,
        };
      }
    }
  });

  const yesterdayStr = addDays(todayStr, -1);
  const twoDaysAgoStr = addDays(todayStr, -2);
  const marksMap = {
    [twoDaysAgoStr]: {
      date: twoDaysAgoStr,
      mood: 'steady',
      note: 'Protected the morning deep work block before checking messages.',
      updatedAt: parseDateStr(twoDaysAgoStr).toISOString(),
    },
    [yesterdayStr]: {
      date: yesterdayStr,
      mood: 'grounded',
      note: 'Felt unhurried after the evening reading session.',
      updatedAt: parseDateStr(yesterdayStr).toISOString(),
    },
    [todayStr]: {
      date: todayStr,
      mood: 'grounded',
      note: '',
      updatedAt: parseDateStr(todayStr).toISOString(),
    },
  };

  return { metaMap, logsMap, marksMap };
};

// ---------------------------------------------------------------------------
// User Profile storage (`stint-user-profile`)
// ---------------------------------------------------------------------------

const normalizeUserProfile = (profile = {}) => {
  const name =
    typeof profile?.name === 'string' && profile.name.trim()
      ? profile.name.trim().slice(0, 60)
      : DEFAULT_USER_PROFILE.name;
  const derivedInitial = name.charAt(0).toUpperCase() || DEFAULT_USER_PROFILE.initial;
  const initial =
    typeof profile?.initial === 'string' && profile.initial.trim()
      ? profile.initial.trim().charAt(0).toUpperCase()
      : derivedInitial;
  const subtitle =
    typeof profile?.subtitle === 'string' && profile.subtitle.trim()
      ? profile.subtitle.trim().slice(0, 80)
      : DEFAULT_USER_PROFILE.subtitle;
  return { name, initial, subtitle };
};

/**
 * Load user profile from `stint-user-profile` with local-first defaults.
 * @returns {{ name: string, initial: string, subtitle: string }}
 */
export const loadUserProfile = () => {
  const stored = readJsonStorage(BEHAVIORAL_STORAGE_KEYS.USER_PROFILE, null);
  return normalizeUserProfile(stored || DEFAULT_USER_PROFILE);
};

/**
 * Persist user profile to `stint-user-profile`.
 * @param {{ name?: string, initial?: string, subtitle?: string }} profile
 * @returns {{ name: string, initial: string, subtitle: string }}
 */
export const saveUserProfile = (profile) => {
  const normalized = normalizeUserProfile(profile);
  writeJsonStorage(BEHAVIORAL_STORAGE_KEYS.USER_PROFILE, normalized);
  return normalized;
};

/**
 * Merge a partial patch into the stored user profile and persist it.
 * Automatically updates `initial` from `name` when `name` changes without an explicit `initial`.
 * @param {Partial<{ name: string, initial: string, subtitle: string }>} patch
 * @returns {{ name: string, initial: string, subtitle: string }}
 */
export const updateUserProfile = (patch = {}) => {
  const current = loadUserProfile();
  const next = { ...current, ...(patch || {}) };
  if (patch && patch.name !== undefined && patch.initial === undefined) {
    const trimmed = typeof patch.name === 'string' ? patch.name.trim() : '';
    next.initial = trimmed ? trimmed.charAt(0).toUpperCase() : DEFAULT_USER_PROFILE.initial;
  }
  return saveUserProfile(next);
};

// ---------------------------------------------------------------------------
// Backup Metadata storage (`stint-backup-meta`)
// ---------------------------------------------------------------------------

/**
 * Load backup metadata from `stint-backup-meta`.
 * @returns {{ lastExportAt: string|null, lastBackupSizeBytes: number, lastHashExportAt: string|null, persistentStorageGranted: boolean|null, dismissedStorageBannerAt: string|null }}
 */
export const loadBackupMeta = () => {
  const stored = readJsonStorage(BEHAVIORAL_STORAGE_KEYS.BACKUP_META, null);
  return {
    ...DEFAULT_BACKUP_META,
    ...(stored && typeof stored === 'object' ? stored : {}),
  };
};

/**
 * Persist backup metadata to `stint-backup-meta`.
 * @param {Partial<typeof DEFAULT_BACKUP_META>} meta
 * @returns {typeof DEFAULT_BACKUP_META}
 */
export const saveBackupMeta = (meta = {}) => {
  const next = {
    ...loadBackupMeta(),
    ...(meta && typeof meta === 'object' ? meta : {}),
  };
  writeJsonStorage(BEHAVIORAL_STORAGE_KEYS.BACKUP_META, next);
  return next;
};
