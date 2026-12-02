import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Avatar } from '../components/Avatar';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { theme } from '../src/constants/theme';
import { formatFriendlyDate, getTodayDateString } from '../src/lib/dates';
import { syncWelcomeBackNotification } from '../src/lib/notifications';
import {
  RestDayUnavailableError,
  getNextRestAvailableDate,
  getRestDayThisWeek,
  loadAllEntries,
  markRestDay,
} from '../src/lib/storage';

export default function RestModalScreen() {
  const router = useRouter();
  const submittingRef = useRef(false);

  const [today, setToday] = useState(() => getTodayDateString());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [usedDate, setUsedDate] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadAvailability = useCallback(async (isActive: () => boolean) => {
    try {
      const currentToday = getTodayDateString();
      const restDate = await getRestDayThisWeek(currentToday);
      if (!isActive()) {
        return;
      }
      setToday(currentToday);
      setUsedDate(restDate);
      setErrorMessage(null);
    } catch {
      if (isActive()) {
        setErrorMessage('Could not check rest-day availability right now.');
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
      void loadAvailability(() => active);
      return () => {
        active = false;
      };
    }, [loadAvailability])
  );

  const handleConfirm = async () => {
    if (submittingRef.current || usedDate !== null) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const currentToday = getTodayDateString();
      await markRestDay(currentToday);
      const entries = await loadAllEntries();
      await syncWelcomeBackNotification(entries, currentToday).catch(() => null);
      router.back();
    } catch (err) {
      if (err instanceof RestDayUnavailableError) {
        setUsedDate(err.usedDate);
        setErrorMessage(null);
      } else {
        setErrorMessage('Could not save your rest day. Please try again.');
      }
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const nextAvailableDate = getNextRestAvailableDate(today);

  return (
    <ScreenContainer contentStyle={styles.content}>
      <View style={styles.topRow}>
        <Text style={styles.modalEyebrow}>Weekly rest day</Text>
        <PrimaryButton
          title="Close"
          variant="ghost"
          compact
          onPress={() => router.back()}
        />
      </View>

      <View style={styles.card}>
        <Avatar state="recovering" size={142} />

        <Text style={styles.title}>Rest is part of progress.</Text>
        <Text style={styles.message}>
          You don't have to earn rest. Today, you can simply take it.
        </Text>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={theme.colors.recovering} />
          </View>
        ) : usedDate ? (
          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>Used for this week</Text>
            <Text style={styles.infoBody}>
              You used your weekly rest day on {formatFriendlyDate(usedDate)}.
              Your next rest day becomes available on{' '}
              {formatFriendlyDate(nextAvailableDate)}.
            </Text>
          </View>
        ) : (
          <View style={styles.infoBoxAvailable}>
            <Text style={styles.infoTitleAvailable}>1 rest day available</Text>
            <Text style={styles.infoBody}>
              You get one rest day each Monday–Sunday week. Taking today to
              recover keeps your streak intact and does not lower your weekly
              score.
            </Text>
          </View>
        )}
      </View>

      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {!loading && (
        <View style={styles.actions}>
          {usedDate ? (
            <PrimaryButton
              title="Back to Home"
              onPress={() => router.back()}
            />
          ) : (
            <>
              <PrimaryButton
                title="Confirm rest day"
                onPress={handleConfirm}
                loading={submitting}
                disabled={submitting}
              />
              <PrimaryButton
                title="Cancel"
                variant="secondary"
                disabled={submitting}
                onPress={() => router.back()}
              />
            </>
          )}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: theme.spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalEyebrow: {
    ...theme.typography.label,
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    alignItems: 'center',
    gap: theme.spacing.md,
    ...theme.shadows.card,
  },
  title: {
    ...theme.typography.title,
    color: theme.colors.text,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
  },
  message: {
    ...theme.typography.body,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    maxWidth: 320,
  },
  loadingBox: {
    paddingVertical: theme.spacing.md,
  },
  infoBox: {
    width: '100%',
    backgroundColor: theme.colors.recoveringSoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  infoTitle: {
    ...theme.typography.bodyMedium,
    color: theme.colors.text,
    fontWeight: '600',
  },
  infoBoxAvailable: {
    width: '100%',
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  infoTitleAvailable: {
    ...theme.typography.bodyMedium,
    color: theme.colors.primaryDark,
    fontWeight: '600',
  },
  infoBody: {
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
  actions: {
    gap: theme.spacing.md,
  },
});
