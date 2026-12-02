import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Avatar } from '../components/Avatar';
import { HabitCard, QuickHabitOption } from '../components/HabitCard';
import { PrimaryButton } from '../components/PrimaryButton';
import { ProgressBar } from '../components/ProgressBar';
import { ScreenContainer } from '../components/ScreenContainer';
import { SectionHeader } from '../components/SectionHeader';
import { GOAL_LABELS, getDailyQuote } from '../src/constants/quotes';
import { AVATAR_STATE_META, theme } from '../src/constants/theme';
import {
  formatFriendlyDate,
  getTimeGreeting,
  getTodayDateString,
} from '../src/lib/dates';
import { syncWelcomeBackNotification } from '../src/lib/notifications';
import {
  MAX_DAILY_SCORE,
  calculateHabitScores,
  createDailyEntryFromInput,
  scoreHabitPoints,
  validateCheckIn,
} from '../src/logic/scoring';
import { calculateWeeklySummary } from '../src/logic/weekly';
import {
  DuplicateEntryError,
  getNextRestAvailableDate,
  getRestDayThisWeek,
  loadAllEntries,
  loadEntryForDate,
  loadProfile,
  saveDailyEntry,
} from '../src/lib/storage';
import {
  AvatarState,
  CheckInInput,
  DailyEntry,
  HabitKey,
  HabitPoint,
  UserProfile,
} from '../src/types';

interface FormDraft {
  sleepHours: string;
  moveMinutes: string;
  studyMinutes: string;
  waterGlasses: string;
}

const EMPTY_DRAFT: FormDraft = {
  sleepHours: '',
  moveMinutes: '',
  studyMinutes: '',
  waterGlasses: '',
};

const SLEEP_OPTIONS: ReadonlyArray<QuickHabitOption> = [
  { label: 'Under 6 hrs', value: '5', points: 0 },
  { label: '6 hrs', value: '6', points: 1 },
  { label: '7+ hrs', value: '7', points: 2 },
];

const MOVE_OPTIONS: ReadonlyArray<QuickHabitOption> = [
  { label: 'Under 15 min', value: '0', points: 0 },
  { label: '15 min', value: '15', points: 1 },
  { label: '30+ min', value: '30', points: 2 },
];

const STUDY_OPTIONS: ReadonlyArray<QuickHabitOption> = [
  { label: 'Under 20 min', value: '0', points: 0 },
  { label: '20 min', value: '20', points: 1 },
  { label: '60+ min', value: '60', points: 2 },
];

const WATER_OPTIONS: ReadonlyArray<QuickHabitOption> = [
  { label: 'Under 4', value: '2', points: 0 },
  { label: '4 glasses', value: '4', points: 1 },
  { label: '8+ glasses', value: '8', points: 2 },
];

function parseSingleField(
  raw: string,
  max: number
): { valid: boolean; value: number } {
  if (raw.trim() === '') {
    return { valid: false, value: 0 };
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > max) {
    return { valid: false, value: 0 };
  }
  return { valid: true, value: num };
}

function formatSavedSummaryLine(entry: DailyEntry): string {
  if (entry.rawInput) {
    const { sleepHours, moveMinutes, studyMinutes, waterGlasses } =
      entry.rawInput;
    const prefix = entry.isRestDay ? 'Rest day · ' : '';
    return `${prefix}Slept ${sleepHours} hrs · Moved ${moveMinutes} min · Studied ${studyMinutes} min · Water ${waterGlasses} glasses`;
  }
  if (entry.isRestDay) {
    return 'Rest day saved for today. Take things gently.';
  }
  return `Saved today · ${entry.totalScore} / ${entry.maxScore} points`;
}

export default function HomeScreen() {
  const router = useRouter();

  const [today, setToday] = useState<string>(() => getTodayDateString());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [todayEntry, setTodayEntry] = useState<DailyEntry | null>(null);
  const [allEntries, setAllEntries] = useState<DailyEntry[]>([]);
  const [restDayDateThisWeek, setRestDayDateThisWeek] = useState<string | null>(
    null
  );
  const [draft, setDraft] = useState<FormDraft>(EMPTY_DRAFT);
  const [showValidation, setShowValidation] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const lastLoadedStampRef = useRef<string | null>(null);
  const savingRef = useRef(false);

  const loadDashboard = useCallback(async (isActiveCheck: () => boolean) => {
    try {
      const currentToday = getTodayDateString();
      const [loadedProfile, entryToday, entries, restDate] = await Promise.all([
        loadProfile(),
        loadEntryForDate(currentToday),
        loadAllEntries(),
        getRestDayThisWeek(currentToday),
      ]);

      if (!isActiveCheck()) {
        return;
      }

      if (!loadedProfile || !loadedProfile.onboardingCompleted) {
        router.replace('/onboarding');
        return;
      }

      setToday(currentToday);
      setProfile(loadedProfile);
      setTodayEntry(entryToday);
      setAllEntries(entries);
      setRestDayDateThisWeek(restDate);
      setErrorBanner(null);

      const nextStamp = `${currentToday}:${entryToday?.updatedAt ?? 'none'}`;
      if (lastLoadedStampRef.current !== nextStamp) {
        lastLoadedStampRef.current = nextStamp;
        if (entryToday?.rawInput) {
          setDraft({
            sleepHours: String(entryToday.rawInput.sleepHours),
            moveMinutes: String(entryToday.rawInput.moveMinutes),
            studyMinutes: String(entryToday.rawInput.studyMinutes),
            waterGlasses: String(entryToday.rawInput.waterGlasses),
          });
        } else if (!entryToday) {
          setDraft(EMPTY_DRAFT);
        }
        setShowValidation(false);
      }
    } catch {
      if (isActiveCheck()) {
        setErrorBanner('Could not load your saved routine right now.');
      }
    } finally {
      if (isActiveCheck()) {
        setLoading(false);
      }
    }
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadDashboard(() => active);
      return () => {
        active = false;
      };
    }, [loadDashboard])
  );

  const weeklySummary = useMemo(
    () => calculateWeeklySummary(allEntries, today),
    [allEntries, today]
  );

  const parsedFields = useMemo(() => {
    const sleep = parseSingleField(draft.sleepHours, 24);
    const move = parseSingleField(draft.moveMinutes, 600);
    const study = parseSingleField(draft.studyMinutes, 960);
    const water = parseSingleField(draft.waterGlasses, 30);

    const checkInInput: CheckInInput = {
      sleepHours: sleep.value,
      moveMinutes: move.value,
      studyMinutes: study.value,
      waterGlasses: water.value,
    };

    const rawScores = calculateHabitScores(checkInInput);
    const previewPoints: Record<HabitKey, HabitPoint> = {
      sleep: sleep.valid ? rawScores.sleep : 0,
      movement: move.valid ? rawScores.movement : 0,
      study: study.valid ? rawScores.study : 0,
      water: water.valid ? rawScores.water : 0,
    };

    const detailed = scoreHabitPoints(previewPoints, {
      isRestDay: Boolean(todayEntry?.isRestDay),
    });

    const anyValid = sleep.valid || move.valid || study.valid || water.valid;

    return {
      sleep,
      move,
      study,
      water,
      previewPoints,
      detailed,
      anyValid,
    };
  }, [draft, todayEntry?.isRestDay]);

  const fieldErrors = useMemo(() => {
    if (!showValidation) {
      return {
        sleep: null,
        movement: null,
        study: null,
        water: null,
      };
    }
    return {
      sleep: validateCheckIn({
        sleepHours: draft.sleepHours,
        moveMinutes: 0,
        studyMinutes: 0,
        waterGlasses: 0,
      }),
      movement: validateCheckIn({
        sleepHours: 7,
        moveMinutes: draft.moveMinutes,
        studyMinutes: 0,
        waterGlasses: 0,
      }),
      study: validateCheckIn({
        sleepHours: 7,
        moveMinutes: 30,
        studyMinutes: draft.studyMinutes,
        waterGlasses: 0,
      }),
      water: validateCheckIn({
        sleepHours: 7,
        moveMinutes: 30,
        studyMinutes: 60,
        waterGlasses: draft.waterGlasses,
      }),
    };
  }, [draft, showValidation]);

  const activeAvatarState: AvatarState = useMemo(() => {
    if (todayEntry?.isRestDay) {
      return 'recovering';
    }
    if (parsedFields.anyValid) {
      return parsedFields.detailed.state;
    }
    if (todayEntry) {
      return todayEntry.state;
    }
    return 'steady';
  }, [parsedFields.anyValid, parsedFields.detailed.state, todayEntry]);

  const avatarMeta = AVATAR_STATE_META[activeAvatarState];
  const displayMessage =
    !todayEntry && !parsedFields.anyValid
      ? "Ready for today's check-in whenever you are."
      : avatarMeta.message;

  const dailyQuote = useMemo(() => {
    return getDailyQuote(profile?.goal ?? 'routine', today);
  }, [profile?.goal, today]);

  const updateDraftField = (key: keyof FormDraft, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (feedbackBanner) {
      setFeedbackBanner(null);
    }
    if (errorBanner) {
      setErrorBanner(null);
    }
  };

  const handleSave = async () => {
    if (savingRef.current) {
      return;
    }

    const validationError = validateCheckIn({
      sleepHours: draft.sleepHours,
      moveMinutes: draft.moveMinutes,
      studyMinutes: draft.studyMinutes,
      waterGlasses: draft.waterGlasses,
    });

    if (validationError) {
      setShowValidation(true);
      setErrorBanner(validationError);
      return;
    }

    const numericInput: CheckInInput = {
      sleepHours: Number(draft.sleepHours),
      moveMinutes: Number(draft.moveMinutes),
      studyMinutes: Number(draft.studyMinutes),
      waterGlasses: Number(draft.waterGlasses),
    };

    savingRef.current = true;
    setSaving(true);
    setShowValidation(false);
    setErrorBanner(null);

    try {
      const nextEntry = createDailyEntryFromInput(today, numericInput, {
        isRestDay: Boolean(todayEntry?.isRestDay),
      });

      let saved: DailyEntry;
      try {
        saved = await saveDailyEntry(nextEntry, {
          allowUpdate: Boolean(todayEntry),
        });
      } catch (err) {
        if (err instanceof DuplicateEntryError) {
          saved = await saveDailyEntry(nextEntry, { allowUpdate: true });
        } else {
          throw err;
        }
      }

      const refreshedAll = await loadAllEntries();
      lastLoadedStampRef.current = `${today}:${saved.updatedAt}`;
      setTodayEntry(saved);
      setAllEntries(refreshedAll);
      setFeedbackBanner(formatSavedSummaryLine(saved));

      await syncWelcomeBackNotification(refreshedAll, today).catch(() => null);
    } catch {
      setErrorBanner('Could not save your check-in. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading your routine...</Text>
        </View>
      </ScreenContainer>
    );
  }

  const greeting = `${getTimeGreeting()}${profile?.name ? `, ${profile.name}` : ''}`;
  const restUsed = restDayDateThisWeek !== null;
  const nextRestMonday = getNextRestAvailableDate(today);

  return (
    <ScreenContainer contentStyle={styles.content}>
      {/* A. Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          <Text style={styles.greeting}>{greeting}</Text>
          <Text style={styles.dateText}>{formatFriendlyDate(today)}</Text>
        </View>
        <View style={styles.headerLinks}>
          <Pressable
            onPress={() => router.push('/summary')}
            accessibilityRole="button"
            accessibilityLabel="Weekly summary"
            style={({ pressed }) => [
              styles.headerChip,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.headerChipText}>Summary</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            style={({ pressed }) => [
              styles.headerChip,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.headerChipText}>Settings</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.weekProgressBarCard}>
        <View style={styles.weekProgressHeader}>
          <Text style={styles.weekProgressLabel}>
            This week: {weeklySummary.loggedDays} of 7 days logged
          </Text>
          <Text style={styles.weekStreakText}>
            {weeklySummary.currentStreak > 0
              ? `${weeklySummary.currentStreak}-day streak`
              : 'New streak ready'}
          </Text>
        </View>
        <ProgressBar
          progress={(weeklySummary.loggedDays / 7) * 100}
          height={6}
          accessibilityLabel="Weekly logged days progress"
        />
      </View>

      {/* B & D. Avatar + Score */}
      <View style={styles.avatarCard}>
        <Avatar state={activeAvatarState} size={146} />
        <Text style={styles.avatarSupportText}>{displayMessage}</Text>

        <View style={styles.scoreSection}>
          <View style={styles.scoreMetaRow}>
            <Text style={styles.scoreValue}>
              {parsedFields.detailed.total} / {MAX_DAILY_SCORE} points
            </Text>
            <Text style={styles.scorePercent}>
              {Math.round(parsedFields.detailed.percentage)}%
            </Text>
          </View>
          <ProgressBar
            progress={parsedFields.detailed.percentage}
            color={avatarMeta.accentColor}
            trackColor={theme.colors.surfaceMuted}
            height={10}
            accessibilityLabel="Today's routine score"
          />
        </View>

        {todayEntry ? (
          <View style={styles.savedSummaryBox}>
            <Text style={styles.savedSummaryLabel}>
              {todayEntry.isRestDay ? 'Rest day active' : 'Saved today'}
            </Text>
            <Text style={styles.savedSummaryText}>
              {formatSavedSummaryLine(todayEntry)}
            </Text>
          </View>
        ) : null}
      </View>

      {errorBanner ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorBanner}</Text>
        </View>
      ) : null}

      {feedbackBanner ? (
        <View style={styles.successBanner}>
          <Text style={styles.successBannerTitle}>Check-in saved</Text>
          <Text style={styles.successBannerText}>{feedbackBanner}</Text>
        </View>
      ) : null}

      {/* C. Daily Habit Cards */}
      <SectionHeader
        title="Today's check-in"
        subtitle="Tap a quick level or enter your own number (0–2 pts each)"
      />

      <HabitCard
        title="Sleep"
        targetHint="7+ hrs for 2 pts · 6 hrs for 1 pt"
        unitLabel="hrs"
        value={draft.sleepHours}
        onChangeValue={(val) => updateDraftField('sleepHours', val)}
        points={parsedFields.previewPoints.sleep}
        hasValidValue={parsedFields.sleep.valid}
        quickOptions={SLEEP_OPTIONS}
        keyboardType="decimal-pad"
        placeholder="7"
        error={fieldErrors.sleep}
      />

      <HabitCard
        title="Movement"
        targetHint="30+ min for 2 pts · 15 min for 1 pt"
        unitLabel="min"
        value={draft.moveMinutes}
        onChangeValue={(val) => updateDraftField('moveMinutes', val)}
        points={parsedFields.previewPoints.movement}
        hasValidValue={parsedFields.move.valid}
        quickOptions={MOVE_OPTIONS}
        placeholder="30"
        error={fieldErrors.movement}
      />

      <HabitCard
        title="Study / Work"
        targetHint="60+ min for 2 pts · 20 min for 1 pt"
        unitLabel="min"
        value={draft.studyMinutes}
        onChangeValue={(val) => updateDraftField('studyMinutes', val)}
        points={parsedFields.previewPoints.study}
        hasValidValue={parsedFields.study.valid}
        quickOptions={STUDY_OPTIONS}
        placeholder="60"
        error={fieldErrors.study}
      />

      <HabitCard
        title="Water"
        targetHint="8+ glasses for 2 pts · 4 glasses for 1 pt"
        unitLabel="glasses"
        value={draft.waterGlasses}
        onChangeValue={(val) => updateDraftField('waterGlasses', val)}
        points={parsedFields.previewPoints.water}
        hasValidValue={parsedFields.water.valid}
        quickOptions={WATER_OPTIONS}
        placeholder="8"
        error={fieldErrors.water}
      />

      {/* F. Actions */}
      <View style={styles.actionsSection}>
        <PrimaryButton
          title={todayEntry && !todayEntry.isRestDay ? 'Update check-in' : 'Save check-in'}
          onPress={handleSave}
          loading={saving}
        />

        <PrimaryButton
          title={todayEntry?.isRestDay ? 'Rest day active today' : 'Rest day'}
          variant="secondary"
          disabled={restUsed}
          subtitle={
            restUsed
              ? `Used this week (${formatFriendlyDate(restDayDateThisWeek, 'short')}) · Resets ${formatFriendlyDate(nextRestMonday, 'short')}`
              : 'Take 1 rest day per Monday–Sunday week'
          }
          onPress={() => router.push('/rest')}
        />
      </View>

      {/* E. Daily Motivation */}
      <View style={styles.quoteCard}>
        <Text style={styles.quoteEyebrow}>
          Daily note · {GOAL_LABELS[profile?.goal ?? 'routine']}
        </Text>
        <Text style={styles.quoteText}>{dailyQuote}</Text>
      </View>

      {/* Secondary Navigation */}
      <View style={styles.footerRow}>
        <PrimaryButton
          title="Weekly summary"
          variant="secondary"
          compact
          style={styles.footerButton}
          onPress={() => router.push('/summary')}
        />
        <PrimaryButton
          title="Settings"
          variant="secondary"
          compact
          style={styles.footerButton}
          onPress={() => router.push('/settings')}
        />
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  headerTextCol: {
    flex: 1,
  },
  greeting: {
    ...theme.typography.title,
    color: theme.colors.text,
  },
  dateText: {
    marginTop: 2,
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  headerLinks: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  headerChip: {
    minHeight: 40,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerChipText: {
    ...theme.typography.caption,
    fontWeight: '600',
    color: theme.colors.text,
  },
  weekProgressBarCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  weekProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  weekProgressLabel: {
    ...theme.typography.caption,
    fontWeight: '500',
    color: theme.colors.text,
  },
  weekStreakText: {
    ...theme.typography.caption,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  avatarCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    alignItems: 'center',
    gap: theme.spacing.md,
    ...theme.shadows.card,
  },
  avatarSupportText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.text,
    textAlign: 'center',
  },
  scoreSection: {
    width: '100%',
    gap: theme.spacing.sm,
  },
  scoreMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scoreValue: {
    ...theme.typography.caption,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  scorePercent: {
    ...theme.typography.caption,
    fontWeight: '700',
    color: theme.colors.text,
  },
  savedSummaryBox: {
    width: '100%',
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    gap: 2,
  },
  savedSummaryLabel: {
    ...theme.typography.label,
    color: theme.colors.primaryDark,
    textTransform: 'uppercase',
  },
  savedSummaryText: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  errorBanner: {
    backgroundColor: theme.colors.dangerSoft,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.danger,
    padding: theme.spacing.md,
  },
  errorBannerText: {
    ...theme.typography.caption,
    color: theme.colors.danger,
    fontWeight: '500',
  },
  successBanner: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    padding: theme.spacing.md,
    gap: 2,
  },
  successBannerTitle: {
    ...theme.typography.label,
    color: theme.colors.primaryDark,
    textTransform: 'uppercase',
  },
  successBannerText: {
    ...theme.typography.caption,
    color: theme.colors.primaryDark,
  },
  actionsSection: {
    gap: theme.spacing.md,
  },
  quoteCard: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  quoteEyebrow: {
    ...theme.typography.label,
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  quoteText: {
    ...theme.typography.body,
    color: theme.colors.text,
  },
  footerRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  footerButton: {
    flex: 1,
  },
  pressed: {
    opacity: 0.78,
  },
});
