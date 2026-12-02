import { createDailyEntryFromInput, createRestDayEntry } from '../src/logic/scoring';
import {
  STREAK_POLICY_DESCRIPTION,
  calculateStreaks,
  calculateWeeklySummary,
  getWeeklyHighlights,
} from '../src/logic/weekly';
import { DailyEntry } from '../src/types';

function makeEntry(
  date: string,
  overrides?: Partial<{
    sleepHours: number;
    moveMinutes: number;
    studyMinutes: number;
    waterGlasses: number;
  }>
): DailyEntry {
  return createDailyEntryFromInput(date, {
    sleepHours: overrides?.sleepHours ?? 7,
    moveMinutes: overrides?.moveMinutes ?? 30,
    studyMinutes: overrides?.studyMinutes ?? 60,
    waterGlasses: overrides?.waterGlasses ?? 8,
  });
}

describe('calculateStreaks', () => {
  it('documents the streak policy cleanly', () => {
    expect(STREAK_POLICY_DESCRIPTION.toLowerCase()).toContain('rest day');
  });

  it('returns zero streaks when there are no entries', () => {
    expect(calculateStreaks([], '2026-12-02')).toEqual({
      currentStreak: 0,
      longestStreak: 0,
    });
  });

  it('counts a single entry today or yesterday as a 1-day active streak', () => {
    const todayOnly = [makeEntry('2026-12-02')];
    expect(calculateStreaks(todayOnly, '2026-12-02')).toEqual({
      currentStreak: 1,
      longestStreak: 1,
    });

    // Preserves active streak through yesterday before today's check-in
    const yesterdayOnly = [makeEntry('2026-12-01')];
    expect(calculateStreaks(yesterdayOnly, '2026-12-02')).toEqual({
      currentStreak: 1,
      longestStreak: 1,
    });
  });

  it('resets currentStreak to 0 when both today and yesterday are missing while preserving longestStreak', () => {
    const entries = [
      makeEntry('2026-11-20'),
      makeEntry('2026-11-21'),
      makeEntry('2026-11-22'),
      makeEntry('2026-11-23'),
      makeEntry('2026-11-30'), // 2 days before 2026-12-02
    ];
    expect(calculateStreaks(entries, '2026-12-02')).toEqual({
      currentStreak: 0,
      longestStreak: 4,
    });
  });

  it('treats a rest day as preserving streak continuity without breaking it', () => {
    const entries = [
      makeEntry('2026-11-30'),
      createRestDayEntry('2026-12-01'),
      makeEntry('2026-12-02'),
    ];
    expect(calculateStreaks(entries, '2026-12-02')).toEqual({
      currentStreak: 3,
      longestStreak: 3,
    });
  });

  it('handles year boundaries and leap-year Feb 28 -> Mar 1 transitions cleanly', () => {
    const yearBoundary = [
      makeEntry('2026-12-30'),
      makeEntry('2026-12-31'),
      makeEntry('2027-01-01'),
    ];
    expect(calculateStreaks(yearBoundary, '2027-01-01')).toEqual({
      currentStreak: 3,
      longestStreak: 3,
    });

    const leapYear = [
      makeEntry('2028-02-28'),
      makeEntry('2028-02-29'),
      makeEntry('2028-03-01'),
    ];
    expect(calculateStreaks(leapYear, '2028-03-01')).toEqual({
      currentStreak: 3,
      longestStreak: 3,
    });
  });
});

describe('calculateWeeklySummary and getWeeklyHighlights', () => {
  it('handles an empty week cleanly without fabricating metrics', () => {
    const summary = calculateWeeklySummary([], '2026-12-02');
    expect(summary.weekStart).toBe('2026-11-30');
    expect(summary.weekEnd).toBe('2026-12-06');
    expect(summary.checkInDays).toBe(0);
    expect(summary.restDayCount).toBe(0);
    expect(summary.loggedDays).toBe(0);
    expect(summary.averageScore).toBe(0);
    expect(summary.weeklyPercentage).toBe(0);
    expect(summary.weeklyAvatarState).toBe('steady');
    expect(summary.reflectionCategory).toBe('empty');
    expect(getWeeklyHighlights(summary)).toEqual([]);
  });

  it('handles a week containing only a rest day as recovering without lowering averageScore', () => {
    const entries = [createRestDayEntry('2026-12-01')];
    const summary = calculateWeeklySummary(entries, '2026-12-02');
    expect(summary.checkInDays).toBe(0);
    expect(summary.restDayCount).toBe(1);
    expect(summary.restDayDate).toBe('2026-12-01');
    expect(summary.loggedDays).toBe(1);
    expect(summary.averageScore).toBe(0);
    expect(summary.weeklyAvatarState).toBe('recovering');
    expect(summary.reflectionCategory).toBe('resting');
    expect(summary.currentStreak).toBe(1);
  });

  it('filters strictly to Monday-Sunday and excludes rest days from averageScore & habit consistency', () => {
    const entries = [
      // Prior week Sunday - ignored in weekly totals, counts toward streak
      makeEntry('2026-11-29', { sleepHours: 7, moveMinutes: 30, studyMinutes: 60, waterGlasses: 8 }),
      // Monday: 8/8
      makeEntry('2026-11-30', { sleepHours: 7, moveMinutes: 30, studyMinutes: 60, waterGlasses: 8 }),
      // Tuesday: rest day (0 pts if not logged, must NOT lower averageScore)
      createRestDayEntry('2026-12-01'),
      // Wednesday: 4/8 (sleep 6 -> 1, move 15 -> 1, study 20 -> 1, water 4 -> 1)
      makeEntry('2026-12-02', { sleepHours: 6, moveMinutes: 15, studyMinutes: 20, waterGlasses: 4 }),
      // Thursday: 2/8 (sleep 7 -> 2, others 0)
      makeEntry('2026-12-03', { sleepHours: 7, moveMinutes: 0, studyMinutes: 0, waterGlasses: 0 }),
      // Next week Monday - excluded
      makeEntry('2026-12-07'),
    ];

    const summary = calculateWeeklySummary(entries, '2026-12-03');
    expect(summary.weekStart).toBe('2026-11-30');
    expect(summary.weekEnd).toBe('2026-12-06');
    expect(summary.checkInDays).toBe(3);
    expect(summary.restDayCount).toBe(1);
    expect(summary.restDayDate).toBe('2026-12-01');
    expect(summary.loggedDays).toBe(4);
    // (8 + 4 + 2) / 3 = 4.666... -> 4.7
    expect(summary.averageScore).toBe(4.7);
    // round((4.7 / 8) * 100) = 59
    expect(summary.weeklyPercentage).toBe(59);
    expect(summary.weeklyAvatarState).toBe('steady');
    expect(summary.reflectionCategory).toBe('balanced_with_rest');
    // Sun 11/29 -> Mon 11/30 -> Tue 12/01 (rest) -> Wed 12/02 -> Thu 12/03 = 5 days
    expect(summary.currentStreak).toBe(5);

    expect(summary.habitConsistency.sleep).toEqual({
      habit: 'sleep',
      label: 'Sleep',
      consistentDays: 3,
      fullDays: 2,
      checkInDays: 3,
      averagePoints: 1.7,
      consistencyRate: 100,
    });
    expect(summary.habitConsistency.movement).toEqual({
      habit: 'movement',
      label: 'Movement',
      consistentDays: 2,
      fullDays: 1,
      checkInDays: 3,
      averagePoints: 1,
      consistencyRate: 67,
    });

    const highlights = getWeeklyHighlights(summary);
    expect(highlights.length).toBeGreaterThanOrEqual(2);
    expect(highlights.length).toBeLessThanOrEqual(3);
    expect(highlights.some((h) => h.includes('5-day routine streak'))).toBe(true);
  });

  it('handles year-boundary weeks (Mon 2026-12-28 .. Sun 2027-01-03) and returns no highlights for < 3 entries', () => {
    const entries = [makeEntry('2026-12-31'), makeEntry('2027-01-01')];
    const summary = calculateWeeklySummary(entries, '2027-01-01');
    expect(summary.weekStart).toBe('2026-12-28');
    expect(summary.weekEnd).toBe('2027-01-03');
    expect(summary.checkInDays).toBe(2);
    expect(summary.loggedDays).toBe(2);
    expect(summary.weeklyPercentage).toBe(100);
    expect(summary.weeklyAvatarState).toBe('energized');
    expect(summary.reflectionCategory).toBe('starting');
    expect(getWeeklyHighlights(summary)).toEqual([]);
  });

  it('marks strong reflection category when checkInDays >= 4 and weeklyPercentage >= 70', () => {
    const entries = [
      makeEntry('2026-11-30'),
      makeEntry('2026-12-01'),
      makeEntry('2026-12-02'),
      makeEntry('2026-12-03'),
    ];
    const summary = calculateWeeklySummary(entries, '2026-12-03');
    expect(summary.reflectionCategory).toBe('strong');
    const highlights = getWeeklyHighlights(summary);
    expect(highlights.length).toBe(3);
    expect(highlights[0]).toContain('4 days');
  });
});
