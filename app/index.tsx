import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar } from '../components/Avatar';
import { ScreenContainer } from '../components/ScreenContainer';
import { theme } from '../src/constants/theme';
import { loadProfile } from '../src/lib/storage';

export default function IndexScreen() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const resolveInitialRoute = async () => {
      try {
        const profile = await loadProfile();
        if (!active) {
          return;
        }
        if (profile?.onboardingCompleted) {
          router.replace('/home');
        } else {
          router.replace('/onboarding');
        }
      } catch {
        if (active) {
          router.replace('/onboarding');
        }
      }
    };

    void resolveInitialRoute();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <ScreenContainer scroll={false} keyboardAvoiding={false}>
      <View style={styles.center}>
        <Avatar state="steady" size={120} showLabel={false} />
        <ActivityIndicator
          size="small"
          color={theme.colors.primary}
          style={styles.spinner}
        />
        <Text style={styles.loadingText}>Opening your routine...</Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
  },
  spinner: {
    marginTop: theme.spacing.sm,
  },
  loadingText: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
});
