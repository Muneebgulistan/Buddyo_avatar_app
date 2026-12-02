import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Avatar } from '../components/Avatar';
import { PrimaryButton } from '../components/PrimaryButton';
import { ProgressBar } from '../components/ProgressBar';
import { ScreenContainer } from '../components/ScreenContainer';
import { SectionHeader } from '../components/SectionHeader';
import { AVATAR_STATE_META, theme } from '../src/constants/theme';
import { formatFriendlyDate, getTodayDateString } from '../src/lib/dates';
import {
  getNextRestAvailableDate,
  loadAllEntries,
} from '../src/lib/storage';
import {
  STREAK_POLICY_DESCRIPTION,
  calculateWeeklySummary,
  getWeeklyHighlights,
} from '../src/logic/weekly';
import { DailyEntry, HabitKey } from '../src/types';

const HABIT_KEYS: ReadonlyArray<HabitKey> = [
  'sleep',
  'movement',
  'study',
  'water',
];

export default function SummaryScreen() {
  const router = useRouter();

  const [today, setToday] = useState(() => getTodayDateString());
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSummaryData = useCallback(async (isActive: () => boolean) => {
    try {
      const currentToday = getTodayDateString();
      const loadedEntries = await loadAllEntries();
      if (!isActive()) {
        return;
      }
      setToday(currentToday);
      setEntries(loadedEntries);
      setErrorMessage(null);
    } catch {
      if (isActive()) {
        setErrorMessage('Could not load your weekly summary right now.');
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
      void loadSummaryData(() => active);
      return () => {
        active = false;
      };
    }, [loadSummaryData])
  );

  const summary = useMemo(
    () => calculateWeeklySummary(entries, today),
    [entries, today]
  );
  const highlights = useMemo(() => getWeeklyHighlights(summary), [summary]);

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Gathering your week...</Text>
        </View>
      </ScreenContainer>
    );
  }

  const nextRestMonday = getNextRestAvailableDate(today);
  const weeklyMeta = AVATAR_STATE_META[summary.weeklyAvatarState];

  return (
    <ScreenContainer contentStyle={styles.content}>
      <View style={styles.topRow}>
        <PrimaryButton
          title="Back"
          variant="secondary"
          compact
          onPress={() => router.back()}
        />
        <View style={styles.topTitleCol}>
          <Text style={styles.screenTitle}>Weekly summary</Text>
          <Text style={styles.weekRange}>
            {formatFriendlyDate(summary.weekStart, 'short')} –{' '}
            {formatFriendlyDate(summary.weekEnd, 'short')}
          </Text>
        </View>
      </View>

      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {/* Weekly overview */}
      <View style={styles.card}>
        <View style={styles.overviewCenter}>
          <Avatar state={summary.weeklyAvatarState} size={130} />
          <Text style={styles.reflectionText}>{summary.reflectionMessage}</Text>
        </View>

        <View style={styles.statGrid}>
          <View style={styles.statTile}>
            <Text style={styles.statValue}>{summary.checkInDays}</Text>
            <Text style={styles.statLabel}>Check-in days</Text>
            <Text style={styles.statHint}>
              {summary.loggedDays} total logged
            </Text>
          </View>

          <View style={styles.statTile}>
            <Text style={styles.statValue}>
              {summary.checkInDays > 0 ? `${summary.averageScore} / 8` : '—'}
            </Text>
            <Text style={styles.statLabel}>Average score</Text>
            <Text style={styles.statHint}>
              {summary.checkInDays > 0
                ? `${summary.weeklyPercentage}% of max`
                : 'No check-ins yet'}
            </Text>
          </View>

          <View style={styles.statTile}>
            <Text style={styles.statValue}>
              {summary.currentStreak}{' '}
              {summary.currentStreak === 1 ? 'day' : 'days'}
            </Text>
            <Text style={styles.statLabel}>Current streak</Text>
            <Text style={styles.statHint}>Includes rest days</Text>
          </View>

          <View style={styles.statTile}>
            <Text style={styles.statValue}>
              {summary.longestStreak}{' '}
              {summary.longestStreak === 1 ? 'day' : 'days'}
            </Text>
            <Text style={styles.statLabel}>Longest streak</Text>
            <Text style={styles.statHint}>All-time best</Text>
          </View>
        </View>
      </View>

      {/* Weekly wins */}
      <View style={styles.card}>
        <SectionHeader
          title="Weekly highlights"
          subtitle="Based strictly on your logged days"
        />
        {summary.loggedDays < 3 ? (
          <View style={styles.emptyHighlightBox}>
            <Text style={styles.emptyHighlightText}>
              Keep logging gently when you can. Once you have at least 3 logged
              days this week, your highlights will appear here.
            </Text>
          </View>
        ) : (
          <View style={styles.winList}>
            {highlights.map((win) => (
              <View key={win} style={styles.winItem}>
                <View style={styles.winDot} />
                <Text style={styles.winText}>{win}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Habit consistency */}
      <View style={styles.card}>
        <SectionHeader
          title="Habit breakdown"
          subtitle={
            summary.checkInDays > 0
              ? `Across ${summary.checkInDays} check-in ${summary.checkInDays === 1 ? 'day' : 'days'} this week`
              : 'No check-ins recorded this week yet'
          }
        />

        <View style={styles.habitList}>
          {HABIT_KEYS.map((key) => {
            const item = summary.habitConsistency[key];
            return (
              <View key={key} style={styles.habitRow}>
                <View style={styles.habitLabelRow}>
                  <Text style={styles.habitLabel}>{item.label}</Text>
                  <Text style={styles.habitMetric}>
                    {item.checkInDays > 0
                      ? `${item.consistentDays} / ${item.checkInDays} days`
                      : '—'}
                  </Text>
                </View>
                <ProgressBar
                  progress={item.consistencyRate}
                  color={weeklyMeta.accentColor}
                  height={8}
                  accessibilityLabel={`${item.label} consistency ${item.consistencyRate}%`}
                />
                <Text style={styles.habitCaption}>
                  {item.checkInDays > 0
                    ? `${item.averagePoints} / 2 avg pts · ${item.fullDays} full-score ${item.fullDays === 1 ? 'day' : 'days'}`
                    : 'Log a check-in to see weekly consistency'}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Rest day */}
      <View style={styles.card}>
        <SectionHeader
          title="Rest day"
          subtitle="Monday to Sunday weekly allowance"
        />
        {summary.restDayCount > 0 && summary.restDayDate ? (
          <View style={styles.restStatusBoxUsed}>
            <Text style={styles.restStatusTitle}>Rest day used</Text>
            <Text style={styles.restStatusBody}>
              Used on {formatFriendlyDate(summary.restDayDate)}. Next rest day
              becomes available on {formatFriendlyDate(nextRestMonday)}.
            </Text>
          </View>
        ) : (
          <View style={styles.restStatusBoxAvailable}>
            <Text style={styles.restStatusTitleAvailable}>
              1 rest day available
            </Text>
            <Text style={styles.restStatusBody}>
              You still have your weekly rest day available through{' '}
              {formatFriendlyDate(summary.weekEnd, 'short')}.
            </Text>
          </View>
        )}
        <Text style={styles.policyNote}>{STREAK_POLICY_DESCRIPTION}</Text>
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
  topTitleCol: {
    flex: 1,
  },
  screenTitle: {
    ...theme.typography.title,
    color: theme.colors.text,
  },
  weekRange: {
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
  overviewCenter: {
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  reflectionText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.text,
    textAlign: 'center',
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  statTile: {
    width: '48.5%',
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    gap: 2,
  },
  statValue: {
    ...theme.typography.title,
    color: theme.colors.text,
  },
  statLabel: {
    ...theme.typography.caption,
    fontWeight: '600',
    color: theme.colors.text,
  },
  statHint: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  emptyHighlightBox: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  emptyHighlightText: {
    ...theme.typography.body,
    color: theme.colors.textSecondary,
  },
  winList: {
    gap: theme.spacing.sm,
  },
  winItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  winDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
    marginTop: 6,
  },
  winText: {
    flex: 1,
    ...theme.typography.body,
    color: theme.colors.primaryDark,
    fontWeight: '500',
  },
  habitList: {
    gap: theme.spacing.md,
  },
  habitRow: {
    gap: 6,
  },
  habitLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  habitLabel: {
    ...theme.typography.bodyMedium,
    color: theme.colors.text,
  },
  habitMetric: {
    ...theme.typography.caption,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  habitCaption: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  restStatusBoxUsed: {
    backgroundColor: theme.colors.recoveringSoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    gap: 2,
  },
  restStatusBoxAvailable: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    gap: 2,
  },
  restStatusTitle: {
    ...theme.typography.bodyMedium,
    color: theme.colors.text,
    fontWeight: '600',
  },
  restStatusTitleAvailable: {
    ...theme.typography.bodyMedium,
    color: theme.colors.primaryDark,
    fontWeight: '600',
  },
  restStatusBody: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  policyNote: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
});
