import { memoryStore, failures, resetMockStorage } from '../__mocks__/asyncStorageMock';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('../__mocks__/asyncStorageMock')
);

import {
  DuplicateEntryError,
  RestDayUnavailableError,
  STORAGE_KEYS,
  StorageError,
  getNextRestAvailableDate,
  getRestDayThisWeek,
  loadAllEntries,
  loadEntryForDate,
  loadHistory,
  loadNotificationPreferences,
  loadProfile,
  loadWeekEntries,
  markRestDay,
  resetAllData,
  resetProfile,
  saveDailyEntry,
  saveNotificationPreferences,
  saveProfile,
  updateProfile,
  usedRestThisWeek,
  isOnboardingComplete,
} from '../src/lib/storage';
import { createDailyEntryFromInput } from '../src/lib/scoring';
import { UserProfile } from '../src/types';

const goodInput = { sleepHours: 7, moveMinutes: 30, studyMinutes: 60, waterGlasses: 8 };
const entryFor = (date: string) => createDailyEntryFromInput(date, goodInput);

const profile: UserProfile = {
  name: 'Sam',
  goal: 'routine',
  ageRange: '16-17',
  onboardingCompleted: true,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

beforeEach(() => resetMockStorage());

describe('profile', () => {
  it('returns null on empty storage', async () => {
    expect(await loadProfile()).toBeNull();
    expect(await isOnboardingComplete()).toBe(false);
  });

  it('saves and loads a profile', async () => {
    await saveProfile(profile);
    expect(await loadProfile()).toEqual(profile);
    expect(await isOnboardingComplete()).toBe(true);
  });

  it('updates a profile and bumps updatedAt', async () => {
    await saveProfile(profile);
    const updated = await updateProfile({ name: 'Alex' }, new Date('2026-12-02T09:00:00.000Z'));
    expect(updated.name).toBe('Alex');
    expect(updated.createdAt).toBe(profile.createdAt);
    expect(updated.updatedAt).toBe('2026-12-02T09:00:00.000Z');
    expect((await loadProfile())?.name).toBe('Alex');
  });

  it('throws when updating a missing profile', async () => {
    await expect(updateProfile({ name: 'X' })).rejects.toBeInstanceOf(StorageError);
  });

  it('resets the profile', async () => {
    await saveProfile(profile);
    await resetProfile();
    expect(await loadProfile()).toBeNull();
  });

  it('treats corrupted JSON and invalid shapes as missing', async () => {
    memoryStore.set(STORAGE_KEYS.profile, '{not json');
    expect(await loadProfile()).toBeNull();
    memoryStore.set(STORAGE_KEYS.profile, JSON.stringify({ name: 5 }));
    expect(await loadProfile()).toBeNull();
  });

  it('treats read failures as missing data', async () => {
    failures.getItem = true;
    expect(await loadProfile()).toBeNull();
  });

  it('surfaces write failures as StorageError', async () => {
    failures.setItem = true;
    await expect(saveProfile(profile)).rejects.toBeInstanceOf(StorageError);
  });
});

describe('daily entries', () => {
  it('saves and loads an entry for a date', async () => {
    await saveDailyEntry(entryFor('2026-12-01'));
    const loaded = await loadEntryForDate('2026-12-01');
    expect(loaded?.totalScore).toBe(8);
    expect(await loadEntryForDate('2026-12-02')).toBeNull();
  });

  it('prevents duplicate check-ins for the same date', async () => {
    await saveDailyEntry(entryFor('2026-12-01'));
    await expect(saveDailyEntry(entryFor('2026-12-01'))).rejects.toBeInstanceOf(
      DuplicateEntryError
    );
    expect(await loadAllEntries()).toHaveLength(1);
  });

  it('allows an explicit update of the same date', async () => {
    await saveDailyEntry(entryFor('2026-12-01'));
    const lower = createDailyEntryFromInput('2026-12-01', {
      sleepHours: 6,
      moveMinutes: 0,
      studyMinutes: 0,
      waterGlasses: 0,
    });
    await saveDailyEntry(lower, { allowUpdate: true });
    const all = await loadAllEntries();
    expect(all).toHaveLength(1);
    expect(all[0].totalScore).toBe(1);
  });

  it('rejects invalid entries', async () => {
    const bad = { ...entryFor('2026-12-01'), totalScore: 99 };
    await expect(saveDailyEntry(bad)).rejects.toBeInstanceOf(StorageError);
  });

  it('skips corrupted rows and returns entries sorted by date', async () => {
    memoryStore.set(
      STORAGE_KEYS.entries,
      JSON.stringify([entryFor('2026-12-03'), { junk: true }, entryFor('2026-12-01')])
    );
    const all = await loadAllEntries();
    expect(all.map((e) => e.date)).toEqual(['2026-12-01', '2026-12-03']);
  });

  it('returns [] for corrupted or non-array entry storage', async () => {
    memoryStore.set(STORAGE_KEYS.entries, 'garbage');
    expect(await loadAllEntries()).toEqual([]);
    memoryStore.set(STORAGE_KEYS.entries, JSON.stringify({ a: 1 }));
    expect(await loadAllEntries()).toEqual([]);
  });

  it('loads only the current Monday–Sunday week', async () => {
    // Week of Mon 2026-11-30 .. Sun 2026-12-06
    for (const d of ['2026-11-29', '2026-11-30', '2026-12-03', '2026-12-06', '2026-12-07']) {
      await saveDailyEntry(entryFor(d));
    }
    const week = await loadWeekEntries('2026-12-03');
    expect(week.map((e) => e.date)).toEqual(['2026-11-30', '2026-12-03', '2026-12-06']);
  });

  it('loads history newest first with an optional limit', async () => {
    for (const d of ['2026-11-28', '2026-11-29', '2026-11-30']) {
      await saveDailyEntry(entryFor(d));
    }
    expect((await loadHistory(2)).map((e) => e.date)).toEqual(['2026-11-30', '2026-11-29']);
  });
});

describe('rest days', () => {
  it('is available on empty storage', async () => {
    expect(await usedRestThisWeek('2026-12-02')).toBe(false);
    expect(await getRestDayThisWeek('2026-12-02')).toBeNull();
  });

  it('marks a rest day and stores a recovering entry', async () => {
    const entry = await markRestDay('2026-12-02', new Date('2026-12-02T12:00:00Z'));
    expect(entry.state).toBe('recovering');
    expect(entry.isRestDay).toBe(true);
    expect(await usedRestThisWeek('2026-12-02')).toBe(true);
    expect((await loadEntryForDate('2026-12-02'))?.isRestDay).toBe(true);
  });

  it('keeps habit scores already logged that day', async () => {
    await saveDailyEntry(entryFor('2026-12-02'));
    const rest = await markRestDay('2026-12-02');
    expect(rest.totalScore).toBe(8);
    expect(rest.state).toBe('recovering');
  });

  it('prevents a second rest day in the same week', async () => {
    await markRestDay('2026-11-30'); // Monday
    await expect(markRestDay('2026-12-06')).rejects.toBeInstanceOf(RestDayUnavailableError);
  });

  it('counts Monday and Sunday as the same week', async () => {
    await markRestDay('2026-11-30'); // Monday
    expect(await usedRestThisWeek('2026-12-06')).toBe(true); // Sunday
  });

  it('resets availability on the next Monday', async () => {
    await markRestDay('2026-12-06'); // Sunday
    expect(await usedRestThisWeek('2026-12-07')).toBe(false); // next Monday
    await expect(markRestDay('2026-12-07')).resolves.toBeDefined();
  });

  it('handles a week spanning a month transition', async () => {
    // Mon 2026-11-30 .. Sun 2026-12-06
    await markRestDay('2026-11-30');
    expect(await usedRestThisWeek('2026-12-04')).toBe(true);
  });

  it('handles a week spanning a year transition', async () => {
    // Mon 2026-12-28 .. Sun 2027-01-03
    await markRestDay('2026-12-29');
    expect(await usedRestThisWeek('2027-01-03')).toBe(true);
    expect(await usedRestThisWeek('2027-01-04')).toBe(false);
  });

  it('reports the next available rest day as next Monday', () => {
    expect(getNextRestAvailableDate('2026-12-02')).toBe('2026-12-07');
    expect(getNextRestAvailableDate('2026-12-29')).toBe('2027-01-04');
  });

  it('keeps the rest flag when a regular check-in later updates that day', async () => {
    await markRestDay('2026-12-02');
    await saveDailyEntry(entryFor('2026-12-02'), { allowUpdate: true });
    const loaded = await loadEntryForDate('2026-12-02');
    expect(loaded?.isRestDay).toBe(true);
    expect(loaded?.state).toBe('recovering');
  });

  it('ignores corrupted rest-day storage', async () => {
    memoryStore.set(STORAGE_KEYS.restDays, '[[[');
    expect(await usedRestThisWeek('2026-12-02')).toBe(false);
  });
});

describe('notification preferences and reset', () => {
  it('defaults to 8:00 PM enabled', async () => {
    const prefs = await loadNotificationPreferences();
    expect(prefs.enabled).toBe(true);
    expect(prefs.reminderTime).toEqual({ hour: 20, minute: 0 });
  });

  it('persists changes and sanitizes invalid values', async () => {
    await saveNotificationPreferences({ reminderTime: { hour: 7, minute: 30 }, enabled: false });
    expect(await loadNotificationPreferences()).toMatchObject({
      enabled: false,
      reminderTime: { hour: 7, minute: 30 },
    });
    memoryStore.set(
      STORAGE_KEYS.notifications,
      JSON.stringify({ reminderTime: { hour: 99, minute: -1 } })
    );
    expect((await loadNotificationPreferences()).reminderTime).toEqual({ hour: 20, minute: 0 });
  });

  it('resetAllData clears every key', async () => {
    await saveProfile(profile);
    await saveDailyEntry(entryFor('2026-12-01'));
    await markRestDay('2026-12-02');
    await resetAllData();
    expect(memoryStore.size).toBe(0);
  });
});
