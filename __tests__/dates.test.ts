import {
  addDays,
  diffCalendarDays,
  formatLocalDate,
  formatReminderTime,
  getMondayOfWeek,
  getSundayOfWeek,
  getWeekDates,
  isDateInSameWeek,
  parseLocalDate,
} from '../src/lib/dates';

describe('local date helpers', () => {
  it('formats local dates without UTC shift', () => {
    expect(formatLocalDate(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
    expect(formatLocalDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('rejects invalid calendar dates including non-leap Feb 29', () => {
    expect(parseLocalDate('2026-02-29')).toBeNull();
    expect(parseLocalDate('2028-02-29')).not.toBeNull();
    expect(parseLocalDate('2026-13-01')).toBeNull();
    expect(parseLocalDate('nope')).toBeNull();
  });

  it('adds days across month, year, and leap-day boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('computes calendar day differences', () => {
    expect(diffCalendarDays('2026-12-30', '2027-01-02')).toBe(3);
    expect(diffCalendarDays('2028-02-28', '2028-03-01')).toBe(2);
  });

  it('uses Monday as the first day of the week', () => {
    expect(getMondayOfWeek('2026-12-01')).toBe('2026-11-30'); // Tuesday
    expect(getMondayOfWeek('2026-11-30')).toBe('2026-11-30'); // Monday
    expect(getMondayOfWeek('2026-12-06')).toBe('2026-11-30'); // Sunday
    expect(getSundayOfWeek('2026-12-01')).toBe('2026-12-06');
    expect(getWeekDates('2027-01-01')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('detects same-week membership', () => {
    expect(isDateInSameWeek('2026-12-06', '2026-12-07')).toBe(false);
    expect(isDateInSameWeek('2026-11-30', '2026-12-06')).toBe(true);
  });

  it('formats reminder times', () => {
    expect(formatReminderTime(20, 0)).toBe('8:00 PM');
    expect(formatReminderTime(0, 5)).toBe('12:05 AM');
    expect(formatReminderTime(12, 30)).toBe('12:30 PM');
  });
});
