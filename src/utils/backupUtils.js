import { dateKey } from './habits.js';
import {
  CATEGORIES,
  DAY_MOODS,
  TIME_OF_DAY,
  loadBackupMeta,
  loadUserProfile,
  logKey,
  normalizeCategory,
  parseDateStr,
  toDateStr,
} from './behavioral.js';

export const BACKUP_SCHEMA = 'stint_backup_v1';
export const MAX_BACKUP_BYTES = 2 * 1024 * 1024;
export const MAX_HABITS = 500;
export const HASH_PREFIX = '#stint=v1:';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_LOG_STATUSES = new Set(['none', 'done', 'skipped', 'missed']);
const VALID_TIME_OF_DAY = new Set(TIME_OF_DAY);
const VALID_MOODS = new Set(DAY_MOODS);
const VALID_CATEGORIES = new Set([...CATEGORIES, 'Health', 'Learning', 'Personal']);
const VALID_THEMES = new Set(['light', 'dark']);

const utf8ByteLength = (str) => {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return Buffer.byteLength(str, 'utf8');
};

const isPlainObject = (val) =>
  val !== null && typeof val === 'object' && !Array.isArray(val);

const isValidDateStr = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return (
    dt.getFullYear() === y &&
    dt.getMonth() === m - 1 &&
    dt.getDate() === d
  );
};

/**
 * Recursively clone parsed JSON while stripping `__proto__`, `constructor`, and `prototype`.
 * @param {unknown} value
 * @returns {unknown}
 */
const stripDangerousKeys = (value) => {
  if (Array.isArray(value)) {
    return value.map(stripDangerousKeys);
  }
  if (isPlainObject(value)) {
    const clean = {};
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      clean[key] = stripDangerousKeys(value[key]);
    }
    return clean;
  }
  return value;
};

/**
 * Build a versioned `stint_backup_v1` payload from application state.
 * @param {object} state
 * @returns {{ schema: 'stint_backup_v1', exportedAt: string, app: 'stint', data: object }}
 */
export const exportBackup = (state = {}) => {
  const habits = Array.isArray(state?.habits) ? state.habits : [];
  const habitMeta = isPlainObject(state?.habitMeta)
    ? state.habitMeta
    : isPlainObject(state?.metaMap)
      ? state.metaMap
      : {};
  const logs = isPlainObject(state?.logs)
    ? state.logs
    : isPlainObject(state?.logsMap)
      ? state.logsMap
      : {};
  const dailyMarks = isPlainObject(state?.dailyMarks)
    ? state.dailyMarks
    : isPlainObject(state?.marksMap)
      ? state.marksMap
      : isPlainObject(state?.marks)
        ? state.marks
        : {};
  const userProfile = isPlainObject(state?.userProfile)
    ? state.userProfile
    : isPlainObject(state?.user)
      ? state.user
      : loadUserProfile();
  const theme = VALID_THEMES.has(state?.theme) ? state.theme : 'light';

  return {
    schema: BACKUP_SCHEMA,
    exportedAt: new Date().toISOString(),
    app: 'stint',
    data: {
      habits,
      habitMeta,
      logs,
      dailyMarks,
      userProfile,
      theme,
    },
  };
};

/**
 * Build a deterministic backup filename for a given dateKey or Date.
 * @param {string|Date} [dateOrKey]
 * @returns {string}
 */
export const serializeBackupFilename = (dateOrKey = new Date()) => {
  const key =
    typeof dateOrKey === 'string' && isValidDateStr(dateOrKey)
      ? dateOrKey
      : dateKey(dateOrKey instanceof Date ? dateOrKey : new Date());
  return `stint-backup-${key}.json`;
};

const validateHabit = (habit, index) => {
  if (!isPlainObject(habit)) {
    throw new Error(`Invalid habit at index ${index}`);
  }
  const id = habit.id ?? habit._id;
  if (
    (typeof id !== 'string' && typeof id !== 'number') ||
    String(id).trim() === ''
  ) {
    throw new Error(`Habit at index ${index} is missing a valid id`);
  }
  if (typeof habit.name !== 'string' || !habit.name.trim()) {
    throw new Error(`Habit "${id}" is missing a valid name`);
  }
  if (habit.category !== undefined && !VALID_CATEGORIES.has(habit.category)) {
    throw new Error(`Habit "${id}" has invalid category "${habit.category}"`);
  }
  if (habit.timeOfDay !== undefined && !VALID_TIME_OF_DAY.has(habit.timeOfDay)) {
    throw new Error(`Habit "${id}" has invalid timeOfDay "${habit.timeOfDay}"`);
  }
  if (habit.weeklyTarget !== undefined) {
    const wt = Number(habit.weeklyTarget);
    if (!Number.isInteger(wt) || wt < 1 || wt > 7) {
      throw new Error(`Habit "${id}" has invalid weeklyTarget`);
    }
  }
  if (habit.targetCount !== undefined) {
    const tc = Number(habit.targetCount);
    if (!Number.isInteger(tc) || tc < 1 || tc > 999) {
      throw new Error(`Habit "${id}" has invalid targetCount`);
    }
  }
  const done = [];
  if (habit.done !== undefined) {
    if (!Array.isArray(habit.done)) {
      throw new Error(`Habit "${id}" has invalid done array`);
    }
    for (const d of habit.done) {
      if (!isValidDateStr(d)) {
        throw new Error(`Habit "${id}" has invalid date "${d}" in done`);
      }
      done.push(d);
    }
  }

  return {
    ...habit,
    id: String(id),
    name: habit.name.trim().slice(0, 200),
    category: normalizeCategory(habit.category),
    timeOfDay: habit.timeOfDay ?? 'anytime',
    weeklyTarget:
      habit.weeklyTarget !== undefined ? Number(habit.weeklyTarget) : 7,
    targetCount:
      habit.targetCount !== undefined ? Number(habit.targetCount) : 1,
    done,
  };
};

/**
 * Validate and parse a raw JSON string (or object) into a sanitized `stint_backup_v1` object.
 * Enforces <= 2MB payload, <= 500 habits, prototype-pollution stripping, and strict date/enum/count checks.
 *
 * @param {string|object} rawJson
 * @returns {{ schema: 'stint_backup_v1', exportedAt: string, app: 'stint', data: object }}
 */
export const validateAndParseBackup = (rawJson) => {
  let rawString;
  let parsedRaw;

  if (typeof rawJson === 'string') {
    if (!rawJson.trim()) {
      throw new Error('Backup JSON is empty');
    }
    if (utf8ByteLength(rawJson) > MAX_BACKUP_BYTES) {
      throw new Error('Backup exceeds 2MB size limit');
    }
    rawString = rawJson;
    try {
      parsedRaw = JSON.parse(rawString);
    } catch {
      throw new Error('Backup is not valid JSON');
    }
  } else if (isPlainObject(rawJson)) {
    rawString = JSON.stringify(rawJson);
    if (utf8ByteLength(rawString) > MAX_BACKUP_BYTES) {
      throw new Error('Backup exceeds 2MB size limit');
    }
    parsedRaw = rawJson;
  } else {
    throw new Error('Backup must be a JSON string or object');
  }

  const parsed = stripDangerousKeys(parsedRaw);
  if (!isPlainObject(parsed)) {
    throw new Error('Backup root must be a JSON object');
  }
  if (parsed.schema !== BACKUP_SCHEMA) {
    throw new Error(`Unsupported backup schema: expected "${BACKUP_SCHEMA}"`);
  }
  if (!isPlainObject(parsed.data)) {
    throw new Error('Backup is missing a valid data object');
  }

  const { data } = parsed;
  if (!Array.isArray(data.habits)) {
    throw new Error('Backup data.habits must be an array');
  }
  if (data.habits.length > MAX_HABITS) {
    throw new Error(`Backup exceeds maximum of ${MAX_HABITS} habits`);
  }

  const habits = data.habits.map((h, idx) => validateHabit(h, idx));

  const habitMeta = {};
  if (data.habitMeta !== undefined) {
    if (!isPlainObject(data.habitMeta)) {
      throw new Error('Backup data.habitMeta must be an object');
    }
    for (const [hid, meta] of Object.entries(data.habitMeta)) {
      if (!isPlainObject(meta)) {
        throw new Error(`Invalid habitMeta entry for "${hid}"`);
      }
      if (meta.timeOfDay !== undefined && !VALID_TIME_OF_DAY.has(meta.timeOfDay)) {
        throw new Error(`Invalid timeOfDay in habitMeta for "${hid}"`);
      }
      if (meta.weeklyTarget !== undefined) {
        const wt = Number(meta.weeklyTarget);
        if (!Number.isInteger(wt) || wt < 1 || wt > 7) {
          throw new Error(`Invalid weeklyTarget in habitMeta for "${hid}"`);
        }
      }
      if (meta.targetCount !== undefined) {
        const tc = Number(meta.targetCount);
        if (!Number.isInteger(tc) || tc < 1 || tc > 999) {
          throw new Error(`Invalid targetCount in habitMeta for "${hid}"`);
        }
      }
      habitMeta[hid] = meta;
    }
  }

  const logs = {};
  if (data.logs !== undefined) {
    if (!isPlainObject(data.logs)) {
      throw new Error('Backup data.logs must be an object');
    }
    for (const [key, entry] of Object.entries(data.logs)) {
      if (!isPlainObject(entry)) {
        throw new Error(`Invalid log entry "${key}"`);
      }
      if (!isValidDateStr(entry.date)) {
        throw new Error(`Log entry "${key}" has invalid date "${entry.date}"`);
      }
      if (!VALID_LOG_STATUSES.has(entry.status)) {
        throw new Error(`Log entry "${key}" has invalid status "${entry.status}"`);
      }
      const count = Number(entry.count ?? 0);
      if (!Number.isFinite(count) || count < 0 || count > 999) {
        throw new Error(`Log entry "${key}" has invalid count`);
      }
      logs[key] = {
        ...entry,
        count,
      };
    }
  }

  const dailyMarks = {};
  if (data.dailyMarks !== undefined) {
    if (!isPlainObject(data.dailyMarks)) {
      throw new Error('Backup data.dailyMarks must be an object');
    }
    for (const [dateKeyStr, mark] of Object.entries(data.dailyMarks)) {
      if (!isValidDateStr(dateKeyStr) || !isPlainObject(mark)) {
        throw new Error(`Invalid dailyMark entry "${dateKeyStr}"`);
      }
      if (mark.date !== undefined && !isValidDateStr(mark.date)) {
        throw new Error(`Invalid dailyMark date "${mark.date}"`);
      }
      if (mark.mood !== null && mark.mood !== undefined && !VALID_MOODS.has(mark.mood)) {
        throw new Error(`Invalid dailyMark mood "${mark.mood}"`);
      }
      if (mark.note !== undefined && typeof mark.note !== 'string') {
        throw new Error(`Invalid dailyMark note for "${dateKeyStr}"`);
      }
      dailyMarks[dateKeyStr] = {
        date: mark.date || dateKeyStr,
        mood: mark.mood ?? null,
        note: mark.note ?? '',
        updatedAt: typeof mark.updatedAt === 'string' ? mark.updatedAt : null,
      };
    }
  }

  let userProfile;
  if (data.userProfile !== undefined) {
    if (!isPlainObject(data.userProfile)) {
      throw new Error('Backup data.userProfile must be an object');
    }
    userProfile = {
      name:
        typeof data.userProfile.name === 'string' && data.userProfile.name.trim()
          ? data.userProfile.name.trim().slice(0, 60)
          : 'zoro',
      initial:
        typeof data.userProfile.initial === 'string' && data.userProfile.initial.trim()
          ? data.userProfile.initial.trim().charAt(0).toUpperCase()
          : 'Z',
      subtitle:
        typeof data.userProfile.subtitle === 'string' && data.userProfile.subtitle.trim()
          ? data.userProfile.subtitle.trim().slice(0, 80)
          : 'Anti-fragile mode',
    };
  }

  const theme =
    data.theme !== undefined
      ? VALID_THEMES.has(data.theme)
        ? data.theme
        : (() => {
            throw new Error(`Invalid theme "${data.theme}"`);
          })()
      : 'light';

  return {
    schema: BACKUP_SCHEMA,
    exportedAt:
      typeof parsed.exportedAt === 'string'
        ? parsed.exportedAt
        : new Date().toISOString(),
    app: 'stint',
    data: {
      habits,
      habitMeta,
      logs,
      dailyMarks,
      ...(userProfile ? { userProfile } : {}),
      theme,
    },
  };
};

const LOG_PRIORITY = {
  done: 3,
  skipped: 2,
  missed: 1,
  none: 0,
};

/**
 * Non-destructively merge an incoming backup (or backup data) into current state.
 * Preserves existing habits, unions `done` dates, resolves log conflicts by status priority/count,
 * and resolves dailyMark conflicts by `updatedAt` recency.
 *
 * @param {object} current
 * @param {object} incoming
 * @returns {{ habits: Array<object>, habitMeta: object, logs: object, dailyMarks: object, userProfile: object, theme: string }}
 */
export const mergeBackup = (current = {}, incoming = {}) => {
  const incomingData = isPlainObject(incoming?.data) ? incoming.data : incoming || {};

  const currentHabits = Array.isArray(current?.habits) ? current.habits : [];
  const incomingHabits = Array.isArray(incomingData?.habits) ? incomingData.habits : [];

  const habitMap = new Map();
  for (const h of currentHabits) {
    habitMap.set(String(h.id), { ...h, done: [...(h.done || [])] });
  }
  for (const h of incomingHabits) {
    const id = String(h.id);
    if (habitMap.has(id)) {
      const existing = habitMap.get(id);
      const mergedDone = Array.from(
        new Set([...(existing.done || []), ...(h.done || [])])
      ).sort();
      habitMap.set(id, {
        ...existing,
        ...h,
        done: mergedDone,
      });
    } else if (habitMap.size < MAX_HABITS) {
      habitMap.set(id, { ...h, done: [...(h.done || [])] });
    }
  }

  const currentMeta = current?.habitMeta || current?.metaMap || {};
  const incomingMeta = incomingData?.habitMeta || {};
  const habitMeta = { ...currentMeta };
  for (const [hid, meta] of Object.entries(incomingMeta)) {
    habitMeta[hid] = { ...(habitMeta[hid] || {}), ...meta };
  }

  const currentLogs = current?.logs || current?.logsMap || {};
  const incomingLogs = incomingData?.logs || {};
  const logs = { ...currentLogs };
  for (const [key, entry] of Object.entries(incomingLogs)) {
    const normalizedKey =
      entry?.habitId !== undefined && entry?.date
        ? logKey(entry.habitId, entry.date)
        : key;
    const prev = logs[normalizedKey];
    if (!prev) {
      logs[normalizedKey] = entry;
      continue;
    }
    const prevPrio = LOG_PRIORITY[prev.status] ?? 0;
    const nextPrio = LOG_PRIORITY[entry.status] ?? 0;
    if (nextPrio > prevPrio) {
      logs[normalizedKey] = entry;
    } else if (nextPrio === prevPrio) {
      logs[normalizedKey] =
        (Number(entry.count) || 0) >= (Number(prev.count) || 0) ? entry : prev;
    }
  }

  const currentMarks = current?.dailyMarks || current?.marksMap || current?.marks || {};
  const incomingMarks = incomingData?.dailyMarks || {};
  const dailyMarks = { ...currentMarks };
  for (const [dateStr, mark] of Object.entries(incomingMarks)) {
    const prev = dailyMarks[dateStr];
    if (!prev) {
      dailyMarks[dateStr] = mark;
      continue;
    }
    const prevTime = prev.updatedAt ? Date.parse(prev.updatedAt) : 0;
    const nextTime = mark.updatedAt ? Date.parse(mark.updatedAt) : 0;
    if (nextTime > prevTime) {
      dailyMarks[dateStr] = mark;
    } else if (nextTime === prevTime && !prev.note && mark.note) {
      dailyMarks[dateStr] = mark;
    }
  }

  const userProfile =
    current?.userProfile || incomingData?.userProfile || loadUserProfile();
  const theme = current?.theme || incomingData?.theme || 'light';

  return {
    habits: Array.from(habitMap.values()),
    habitMeta,
    logs,
    dailyMarks,
    userProfile,
    theme,
  };
};

// ---------------------------------------------------------------------------
// Base64url & CompressionStream snapshot hash helpers
// ---------------------------------------------------------------------------

const bytesToBase64Url = (bytes) => {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
};

const base64UrlToBytes = (b64url) => {
  const padded =
    b64url.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (b64url.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
};

const transformStreamBytes = async (stream, inputBytes, maxOutputBytes) => {
  const writer = stream.writable.getWriter();
  writer.write(inputBytes);
  writer.close();

  const reader = stream.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (maxOutputBytes && total > maxOutputBytes) {
      throw new Error('Snapshot exceeds 2MB size limit');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
};

/**
 * Encode a backup object into a `#stint=v1:...` URL hash using
 * `CompressionStream('deflate-raw')` with UTF-8 base64url fallback and a 2MB guard.
 *
 * @param {object} backup
 * @returns {Promise<string>}
 */
export const encodeSnapshotToHash = async (backup) => {
  const json = JSON.stringify(backup);
  const inputBytes = new TextEncoder().encode(json);
  if (inputBytes.byteLength > MAX_BACKUP_BYTES) {
    throw new Error('Snapshot exceeds 2MB size limit');
  }

  if (typeof CompressionStream === 'function') {
    try {
      const compressed = await transformStreamBytes(
        new CompressionStream('deflate-raw'),
        inputBytes,
        MAX_BACKUP_BYTES
      );
      return `${HASH_PREFIX}z.${bytesToBase64Url(compressed)}`;
    } catch {
      // fall back to uncompressed UTF-8 base64url if CompressionStream fails
    }
  }

  return `${HASH_PREFIX}u.${bytesToBase64Url(inputBytes)}`;
};

/**
 * Decode and validate a `#stint=v1:...` URL hash back into a `stint_backup_v1` object.
 * Returns `null` if `hash` does not contain a `#stint=v1:` payload.
 * Throws if the payload is oversized (> 2MB), corrupt, or fails schema validation.
 *
 * @param {string} hash
 * @returns {Promise<object|null>}
 */
export const decodeSnapshotFromHash = async (hash) => {
  if (typeof hash !== 'string' || !hash.trim()) return null;
  const normalized = hash.startsWith('#') ? hash : `#${hash}`;
  if (!normalized.startsWith(HASH_PREFIX)) return null;

  const payload = normalized.slice(HASH_PREFIX.length);
  if (!payload || utf8ByteLength(payload) > MAX_BACKUP_BYTES) {
    throw new Error('Snapshot hash exceeds 2MB size limit or is empty');
  }

  let mode = 'auto';
  let encoded = payload;
  if (payload.startsWith('z.')) {
    mode = 'deflate';
    encoded = payload.slice(2);
  } else if (payload.startsWith('u.')) {
    mode = 'utf8';
    encoded = payload.slice(2);
  }

  const rawBytes = base64UrlToBytes(encoded);
  if (rawBytes.byteLength > MAX_BACKUP_BYTES) {
    throw new Error('Snapshot exceeds 2MB size limit');
  }

  let jsonStr;
  if (mode === 'deflate' || mode === 'auto') {
    if (typeof DecompressionStream === 'function') {
      try {
        const decompressed = await transformStreamBytes(
          new DecompressionStream('deflate-raw'),
          rawBytes,
          MAX_BACKUP_BYTES
        );
        jsonStr = new TextDecoder().decode(decompressed);
      } catch (err) {
        if (mode === 'deflate') {
          throw new Error(err?.message || 'Failed to decompress snapshot');
        }
      }
    } else if (mode === 'deflate') {
      throw new Error('Compressed snapshots are not supported in this environment');
    }
  }

  if (jsonStr === undefined) {
    jsonStr = new TextDecoder().decode(rawBytes);
  }

  return validateAndParseBackup(jsonStr);
};

// ---------------------------------------------------------------------------
// Persistent storage, risk detection, and File System Access API export
// ---------------------------------------------------------------------------

/**
 * Request persistent storage via `navigator.storage.persist()` when supported.
 * @returns {Promise<{ supported: boolean, persisted: boolean }>}
 */
export const requestPersistentStorage = async () => {
  try {
    if (
      typeof navigator === 'undefined' ||
      !navigator.storage ||
      typeof navigator.storage.persist !== 'function'
    ) {
      return { supported: false, persisted: false };
    }
    const persisted = await navigator.storage.persist();
    return { supported: true, persisted: Boolean(persisted) };
  } catch {
    return { supported: false, persisted: false };
  }
};

/**
 * Detect whether local data is at risk of loss (e.g. overdue/missing backup or ephemeral storage).
 *
 * @param {object} [state]
 * @param {Date|string} [activeDate]
 * @returns {{ atRisk: boolean, reason: 'none'|'no_backup'|'stale_backup'|'ephemeral_storage', daysSinceBackup: number|null, message: string|null }}
 */
export const detectStorageRisk = (state = {}, activeDate = new Date()) => {
  const backupMeta = state?.backupMeta || loadBackupMeta();
  const habits = Array.isArray(state?.habits) ? state.habits : [];
  const logs = state?.logs || state?.logsMap || {};
  const hasUserData = habits.length > 0 || Object.keys(logs).length > 0;

  const activeStr = toDateStr(activeDate);
  const activeMs = parseDateStr(activeStr).getTime();

  if (backupMeta?.dismissedStorageBannerAt) {
    const dismissedMs = Date.parse(backupMeta.dismissedStorageBannerAt);
    if (Number.isFinite(dismissedMs)) {
      const daysSinceDismiss = (activeMs - dismissedMs) / (1000 * 60 * 60 * 24);
      if (daysSinceDismiss < 7) {
        return {
          atRisk: false,
          reason: 'none',
          daysSinceBackup: null,
          message: null,
        };
      }
    }
  }

  let daysSinceBackup = null;
  if (backupMeta?.lastExportAt) {
    const lastMs = Date.parse(backupMeta.lastExportAt);
    if (Number.isFinite(lastMs)) {
      daysSinceBackup = Math.max(
        0,
        Math.floor((activeMs - lastMs) / (1000 * 60 * 60 * 24))
      );
    }
  }

  if (hasUserData && !backupMeta?.lastExportAt) {
    return {
      atRisk: true,
      reason: 'no_backup',
      daysSinceBackup: null,
      message:
        'Your rituals live only in this browser. Export a local backup to keep them safe.',
    };
  }

  if (daysSinceBackup !== null && daysSinceBackup >= 14) {
    return {
      atRisk: true,
      reason: 'stale_backup',
      daysSinceBackup,
      message: `Last backup was ${daysSinceBackup} days ago. Export a fresh snapshot.`,
    };
  }

  if (backupMeta?.persistentStorageGranted === false && hasUserData) {
    return {
      atRisk: true,
      reason: 'ephemeral_storage',
      daysSinceBackup,
      message:
        'Browser storage is ephemeral and may be cleared under disk pressure. Keep a backup file.',
    };
  }

  return {
    atRisk: false,
    reason: 'none',
    daysSinceBackup,
    message: null,
  };
};

/**
 * Save a backup JSON object using the File System Access API (`showSaveFilePicker`)
 * with an anchor-download fallback in browsers without `showSaveFilePicker`.
 *
 * @param {object} backup
 * @param {string} [filename]
 * @returns {Promise<{ saved: boolean, cancelled?: boolean, method: string }>}
 */
export const saveBackupToFileHandle = async (
  backup,
  filename = serializeBackupFilename()
) => {
  const json = JSON.stringify(backup, null, 2);

  if (
    typeof window !== 'undefined' &&
    typeof window.showSaveFilePicker === 'function'
  ) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [
          {
            description: 'stint backup JSON',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(json);
      await writable.close();
      return { saved: true, method: 'file-system-access' };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { saved: false, cancelled: true, method: 'file-system-access' };
      }
      throw err;
    }
  }

  if (
    typeof document !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  ) {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { saved: true, method: 'anchor-download' };
  }

  return { saved: false, method: 'unsupported' };
};
