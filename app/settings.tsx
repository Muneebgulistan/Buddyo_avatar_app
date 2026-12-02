import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { SectionHeader } from '../components/SectionHeader';
import { theme } from '../src/constants/theme';
import { formatReminderTime } from '../src/lib/dates';
import {
  PermissionResult,
  cancelAllAppNotifications,
  getNotificationPermissionStatus,
  scheduleDailyReminder,
  setDailyReminderEnabled,
} from '../src/lib/notifications';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  loadNotificationPreferences,
  resetAllData,
  saveNotificationPreferences,
} from '../src/lib/storage';
import { STREAK_POLICY_DESCRIPTION } from '../src/logic/weekly';
import { NotificationPreferences, ReminderTime } from '../src/types';

const TIME_PRESETS: ReadonlyArray<{ label: string; time: ReminderTime }> = [
  { label: '8:00 AM', time: { hour: 8, minute: 0 } },
  { label: '12:00 PM', time: { hour: 12, minute: 0 } },
  { label: '8:00 PM', time: { hour: 20, minute: 0 } },
  { label: '9:30 PM', time: { hour: 21, minute: 30 } },
];

function shiftTime(time: ReminderTime, deltaMinutes: number): ReminderTime {
  const total = ((time.hour * 60 + time.minute + deltaMinutes) % 1440 + 1440) % 1440;
  return {
    hour: Math.floor(total / 60),
    minute: total % 60,
  };
}

function formatPermissionLabel(status: PermissionResult): string {
  if (status === 'granted') {
    return 'Granted';
  }
  if (status === 'denied') {
    return 'Denied';
  }
  return 'Not requested';
}

export default function SettingsScreen() {
  const router = useRouter();
  const busyRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmingWebReset, setConfirmingWebReset] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFERENCES
  );
  const [permissionStatus, setPermissionStatus] =
    useState<PermissionResult>('undetermined');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSettings = useCallback(async (isActive: () => boolean) => {
    try {
      const [loadedPrefs, osPermission] = await Promise.all([
        loadNotificationPreferences(),
        getNotificationPermissionStatus(),
      ]);
      if (!isActive()) {
        return;
      }
      setPrefs(loadedPrefs);
      setPermissionStatus(
        Platform.OS === 'web' ? loadedPrefs.permissionStatus : osPermission
      );
      setErrorMessage(null);
    } catch {
      if (isActive()) {
        setErrorMessage('Could not load settings right now.');
      }
    } finally {
      if (isActive()) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadSettings(() => active);
      return () => {
        active = false;
      };
    }, [loadSettings])
  );

  const handleToggleReminder = async (nextEnabled: boolean) => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setUpdating(true);
    setErrorMessage(null);
    setStatusNote(null);

    try {
      const result = await setDailyReminderEnabled(
        nextEnabled,
        prefs.reminderTime
      );
      const updated = await loadNotificationPreferences();
      setPrefs(updated);
      setPermissionStatus(result.permissionStatus);

      if (nextEnabled && !result.enabled) {
        setStatusNote(
          Platform.OS === 'web'
            ? 'Local scheduled reminders require the mobile app on iOS or Android.'
            : 'Notification permission was denied. You can enable it in device settings.'
        );
      } else if (nextEnabled) {
        setStatusNote(
          `Daily reminder set for ${formatReminderTime(updated.reminderTime.hour, updated.reminderTime.minute)}.`
        );
      } else {
        setStatusNote('Daily reminders turned off.');
      }
    } catch {
      setErrorMessage('Could not update reminder setting.');
    } finally {
      busyRef.current = false;
      setUpdating(false);
    }
  };

  const handleChangeTime = async (nextTime: ReminderTime) => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setUpdating(true);
    setErrorMessage(null);
    setStatusNote(null);

    try {
      if (prefs.enabled) {
        const res = await scheduleDailyReminder(nextTime);
        const updated = await loadNotificationPreferences();
        setPrefs(updated);
        setPermissionStatus(res.permissionStatus);
        if (res.scheduled) {
          setStatusNote(
            `Daily reminder updated to ${formatReminderTime(nextTime.hour, nextTime.minute)}.`
          );
        } else {
          setStatusNote(
            Platform.OS === 'web'
              ? 'Reminder time saved. Mobile scheduling runs on iOS and Android.'
              : 'Reminder time saved. Grant notification permission to schedule alerts.'
          );
        }
      } else {
        const updated = await saveNotificationPreferences({
          reminderTime: nextTime,
        });
        setPrefs(updated);
        setStatusNote(
          `Reminder time saved (${formatReminderTime(nextTime.hour, nextTime.minute)}). Turn reminders on whenever you want.`
        );
      }
    } catch {
      setErrorMessage('Could not update reminder time.');
    } finally {
      busyRef.current = false;
      setUpdating(false);
    }
  };

  const performReset = async () => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setResetting(true);
    setErrorMessage(null);

    try {
      await cancelAllAppNotifications().catch(() => null);
      await resetAllData();
      router.replace('/onboarding');
    } catch {
      setErrorMessage('Could not reset app data. Please try again.');
      busyRef.current = false;
      setResetting(false);
    }
  };

  const handleRequestReset = () => {
    if (Platform.OS === 'web') {
      setConfirmingWebReset(true);
      return;
    }

    Alert.alert(
      'Reset app data?',
      'This removes your profile, daily check-ins, rest days, and reminder preferences from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset data',
          style: 'destructive',
          onPress: () => {
            void performReset();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading settings...</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer contentStyle={styles.content}>
      <View style={styles.topRow}>
        <PrimaryButton
          title="Back"
          variant="secondary"
          compact
          onPress={() => router.back()}
        />
        <Text style={styles.screenTitle}>Settings</Text>
      </View>

      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {/* Daily reminder settings */}
      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={styles.switchTextCol}>
            <Text style={styles.cardTitle}>Daily check-in reminder</Text>
            <Text style={styles.caption}>
              One gentle reminder each day, plus a single welcome-back note
              after two missed days.
            </Text>
          </View>
          <Switch
            value={prefs.enabled}
            onValueChange={handleToggleReminder}
            disabled={updating || resetting}
            trackColor={{
              false: theme.colors.borderStrong,
              true: theme.colors.primary,
            }}
            thumbColor={theme.colors.surface}
            accessibilityLabel="Daily check-in reminder"
          />
        </View>

        <View style={styles.permissionRow}>
          <Text style={styles.permissionLabel}>Notification permission</Text>
          <View
            style={[
              styles.statusBadge,
              permissionStatus === 'granted'
                ? styles.statusGranted
                : permissionStatus === 'denied'
                  ? styles.statusDenied
                  : styles.statusNeutral,
            ]}
          >
            <Text
              style={[
                styles.statusBadgeText,
                permissionStatus === 'granted'
                  ? styles.statusGrantedText
                  : permissionStatus === 'denied'
                    ? styles.statusDeniedText
                    : styles.statusNeutralText,
              ]}
            >
              {formatPermissionLabel(permissionStatus)}
            </Text>
          </View>
        </View>

        <View style={styles.timeSection}>
          <Text style={styles.sectionLabel}>Reminder time</Text>
          <View style={styles.timeStepperRow}>
            <Pressable
              onPress={() =>
                handleChangeTime(shiftTime(prefs.reminderTime, -15))
              }
              disabled={updating}
              accessibilityRole="button"
              accessibilityLabel="Earlier by 15 minutes"
              style={({ pressed }) => [
                styles.stepButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.stepButtonText}>-15m</Text>
            </Pressable>

            <View style={styles.timeDisplay}>
              <Text style={styles.timeValue}>
                {formatReminderTime(
                  prefs.reminderTime.hour,
                  prefs.reminderTime.minute
                )}
              </Text>
            </View>

            <Pressable
              onPress={() =>
                handleChangeTime(shiftTime(prefs.reminderTime, 15))
              }
              disabled={updating}
              accessibilityRole="button"
              accessibilityLabel="Later by 15 minutes"
              style={({ pressed }) => [
                styles.stepButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.stepButtonText}>+15m</Text>
            </Pressable>
          </View>

          <View style={styles.presetRow}>
            {TIME_PRESETS.map((preset) => {
              const active =
                preset.time.hour === prefs.reminderTime.hour &&
                preset.time.minute === prefs.reminderTime.minute;
              return (
                <Pressable
                  key={preset.label}
                  onPress={() => handleChangeTime(preset.time)}
                  disabled={updating}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.presetPill,
                    active && styles.presetPillSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      active && styles.presetTextSelected,
                    ]}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {statusNote ? <Text style={styles.statusNote}>{statusNote}</Text> : null}
      </View>

      {/* Rest day explanation */}
      <View style={styles.card}>
        <SectionHeader title="How rest days work" />
        <Text style={styles.bodyText}>{STREAK_POLICY_DESCRIPTION}</Text>
      </View>

      {/* App information */}
      <View style={styles.card}>
        <SectionHeader title="About Routine Avatar" />
        <Text style={styles.bodyText}>
          Version 1.0.0 · Stored locally on your device. Routine Avatar focuses
          on sleep, movement, focus, and water without calories, weight, or body
          measurements.
        </Text>
      </View>

      {/* Reset app data */}
      <View style={styles.card}>
        <SectionHeader
          title="Reset data"
          subtitle="Clears your profile, entries, rest days, and reminders"
        />

        {confirmingWebReset ? (
          <View style={styles.confirmBox}>
            <Text style={styles.confirmText}>
              Are you sure? This deletes all saved routine data on this device.
            </Text>
            <View style={styles.confirmRow}>
              <PrimaryButton
                title="Cancel"
                variant="secondary"
                compact
                style={styles.confirmBtn}
                disabled={resetting}
                onPress={() => setConfirmingWebReset(false)}
              />
              <PrimaryButton
                title="Confirm reset"
                variant="danger"
                compact
                style={styles.confirmBtn}
                loading={resetting}
                onPress={() => void performReset()}
              />
            </View>
          </View>
        ) : (
          <PrimaryButton
            title="Reset app data"
            variant="danger"
            loading={resetting}
            disabled={updating || resetting}
            onPress={handleRequestReset}
          />
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: theme.spacing.lg,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
  },
  loadingText: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  screenTitle: {
    ...theme.typography.title,
    color: theme.colors.text,
  },
  errorBanner: {
    backgroundColor: theme.colors.dangerSoft,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.danger,
    padding: theme.spacing.md,
  },
  errorText: {
    ...theme.typography.caption,
    color: theme.colors.danger,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    ...theme.shadows.card,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  switchTextCol: {
    flex: 1,
  },
  cardTitle: {
    ...theme.typography.heading,
    color: theme.colors.text,
  },
  caption: {
    marginTop: 2,
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: theme.spacing.xs,
  },
  permissionLabel: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
  },
  statusGranted: {
    backgroundColor: theme.colors.primarySoft,
  },
  statusDenied: {
    backgroundColor: theme.colors.dangerSoft,
  },
  statusNeutral: {
    backgroundColor: theme.colors.surfaceMuted,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusGrantedText: {
    color: theme.colors.primaryDark,
  },
  statusDeniedText: {
    color: theme.colors.danger,
  },
  statusNeutralText: {
    color: theme.colors.textSecondary,
  },
  timeSection: {
    gap: theme.spacing.sm,
  },
  sectionLabel: {
    ...theme.typography.label,
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  timeStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  stepButton: {
    minWidth: 68,
    minHeight: 44,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepButtonText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.text,
  },
  timeDisplay: {
    flex: 1,
    minHeight: 44,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeValue: {
    ...theme.typography.heading,
    color: theme.colors.text,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  presetPill: {
    flexGrow: 1,
    minWidth: 72,
    minHeight: 40,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.sm,
  },
  presetPillSelected: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  presetText: {
    ...theme.typography.caption,
    fontWeight: '500',
    color: theme.colors.textSecondary,
  },
  presetTextSelected: {
    color: theme.colors.primaryDark,
    fontWeight: '600',
  },
  statusNote: {
    ...theme.typography.caption,
    color: theme.colors.primaryDark,
    backgroundColor: theme.colors.primarySoft,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
  },
  bodyText: {
    ...theme.typography.body,
    color: theme.colors.textSecondary,
  },
  confirmBox: {
    backgroundColor: theme.colors.dangerSoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    gap: theme.spacing.md,
  },
  confirmText: {
    ...theme.typography.caption,
    color: theme.colors.danger,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  confirmBtn: {
    flex: 1,
  },
  pressed: {
    opacity: 0.82,
  },
});
