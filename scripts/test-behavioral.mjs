import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORIES,
  DEFAULT_HABIT_META,
  computeMomentum,
  shouldShowBounceBack,
  stepHabitCounter,
  getWeeklyCompletions,
  getDayCompletionDotState,
  syncHabitDoneToLogs,
  seedInitialBehavioralState,
  normalizeCategory,
  removeLogsForHabit,
  restoreLogsForHabit,
  logKey,
  addDays,
} from '../src/utils/behavioral.js';
import { INITIAL_HABITS, getWeekDates } from '../src/utils/habits.js';

test('computeMomentum excludes skipped days from denominator (daily 7x)', () => {
  const habit = { id: 'h1', weeklyTarget: 7 };
  const activeDate = '2026-04-10';
  const logsMap = {};

  // 20 done days, 10 skipped days in the 30-day window -> 20 / (30 - 10) = 100%
  for (let i = 0; i < 30; i++) {
    const d = addDays(activeDate, -i);
    logsMap[logKey(habit.id, d)] = {
      habitId: habit.id,
      date: d,
      status: i < 10 ? 'skipped' : 'done',
      count: i < 10 ? 0 : 1,
    };
  }

  assert.equal(computeMomentum(habit, logsMap, activeDate), 100);

  // If 5 of the non-skipped days were missed instead of done -> 15 / 20 = 75%
  for (let i = 10; i < 15; i++) {
    const d = addDays(activeDate, -i);
    logsMap[logKey(habit.id, d)] = {
      habitId: habit.id,
      date: d,
      status: 'missed',
      count: 0,
    };
  }

  assert.equal(computeMomentum(habit, logsMap, activeDate), 75);
});

test('computeMomentum evaluates weeklyTarget < 7 by weekly attainment without penalizing off-days', () => {
  const habit = { id: 'h2', weeklyTarget: 4 };
  const activeDate = '2026-04-10';
  const logsMap = {};

  // Complete exactly 4 days in each of the last 4 weeks (leaving 3 off-days/week as 'none')
  for (let w = 0; w < 4; w++) {
    for (let dayOffset = 0; dayOffset < 4; dayOffset++) {
      const d = addDays(activeDate, -(w * 7 + dayOffset));
      logsMap[logKey(habit.id, d)] = {
        habitId: habit.id,
        date: d,
        status: 'done',
        count: 1,
      };
    }
  }

  assert.equal(computeMomentum(habit, logsMap, activeDate), 100);

  // Complete 2 of 4 days in each of the last 4 weeks -> 50%
  const halfLogs = {};
  for (let w = 0; w < 4; w++) {
    for (let dayOffset = 0; dayOffset < 2; dayOffset++) {
      const d = addDays(activeDate, -(w * 7 + dayOffset));
      halfLogs[logKey(habit.id, d)] = {
        habitId: habit.id,
        date: d,
        status: 'done',
        count: 1,
      };
    }
  }

  assert.equal(computeMomentum(habit, halfLogs, activeDate), 50);
});

test('shouldShowBounceBack triggers when yesterday was missed and today is none, and not when skipped or done', () => {
  const activeDate = '2026-04-10';
  const yesterday = addDays(activeDate, -1);
  const twoDaysAgo = addDays(activeDate, -2);
  const habit = { id: 'h3', createdAt: '2026-04-01T00:00:00.000Z' };

  // Yesterday missed, today none -> true
  const missedLogs = {
    [logKey(habit.id, twoDaysAgo)]: { habitId: habit.id, date: twoDaysAgo, status: 'done', count: 1 },
    [logKey(habit.id, yesterday)]: { habitId: habit.id, date: yesterday, status: 'missed', count: 0 },
  };
  assert.equal(shouldShowBounceBack(habit, missedLogs, activeDate), true);

  // Yesterday skipped, today none -> false
  const skippedLogs = {
    [logKey(habit.id, yesterday)]: { habitId: habit.id, date: yesterday, status: 'skipped', count: 0, skipReason: 'Rest day' },
  };
  assert.equal(shouldShowBounceBack(habit, skippedLogs, activeDate), false);

  // Yesterday done, today none -> false
  const doneLogs = {
    [logKey(habit.id, yesterday)]: { habitId: habit.id, date: yesterday, status: 'done', count: 1 },
  };
  assert.equal(shouldShowBounceBack(habit, doneLogs, activeDate), false);

  // Yesterday missed, today already done -> false
  const recoveredLogs = {
    [logKey(habit.id, yesterday)]: { habitId: habit.id, date: yesterday, status: 'missed', count: 0 },
    [logKey(habit.id, activeDate)]: { habitId: habit.id, date: activeDate, status: 'done', count: 1 },
  };
  assert.equal(shouldShowBounceBack(habit, recoveredLogs, activeDate), false);

  // Brand-new habit with zero history and no prior createdAt -> false
  const brandNewHabit = { id: 'h-new' };
  assert.equal(shouldShowBounceBack(brandNewHabit, {}, activeDate), false);

  // Weekly habit (weeklyTarget < 7) that has already met its target for the active week -> false
  // 2026-04-10 is Friday; week starts Monday 2026-04-06
  const weeklyHabit = { id: 'h-weekly', weeklyTarget: 3, createdAt: '2026-04-01T00:00:00.000Z' };
  const weekMetLogs = {
    [logKey(weeklyHabit.id, '2026-04-06')]: { habitId: weeklyHabit.id, date: '2026-04-06', status: 'done', count: 1 },
    [logKey(weeklyHabit.id, '2026-04-07')]: { habitId: weeklyHabit.id, date: '2026-04-07', status: 'done', count: 1 },
    [logKey(weeklyHabit.id, '2026-04-08')]: { habitId: weeklyHabit.id, date: '2026-04-08', status: 'done', count: 1 },
    [logKey(weeklyHabit.id, yesterday)]: { habitId: weeklyHabit.id, date: yesterday, status: 'none', count: 0 },
  };
  assert.equal(shouldShowBounceBack(weeklyHabit, weekMetLogs, activeDate), false);

  // Same weekly habit with only 2 of 3 completions in the active week -> true
  const weekUnmetLogs = {
    [logKey(weeklyHabit.id, '2026-04-06')]: { habitId: weeklyHabit.id, date: '2026-04-06', status: 'done', count: 1 },
    [logKey(weeklyHabit.id, '2026-04-07')]: { habitId: weeklyHabit.id, date: '2026-04-07', status: 'done', count: 1 },
    [logKey(weeklyHabit.id, yesterday)]: { habitId: weeklyHabit.id, date: yesterday, status: 'missed', count: 0 },
  };
  assert.equal(shouldShowBounceBack(weeklyHabit, weekUnmetLogs, activeDate), true);
});

test('stepHabitCounter increments/decrements and auto-toggles done/none at targetCount', () => {
  const habit = { id: 'h4', targetCount: 3 };
  let log = { habitId: 'h4', date: '2026-04-10', status: 'none', count: 0 };

  // Decrement at 0 clamps to 0 and stays 'none'
  log = stepHabitCounter(habit, log, -1);
  assert.equal(log.count, 0);
  assert.equal(log.status, 'none');

  // Increment to 1 and 2 -> stays 'none'
  log = stepHabitCounter(habit, log, 1);
  assert.equal(log.count, 1);
  assert.equal(log.status, 'none');

  log = stepHabitCounter(habit, log, 1);
  assert.equal(log.count, 2);
  assert.equal(log.status, 'none');

  // Increment to 3 -> auto-toggles to 'done'
  log = stepHabitCounter(habit, log, 1);
  assert.equal(log.count, 3);
  assert.equal(log.status, 'done');

  // Decrement back to 2 -> auto-toggles back to 'none'
  log = stepHabitCounter(habit, log, -1);
  assert.equal(log.count, 2);
  assert.equal(log.status, 'none');

  // Incrementing from 'skipped' clears skipReason and updates status/count
  const skippedLog = {
    habitId: 'h4',
    date: '2026-04-10',
    status: 'skipped',
    count: 0,
    skipReason: 'Rest day',
  };
  const resumed = stepHabitCounter(habit, skippedLog, 1);
  assert.equal(resumed.count, 1);
  assert.equal(resumed.status, 'none');
  assert.equal('skipReason' in resumed, false);

  // Upper clamp at 999 regardless of targetCount
  const highCount = stepHabitCounter(habit, { habitId: 'h4', count: 995, status: 'done' }, 10);
  assert.equal(highCount.count, 999);

  const highTargetCount = stepHabitCounter(
    { id: 'h4', targetCount: 600 },
    { habitId: 'h4', count: 998, status: 'done' },
    5
  );
  assert.equal(highTargetCount.count, 999);
});

test('getWeeklyCompletions and syncHabitDoneToLogs work accurately', () => {
  const habit = { id: 'h5', done: ['2026-04-06', '2026-04-08'], targetCount: 1 };
  const logs = syncHabitDoneToLogs([habit], {
    [logKey('h5', '2026-04-07')]: { habitId: 'h5', date: '2026-04-07', status: 'skipped', count: 0, skipReason: 'Rest day' },
  });

  assert.equal(logs[logKey('h5', '2026-04-06')].status, 'done');
  assert.equal(logs[logKey('h5', '2026-04-07')].status, 'skipped');
  assert.equal(
    getWeeklyCompletions(habit, logs, ['2026-04-06', '2026-04-07', '2026-04-08', '2026-04-09']),
    2
  );
});

test('getDayCompletionDotState returns high, partial, and empty while excluding skipped habits', () => {
  const habits = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }];
  const date = '2026-04-10';

  // 4 done, 1 none -> 80% -> 'high'
  assert.equal(
    getDayCompletionDotState(habits, {
      [logKey('a', date)]: { habitId: 'a', date, status: 'done' },
      [logKey('b', date)]: { habitId: 'b', date, status: 'done' },
      [logKey('c', date)]: { habitId: 'c', date, status: 'done' },
      [logKey('d', date)]: { habitId: 'd', date, status: 'done' },
    }, date),
    'high'
  );

  // 2 done, 3 none -> 40% -> 'partial'
  assert.equal(
    getDayCompletionDotState(habits, {
      [logKey('a', date)]: { habitId: 'a', date, status: 'done' },
      [logKey('b', date)]: { habitId: 'b', date, status: 'done' },
    }, date),
    'partial'
  );

  // 4 done, 1 skipped -> 4 / 4 = 100% -> 'high'
  assert.equal(
    getDayCompletionDotState(habits, {
      [logKey('a', date)]: { habitId: 'a', date, status: 'done' },
      [logKey('b', date)]: { habitId: 'b', date, status: 'done' },
      [logKey('c', date)]: { habitId: 'c', date, status: 'done' },
      [logKey('d', date)]: { habitId: 'd', date, status: 'done' },
      [logKey('e', date)]: { habitId: 'e', date, status: 'skipped', skipReason: 'Rest day' },
    }, date),
    'high'
  );

  // 0 habits -> 'empty'
  assert.equal(getDayCompletionDotState([], {}, date), 'empty');

  // 0 done -> 'empty'
  assert.equal(getDayCompletionDotState(habits, {}, date), 'empty');

  // All skipped -> 'rest'
  const allSkipped = Object.fromEntries(
    habits.map((h) => [logKey(h.id, date), { habitId: h.id, date, status: 'skipped' }])
  );
  assert.equal(getDayCompletionDotState(habits, allSkipped, date), 'rest');
});

test('CATEGORIES, INITIAL_HABITS, normalizeCategory, and seedInitialBehavioralState match spec', () => {
  assert.deepEqual(CATEGORIES, ['Mindfulness', 'Movement', 'Reading', 'Deep Work']);
  assert.equal(normalizeCategory('Health'), 'Movement');
  assert.equal(normalizeCategory('Learning'), 'Reading');
  assert.equal(normalizeCategory('Personal'), 'Mindfulness');
  assert.equal(INITIAL_HABITS.length, 5);
  assert.deepEqual(INITIAL_HABITS.map((h) => h.id), ['h1', 'h2', 'h3', 'h4', 'h5']);
  assert.equal(DEFAULT_HABIT_META.unit, '');
  assert.equal(INITIAL_HABITS[4].unit, 'glasses');

  const refDate = '2026-04-10';
  const seedA = seedInitialBehavioralState(INITIAL_HABITS, refDate);
  const seedB = seedInitialBehavioralState(INITIAL_HABITS, refDate);

  assert.deepEqual(seedA, seedB);
  assert.equal(seedA.metaMap.h5.unit, 'glasses');
  assert.equal(seedA.metaMap.h1.unit, '');
  assert.equal(seedA.marksMap[refDate].mood, 'grounded');
  assert.equal(seedA.marksMap[refDate].note, '');
  assert.ok(seedA.marksMap[addDays(refDate, -1)].mood);
  assert.ok(seedA.marksMap[addDays(refDate, -2)].mood);
  assert.ok(Object.keys(seedA.logsMap).length > 200);
  assert.ok(computeMomentum(INITIAL_HABITS[0], seedA.logsMap, refDate) > 0);
  assert.equal(getWeekDates(new Date(2026, 3, 10)).length, 7);
});

test('removeLogsForHabit snapshots and removes habit logs, and restoreLogsForHabit restores them', () => {
  const originalLogs = {
    [logKey('h1', '2026-04-08')]: { habitId: 'h1', date: '2026-04-08', status: 'done', count: 1 },
    [logKey('h1', '2026-04-09')]: { habitId: 'h1', date: '2026-04-09', status: 'skipped', count: 0, skipReason: 'Rest day' },
    [logKey('h2', '2026-04-09')]: { habitId: 'h2', date: '2026-04-09', status: 'done', count: 1 },
  };

  const { logsMap: afterRemove, savedLogs } = removeLogsForHabit('h1', originalLogs);

  assert.equal(Object.keys(afterRemove).length, 1);
  assert.ok(afterRemove[logKey('h2', '2026-04-09')]);
  assert.equal(afterRemove[logKey('h1', '2026-04-08')], undefined);

  assert.equal(Object.keys(savedLogs).length, 2);
  assert.deepEqual(savedLogs[logKey('h1', '2026-04-08')], originalLogs[logKey('h1', '2026-04-08')]);
  assert.deepEqual(savedLogs[logKey('h1', '2026-04-09')], originalLogs[logKey('h1', '2026-04-09')]);

  // Simulate another log being added before undo
  const withNewLog = {
    ...afterRemove,
    [logKey('h2', '2026-04-10')]: { habitId: 'h2', date: '2026-04-10', status: 'done', count: 1 },
  };

  const restored = restoreLogsForHabit(savedLogs, withNewLog);
  assert.equal(Object.keys(restored).length, 4);
  assert.deepEqual(restored[logKey('h1', '2026-04-08')], originalLogs[logKey('h1', '2026-04-08')]);
  assert.deepEqual(restored[logKey('h1', '2026-04-09')], originalLogs[logKey('h1', '2026-04-09')]);
  assert.deepEqual(restored[logKey('h2', '2026-04-10')], withNewLog[logKey('h2', '2026-04-10')]);
});
