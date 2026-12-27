import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  Download,
  HardDrive,
  Menu,
  Moon,
  Plus,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import StintLogo from './components/StintLogo';
import InsightsView from './components/InsightsView';
import NewRitualModal from './components/NewRitualModal';
import PlannedRestModal from './components/PlannedRestModal';
import RitualsView from './components/RitualsView';
import ShareMomentumModal from './components/ShareMomentumModal';
import DataBackupModal from './components/DataBackupModal';
import HashImportDialog from './components/HashImportDialog';
import Toast from './components/Toast';
import TodayView from './components/TodayView';
import {
  CATEGORIES,
  getDailyMark,
  getHabitLog,
  loadBackupMeta,
  loadDailyMarks,
  loadHabitLogs,
  loadHabitMetaMap,
  loadUserProfile,
  mergeHabitsWithMeta,
  migrateLogsFromHabits,
  normalizeCategory,
  removeHabitMeta,
  removeLogsForHabit,
  restoreLogsForHabit,
  saveBackupMeta,
  saveDailyMarks,
  saveHabitLogs,
  saveHabitMetaMap,
  saveUserProfile,
  seedInitialBehavioralState,
  setDailyMark,
  setHabitLog,
  setHabitMeta,
  stepHabitCounter,
  updateUserProfile,
} from './utils/behavioral';
import {
  HASH_PREFIX,
  decodeSnapshotFromHash,
  detectStorageRisk,
  encodeSnapshotToHash,
  exportBackup,
  mergeBackup,
  requestPersistentStorage,
  saveBackupToFileHandle,
  serializeBackupFilename,
} from './utils/backupUtils';
import {
  INITIAL_HABITS,
  STORAGE_KEYS,
  dateKey,
  getWeekDates,
  migrateStorageKeys,
} from './utils/habits';

const CATEGORY_ACCENTS = {
  Mindfulness: 'var(--sage)',
  Movement: 'var(--terracotta)',
  Reading: 'var(--ochre)',
  'Deep Work': 'var(--slateink)',
};

const NAV_ITEMS = [
  { id: 'Today', label: 'Today', icon: CheckSquare },
  { id: 'Insights', label: 'Insights & Marks', icon: CalendarDays },
  { id: 'Rituals', label: 'Rituals', icon: BookOpen },
];

const pageFromHash = () => {
  const hash = window.location.hash.replace(/^#/, '').toLowerCase();
  const match = NAV_ITEMS.find((item) => item.id.toLowerCase() === hash);
  return match ? match.id : 'Today';
};

function App() {
  migrateStorageKeys();

  const [rawHabits, setRawHabits] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.HABITS)) || INITIAL_HABITS;
    } catch {
      return INITIAL_HABITS;
    }
  });
  const [metaMap, setMetaMap] = useState(() => {
    const existing = loadHabitMetaMap();
    if (Object.keys(existing).length > 0) return existing;
    const seeded = seedInitialBehavioralState(INITIAL_HABITS);
    saveHabitMetaMap(seeded.metaMap);
    return seeded.metaMap;
  });
  const [logsMap, setLogsMap] = useState(() => {
    const existing = loadHabitLogs();
    if (Object.keys(existing).length > 0) return existing;
    try {
      const hasSavedHabits = Boolean(localStorage.getItem(STORAGE_KEYS.HABITS));
      if (!hasSavedHabits) {
        const seeded = seedInitialBehavioralState(INITIAL_HABITS);
        saveHabitLogs(seeded.logsMap);
        return seeded.logsMap;
      }
      const initial = JSON.parse(localStorage.getItem(STORAGE_KEYS.HABITS)) || INITIAL_HABITS;
      return migrateLogsFromHabits(initial);
    } catch {
      return {};
    }
  });
  const [dailyMarks, setDailyMarks] = useState(() => {
    const existing = loadDailyMarks();
    if (Object.keys(existing).length > 0) return existing;
    if (!localStorage.getItem(STORAGE_KEYS.HABITS)) {
      const seeded = seedInitialBehavioralState(INITIAL_HABITS);
      saveDailyMarks(seeded.marksMap);
      return seeded.marksMap;
    }
    return {};
  });

  const [userProfile, setUserProfile] = useState(() => loadUserProfile());
  const [backupMeta, setBackupMeta] = useState(() => loadBackupMeta());
  const [storagePersisted, setStoragePersisted] = useState(
    () => Boolean(loadBackupMeta().persistentStorageGranted)
  );
  const [activeDate, setActiveDate] = useState(() => dateKey(new Date()));
  const [page, setPage] = useState(pageFromHash);
  const [theme, setTheme] = useState(() => localStorage.getItem(STORAGE_KEYS.THEME) || 'light');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  const [ritualModalOpen, setRitualModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [restTarget, setRestTarget] = useState(null); // { habit, log }
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [hashImportState, setHashImportState] = useState({
    open: false,
    payload: null,
    error: '',
  });
  const [toast, setToast] = useState(null);

  const profileMenuRef = useRef(null);
  const toastTimerRef = useRef(null);

  const habits = useMemo(
    () => mergeHabitsWithMeta(rawHabits, metaMap),
    [rawHabits, metaMap]
  );

  const showToast = useCallback((message, actionLabel, onAction, durationMs = 2200) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, message, actionLabel, onAction });
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToast((curr) => (curr?.id === id ? null : curr));
    }, durationMs);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#161412' : '#F7F5F0');
    }
  }, [theme]);

  useEffect(() => {
    if (window.location.hash.startsWith(HASH_PREFIX)) return;
    const targetHash = `#${page.toLowerCase()}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [page]);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash.startsWith(HASH_PREFIX)) return;
      setPage(pageFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let active = true;
    requestPersistentStorage().then(({ supported, persisted }) => {
      if (!active || !supported) return;
      const nextMeta = saveBackupMeta({ persistentStorageGranted: persisted });
      setBackupMeta(nextMeta);
      setStoragePersisted(persisted);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const rawHash = window.location.hash;
    if (!rawHash.startsWith(HASH_PREFIX)) return undefined;
    let active = true;
    decodeSnapshotFromHash(rawHash)
      .then((payload) => {
        if (!active) return;
        setHashImportState({ open: true, payload, error: '' });
      })
      .catch((err) => {
        if (!active) return;
        setHashImportState({
          open: true,
          payload: null,
          error: err?.message || 'Could not decode recovery link.',
        });
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setProfileMenu(false);
        setMobileDrawerOpen(false);
        return;
      }
      const tag = document.activeElement?.tagName?.toLowerCase();
      const typing =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean(document.activeElement?.isContentEditable);
      if (
        typing ||
        ritualModalOpen ||
        restTarget ||
        shareModalOpen ||
        backupModalOpen ||
        hashImportState.open ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        return;
      }

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setEditingHabit(null);
        setRitualModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ritualModalOpen, restTarget, shareModalOpen, backupModalOpen, hashImportState.open]);

  useEffect(() => {
    if (!profileMenu) return undefined;
    const onPointerDown = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [profileMenu]);

  const updateRawHabits = useCallback((updater) => {
    setRawHabits((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      localStorage.setItem(STORAGE_KEYS.HABITS, JSON.stringify(next));
      return next;
    });
  }, []);

  const handleToggleHabit = useCallback(
    (habitOrId) => {
      const habitId = typeof habitOrId === 'object' ? habitOrId?.id : habitOrId;
      const habit = habits.find((h) => h.id === habitId);
      if (!habit) return;
      const currentLog = getHabitLog(habitId, activeDate, logsMap);
      const willBeDone = currentLog.status !== 'done';
      const targetCount = habit.targetCount || 1;

      const nextLogs = setHabitLog(logsMap, habitId, activeDate, {
        status: willBeDone ? 'done' : 'none',
        count: willBeDone ? targetCount : 0,
        skipReason: undefined,
      });
      setLogsMap(nextLogs);
      saveHabitLogs(nextLogs);

      updateRawHabits((prev) =>
        prev.map((h) => {
          if (h.id !== habitId) return h;
          const done = willBeDone
            ? Array.from(new Set([...(h.done || []), activeDate]))
            : (h.done || []).filter((d) => d !== activeDate);
          return { ...h, done };
        })
      );
    },
    [habits, activeDate, logsMap, updateRawHabits]
  );

  const handleStepCounter = useCallback(
    (habitOrId, deltaOrDate, maybeDelta) => {
      const habitId = typeof habitOrId === 'object' ? habitOrId?.id : habitOrId;
      const delta = typeof maybeDelta === 'number' ? maybeDelta : deltaOrDate;
      const habit = habits.find((h) => h.id === habitId);
      if (!habit) return;
      const currentLog = getHabitLog(habitId, activeDate, logsMap);
      const wasDone = currentLog.status === 'done';
      const stepped = stepHabitCounter(habit, currentLog, delta);
      const isNowDone = stepped.status === 'done';

      const nextLogs = setHabitLog(logsMap, habitId, activeDate, stepped);
      setLogsMap(nextLogs);
      saveHabitLogs(nextLogs);

      if (wasDone !== isNowDone) {
        if (isNowDone) {
          showToast(`${habit.name} completed`);
        }
        updateRawHabits((prev) =>
          prev.map((h) => {
            if (h.id !== habitId) return h;
            const done = isNowDone
              ? Array.from(new Set([...(h.done || []), activeDate]))
              : (h.done || []).filter((d) => d !== activeDate);
            return { ...h, done };
          })
        );
      }
    },
    [habits, activeDate, logsMap, updateRawHabits, showToast]
  );

  const handleSelectSkipReason = useCallback(
    (reason) => {
      if (!restTarget?.habit) return;
      const habitId = restTarget.habit.id;
      const nextLogs = setHabitLog(logsMap, habitId, activeDate, {
        status: 'skipped',
        count: 0,
        skipReason: reason,
      });
      setLogsMap(nextLogs);
      saveHabitLogs(nextLogs);

      updateRawHabits((prev) =>
        prev.map((h) =>
          h.id === habitId
            ? { ...h, done: (h.done || []).filter((d) => d !== activeDate) }
            : h
        )
      );

      setRestTarget(null);
      showToast(`Planned rest: ${reason}`);
    },
    [restTarget, logsMap, activeDate, updateRawHabits, showToast]
  );

  const handleClearSkip = useCallback(() => {
    if (!restTarget?.habit) return;
    const habitId = restTarget.habit.id;
    const nextLogs = setHabitLog(logsMap, habitId, activeDate, {
      status: 'none',
      count: 0,
      skipReason: undefined,
    });
    setLogsMap(nextLogs);
    saveHabitLogs(nextLogs);
    setRestTarget(null);
    showToast('Rest removed');
  }, [restTarget, logsMap, activeDate, showToast]);

  const handleSetMood = useCallback(
    (mood) => {
      const existing = getDailyMark(activeDate, dailyMarks);
      const { marksMap: nextMarks } = setDailyMark(
        activeDate,
        { mood, note: existing?.note || '' },
        dailyMarks
      );
      setDailyMarks(nextMarks);
    },
    [activeDate, dailyMarks]
  );

  const handleSaveDailyMark = useCallback(
    (data) => {
      if (!data?.note?.trim()) return;
      const { marksMap: nextMarks } = setDailyMark(activeDate, data, dailyMarks);
      setDailyMarks(nextMarks);
      showToast('Daily mark stamped');
    },
    [activeDate, dailyMarks, showToast]
  );

  const handleSaveRitual = useCallback(
    (payload) => {
      const goalLabel = payload.weeklyTarget === 7 ? 'Every day' : `${payload.weeklyTarget} days / week`;
      const metaPatch = {
        cue: payload.cue || '',
        timeOfDay: payload.timeOfDay || 'anytime',
        weeklyTarget: payload.weeklyTarget || 7,
        targetCount: payload.targetCount || 1,
        unit: payload.unit || '',
      };

      if (editingHabit) {
        const id = editingHabit.id;
        updateRawHabits((prev) =>
          prev.map((h) =>
            h.id === id
              ? { ...h, name: payload.name, category: payload.category, goal: goalLabel }
              : h
          )
        );
        setMetaMap(setHabitMeta(id, metaPatch));
        setEditingHabit(null);
        setRitualModalOpen(false);
        showToast('Ritual updated');
        return;
      }

      const localId = `h-${Date.now()}`;
      const nextHabit = {
        id: localId,
        name: payload.name,
        category: payload.category,
        icon: 'leaf',
        color: '#4A6B53',
        goal: goalLabel,
        done: [],
      };
      updateRawHabits((prev) => [...prev, nextHabit]);
      setMetaMap(setHabitMeta(localId, metaPatch));
      setRitualModalOpen(false);
      showToast('Ritual added');
    },
    [editingHabit, updateRawHabits, showToast]
  );

  const restoreHabit = useCallback(
    (snapshot) => {
      if (!snapshot?.habit) return;
      const { habit, meta, savedLogs } = snapshot;

      updateRawHabits((prev) =>
        prev.some((h) => h.id === habit.id) ? prev : [...prev, habit]
      );
      if (meta) {
        setMetaMap(setHabitMeta(habit.id, meta));
      }
      setLogsMap((prev) => {
        const restoredLogs = restoreLogsForHabit(savedLogs, prev);
        saveHabitLogs(restoredLogs);
        return restoredLogs;
      });
    },
    [updateRawHabits]
  );

  const handleDeleteHabit = useCallback(
    (id) => {
      const habit = rawHabits.find((h) => h.id === id);
      if (!habit) return;

      const { logsMap: nextLogs, savedLogs } = removeLogsForHabit(id, logsMap);
      const snapshot = {
        habit,
        meta: metaMap[String(id)],
        savedLogs,
      };

      updateRawHabits((prev) => prev.filter((h) => h.id !== id));
      setMetaMap(removeHabitMeta(id));
      setLogsMap(nextLogs);
      saveHabitLogs(nextLogs);

      showToast(
        `Removed "${habit.name}"`,
        'Undo',
        () => restoreHabit(snapshot),
        5000
      );
    },
    [rawHabits, metaMap, logsMap, updateRawHabits, showToast, restoreHabit]
  );

  const appState = useMemo(
    () => ({
      habits,
      habitMeta: metaMap,
      logs: logsMap,
      dailyMarks,
      userProfile,
      theme,
    }),
    [habits, metaMap, logsMap, dailyMarks, userProfile, theme]
  );

  const storageRisk = useMemo(() => {
    const risk = detectStorageRisk(
      { habits: rawHabits, logs: logsMap, backupMeta },
      activeDate
    );
    return {
      ...risk,
      needsBackupNudge: risk.atRisk,
      reason:
        risk.reason === 'ephemeral_storage'
          ? 'ephemeral'
          : risk.reason === 'stale_backup'
            ? 'overdue'
            : risk.reason,
    };
  }, [rawHabits, logsMap, backupMeta, activeDate]);

  const handleDismissBackupBanner = useCallback(() => {
    const nextMeta = saveBackupMeta({
      dismissedStorageBannerAt: new Date().toISOString(),
    });
    setBackupMeta(nextMeta);
  }, []);

  const handleUpdateName = useCallback(
    (name) => {
      const next = updateUserProfile({ name });
      setUserProfile(next);
      showToast('Profile name updated');
    },
    [showToast]
  );

  const handleExportBackup = useCallback(() => {
    const backup = exportBackup(appState);
    const json = JSON.stringify(backup, null, 2);
    const filename = serializeBackupFilename(activeDate);
    const blob = new Blob([json], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);

    const nextMeta = saveBackupMeta({
      lastExportAt: new Date().toISOString(),
      lastBackupSizeBytes: blob.size,
    });
    setBackupMeta(nextMeta);
    setProfileMenu(false);
    showToast(`Exported ${filename}`);
  }, [appState, activeDate, showToast]);

  const handleSaveToFile = useCallback(async () => {
    try {
      const backup = exportBackup(appState);
      const filename = serializeBackupFilename(activeDate);
      const res = await saveBackupToFileHandle(backup, filename);
      if (res.saved) {
        const nextMeta = saveBackupMeta({
          lastExportAt: new Date().toISOString(),
          lastBackupSizeBytes: new Blob([JSON.stringify(backup, null, 2)]).size,
        });
        setBackupMeta(nextMeta);
        showToast('Backup saved to file');
      }
    } catch (err) {
      showToast(err?.message || 'Could not save backup file');
    }
  }, [appState, activeDate, showToast]);

  const handleGenerateHash = useCallback(async () => {
    const backup = exportBackup(appState);
    const hash = await encodeSnapshotToHash(backup);
    const nextMeta = saveBackupMeta({
      lastHashExportAt: new Date().toISOString(),
    });
    setBackupMeta(nextMeta);
    return `${window.location.origin}${window.location.pathname}${hash}`;
  }, [appState]);

  const clearRecoveryHash = useCallback(() => {
    if (window.location.hash.startsWith(HASH_PREFIX)) {
      window.history.replaceState(null, '', `#${page.toLowerCase()}`);
    }
  }, [page]);

  const handleImportMerge = useCallback(
    (parsedBackup) => {
      const merged = mergeBackup(appState, parsedBackup);
      updateRawHabits(merged.habits);
      saveHabitMetaMap(merged.habitMeta);
      setMetaMap(merged.habitMeta);
      saveHabitLogs(merged.logs);
      setLogsMap(merged.logs);
      saveDailyMarks(merged.dailyMarks);
      setDailyMarks(merged.dailyMarks);
      if (merged.userProfile) {
        setUserProfile(saveUserProfile(merged.userProfile));
      }
      if (merged.theme === 'light' || merged.theme === 'dark') {
        setTheme(merged.theme);
      }
      setHashImportState({ open: false, payload: null, error: '' });
      clearRecoveryHash();
      showToast('Backup merged');
    },
    [appState, updateRawHabits, clearRecoveryHash, showToast]
  );

  const handleImportReplace = useCallback(
    (parsedBackup) => {
      const data = parsedBackup?.data || {};
      const nextHabits = Array.isArray(data.habits) ? data.habits : [];
      const nextMeta = data.habitMeta || {};
      const nextLogs = data.logs || {};
      const nextMarks = data.dailyMarks || {};

      updateRawHabits(nextHabits);
      saveHabitMetaMap(nextMeta);
      setMetaMap(nextMeta);
      saveHabitLogs(nextLogs);
      setLogsMap(nextLogs);
      saveDailyMarks(nextMarks);
      setDailyMarks(nextMarks);
      if (data.userProfile) {
        setUserProfile(saveUserProfile(data.userProfile));
      }
      if (data.theme === 'light' || data.theme === 'dark') {
        setTheme(data.theme);
      }
      setHashImportState({ open: false, payload: null, error: '' });
      clearRecoveryHash();
      showToast('Backup restored');
    },
    [updateRawHabits, clearRecoveryHash, showToast]
  );

  const handleIgnoreHashImport = useCallback(() => {
    setHashImportState({ open: false, payload: null, error: '' });
    clearRecoveryHash();
  }, [clearRecoveryHash]);

  const handleResetAll = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.HABITS);
    localStorage.removeItem(STORAGE_KEYS.HABIT_META);
    localStorage.removeItem(STORAGE_KEYS.LOGS);
    localStorage.removeItem(STORAGE_KEYS.MARKS);
    localStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
    localStorage.removeItem(STORAGE_KEYS.BACKUP_META);
    setRawHabits([]);
    setMetaMap({});
    setLogsMap({});
    setDailyMarks({});
    setUserProfile(loadUserProfile());
    setBackupMeta(loadBackupMeta());
    setBackupModalOpen(false);
    showToast('All local data erased');
  }, [showToast]);

  const weekDates = useMemo(() => getWeekDates(), []);

  const todayDoneCount = useMemo(
    () =>
      habits.filter((h) => getHabitLog(h.id, activeDate, logsMap).status === 'done')
        .length,
    [habits, activeDate, logsMap]
  );

  const categoryCounts = useMemo(() => {
    return CATEGORIES.map((cat) => [
      cat,
      habits.filter((h) => normalizeCategory(h.category) === cat).length,
    ]).filter(([, count]) => count > 0);
  }, [habits]);

  const currentMark = useMemo(
    () => getDailyMark(activeDate, dailyMarks),
    [activeDate, dailyMarks]
  );

  const sidebarContent = (
    <>
      <div className="sidebar-brand">
        <StintLogo size={26} showWordmark />
        <button
          type="button"
          className="icon-btn"
          style={{ marginLeft: 'auto' }}
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          aria-pressed={theme === 'dark'}
        >
          {theme === 'light' ? <Moon size={15} strokeWidth={1.5} /> : <Sun size={15} strokeWidth={1.5} />}
        </button>
      </div>

      <div className="sidebar-label">Sheets</div>
      <nav className="sidebar-nav" aria-label="Primary">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const selected = page === id;
          return (
            <button
              key={id}
              type="button"
              className={`nav-item ${selected ? 'selected' : ''}`}
              aria-current={selected ? 'page' : undefined}
              onClick={() => {
                setPage(id);
                setMobileDrawerOpen(false);
              }}
            >
              {selected && (
                <motion.span
                  layoutId="sidebar-pill"
                  className="nav-pill-bg"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                />
              )}
              <Icon size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>{label}</span>
              {id === 'Today' && (
                <span className="nav-count num-tabular">
                  {todayDoneCount}/{habits.length}
                </span>
              )}
              {id === 'Rituals' && (
                <span className="nav-count num-tabular">{habits.length}</span>
              )}
            </button>
          );
        })}
      </nav>

      {categoryCounts.length > 0 && (
        <div className="sidebar-section">
          <div className="sidebar-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Focus Areas</span>
            {categoryFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setCategoryFilter('All')}
                style={{
                  border: 0,
                  background: 'transparent',
                  color: 'var(--terracotta)',
                  fontSize: 10,
                  textTransform: 'none',
                  letterSpacing: 0,
                  padding: 0,
                }}
              >
                Reset
              </button>
            )}
          </div>
          <div className="category-list">
            {categoryCounts.map(([cat, count]) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  className="category-row"
                  aria-pressed={active}
                  style={active ? { background: 'var(--paper-muted)', color: 'var(--ink)', fontWeight: 500 } : undefined}
                  onClick={() => {
                    setCategoryFilter((curr) => (curr === cat ? 'All' : cat));
                    setPage('Today');
                    setMobileDrawerOpen(false);
                  }}
                >
                  <i
                    className="category-dot"
                    style={{ background: CATEGORY_ACCENTS[cat] || 'var(--sage)' }}
                    aria-hidden="true"
                  />
                  <span>{cat}</span>
                  <span className="num-tabular">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="sidebar-bottom" ref={profileMenuRef}>
        <button
          type="button"
          className="secondary-btn"
          style={{ width: '100%', justifyContent: 'space-between', marginBottom: 10 }}
          onClick={() => {
            setEditingHabit(null);
            setRitualModalOpen(true);
            setMobileDrawerOpen(false);
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Plus size={14} strokeWidth={1.75} />
            <span>Add a ritual</span>
          </span>
          <span className="font-mono" style={{ fontSize: 10.5, color: 'var(--slateink)' }}>
            N
          </span>
        </button>

        <AnimatePresence>
          {profileMenu && (
            <motion.div
              id="profile-menu"
              className="profile-menu"
              role="menu"
              aria-label="Account menu"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.14 }}
            >
              <div className="profile-menu-head">
                <small>LOCAL PROFILE</small>
                <span>{userProfile.name}</span>
              </div>
              <button
                type="button"
                role="menuitem"
                className="profile-menu-item"
                onClick={() => {
                  setProfileMenu(false);
                  setMobileDrawerOpen(false);
                  setShareModalOpen(true);
                }}
              >
                <Share2 size={14} aria-hidden="true" />
                <span>Share progress card</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="profile-menu-item"
                onClick={() => {
                  setProfileMenu(false);
                  setMobileDrawerOpen(false);
                  setBackupModalOpen(true);
                }}
              >
                <HardDrive size={14} aria-hidden="true" />
                <span>Data &amp; Backup</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="profile-menu-item"
                onClick={handleExportBackup}
              >
                <Download size={14} aria-hidden="true" />
                <span>Export JSON</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          className="profile-btn"
          onClick={() => setProfileMenu((v) => !v)}
          aria-label="Profile and backup menu"
          aria-expanded={profileMenu}
          aria-haspopup="menu"
          aria-controls="profile-menu"
        >
          <span className="avatar">
            {userProfile.initial || userProfile.name?.[0]?.toUpperCase() || 'Z'}
          </span>
          <div className="profile-meta">
            <b>{userProfile.name}</b>
            <small>{userProfile.subtitle || 'Anti-fragile mode'}</small>
          </div>
        </button>
      </div>
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <aside className="sidebar">{sidebarContent}</aside>

        <div className="main">
          <header className="mobile-header">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={17} strokeWidth={1.5} />
            </button>
            <StintLogo size={24} showWordmark />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="secondary-btn"
                style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                onClick={() => {
                  setEditingHabit(null);
                  setRitualModalOpen(true);
                }}
              >
                <Plus size={13} strokeWidth={2} />
                <span>Habit</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              >
                {theme === 'light' ? <Moon size={16} strokeWidth={1.5} /> : <Sun size={16} strokeWidth={1.5} />}
              </button>
            </div>
          </header>

          <AnimatePresence>
            {mobileDrawerOpen && (
              <>
                <motion.div
                  className="mobile-drawer-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setMobileDrawerOpen(false)}
                />
                <motion.aside
                  className="mobile-drawer"
                  initial={{ x: '-100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '-100%' }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setMobileDrawerOpen(false)}
                      aria-label="Close navigation"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  {sidebarContent}
                </motion.aside>
              </>
            )}
          </AnimatePresence>

          <main className="content-wrap">
            <AnimatePresence mode="wait">
              {page === 'Today' && (
                <motion.div
                  key="today"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
                  <TodayView
                    habits={habits}
                    logsMap={logsMap}
                    activeDate={activeDate}
                    onSelectDate={setActiveDate}
                    weekDates={weekDates}
                    categoryFilter={categoryFilter}
                    onResetFilter={() => setCategoryFilter('All')}
                    onToggleHabit={handleToggleHabit}
                    onStepCounter={handleStepCounter}
                    onOpenRestModal={(habit, log) => setRestTarget({ habit, log })}
                    dailyMark={currentMark}
                    onSetMood={handleSetMood}
                    onSaveDailyMark={handleSaveDailyMark}
                    userName={userProfile.name}
                    storageRisk={storageRisk}
                    onOpenBackup={() => setBackupModalOpen(true)}
                    onDismissBackupBanner={handleDismissBackupBanner}
                    onOpenNewRitual={() => {
                      setEditingHabit(null);
                      setRitualModalOpen(true);
                    }}
                  />
                </motion.div>
              )}

              {page === 'Insights' && (
                <motion.div
                  key="insights"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
                  <InsightsView
                    habits={habits}
                    logsMap={logsMap}
                    dailyMarks={dailyMarks}
                    activeDate={activeDate}
                    onOpenShare={() => setShareModalOpen(true)}
                  />
                </motion.div>
              )}

              {page === 'Rituals' && (
                <motion.div
                  key="rituals"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
                  <RitualsView
                    habits={habits}
                    logsMap={logsMap}
                    activeDate={activeDate}
                    onOpenNew={() => {
                      setEditingHabit(null);
                      setRitualModalOpen(true);
                    }}
                    onEditHabit={(habit) => {
                      setEditingHabit(habit);
                      setRitualModalOpen(true);
                    }}
                    onDeleteHabit={handleDeleteHabit}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </main>
        </div>

        <NewRitualModal
          open={ritualModalOpen}
          initialHabit={editingHabit}
          onClose={() => {
            setRitualModalOpen(false);
            setEditingHabit(null);
          }}
          onSave={handleSaveRitual}
        />

        <PlannedRestModal
          open={Boolean(restTarget)}
          habit={restTarget?.habit}
          log={restTarget?.log}
          date={activeDate}
          onClose={() => setRestTarget(null)}
          onSelectReason={handleSelectSkipReason}
          onClearSkip={handleClearSkip}
        />

        <ShareMomentumModal
          open={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          state={appState}
          activeDate={activeDate}
          onToast={(msg) => showToast(msg)}
        />

        <DataBackupModal
          open={backupModalOpen}
          onClose={() => setBackupModalOpen(false)}
          user={userProfile}
          state={appState}
          storagePersisted={storagePersisted}
          onUpdateName={handleUpdateName}
          onExport={handleExportBackup}
          onImportMerge={handleImportMerge}
          onImportReplace={handleImportReplace}
          onGenerateHash={handleGenerateHash}
          onSaveToFile={handleSaveToFile}
          onResetAll={handleResetAll}
          onOpenShare={() => setShareModalOpen(true)}
          onToast={(msg) => showToast(msg)}
        />

        <HashImportDialog
          open={hashImportState.open}
          payload={hashImportState.payload}
          error={hashImportState.error}
          onMerge={() => handleImportMerge(hashImportState.payload)}
          onReplace={() => handleImportReplace(hashImportState.payload)}
          onIgnore={handleIgnoreHashImport}
        />

        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>
    </MotionConfig>
  );
}

export default App;
