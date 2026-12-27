export const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export const CATEGORIES = ['Mindfulness', 'Movement', 'Reading', 'Deep Work'];
export const GOALS = ['Every day', '5 days / week', '3 days / week', 'Weekdays'];

export const INITIAL_HABITS = [
  {
    id: 'h1',
    name: '10-min quiet breathwork',
    category: 'Mindfulness',
    timeOfDay: 'morning',
    weeklyTarget: 7,
    cue: 'Right after pouring morning coffee',
    targetCount: 1,
    icon: 'wind',
    color: '#0a0a0a',
    goal: 'Every day',
    done: [],
  },
  {
    id: 'h2',
    name: '90-min deep work block',
    category: 'Deep Work',
    timeOfDay: 'morning',
    weeklyTarget: 5,
    cue: 'Before opening email or Slack',
    targetCount: 1,
    icon: 'focus',
    color: '#0a0a0a',
    goal: '5 days / week',
    done: [],
  },
  {
    id: 'h3',
    name: 'Strength session or 5k run',
    category: 'Movement',
    timeOfDay: 'afternoon',
    weeklyTarget: 3,
    cue: 'Change into trainers right at 5:30 PM',
    targetCount: 1,
    icon: 'move',
    color: '#0a0a0a',
    goal: '3 days / week',
    done: [],
  },
  {
    id: 'h4',
    name: 'Read 20 pages of non-fiction',
    category: 'Reading',
    timeOfDay: 'evening',
    weeklyTarget: 7,
    cue: 'Phone on charger outside the bedroom',
    targetCount: 1,
    icon: 'read',
    color: '#0a0a0a',
    goal: 'Every day',
    done: [],
  },
  {
    id: 'h5',
    name: 'Drink water',
    category: 'Mindfulness',
    timeOfDay: 'anytime',
    weeklyTarget: 7,
    cue: 'Keep glass filled on desk',
    targetCount: 8,
    unit: 'glasses',
    icon: 'droplet',
    color: '#0a0a0a',
    goal: 'Every day',
    done: [],
  },
];

export const dateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const formatTopbarDate = (date = new Date()) =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
    .format(date)
    .toUpperCase();

export const getWeekDates = (ref = new Date()) =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date(ref);
    const mondayOffset = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - mondayOffset + i);
    return d;
  });

export const dayStreak = (habit) => {
  const dates = new Set(habit.done || []);
  const cursor = new Date();
  if (!dates.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (dates.has(dateKey(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
};

export const STORAGE_KEYS = {
  SESSION: 'stint-session',
  HABITS: 'stint-habits',
  THEME: 'stint-theme',
  HABIT_META: 'stint-habit-meta',
  LOGS: 'stint-logs',
  MARKS: 'stint-marks',
  USER_PROFILE: 'stint-user-profile',
  BACKUP_META: 'stint-backup-meta',
};

const LEGACY_STORAGE_KEYS = [
  ['daymark-session', STORAGE_KEYS.SESSION],
  ['daymark-habits', STORAGE_KEYS.HABITS],
  ['daymark-theme', STORAGE_KEYS.THEME],
  ['daymark-habit-meta', STORAGE_KEYS.HABIT_META],
  ['daymark-logs', STORAGE_KEYS.LOGS],
  ['daymark-marks', STORAGE_KEYS.MARKS],
];

let storageMigrated = false;

/**
 * One-time migration of legacy `daymark-*` localStorage keys to `stint-*`.
 * Copies any existing `daymark-*` value when the corresponding `stint-*` key is absent.
 */
export const migrateStorageKeys = () => {
  if (storageMigrated || typeof localStorage === 'undefined') return;
  storageMigrated = true;
  try {
    for (const [legacyKey, nextKey] of LEGACY_STORAGE_KEYS) {
      if (localStorage.getItem(nextKey) === null) {
        const legacyValue = localStorage.getItem(legacyKey);
        if (legacyValue !== null) {
          localStorage.setItem(nextKey, legacyValue);
        }
      }
    }
  } catch {
    // ignore storage access errors
  }
};
