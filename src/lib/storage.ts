import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DailyEntry,
  NotificationPreferences,
  RestDayState,
  UserProfile,
} from '../types';
import {
  getMondayOfWeek,
  getNextWeekMonday,
  getSundayOfWeek,
  getTodayDateString,
  isDateInSameWeek,
  isValidDateString,
} from './dates';
import { createRestDayEntry, validateDailyEntry } from './scoring';

/** Stable, versioned storage keys. Do not rename without a migration. */
export const STORAGE_KEYS = {
  profile: '@routine-avatar/profile/v1',
  entries: '@routine-avatar/entries/v1',
  restDays: '@routine-avatar/rest-days/v1',
  notifications: '@routine-avatar/notifications/v1',
} as const;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: true,
  reminderTime: { hour: 20, minute: 0 },
  permissionStatus: 'undetermined',
  scheduledReminderId: null,
  lastWelcomeBackAnchorDate: null,
  scheduledWelcomeBackId: null,
};

export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageError';
  }
}

export class DuplicateEntryError extends Error {
  constructor(date: string) {
    super(`A check-in already exists for ${date}.`);
    this.name = 'DuplicateEntryError';
  }
}

export class RestDayUnavailableError extends Error {
  constructor(public readonly usedDate: string) {
    super(`A rest day was already used this week (${usedDate}).`);
    this.name = 'RestDayUnavailableError';
  }
}

// ---------------------------------------------------------------------------
// Low-level JSON helpers
// ---------------------------------------------------------------------------

/** Reads and parses JSON. Returns null for missing or corrupted data. */
async function readJson(key: string): Promise<unknown> {
  let raw: string | null;
  try {
    raw = await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
  if (raw === null || raw === undefined) {
    return null;
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'unknown error';
    throw new StorageError(`Could not save data (${reason}).`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

const GOALS = new Set(['routine', 'fitness', 'focus']);
const AGE_RANGES = new Set(['13-15', '16-17', '18+']);

function parseProfile(value: unknown): UserProfile | null {
  if (!isRecord(value)) return null;
  if (typeof value.name !== 'string') return null;
  if (typeof value.goal !== 'string' || !GOALS.has(value.goal)) return null;
  if (typeof value.onboardingCompleted !== 'boolean') return null;
  if (typeof value.createdAt !== 'string' || typeof value.updatedAt !== 'string') return null;
  if (
    value.ageRange !== undefined &&
    (typeof value.ageRange !== 'string' || !AGE_RANGES.has(value.ageRange))
  ) {
    return null;
  }
  return value as unknown as UserProfile;
}

export async function loadProfile(): Promise<UserProfile | null> {
  return parseProfile(await readJson(STORAGE_KEYS.profile));
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  if (!parseProfile(profile)) {
    throw new StorageError('Profile data is invalid.');
  }
  await writeJson(STORAGE_KEYS.profile, profile);
}

export async function updateProfile(
  changes: Partial<Omit<UserProfile, 'createdAt'>>,
  now: Date = new Date()
): Promise<UserProfile> {
  const current = await loadProfile();
  if (!current) {
    throw new StorageError('No profile to update.');
  }
  const next: UserProfile = { ...current, ...changes, updatedAt: now.toISOString() };
  await saveProfile(next);
  return next;
}

export async function resetProfile(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.profile);
  } catch {
    throw new StorageError('Could not reset profile.');
  }
}

export async function isOnboardingComplete(): Promise<boolean> {
  const profile = await loadProfile();
  return Boolean(profile?.onboardingCompleted);
}

// ---------------------------------------------------------------------------
// Daily entries
// ---------------------------------------------------------------------------

/** Loads all valid entries sorted by date ascending. Invalid rows are skipped. */
export async function loadAllEntries(): Promise<DailyEntry[]> {
  const data = await readJson(STORAGE_KEYS.entries);
  if (!Array.isArray(data)) return [];
  const byDate = new Map<string, DailyEntry>();
  for (const item of data) {
    if (validateDailyEntry(item) === null) {
      const entry = item as DailyEntry;
      byDate.set(entry.date, entry);
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

async function writeEntries(entries: DailyEntry[]): Promise<void> {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  await writeJson(STORAGE_KEYS.entries, sorted);
}

export async function loadEntryForDate(date: string): Promise<DailyEntry | null> {
  const entries = await loadAllEntries();
  return entries.find((e) => e.date === date) ?? null;
}

/**
 * Saves a daily entry.
 * - By default rejects a second check-in for the same date (DuplicateEntryError).
 * - Pass { allowUpdate: true } to replace the entry for that date intentionally.
 * - A saved rest day is never silently overwritten by a regular check-in;
 *   the update keeps the rest-day flag.
 */
export async function saveDailyEntry(
  entry: DailyEntry,
  options: { allowUpdate?: boolean } = {}
): Promise<DailyEntry> {
  const error = validateDailyEntry(entry);
  if (error) {
    throw new StorageError(error);
  }
  const entries = await loadAllEntries();
  const index = entries.findIndex((e) => e.date === entry.date);

  let toSave = entry;
  if (index >= 0) {
    if (!options.allowUpdate) {
      throw new DuplicateEntryError(entry.date);
    }
    const existing = entries[index];
    if (existing.isRestDay && !entry.isRestDay) {
      toSave = createRestDayEntry(entry.date, entry, new Date(entry.updatedAt));
    }
    entries[index] = toSave;
  } else {
    entries.push(toSave);
  }
  await writeEntries(entries);
  return toSave;
}

export async function loadEntriesInRange(start: string, end: string): Promise<DailyEntry[]> {
  const entries = await loadAllEntries();
  return entries.filter((e) => e.date >= start && e.date <= end);
}

export async function loadWeekEntries(today: string = getTodayDateString()): Promise<DailyEntry[]> {
  return loadEntriesInRange(getMondayOfWeek(today), getSundayOfWeek(today));
}

/** Returns the most recent entries first (historical view). */
export async function loadHistory(limit?: number): Promise<DailyEntry[]> {
  const entries = (await loadAllEntries()).reverse();
  return typeof limit === 'number' ? entries.slice(0, Math.max(0, limit)) : entries;
}

// ---------------------------------------------------------------------------
// Rest days (Monday–Sunday weeks, local dates)
// ---------------------------------------------------------------------------

function parseRestState(value: unknown): RestDayState {
  if (!isRecord(value) || !Array.isArray(value.restDates)) {
    return { restDates: [], lastRestDate: null };
  }
  const restDates = Array.from(
    new Set(value.restDates.filter((d): d is string => isValidDateString(d)))
  ).sort();
  return { restDates, lastRestDate: restDates.length ? restDates[restDates.length - 1] : null };
}

export async function loadRestState(): Promise<RestDayState> {
  return parseRestState(await readJson(STORAGE_KEYS.restDays));
}

/** Date (YYYY-MM-DD) of the rest day used in the week containing `today`, or null. */
export async function getRestDayThisWeek(
  today: string = getTodayDateString()
): Promise<string | null> {
  const state = await loadRestState();
  return state.restDates.find((d) => isDateInSameWeek(d, today)) ?? null;
}

export async function usedRestThisWeek(today: string = getTodayDateString()): Promise<boolean> {
  return (await getRestDayThisWeek(today)) !== null;
}

/** Monday when the next rest day becomes available. */
export function getNextRestAvailableDate(today: string = getTodayDateString()): string {
  return getNextWeekMonday(today);
}

/**
 * Marks `date` as this week's rest day and stores a recovering entry for it.
 * Keeps any habit scores already logged that day. Throws if the week's rest day is used.
 */
export async function markRestDay(
  date: string = getTodayDateString(),
  now: Date = new Date()
): Promise<DailyEntry> {
  if (!isValidDateString(date)) {
    throw new StorageError('Rest day date is invalid.');
  }
  const state = await loadRestState();
  const usedThisWeek = state.restDates.find((d) => isDateInSameWeek(d, date));
  if (usedThisWeek) {
    throw new RestDayUnavailableError(usedThisWeek);
  }

  const existing = await loadEntryForDate(date);
  const restEntry = createRestDayEntry(date, existing, now);

  const restDates = [...state.restDates, date].sort();
  await writeJson(STORAGE_KEYS.restDays, { restDates, lastRestDate: date });
  try {
    await saveDailyEntry(restEntry, { allowUpdate: true });
  } catch (error) {
    // Roll back rest-day marker so state stays consistent.
    await writeJson(STORAGE_KEYS.restDays, state);
    throw error;
  }
  return restEntry;
}

// ---------------------------------------------------------------------------
// Notification preferences
// ---------------------------------------------------------------------------

function parseNotificationPrefs(value: unknown): NotificationPreferences {
  const d = DEFAULT_NOTIFICATION_PREFERENCES;
  if (!isRecord(value)) return { ...d, reminderTime: { ...d.reminderTime } };

  const time = isRecord(value.reminderTime) ? value.reminderTime : {};
  const hour = typeof time.hour === 'number' && time.hour >= 0 && time.hour <= 23 ? time.hour : d.reminderTime.hour;
  const minute =
    typeof time.minute === 'number' && time.minute >= 0 && time.minute <= 59 ? time.minute : d.reminderTime.minute;
  const status = value.permissionStatus;

  return {
    enabled: typeof value.enabled === 'boolean' ? value.enabled : d.enabled,
    reminderTime: { hour: Math.trunc(hour), minute: Math.trunc(minute) },
    permissionStatus:
      status === 'granted' || status === 'denied' || status === 'undetermined' ? status : d.permissionStatus,
    scheduledReminderId: typeof value.scheduledReminderId === 'string' ? value.scheduledReminderId : null,
    lastWelcomeBackAnchorDate: isValidDateString(value.lastWelcomeBackAnchorDate)
      ? value.lastWelcomeBackAnchorDate
      : null,
    scheduledWelcomeBackId:
      typeof value.scheduledWelcomeBackId === 'string' ? value.scheduledWelcomeBackId : null,
  };
}

export async function loadNotificationPreferences(): Promise<NotificationPreferences> {
  return parseNotificationPrefs(await readJson(STORAGE_KEYS.notifications));
}

export async function saveNotificationPreferences(
  changes: Partial<NotificationPreferences>
): Promise<NotificationPreferences> {
  const current = await loadNotificationPreferences();
  const next = parseNotificationPrefs({ ...current, ...changes });
  await writeJson(STORAGE_KEYS.notifications, next);
  return next;
}

// ---------------------------------------------------------------------------
// Reset
// ---------------------------------------------------------------------------

export async function resetAllData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
  } catch {
    throw new StorageError('Could not reset app data.');
  }
}
