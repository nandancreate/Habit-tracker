import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import StintLogo from '../../src/components/StintLogo.jsx';
import TodayView from '../../src/components/TodayView.jsx';
import DailyMarkCard from '../../src/components/DailyMarkCard.jsx';
import NewRitualModal from '../../src/components/NewRitualModal.jsx';
import RitualsView from '../../src/components/RitualsView.jsx';
import InsightsView from '../../src/components/InsightsView.jsx';

describe('StintLogo', () => {
  it('renders 3 rect bars with #B85B3F top bar, lowercase stint wordmark, aria-label, and zero green status dots', () => {
    const { container } = render(<StintLogo />);

    const svg = screen.getByLabelText('stint logo');
    expect(svg).toBeInTheDocument();

    const rects = svg.querySelectorAll('rect');
    expect(rects).toHaveLength(3);
    // Top bar (y="6.5") uses terracotta #B85B3F
    expect(rects[2]).toHaveAttribute('fill', '#B85B3F');

    expect(screen.getByText('stint')).toBeInTheDocument();

    // Zero green status dots
    expect(svg.querySelectorAll('circle')).toHaveLength(0);
    expect(container.querySelector('.status-dot')).toBeNull();
  });
});

describe('TodayView', () => {
  const activeDate = '2026-04-15';
  const weekDates = [
    '2026-04-12',
    '2026-04-13',
    '2026-04-14',
    '2026-04-15',
    '2026-04-16',
    '2026-04-17',
    '2026-04-18',
  ];

  it('renders Drink water counter with unit (glasses) in aria-label and title, and fires onStepCounter / onToggleHabit', () => {
    const onStepCounter = vi.fn();
    const onToggleHabit = vi.fn();

    const habits = [
      {
        id: 'water-1',
        name: 'Drink water',
        cue: 'Keep a glass on the desk',
        timeOfDay: 'morning',
        category: 'Movement',
        weeklyTarget: 7,
        targetCount: 8,
        unit: 'glasses',
      },
    ];

    const logsMap = {
      'water-1:2026-04-15': {
        habitId: 'water-1',
        date: '2026-04-15',
        status: 'none',
        count: 3,
      },
    };

    const { container } = render(
      <TodayView
        habits={habits}
        logsMap={logsMap}
        activeDate={activeDate}
        weekDates={weekDates}
        onStepCounter={onStepCounter}
        onToggleHabit={onToggleHabit}
        userName="Alex"
      />
    );

    const counterWrap = container.querySelector('.habit-counter');
    expect(counterWrap).toHaveAttribute('title', '3/8 glasses');

    const decBtn = screen.getByRole('button', {
      name: /Decrease Drink water \(3 of 8 glasses\)/i,
    });
    const incBtn = screen.getByRole('button', {
      name: /Increase Drink water \(3 of 8 glasses\)/i,
    });

    fireEvent.click(incBtn);
    expect(onStepCounter).toHaveBeenCalledWith('water-1', 1);

    fireEvent.click(decBtn);
    expect(onStepCounter).toHaveBeenCalledWith('water-1', -1);

    const checkboxBtn = screen.getByRole('button', {
      name: /Mark Drink water as done/i,
    });
    fireEvent.click(checkboxBtn);
    expect(onToggleHabit).toHaveBeenCalledWith('water-1');
  });

  it('renders 0/0 and 0% (never NaN) in empty 0-habit state', () => {
    render(
      <TodayView
        habits={[]}
        logsMap={{}}
        activeDate={activeDate}
        weekDates={weekDates}
      />
    );

    const summary = screen.getByLabelText('Daily momentum summary');
    expect(summary).toHaveTextContent('0/0');
    expect(summary).toHaveTextContent('0%');
    expect(summary.textContent).not.toMatch(/NaN/);
  });
});

describe('DailyMarkCard', () => {
  it('shows inline validation on empty/whitespace submit and does not call onSave', () => {
    const onSave = vi.fn();
    render(<DailyMarkCard date="2026-04-15" mark={null} onSave={onSave} />);

    const input = screen.getByLabelText('Daily reflection note');
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Stamp' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Write a short line before stamping.'
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it('calls onSave when typing a note and pressing Enter or clicking Stamp', () => {
    const onSave = vi.fn();
    render(<DailyMarkCard date="2026-04-15" mark={null} onSave={onSave} />);

    const input = screen.getByLabelText('Daily reflection note');
    fireEvent.change(input, { target: { value: 'Quiet morning focus' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: false });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({
      mood: null,
      note: 'Quiet morning focus',
    });

    fireEvent.change(input, { target: { value: 'Updated line' } });
    fireEvent.click(screen.getByRole('button', { name: 'Stamp' }));
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenLastCalledWith({
      mood: null,
      note: 'Updated line',
    });
  });

  it('resets input cleanly when switching date prop', () => {
    const { rerender } = render(
      <DailyMarkCard
        date="2026-04-15"
        mark={{ date: '2026-04-15', mood: 'grounded', note: 'Day one note' }}
        onSave={vi.fn()}
      />
    );

    const input = screen.getByLabelText('Daily reflection note');
    expect(input).toHaveValue('Day one note');

    rerender(
      <DailyMarkCard date="2026-04-16" mark={null} onSave={vi.fn()} />
    );

    expect(input).toHaveValue('');
  });
});

describe('NewRitualModal', () => {
  it('shows optional Unit label input when targetCount > 1, blocks empty name submit, passes unit in onSave, and closes on Escape', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(<NewRitualModal open={true} onClose={onClose} onSave={onSave} />);

    expect(screen.queryByLabelText(/Unit label/i)).toBeNull();

    // Empty name submit is blocked
    const submitBtn = screen.getByRole('button', { name: /Create ritual/i });
    expect(submitBtn).toBeDisabled();
    fireEvent.submit(submitBtn.closest('form'));
    expect(onSave).not.toHaveBeenCalled();

    // Set targetCount > 1 -> Unit label appears
    const targetInput = screen.getByLabelText(/Target Count/i);
    fireEvent.change(targetInput, { target: { value: '8' } });

    const unitInput = screen.getByLabelText(/Unit label/i);
    expect(unitInput).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Name$/i), {
      target: { value: 'Drink water' },
    });
    fireEvent.change(unitInput, { target: { value: 'glasses' } });
    fireEvent.submit(submitBtn.closest('form'));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Drink water',
        targetCount: 8,
        unit: 'glasses',
      })
    );

    // Escape closes modal
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('RitualsView', () => {
  it('calls onDeleteHabit(id) when clicking Remove', () => {
    const onDeleteHabit = vi.fn();
    const habits = [
      {
        id: 'ritual-42',
        name: 'Morning pages',
        cue: 'After coffee',
        timeOfDay: 'morning',
        category: 'Mindfulness',
        weeklyTarget: 7,
        targetCount: 1,
      },
    ];

    render(
      <RitualsView
        habits={habits}
        logsMap={{}}
        activeDate="2026-04-15"
        onDeleteHabit={onDeleteHabit}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Remove Morning pages/i }));
    expect(onDeleteHabit).toHaveBeenCalledWith('ritual-42');
  });
});

describe('InsightsView', () => {
  it('renders 91 heatmap cells and updates aria-live readout on focus/click', () => {
    const habits = [
      {
        id: 'h-1',
        name: 'Read 10 pages',
        category: 'Reading',
        weeklyTarget: 7,
        targetCount: 1,
      },
    ];

    const { container } = render(
      <InsightsView
        habits={habits}
        logsMap={{
          'h-1:2026-04-15': { habitId: 'h-1', date: '2026-04-15', status: 'done' },
        }}
        dailyMarks={{}}
        activeDate="2026-04-15"
      />
    );

    const cells = container.querySelectorAll('.heatmap-grid .heat-cell');
    expect(cells).toHaveLength(91);

    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).toHaveTextContent('Select or hover a day to inspect');

    const lastCell = cells[cells.length - 1];
    fireEvent.focus(lastCell);
    expect(liveRegion).toHaveTextContent('Apr 15, 2026 — 100% completed (1/1)');

    const firstCell = cells[0];
    fireEvent.click(firstCell);
    expect(liveRegion).toHaveTextContent('0% completed (0/1)');
  });
});
