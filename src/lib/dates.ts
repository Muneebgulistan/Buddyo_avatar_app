const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/**
 * Formats a Date instance into a local calendar string YYYY-MM-DD
 * without UTC conversion.
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's local calendar date as YYYY-MM-DD.
 */
export function getTodayDateString(now: Date = new Date()): string {
  return formatLocalDate(now);
}

/**
 * Parses a YYYY-MM-DD string into a local Date anchored at 12:00:00 local time
 * to prevent daylight saving time midnight shifts. Returns null if invalid.
 */
export function parseLocalDate(dateStr: string): Date | null {
  if (typeof dateStr !== 'string') {
    return null;
  }
  const match = DATE_PATTERN.exec(dateStr);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const parsed = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return parsed;
}

export function isValidDateString(value: unknown): value is string {
  return typeof value === 'string' && parseLocalDate(value) !== null;
}

/**
 * Adds a positive or negative integer number of calendar days to a YYYY-MM-DD string.
 */
export function addDays(dateStr: string, days: number): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) {
    throw new Error(`Invalid local date string: "${dateStr}"`);
  }
  const copy = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate() + Math.trunc(days),
    12,
    0,
    0,
    0
  );
  return formatLocalDate(copy);
}

/**
 * Computes exact calendar day difference (end - start) independent of DST transitions.
 */
export function diffCalendarDays(startDateStr: string, endDateStr: string): number {
  const start = parseLocalDate(startDateStr);
  const end = parseLocalDate(endDateStr);
  if (!start || !end) {
    throw new Error(`Invalid date passed to diffCalendarDays: "${startDateStr}", "${endDateStr}"`);
  }

  const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((utcEnd - utcStart) / 86_400_000);
}

/**
 * Returns the Monday (YYYY-MM-DD) of the Monday-Sunday week containing dateStr.
 */
export function getMondayOfWeek(dateStr: string): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) {
    throw new Error(`Invalid local date string: "${dateStr}"`);
  }
  const dayOfWeek = parsed.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const offsetFromMonday = (dayOfWeek + 6) % 7;
  return addDays(dateStr, -offsetFromMonday);
}

/**
 * Returns the Sunday (YYYY-MM-DD) of the Monday-Sunday week containing dateStr.
 */
export function getSundayOfWeek(dateStr: string): string {
  const monday = getMondayOfWeek(dateStr);
  return addDays(monday, 6);
}

/**
 * Returns all 7 YYYY-MM-DD dates from Monday through Sunday for the week containing dateStr.
 */
export function getWeekDates(dateStr: string): string[] {
  const monday = getMondayOfWeek(dateStr);
  return Array.from({ length: 7 }, (_, idx) => addDays(monday, idx));
}

/**
 * Returns true when dateA and dateB fall within the same Monday-Sunday week.
 */
export function isDateInSameWeek(dateA: string, dateB: string): boolean {
  if (!isValidDateString(dateA) || !isValidDateString(dateB)) {
    return false;
  }
  return getMondayOfWeek(dateA) === getMondayOfWeek(dateB);
}

/**
 * Returns the Monday of the week immediately following dateStr's week.
 */
export function getNextWeekMonday(dateStr: string): string {
  const monday = getMondayOfWeek(dateStr);
  return addDays(monday, 7);
}

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatFriendlyDate(dateStr: string, style: 'long' | 'short' = 'long'): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) {
    return dateStr;
  }
  const weekday =
    style === 'long' ? LONG_WEEKDAYS[parsed.getDay()] : SHORT_WEEKDAYS[parsed.getDay()];
  const month = SHORT_MONTHS[parsed.getMonth()];
  const day = parsed.getDate();
  return `${weekday}, ${month} ${day}`;
}

export function getTimeGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

export function formatReminderTime(hour: number, minute: number): string {
  const normalizedHour = ((Math.trunc(hour) % 24) + 24) % 24;
  const normalizedMinute = Math.max(0, Math.min(59, Math.trunc(minute)));
  const period = normalizedHour >= 12 ? 'PM' : 'AM';
  const hour12 = normalizedHour % 12 === 0 ? 12 : normalizedHour % 12;
  return `${hour12}:${pad2(normalizedMinute)} ${period}`;
}
