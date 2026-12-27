import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  computeShareCardStats,
  formatSharePlainText,
} from '../../src/utils/shareStats.js';
import ShareMomentumModal from '../../src/components/ShareMomentumModal.jsx';

describe('computeShareCardStats', () => {
  it('returns NaN-free zeroed stats when there are 0 habits', () => {
    const stats = computeShareCardStats(
      { habits: [], logs: {}, dailyMarks: {} },
      '2026-04-15'
    );

    expect(stats.avgMomentum).toBe(0);
    expect(stats.currentCalmStreak).toBe(0);
    expect(stats.activeDaysLast30).toBe(0);
    expect(stats.restDaysHonoredLast30).toBe(0);
    expect(stats.bounceBacksLast30).toBe(0);
    expect(Number.isNaN(stats.avgMomentum)).toBe(false);
    expect(Number.isNaN(stats.currentCalmStreak)).toBe(false);
    expect(stats.heatmap91).toHaveLength(91);
    expect(stats.topHabitSummary).toBeNull();
    expect(stats.todayMarkQuote).toBeNull();
  });

  it('computes momentum, calm streak, rest days, 91-day heatmap, topHabitSummary, and todayMarkQuote', () => {
    const state = {
      habits: [
        {
          id: 'h1',
          name: 'Secret Morning Run',
          category: 'Movement',
          weeklyTarget: 7,
          done: ['2026-04-13', '2026-04-14', '2026-04-15'],
        },
      ],
      logs: {
        'h1:2026-04-12': { habitId: 'h1', date: '2026-04-12', status: 'skipped', count: 0 },
        'h1:2026-04-13': { habitId: 'h1', date: '2026-04-13', status: 'done', count: 1 },
        'h1:2026-04-14': { habitId: 'h1', date: '2026-04-14', status: 'done', count: 1 },
        'h1:2026-04-15': { habitId: 'h1', date: '2026-04-15', status: 'done', count: 1 },
      },
      dailyMarks: {
        '2026-04-15': {
          date: '2026-04-15',
          mood: 'steady',
          note: 'Private reflection note',
        },
      },
    };

    const stats = computeShareCardStats(state, '2026-04-15');
    expect(stats.avgMomentum).toBeGreaterThan(0);
    expect(stats.currentCalmStreak).toBe(4);
    expect(stats.activeDaysLast30).toBe(3);
    expect(stats.restDaysHonoredLast30).toBe(1);
    expect(stats.heatmap91).toHaveLength(91);
    expect(stats.topHabitSummary?.name).toBe('Secret Morning Run');
    expect(stats.todayMarkQuote?.note).toBe('Private reflection note');
  });
});

describe('formatSharePlainText', () => {
  const stats = {
    avgMomentum: 84,
    currentCalmStreak: 6,
    activeDaysLast30: 21,
    restDaysHonoredLast30: 3,
    bounceBacksLast30: 2,
    topHabitSummary: { name: 'Secret Habit Name', category: 'Focus', momentum: 92 },
    todayMarkQuote: { date: '2026-04-15', mood: 'calm', note: 'Private journal quote' },
  };
  const user = { name: 'zoro', subtitle: 'Anti-fragile mode' };

  it('strictly omits habit names and Today mark when toggled OFF', () => {
    const text = formatSharePlainText(stats, user, {
      includeHabitNames: false,
      includeTodayMark: false,
    });

    expect(text).toContain('Momentum: 84%');
    expect(text).toContain('Calm streak: 6d');
    expect(text).not.toContain('Secret Habit Name');
    expect(text).not.toContain('Private journal quote');
  });

  it('includes habit names and Today mark when toggled ON', () => {
    const text = formatSharePlainText(stats, user, {
      includeHabitNames: true,
      includeTodayMark: true,
    });

    expect(text).toContain('Secret Habit Name (92%)');
    expect(text).toContain('Private journal quote');
  });
});

describe('ShareMomentumModal', () => {
  let writeTextMock;

  beforeEach(() => {
    writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  it('enforces privacy toggle defaults, theme/aspect switches, and Copy text behavior', async () => {
    const onToast = vi.fn();
    const state = {
      userProfile: { name: 'zoro', subtitle: 'Anti-fragile mode' },
      habits: [
        {
          id: 'h1',
          name: 'Secret Meditation',
          category: 'Mindfulness',
          weeklyTarget: 7,
          done: ['2026-04-15'],
        },
      ],
      logs: {
        'h1:2026-04-15': { habitId: 'h1', date: '2026-04-15', status: 'done', count: 1 },
      },
      dailyMarks: {
        '2026-04-15': {
          date: '2026-04-15',
          mood: 'steady',
          note: 'Private mark reflection',
        },
      },
    };

    render(
      <ShareMomentumModal
        open={true}
        onClose={vi.fn()}
        state={state}
        activeDate="2026-04-15"
        onToast={onToast}
      />
    );

    // Privacy toggle defaults: Show calm streak ON, Habit names OFF, Today's mark OFF
    const calmToggle = screen.getByLabelText(/Show calm streak/i);
    const habitToggle = screen.getByLabelText(/Include top ritual name/i);
    const markToggle = screen.getByLabelText(/Include today's mark/i);

    expect(calmToggle).toBeChecked();
    expect(habitToggle).not.toBeChecked();
    expect(markToggle).not.toBeChecked();

    // Theme switch: Warm Paper -> Warm Ink
    const paperBtn = screen.getByRole('button', { name: 'Warm Paper' });
    const inkBtn = screen.getByRole('button', { name: 'Warm Ink' });
    expect(paperBtn).toHaveAttribute('aria-pressed', 'true');
    expect(inkBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(inkBtn);
    expect(inkBtn).toHaveAttribute('aria-pressed', 'true');
    expect(paperBtn).toHaveAttribute('aria-pressed', 'false');

    // Aspect switch: 4:5 -> 16:9
    const portraitBtn = screen.getByRole('button', { name: '4:5' });
    const landscapeBtn = screen.getByRole('button', { name: '16:9' });
    expect(portraitBtn).toHaveAttribute('aria-pressed', 'true');
    expect(landscapeBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(landscapeBtn);
    expect(landscapeBtn).toHaveAttribute('aria-pressed', 'true');
    expect(portraitBtn).toHaveAttribute('aria-pressed', 'false');

    // Copy text with defaults (must omit habit name & Today's mark)
    fireEvent.click(screen.getByRole('button', { name: /Copy text/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });
    const defaultCopied = writeTextMock.mock.calls[0][0];
    expect(defaultCopied).not.toContain('Secret Meditation');
    expect(defaultCopied).not.toContain('Private mark reflection');
    expect(onToast).toHaveBeenCalledWith('Summary copied to clipboard');

    // Turn ON habit name & Today's mark toggles and copy again
    fireEvent.click(habitToggle);
    fireEvent.click(markToggle);
    fireEvent.click(screen.getByRole('button', { name: /Copy text/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(2);
    });
    const fullCopied = writeTextMock.mock.calls[1][0];
    expect(fullCopied).toContain('Secret Meditation');
    expect(fullCopied).toContain('Private mark reflection');
  });
});
