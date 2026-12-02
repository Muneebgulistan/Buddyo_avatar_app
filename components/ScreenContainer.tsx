import React, { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../src/constants/theme';

export interface ScreenContainerProps {
  children: ReactNode;
  scroll?: boolean;
  keyboardAvoiding?: boolean;
  edges?: ReadonlyArray<Edge>;
  contentStyle?: StyleProp<ViewStyle>;
  backgroundColor?: string;
}

export function ScreenContainer({
  children,
  scroll = true,
  keyboardAvoiding = true,
  edges = ['top', 'bottom', 'left', 'right'],
  contentStyle,
  backgroundColor = theme.colors.background,
}: ScreenContainerProps) {
  const inner = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scrollContent, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.maxWidthWrap}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[styles.staticContent, contentStyle]}>
      <View style={styles.maxWidthWrap}>{children}</View>
    </View>
  );

  const body = keyboardAvoiding ? (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {inner}
    </KeyboardAvoidingView>
  ) : (
    inner
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor }]} edges={[...edges]}>
      {body}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  staticContent: {
    flex: 1,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
  },
  maxWidthWrap: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
});
