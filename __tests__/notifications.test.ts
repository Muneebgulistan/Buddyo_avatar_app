import { resetMockStorage } from '../__mocks__/asyncStorageMock';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('../__mocks__/asyncStorageMock')
);

type MockScheduledRecord = {
  identifier: string;
  content: { title?: string; body?: string; data?: Record<string, unknown> };
  trigger: unknown;
};

let scheduledNotifications: MockScheduledRecord[] = [];
let nextIdCounter = 1;
let mockPermission: { status: 'granted' | 'denied' | 'undetermined'; granted: boolean } = {
  status: 'granted',
  granted: true,
};
let mockRequestResult: { status: 'granted' | 'denied' | 'undetermined'; granted: boolean } = {
  status: 'granted',
  granted: true,
};

const mockNotificationsModule = {
  AndroidImportance: { DEFAULT: 5 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: {
    DAILY: 'daily',
    DATE: 'date',
  },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => ({})),
  getPermissionsAsync: jest.fn(async () => mockPermission),
  requestPermissionsAsync: jest.fn(async () => mockRequestResult),
  getAllScheduledNotificationsAsync: jest.fn(async () => [...scheduledNotifications]),
  scheduleNotificationAsync: jest.fn(async (request: { content: MockScheduledRecord['content']; trigger: unknown }) => {
    const id = `notif-${nextIdCounter++}`;
    scheduledNotifications.push({
      identifier: id,
      content: request.content,
      trigger: request.trigger,
    });
    return id;
  }),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    scheduledNotifications = scheduledNotifications.filter((n) => n.identifier !== id);
  }),
};

jest.mock('expo-notifications', () => mockNotificationsModule);

const mockPlatform = { OS: 'android' as 'android' | 'ios' | 'web' };
jest.mock('react-native', () => ({
  Platform: mockPlatform,
}));

import {
  ANDROID_CHANNEL_ID,
  DAILY_REMINDER_CONTENT,
  WELCOME_BACK_CONTENT,
  cancelAllAppNotifications,
  configureNotificationHandler,
  countConsecutiveMissedDays,
  scheduleDailyReminder,
  setDailyReminderEnabled,
  syncWelcomeBackNotification,
} from '../src/lib/notifications';
import { createDailyEntryFromInput } from '../src/lib/scoring';
import { loadNotificationPreferences, saveNotificationPreferences } from '../src/lib/storage';
import { DailyEntry } from '../src/types';

function entryOn(date: string): DailyEntry {
  return createDailyEntryFromInput(date, {
    sleepHours: 7,
    moveMinutes: 30,
    studyMinutes: 60,
    waterGlasses: 8,
  });
}

beforeEach(() => {
  resetMockStorage();
  scheduledNotifications = [];
  nextIdCounter = 1;
  mockPlatform.OS = 'android';
  mockPermission = { status: 'granted', granted: true };
  mockRequestResult = { status: 'granted', granted: true };
  jest.clearAllMocks();
});

describe('configureNotificationHandler and daily reminder scheduling', () => {
  it('configures foreground notification behavior on mobile', () => {
    configureNotificationHandler();
    expect(mockNotificationsModule.setNotificationHandler).toHaveBeenCalledTimes(1);
  });

  it('schedules a daily reminder with Android channel and cancels duplicates on reschedule', async () => {
    const first = await scheduleDailyReminder({ hour: 20, minute: 0 });
    expect(first).toEqual({ scheduled: true, permissionStatus: 'granted', id: 'notif-1' });
    expect(mockNotificationsModule.setNotificationChannelAsync).toHaveBeenCalledWith(
      ANDROID_CHANNEL_ID,
      expect.objectContaining({ name: 'Daily routine reminders' })
    );
    expect(scheduledNotifications).toHaveLength(1);
    expect(scheduledNotifications[0]).toMatchObject({
      content: DAILY_REMINDER_CONTENT,
      trigger: {
        type: 'daily',
        hour: 20,
        minute: 0,
        channelId: ANDROID_CHANNEL_ID,
      },
    });

    // Reschedule at 7:30 AM: previous reminder must be cancelled so only 1 remains
    const second = await scheduleDailyReminder({ hour: 7, minute: 30 });
    expect(second.id).toBe('notif-2');
    expect(scheduledNotifications).toHaveLength(1);
    expect(scheduledNotifications[0].identifier).toBe('notif-2');
    expect(scheduledNotifications[0].trigger).toMatchObject({ hour: 7, minute: 30 });
  });

  it('omits Android channelId on iOS triggers', async () => {
    mockPlatform.OS = 'ios';
    const result = await scheduleDailyReminder({ hour: 19, minute: 15 });
    expect(result.scheduled).toBe(true);
    expect(mockNotificationsModule.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(scheduledNotifications[0].trigger).toEqual({
      type: 'daily',
      hour: 19,
      minute: 15,
    });
  });

  it('handles denied notification permissions gracefully', async () => {
    mockPermission = { status: 'undetermined', granted: false };
    mockRequestResult = { status: 'denied', granted: false };

    const res = await setDailyReminderEnabled(true, { hour: 20, minute: 0 });
    expect(res).toEqual({ enabled: false, permissionStatus: 'denied', id: null });
    expect(scheduledNotifications).toHaveLength(0);
    expect(await loadNotificationPreferences()).toMatchObject({
      enabled: false,
      permissionStatus: 'denied',
      scheduledReminderId: null,
    });
  });

  it('cancels all scheduled notifications when reminders are disabled', async () => {
    await scheduleDailyReminder({ hour: 20, minute: 0 });
    await syncWelcomeBackNotification([entryOn('2026-12-01')], '2026-12-01', new Date(2026, 11, 1, 10, 0));
    expect(scheduledNotifications).toHaveLength(2);

    await setDailyReminderEnabled(false);
    expect(scheduledNotifications).toHaveLength(0);
    expect(await loadNotificationPreferences()).toMatchObject({
      enabled: false,
      scheduledReminderId: null,
      scheduledWelcomeBackId: null,
    });

    await cancelAllAppNotifications();
    expect(scheduledNotifications).toHaveLength(0);
  });
});

describe('countConsecutiveMissedDays', () => {
  it('calculates missed days across normal, month, year, and leap-day boundaries', () => {
    expect(countConsecutiveMissedDays([], '2026-12-02')).toEqual({
      missedDays: 0,
      lastEntryDate: null,
    });

    // Logged today or yesterday => 0 missed days
    expect(countConsecutiveMissedDays([entryOn('2026-12-02')], '2026-12-02')).toEqual({
      missedDays: 0,
      lastEntryDate: '2026-12-02',
    });
    expect(countConsecutiveMissedDays([entryOn('2026-12-01')], '2026-12-02')).toEqual({
      missedDays: 0,
      lastEntryDate: '2026-12-01',
    });

    // Last entry Nov 30, today Dec 2 => missed Dec 1 (1 day)
    expect(countConsecutiveMissedDays([entryOn('2026-11-30')], '2026-12-02')).toEqual({
      missedDays: 1,
      lastEntryDate: '2026-11-30',
    });

    // Last entry Dec 29 2026, today Jan 1 2027 => missed Dec 30 & Dec 31 (2 days)
    expect(countConsecutiveMissedDays([entryOn('2026-12-29')], '2027-01-01')).toEqual({
      missedDays: 2,
      lastEntryDate: '2026-12-29',
    });

    // Leap year: last entry Feb 28 2028, today Mar 2 2028 => missed Feb 29 & Mar 1 (2 days)
    expect(countConsecutiveMissedDays([entryOn('2028-02-28')], '2028-03-02')).toEqual({
      missedDays: 2,
      lastEntryDate: '2028-02-28',
    });
  });
});

describe('syncWelcomeBackNotification', () => {
  it('triggers once after 2 missed days and never repeats for the same absence', async () => {
    await saveNotificationPreferences({ enabled: true, reminderTime: { hour: 20, minute: 0 } });
    const entries = [entryOn('2026-11-29')];

    const first = await syncWelcomeBackNotification(entries, '2026-12-02', new Date(2026, 11, 2, 10, 0));
    expect(first).toEqual({ action: 'sent-now', id: 'notif-1' });
    expect(scheduledNotifications[0].content).toEqual(WELCOME_BACK_CONTENT);
    expect(await loadNotificationPreferences()).toMatchObject({
      lastWelcomeBackAnchorDate: '2026-11-29',
      scheduledWelcomeBackId: null,
    });

    // Reopening the app later that day or next day must NOT resend for the same gap
    const second = await syncWelcomeBackNotification(entries, '2026-12-03', new Date(2026, 11, 3, 10, 0));
    expect(second).toEqual({ action: 'already-sent' });
    expect(mockNotificationsModule.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });

  it('schedules a future trigger for 3 days after last check-in and cancels outdated ones when user returns', async () => {
    await saveNotificationPreferences({ enabled: true, reminderTime: { hour: 20, minute: 0 } });
    const dec1 = await syncWelcomeBackNotification(
      [entryOn('2026-12-01')],
      '2026-12-01',
      new Date(2026, 11, 1, 18, 0)
    );
    expect(dec1.action).toBe('scheduled');
    expect(scheduledNotifications).toHaveLength(1);
    expect(scheduledNotifications[0].trigger).toMatchObject({ type: 'date' });

    // User logs on Dec 2 -> previous scheduled notification cancelled, new one scheduled for Dec 5
    const dec2 = await syncWelcomeBackNotification(
      [entryOn('2026-12-01'), entryOn('2026-12-02')],
      '2026-12-02',
      new Date(2026, 11, 2, 18, 0)
    );
    expect(dec2.action).toBe('scheduled');
    expect(scheduledNotifications).toHaveLength(1);
    expect(scheduledNotifications[0].identifier).toBe('notif-2');
    if (dec2.action === 'scheduled') {
      expect(dec2.fireDate.getDate()).toBe(5);
      expect(dec2.fireDate.getHours()).toBe(20);
    }
  });

  it('skips and clears pending welcome-back notifications when reminders are disabled or denied', async () => {
    await saveNotificationPreferences({ enabled: true, reminderTime: { hour: 20, minute: 0 } });
    await syncWelcomeBackNotification([entryOn('2026-12-01')], '2026-12-01', new Date(2026, 11, 1, 10, 0));
    expect(scheduledNotifications).toHaveLength(1);

    await saveNotificationPreferences({ enabled: false });
    const res = await syncWelcomeBackNotification([entryOn('2026-11-29')], '2026-12-02');
    expect(res).toEqual({ action: 'skipped', reason: 'disabled-or-denied' });
    expect(scheduledNotifications).toHaveLength(0);

    await saveNotificationPreferences({ enabled: true });
    mockPermission = { status: 'denied', granted: false };
    const deniedRes = await syncWelcomeBackNotification([entryOn('2026-11-29')], '2026-12-02');
    expect(deniedRes).toEqual({ action: 'skipped', reason: 'disabled-or-denied' });
  });
});
