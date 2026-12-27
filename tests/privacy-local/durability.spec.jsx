import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  BACKUP_SCHEMA,
  MAX_BACKUP_BYTES,
  MAX_HABITS,
  exportBackup,
  validateAndParseBackup,
  mergeBackup,
  encodeSnapshotToHash,
  decodeSnapshotFromHash,
  detectStorageRisk,
} from '../../src/utils/backupUtils.js';
import DataBackupModal from '../../src/components/DataBackupModal.jsx';
import HashImportDialog from '../../src/components/HashImportDialog.jsx';

const ROOT_DIR = path.resolve(import.meta.dirname, '..', '..');

const collectFiles = (dir, exts) => {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
};

describe('Local-first & zero-network static checks', () => {
  it('has zero fetch(), fonts.googleapis.com, or AuthScreen references in src/ and index.html', () => {
    const srcFiles = collectFiles(path.join(ROOT_DIR, 'src'), [
      '.js',
      '.jsx',
      '.css',
    ]);
    const indexHtml = path.join(ROOT_DIR, 'index.html');
    const allFiles = fs.existsSync(indexHtml) ? [...srcFiles, indexHtml] : srcFiles;

    expect(allFiles.length).toBeGreaterThan(0);

    for (const file of allFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content, `Unexpected fetch() in ${file}`).not.toMatch(/\bfetch\s*\(/);
      expect(content, `Unexpected Google Fonts in ${file}`).not.toMatch(
        /fonts\.googleapis\.com/i
      );
      expect(content, `Unexpected AuthScreen in ${file}`).not.toMatch(
        /\bAuthScreen\b/
      );
    }
  });

  it('has zero fonts.googleapis.com, AuthScreen, or app fetch() calls in dist/', () => {
    const distDir = path.join(ROOT_DIR, 'dist');
    const distFiles = collectFiles(distDir, ['.html', '.js', '.css']);
    expect(distFiles.length).toBeGreaterThan(0);

    // Vite prepends a small modulepreload polyfill IIFE that calls fetch(l.href, u)
    const vitePreloadPolyfill =
      /^\(function\(\)\{const r=document\.createElement\("link"\)\.relList;[\s\S]*?fetch\(l\.href,u\)\}\}\)\(\);/;

    for (const file of distFiles) {
      const raw = fs.readFileSync(file, 'utf8');
      const content = file.endsWith('.js')
        ? raw.replace(vitePreloadPolyfill, '')
        : raw;

      expect(content, `Unexpected Google Fonts in ${file}`).not.toMatch(
        /fonts\.googleapis\.com/i
      );
      expect(content, `Unexpected AuthScreen in ${file}`).not.toMatch(
        /\bAuthScreen\b/
      );
      expect(content, `Unexpected fetch() in ${file}`).not.toMatch(
        /\bfetch\s*\(/
      );
    }
  });
});

describe('validateAndParseBackup', () => {
  const makeValidBackup = (overrides = {}) => ({
    schema: BACKUP_SCHEMA,
    exportedAt: '2026-04-15T10:00:00.000Z',
    app: 'stint',
    data: {
      habits: [
        {
          id: 'h1',
          name: 'Morning stretch',
          category: 'Movement',
          timeOfDay: 'morning',
          weeklyTarget: 7,
          targetCount: 1,
          done: ['2026-04-14'],
        },
      ],
      habitMeta: {},
      logs: {
        'h1:2026-04-14': {
          habitId: 'h1',
          date: '2026-04-14',
          status: 'done',
          count: 1,
        },
      },
      dailyMarks: {
        '2026-04-14': {
          date: '2026-04-14',
          mood: 'steady',
          note: 'Calm start',
          updatedAt: '2026-04-14T20:00:00.000Z',
        },
      },
      userProfile: { name: 'zoro', initial: 'Z', subtitle: 'Anti-fragile mode' },
      theme: 'light',
      ...overrides,
    },
  });

  it('rejects malformed or empty JSON', () => {
    expect(() => validateAndParseBackup('')).toThrow(/empty/i);
    expect(() => validateAndParseBackup('{not valid json')).toThrow(
      /not valid JSON/i
    );
  });

  it('rejects wrong schema or missing data', () => {
    expect(() =>
      validateAndParseBackup(JSON.stringify({ schema: 'wrong_v1', data: { habits: [] } }))
    ).toThrow(/schema/i);

    expect(() =>
      validateAndParseBackup(JSON.stringify({ schema: BACKUP_SCHEMA }))
    ).toThrow(/data/i);
  });

  it('rejects payloads larger than 2MB', () => {
    const oversized = 'x'.repeat(MAX_BACKUP_BYTES + 10);
    expect(() => validateAndParseBackup(oversized)).toThrow(/2MB/i);
  });

  it('rejects backups with more than 500 habits', () => {
    const tooMany = Array.from({ length: MAX_HABITS + 1 }, (_, i) => ({
      id: `h-${i}`,
      name: `Ritual ${i}`,
    }));
    const payload = makeValidBackup({ habits: tooMany });
    expect(() => validateAndParseBackup(JSON.stringify(payload))).toThrow(/500/);
  });

  it('strips prototype pollution keys (__proto__, constructor, prototype)', () => {
    const maliciousJson = `{
      "schema": "stint_backup_v1",
      "data": {
        "__proto__": { "polluted": true },
        "constructor": { "prototype": { "polluted": true } },
        "prototype": { "evil": 1 },
        "habits": [
          {
            "id": "h1",
            "name": "Read",
            "__proto__": { "admin": true },
            "constructor": "bad"
          }
        ],
        "logs": {},
        "dailyMarks": {}
      }
    }`;

    const parsed = validateAndParseBackup(maliciousJson);
    expect(({}).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(parsed.data, 'constructor')).toBe(
      false
    );
    expect(Object.prototype.hasOwnProperty.call(parsed.data, 'prototype')).toBe(
      false
    );
    expect(
      Object.prototype.hasOwnProperty.call(parsed.data.habits[0], 'constructor')
    ).toBe(false);
    expect(parsed.data.habits[0].name).toBe('Read');
  });
});

describe('mergeBackup', () => {
  it('preserves existing habits, adds new ones, unions done dates, and resolves log/mark conflicts', () => {
    const current = {
      habits: [
        { id: 'h1', name: 'Read', done: ['2026-04-10'] },
      ],
      logs: {
        'h1:2026-04-10': { habitId: 'h1', date: '2026-04-10', status: 'done', count: 1 },
        'h1:2026-04-11': { habitId: 'h1', date: '2026-04-11', status: 'missed', count: 0 },
      },
      dailyMarks: {
        '2026-04-10': {
          date: '2026-04-10',
          mood: 'steady',
          note: 'Newer note',
          updatedAt: '2026-04-10T21:00:00.000Z',
        },
      },
    };

    const incoming = exportBackup({
      habits: [
        { id: 'h1', name: 'Read', done: ['2026-04-12'] },
        { id: 'h2', name: 'Walk', done: ['2026-04-12'] },
      ],
      logs: {
        'h1:2026-04-11': { habitId: 'h1', date: '2026-04-11', status: 'done', count: 1 },
        'h2:2026-04-12': { habitId: 'h2', date: '2026-04-12', status: 'done', count: 1 },
      },
      dailyMarks: {
        '2026-04-10': {
          date: '2026-04-10',
          mood: 'tired',
          note: 'Older note',
          updatedAt: '2026-04-10T09:00:00.000Z',
        },
      },
    });

    const merged = mergeBackup(current, incoming);
    expect(merged.habits).toHaveLength(2);
    expect(merged.habits.find((h) => h.id === 'h1').done).toEqual([
      '2026-04-10',
      '2026-04-12',
    ]);
    expect(merged.habits.find((h) => h.id === 'h2').name).toBe('Walk');
    expect(merged.logs['h1:2026-04-11'].status).toBe('done');
    expect(merged.logs['h2:2026-04-12'].status).toBe('done');
    expect(merged.dailyMarks['2026-04-10'].note).toBe('Newer note');
  });
});

describe('encodeSnapshotToHash & decodeSnapshotFromHash', () => {
  it('round-trips UTF-8 / emoji content through #stint=v1: hash', async () => {
    const backup = exportBackup({
      habits: [{ id: 'h1', name: 'Café & Journaling ☀️ 日本語', done: ['2026-04-15'] }],
      dailyMarks: {
        '2026-04-15': {
          date: '2026-04-15',
          mood: 'grounded',
          note: 'Grateful for quiet mornings 🌿',
          updatedAt: '2026-04-15T08:00:00.000Z',
        },
      },
    });

    const hash = await encodeSnapshotToHash(backup);
    expect(hash.startsWith('#stint=v1:')).toBe(true);

    const decoded = await decodeSnapshotFromHash(hash);
    expect(decoded.schema).toBe(BACKUP_SCHEMA);
    expect(decoded.data.habits[0].name).toBe('Café & Journaling ☀️ 日本語');
    expect(decoded.data.dailyMarks['2026-04-15'].note).toBe(
      'Grateful for quiet mornings 🌿'
    );
  });

  it('rejects tampered or corrupt #stint=v1: hashes and returns null for non-stint hashes', async () => {
    expect(await decodeSnapshotFromHash('#today')).toBeNull();
    expect(await decodeSnapshotFromHash('')).toBeNull();

    await expect(
      decodeSnapshotFromHash('#stint=v1:z.not_valid_compressed_data!!!')
    ).rejects.toThrow();

    await expect(
      decodeSnapshotFromHash('#stint=v1:u.bm90LWpzb24')
    ).rejects.toThrow();
  });
});

describe('detectStorageRisk', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('detects no_backup, stale_backup, ephemeral_storage, and recent dismissal', () => {
    const habits = [{ id: 'h1', name: 'Walk' }];

    const noBackup = detectStorageRisk(
      { habits, backupMeta: { lastExportAt: null, persistentStorageGranted: true } },
      '2026-04-15'
    );
    expect(noBackup.atRisk).toBe(true);
    expect(noBackup.reason).toBe('no_backup');

    const stale = detectStorageRisk(
      {
        habits,
        backupMeta: {
          lastExportAt: '2026-03-20T00:00:00.000Z',
          persistentStorageGranted: true,
        },
      },
      '2026-04-15'
    );
    expect(stale.atRisk).toBe(true);
    expect(stale.reason).toBe('stale_backup');
    expect(stale.daysSinceBackup).toBeGreaterThanOrEqual(14);

    const ephemeral = detectStorageRisk(
      {
        habits,
        backupMeta: {
          lastExportAt: '2026-04-14T00:00:00.000Z',
          persistentStorageGranted: false,
        },
      },
      '2026-04-15'
    );
    expect(ephemeral.atRisk).toBe(true);
    expect(ephemeral.reason).toBe('ephemeral_storage');

    const dismissed = detectStorageRisk(
      {
        habits,
        backupMeta: {
          lastExportAt: null,
          dismissedStorageBannerAt: '2026-04-13T00:00:00.000Z',
        },
      },
      '2026-04-15'
    );
    expect(dismissed.atRisk).toBe(false);
    expect(dismissed.reason).toBe('none');
  });
});

describe('DataBackupModal', () => {
  it('supports editable display name, inline error on corrupt file, and double-confirmed reset', async () => {
    const onUpdateName = vi.fn();
    const onResetAll = vi.fn();

    render(
      <DataBackupModal
        open={true}
        onClose={vi.fn()}
        user={{ name: 'zoro', initial: 'Z', subtitle: 'Anti-fragile mode' }}
        state={{ habits: [{ id: 'h1', name: 'Read' }], logs: {}, dailyMarks: {} }}
        storagePersisted={true}
        onUpdateName={onUpdateName}
        onExport={vi.fn()}
        onImportMerge={vi.fn()}
        onImportReplace={vi.fn()}
        onGenerateHash={vi.fn()}
        onSaveToFile={vi.fn()}
        onResetAll={onResetAll}
        onOpenShare={vi.fn()}
        onToast={vi.fn()}
      />
    );

    // Editable name
    const nameInput = screen.getByLabelText('Display name');
    expect(nameInput).toHaveValue('zoro');
    fireEvent.change(nameInput, { target: { value: '  Alex  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onUpdateName).toHaveBeenCalledWith('Alex');

    // Corrupt file inline error
    const fileInput = screen.getByLabelText('Choose backup JSON file');
    const corruptFile = new File(['{corrupt json'], 'bad.json', {
      type: 'application/json',
    });
    if (typeof corruptFile.text !== 'function') {
      corruptFile.text = async () => '{corrupt json';
    }
    fireEvent.change(fileInput, { target: { files: [corruptFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/not valid JSON/i);
    });

    // Double-confirmed reset
    fireEvent.click(screen.getByRole('button', { name: /Reset all data/i }));
    expect(onResetAll).not.toHaveBeenCalled();

    const confirmBtn = screen.getByRole('button', {
      name: /Yes, erase everything/i,
    });
    fireEvent.click(confirmBtn);
    expect(onResetAll).toHaveBeenCalledTimes(1);
  });
});

describe('HashImportDialog', () => {
  it('supports Merge, Replace, and Ignore actions', () => {
    const onMerge = vi.fn();
    const onReplace = vi.fn();
    const onIgnore = vi.fn();
    const payload = exportBackup({
      habits: [{ id: 'h1', name: 'Meditate' }],
      logs: { 'h1:2026-04-15': { habitId: 'h1', date: '2026-04-15', status: 'done', count: 1 } },
      dailyMarks: {},
    });

    render(
      <HashImportDialog
        open={true}
        payload={payload}
        error={null}
        onMerge={onMerge}
        onReplace={onReplace}
        onIgnore={onIgnore}
      />
    );

    expect(screen.getByText(/1 rituals · 1 logs · 0 marks/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    expect(onMerge).toHaveBeenCalledWith(payload);

    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(onReplace).toHaveBeenCalledWith(payload);

    fireEvent.click(screen.getByRole('button', { name: 'Ignore' }));
    expect(onIgnore).toHaveBeenCalledTimes(1);
  });

  it('renders error alert when recovery link fails to decode', () => {
    render(
      <HashImportDialog
        open={true}
        payload={null}
        error="Unsupported backup schema"
        onMerge={vi.fn()}
        onReplace={vi.fn()}
        onIgnore={vi.fn()}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      /Unsupported backup schema/i
    );
    expect(screen.queryByRole('button', { name: 'Merge' })).toBeNull();
  });
});
