import React, { useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar } from '../components/Avatar';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { GOAL_LABELS } from '../src/constants/quotes';
import { theme } from '../src/constants/theme';
import { formatReminderTime } from '../src/lib/dates';
import { setDailyReminderEnabled } from '../src/lib/notifications';
import { saveNotificationPreferences, saveProfile } from '../src/lib/storage';
import { AgeRange, GoalType, ReminderTime, UserProfile } from '../src/types';

const GOAL_OPTIONS: ReadonlyArray<{ value: GoalType; label: string }> = [
  { value: 'routine', label: GOAL_LABELS.routine },
  { value: 'fitness', label: GOAL_LABELS.fitness },
  { value: 'focus', label: GOAL_LABELS.focus },
];

const AGE_OPTIONS: ReadonlyArray<{ value: AgeRange; label: string }> = [
  { value: '13-15', label: '13 to 15' },
  { value: '16-17', label: '16 to 17' },
  { value: '18+', label: '18+' },
];

const HABIT_OVERVIEW = [
  { name: 'Sleep', note: 'Restful hours overnight' },
  { name: 'Movement', note: 'Time spent moving your body' },
  { name: 'Study / Work', note: 'Focused time on what matters' },
  { name: 'Water', note: 'Glasses throughout the day' },
];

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

export default function OnboardingScreen() {
  const router = useRouter();
  const submittingRef = useRef(false);

  const [name, setName] = useState('');
  const [goal, setGoal] = useState<GoalType>('routine');
  const [ageRange, setAgeRange] = useState<AgeRange | undefined>(undefined);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState<ReminderTime>({
    hour: 20,
    minute: 0,
  });
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const trimmedName = name.trim();
  const canStart = trimmedName.length > 0 && !saving;

  const handleStart = async () => {
    if (!canStart || submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    setErrorMessage(null);

    try {
      const nowIso = new Date().toISOString();
      const profile: UserProfile = {
        name: trimmedName,
        goal,
        ...(ageRange ? { ageRange } : {}),
        onboardingCompleted: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await saveProfile(profile);
      await saveNotificationPreferences({
        enabled: reminderEnabled,
        reminderTime,
      });

      // Permission denial never blocks entering the app.
      await setDailyReminderEnabled(reminderEnabled, reminderTime).catch(() => null);

      router.replace('/home');
    } catch {
      setErrorMessage('Could not save your setup. Please try again.');
      submittingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <ScreenContainer contentStyle={styles.content}>
      <View style={styles.heroSection}>
        <Avatar state="energized" size={128} showLabel={false} />
        <Text style={styles.headline}>Small habits. Better days.</Text>
        <Text style={styles.subtitle}>
          Take care of your routine, and your little companion grows with you.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Four gentle daily habits</Text>
        <View style={styles.habitGrid}>
          {HABIT_OVERVIEW.map((item) => (
            <View key={item.name} style={styles.habitItem}>
              <Text style={styles.habitName}>{item.name}</Text>
              <Text style={styles.habitNote}>{item.note}</Text>
            </View>
          ))}
        </View>
        <View style={styles.philosophyBox}>
          <Text style={styles.philosophyText}>
            Check in once a day for steady progress, not perfection. You get one
            rest day every week (Monday to Sunday) because rest is not failure.
          </Text>
          <Text style={styles.philosophyMuted}>
            No calories, weight, or body measurements—ever.
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>A little about you</Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Nickname</Text>
          <TextInput
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (errorMessage) {
                setErrorMessage(null);
              }
            }}
            placeholder="What should we call you?"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.textInput}
            maxLength={24}
            autoCapitalize="words"
            returnKeyType="done"
            accessibilityLabel="Nickname"
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Main focus</Text>
          <View style={styles.pillRow}>
            {GOAL_OPTIONS.map((opt) => {
              const selected = goal === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setGoal(opt.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.choicePill,
                    selected && styles.choicePillSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      selected && styles.choicePillTextSelected,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Age range (optional)</Text>
          <View style={styles.pillRow}>
            {AGE_OPTIONS.map((opt) => {
              const selected = ageRange === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() =>
                    setAgeRange((prev) =>
                      prev === opt.value ? undefined : opt.value
                    )
                  }
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.choicePill,
                    selected && styles.choicePillSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      selected && styles.choicePillTextSelected,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={styles.switchTextCol}>
            <Text style={styles.cardTitle}>Daily check-in reminder</Text>
            <Text style={styles.caption}>
              A single gentle reminder at your chosen time.
            </Text>
          </View>
          <Switch
            value={reminderEnabled}
            onValueChange={setReminderEnabled}
            trackColor={{
              false: theme.colors.borderStrong,
              true: theme.colors.primary,
            }}
            thumbColor={theme.colors.surface}
            accessibilityLabel="Enable daily check-in reminder"
          />
        </View>

        {reminderEnabled ? (
          <View style={styles.timeSection}>
            <View style={styles.timeStepperRow}>
              <Pressable
                onPress={() => setReminderTime((t) => shiftTime(t, -15))}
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
                  {formatReminderTime(reminderTime.hour, reminderTime.minute)}
                </Text>
              </View>

              <Pressable
                onPress={() => setReminderTime((t) => shiftTime(t, 15))}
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

            <View style={styles.pillRow}>
              {TIME_PRESETS.map((preset) => {
                const active =
                  preset.time.hour === reminderTime.hour &&
                  preset.time.minute === reminderTime.minute;
                return (
                  <Pressable
                    key={preset.label}
                    onPress={() => setReminderTime(preset.time)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.presetPill,
                      active && styles.choicePillSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        active && styles.choicePillTextSelected,
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.permissionNote}>
              When you tap Get Started, we will ask permission once to schedule
              your daily reminder. You can adjust or turn it off anytime in
              Settings.
            </Text>
          </View>
        ) : (
          <Text style={styles.permissionNote}>
            Reminders are off. You can enable them anytime in Settings.
          </Text>
        )}
      </View>

      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      <PrimaryButton
        title="Get Started"
        onPress={handleStart}
        disabled={!canStart}
        loading={saving}
        subtitle={
          trimmedName.length === 0
            ? 'Enter a nickname above to begin'
            : undefined
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: theme.spacing.lg,
  },
  heroSection: {
    alignItems: 'center',
    paddingTop: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  headline: {
    ...theme.typography.hero,
    color: theme.colors.text,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
  },
  subtitle: {
    ...theme.typography.body,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    maxWidth: 340,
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
  cardTitle: {
    ...theme.typography.heading,
    color: theme.colors.text,
  },
  habitGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  habitItem: {
    width: '48%',
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
  },
  habitName: {
    ...theme.typography.bodyMedium,
    color: theme.colors.text,
  },
  habitNote: {
    marginTop: 2,
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  philosophyBox: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  philosophyText: {
    ...theme.typography.caption,
    color: theme.colors.primaryDark,
  },
  philosophyMuted: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  fieldGroup: {
    gap: theme.spacing.sm,
  },
  label: {
    ...theme.typography.label,
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  textInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    minHeight: 48,
    fontSize: 15,
    color: theme.colors.text,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  choicePill: {
    flexGrow: 1,
    minWidth: 94,
    minHeight: 44,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
  },
  choicePillSelected: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  choicePillText: {
    fontSize: 14,
    fontWeight: '500',
    color: theme.colors.textSecondary,
  },
  choicePillTextSelected: {
    color: theme.colors.primaryDark,
    fontWeight: '600',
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
  caption: {
    marginTop: 2,
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  timeSection: {
    gap: theme.spacing.md,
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
  presetText: {
    ...theme.typography.caption,
    fontWeight: '500',
    color: theme.colors.textSecondary,
  },
  permissionNote: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  errorBanner: {
    backgroundColor: theme.colors.dangerSoft,
    borderWidth: 1,
    borderColor: theme.colors.danger,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  errorText: {
    ...theme.typography.caption,
    color: theme.colors.danger,
  },
  pressed: {
    opacity: 0.82,
  },
});
