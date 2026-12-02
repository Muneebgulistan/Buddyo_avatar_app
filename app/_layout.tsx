import React, { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { theme } from '../src/constants/theme';
import {
  configureNotificationHandler,
  syncWelcomeBackNotification,
} from '../src/lib/notifications';
import { isOnboardingComplete, loadAllEntries } from '../src/lib/storage';

export default function RootLayout() {
  const syncingRef = useRef(false);

  useEffect(() => {
    configureNotificationHandler();

    const reconcileNotifications = async () => {
      if (syncingRef.current) {
        return;
      }
      syncingRef.current = true;
      try {
        const completed = await isOnboardingComplete();
        if (!completed) {
          return;
        }
        const entries = await loadAllEntries();
        await syncWelcomeBackNotification(entries);
      } catch {
        // Keep app startup and foreground transitions resilient.
      } finally {
        syncingRef.current = false;
      }
    };

    void reconcileNotifications();

    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState === 'active') {
          void reconcileNotifications();
        }
      }
    );

    return () => {
      subscription.remove();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" backgroundColor={theme.colors.background} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen
          name="onboarding"
          options={{ gestureEnabled: false, animation: 'fade' }}
        />
        <Stack.Screen
          name="home"
          options={{ gestureEnabled: false, animation: 'fade' }}
        />
        <Stack.Screen
          name="rest"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="summary"
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="settings"
          options={{ animation: 'slide_from_right' }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}
