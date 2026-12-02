import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { DailyEntry, ReminderTime } from '../types';
import {
  addDays,
  diffCalendarDays,
  getTodayDateString,
  isValidDateString,
  parseLocalDate,
} from './dates';
import {
  loadNotificationPreferences,
  saveNotificationPreferences,
} from './storage';

export const ANDROID_CHANNEL_ID = 'routine-reminders';

export const DAILY_REMINDER_CONTENT = {
  title: 'A moment for yourself',
  body: 'How did today feel? Your routine check-in is ready whenever you are.',
  data: { type: 'daily-reminder' },
} as const;

export const WELCOME_BACK_CONTENT = {
  title: 'Good to see you again',
  body: "Whenever you're ready, there's a little space to check in.",
  data: { type: 'welcome-back' },
} as const;

export type PermissionResult = 'granted' | 'denied' | 'undetermined';

export interface ScheduleReminderResult {
  scheduled: boolean;
  permissionStatus: PermissionResult;
  id: string | null;
}

export interface ToggleReminderResult {
  enabled: boolean;
  permissionStatus: PermissionResult;
  id: string | null;
}

export type WelcomeBackSyncResult =
  | { action: 'skipped'; reason: 'disabled-or-denied' | 'no-history' | 'unsupported' }
  | { action: 'already-sent' }
  | { action: 'sent-now'; id: string | null }
  | { action: 'scheduled'; id: string | null; fireDate: Date };

function normalizeReminderTime(time: ReminderTime): ReminderTime {
  const hour = Number.isFinite(time.hour)
    ? ((Math.trunc(time.hour) % 24) + 24) % 24
    : 20;
  const minute = Number.isFinite(time.minute)
    ? Math.max(0, Math.min(59, Math.trunc(time.minute)))
    : 0;
  return { hour, minute };
}

function mapPermissionStatus(
  settings: Notifications.NotificationPermissionsStatus
): PermissionResult {
  if (
    settings.granted ||
    settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  ) {
    return 'granted';
  }
  if (settings.status === 'denied') {
    return 'denied';
  }
  return 'undetermined';
}

export function configureNotificationHandler(): void {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Ignore in environments without native notification handler support.
  }
}

export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Daily routine reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
    });
  } catch {
    // Ignore channel setup failures in unsupported environments.
  }
}

export async function getNotificationPermissionStatus(): Promise<PermissionResult> {
  if (Platform.OS === 'web') {
    return 'denied';
  }
  try {
    const settings = await Notifications.getPermissionsAsync();
    return mapPermissionStatus(settings);
  } catch {
    return 'undetermined';
  }
}

export async function requestNotificationPermissions(): Promise<PermissionResult> {
  if (Platform.OS === 'web') {
    await saveNotificationPreferences({ permissionStatus: 'denied' });
    return 'denied';
  }
  try {
    const settings = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: true,
      },
    });
    const status = mapPermissionStatus(settings);
    await saveNotificationPreferences({ permissionStatus: status });
    return status;
  } catch {
    await saveNotificationPreferences({ permissionStatus: 'denied' });
    return 'denied';
  }
}

async function cancelNotificationsByType(
  storedId: string | null,
  type: 'daily-reminder' | 'welcome-back'
): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  const idsToCancel = new Set<string>();
  if (storedId) {
    idsToCancel.add(storedId);
  }

  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const req of scheduled) {
      if (req.content?.data?.type === type) {
        idsToCancel.add(req.identifier);
      }
    }
  } catch {
    // Continue canceling storedId if listing scheduled notifications fails.
  }

  for (const id of idsToCancel) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Ignore already-canceled or missing identifiers.
    }
  }
}

export async function cancelDailyReminder(): Promise<void> {
  const prefs = await loadNotificationPreferences();
  await cancelNotificationsByType(prefs.scheduledReminderId, 'daily-reminder');
  await saveNotificationPreferences({ scheduledReminderId: null });
}

export async function cancelWelcomeBackNotification(): Promise<void> {
  const prefs = await loadNotificationPreferences();
  await cancelNotificationsByType(prefs.scheduledWelcomeBackId, 'welcome-back');
  await saveNotificationPreferences({ scheduledWelcomeBackId: null });
}

export async function cancelAllAppNotifications(): Promise<void> {
  await cancelDailyReminder();
  await cancelWelcomeBackNotification();
}

/**
 * Schedules a single daily local reminder at `reminderTime` (or stored preference).
 * Cancels any previously scheduled daily reminders before scheduling.
 */
export async function scheduleDailyReminder(
  reminderTime?: ReminderTime
): Promise<ScheduleReminderResult> {
  const prefs = await loadNotificationPreferences();
  const normalizedTime = normalizeReminderTime(reminderTime ?? prefs.reminderTime);

  if (Platform.OS === 'web') {
    await saveNotificationPreferences({
      reminderTime: normalizedTime,
      permissionStatus: 'denied',
      enabled: false,
      scheduledReminderId: null,
    });
    return { scheduled: false, permissionStatus: 'denied', id: null };
  }

  const permissionStatus = await getNotificationPermissionStatus();
  if (permissionStatus !== 'granted') {
    await cancelDailyReminder();
    await saveNotificationPreferences({
      reminderTime: normalizedTime,
      permissionStatus,
      enabled: false,
      scheduledReminderId: null,
    });
    return { scheduled: false, permissionStatus, id: null };
  }

  await ensureAndroidChannel();
  await cancelDailyReminder();

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: DAILY_REMINDER_CONTENT.title,
        body: DAILY_REMINDER_CONTENT.body,
        data: { ...DAILY_REMINDER_CONTENT.data },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: normalizedTime.hour,
        minute: normalizedTime.minute,
        ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
      },
    });

    await saveNotificationPreferences({
      enabled: true,
      reminderTime: normalizedTime,
      permissionStatus: 'granted',
      scheduledReminderId: id,
    });

    return { scheduled: true, permissionStatus: 'granted', id };
  } catch {
    await saveNotificationPreferences({
      reminderTime: normalizedTime,
      scheduledReminderId: null,
    });
    return { scheduled: false, permissionStatus, id: null };
  }
}

/**
 * Enables or disables daily reminders and persists the resulting preference state.
 */
export async function setDailyReminderEnabled(
  enabled: boolean,
  reminderTime?: ReminderTime
): Promise<ToggleReminderResult> {
  const prefs = await loadNotificationPreferences();
  const normalizedTime = normalizeReminderTime(reminderTime ?? prefs.reminderTime);

  if (!enabled) {
    await cancelAllAppNotifications();
    await saveNotificationPreferences({
      enabled: false,
      reminderTime: normalizedTime,
      scheduledReminderId: null,
      scheduledWelcomeBackId: null,
    });
    return {
      enabled: false,
      permissionStatus: prefs.permissionStatus,
      id: null,
    };
  }

  let permissionStatus = await getNotificationPermissionStatus();
  if (permissionStatus !== 'granted') {
    permissionStatus = await requestNotificationPermissions();
  }

  if (permissionStatus !== 'granted') {
    await cancelAllAppNotifications();
    await saveNotificationPreferences({
      enabled: false,
      reminderTime: normalizedTime,
      permissionStatus,
      scheduledReminderId: null,
      scheduledWelcomeBackId: null,
    });
    return {
      enabled: false,
      permissionStatus,
      id: null,
    };
  }

  const result = await scheduleDailyReminder(normalizedTime);
  return {
    enabled: result.scheduled,
    permissionStatus: result.permissionStatus,
    id: result.id,
  };
}

/**
 * Computes consecutive missed calendar days before `today` since the user's most recent entry.
 * - Logged today -> 0 missed days
 * - Logged yesterday -> 0 missed days
 * - Last logged 2 days ago -> 1 missed day
 * - Last logged 3 days ago -> 2 missed days
 */
export function countConsecutiveMissedDays(
  entries: DailyEntry[],
  today: string = getTodayDateString()
): { missedDays: number; lastEntryDate: string | null } {
  if (!isValidDateString(today)) {
    throw new Error(`Invalid date passed to countConsecutiveMissedDays: "${today}"`);
  }

  let lastEntryDate: string | null = null;
  for (const entry of entries) {
    if (isValidDateString(entry.date) && entry.date <= today) {
      if (lastEntryDate === null || entry.date > lastEntryDate) {
        lastEntryDate = entry.date;
      }
    }
  }

  if (lastEntryDate === null) {
    return { missedDays: 0, lastEntryDate: null };
  }

  const gap = diffCalendarDays(lastEntryDate, today);
  const missedDays = Math.max(0, gap - 1);
  return { missedDays, lastEntryDate };
}

/**
 * Reconciles the gentle welcome-back notification on app activation or after a check-in:
 * - Never sends if reminders are disabled or permission is not granted.
 * - Sends at most once per gap when >= 2 calendar days were missed.
 * - Cancels outdated schedules and schedules a single future 3-day trigger when active.
 */
export async function syncWelcomeBackNotification(
  entries: DailyEntry[],
  today: string = getTodayDateString(),
  now: Date = new Date()
): Promise<WelcomeBackSyncResult> {
  if (Platform.OS === 'web') {
    return { action: 'skipped', reason: 'unsupported' };
  }

  const prefs = await loadNotificationPreferences();
  const permissionStatus = await getNotificationPermissionStatus();

  if (!prefs.enabled || permissionStatus !== 'granted') {
    await cancelWelcomeBackNotification();
    return { action: 'skipped', reason: 'disabled-or-denied' };
  }

  const { missedDays, lastEntryDate } = countConsecutiveMissedDays(entries, today);
  if (!lastEntryDate) {
    await cancelWelcomeBackNotification();
    return { action: 'skipped', reason: 'no-history' };
  }

  if (missedDays >= 2) {
    await cancelWelcomeBackNotification();
    if (prefs.lastWelcomeBackAnchorDate === lastEntryDate) {
      return { action: 'already-sent' };
    }

    await ensureAndroidChannel();
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: WELCOME_BACK_CONTENT.title,
          body: WELCOME_BACK_CONTENT.body,
          data: { ...WELCOME_BACK_CONTENT.data },
        },
        trigger: Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : null,
      });

      await saveNotificationPreferences({
        lastWelcomeBackAnchorDate: lastEntryDate,
        scheduledWelcomeBackId: null,
      });
      return { action: 'sent-now', id };
    } catch {
      return { action: 'sent-now', id: null };
    }
  }

  await cancelWelcomeBackNotification();

  const targetDateStr = addDays(lastEntryDate, 3);
  const parsedTarget = parseLocalDate(targetDateStr);
  if (!parsedTarget) {
    return { action: 'skipped', reason: 'no-history' };
  }

  const fireDate = new Date(
    parsedTarget.getFullYear(),
    parsedTarget.getMonth(),
    parsedTarget.getDate(),
    prefs.reminderTime.hour,
    prefs.reminderTime.minute,
    0,
    0
  );

  if (fireDate.getTime() <= now.getTime()) {
    return { action: 'skipped', reason: 'no-history' };
  }

  await ensureAndroidChannel();
  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: WELCOME_BACK_CONTENT.title,
        body: WELCOME_BACK_CONTENT.body,
        data: { ...WELCOME_BACK_CONTENT.data },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireDate,
        ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
      },
    });

    await saveNotificationPreferences({
      scheduledWelcomeBackId: id,
    });

    return { action: 'scheduled', id, fireDate };
  } catch {
    return { action: 'scheduled', id: null, fireDate };
  }
}
