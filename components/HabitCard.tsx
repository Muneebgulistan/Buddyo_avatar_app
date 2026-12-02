import React from 'react';
import {
  KeyboardTypeOptions,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { theme } from '../src/constants/theme';
import { HabitPoint } from '../src/types';

export interface QuickHabitOption {
  label: string;
  value: string;
  points: HabitPoint;
}

export interface HabitCardProps {
  title: string;
  targetHint: string;
  unitLabel: string;
  value: string;
  onChangeValue: (value: string) => void;
  points: HabitPoint;
  hasValidValue: boolean;
  quickOptions: ReadonlyArray<QuickHabitOption>;
  keyboardType?: KeyboardTypeOptions;
  placeholder?: string;
  error?: string | null;
}

export function HabitCard({
  title,
  targetHint,
  unitLabel,
  value,
  onChangeValue,
  points,
  hasValidValue,
  quickOptions,
  keyboardType = 'number-pad',
  placeholder = '0',
  error,
}: HabitCardProps) {
  const badgeBg = !hasValidValue
    ? theme.colors.surfaceMuted
    : points === 2
      ? theme.colors.primarySoft
      : points === 1
        ? theme.colors.steadySoft
        : theme.colors.surfaceMuted;

  const badgeTextColor = !hasValidValue
    ? theme.colors.textSecondary
    : points === 2
      ? theme.colors.primaryDark
      : theme.colors.text;

  return (
    <View style={[styles.card, error ? styles.cardError : null]}>
      <View style={styles.headerRow}>
        <View style={styles.titleColumn}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.hint}>{targetHint}</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: badgeBg }]}>
          <Text style={[styles.badgeText, { color: badgeTextColor }]}>
            {hasValidValue ? `${points} / 2 pts` : '-- / 2 pts'}
          </Text>
        </View>
      </View>

      <View style={styles.quickRow}>
        {quickOptions.map((option) => {
          const isSelected = hasValidValue && points === option.points;
          return (
            <Pressable
              key={option.label}
              onPress={() => onChangeValue(option.value)}
              accessibilityRole="button"
              accessibilityLabel={`${title}: ${option.label}`}
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [
                styles.quickPill,
                isSelected && styles.quickPillSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.quickPillText,
                  isSelected && styles.quickPillTextSelected,
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.inputRow}>
        <Text style={styles.inputLabel}>Exact amount</Text>
        <View style={[styles.inputBox, error ? styles.inputBoxError : null]}>
          <TextInput
            value={value}
            onChangeText={onChangeValue}
            keyboardType={keyboardType}
            placeholder={placeholder}
            placeholderTextColor={theme.colors.textMuted}
            accessibilityLabel={`${title} (${unitLabel})`}
            style={styles.input}
            maxLength={6}
            returnKeyType="done"
          />
          <Text style={styles.unit}>{unitLabel}</Text>
        </View>
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    ...theme.shadows.card,
  },
  cardError: {
    borderColor: theme.colors.danger,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  titleColumn: {
    flex: 1,
  },
  title: {
    ...theme.typography.heading,
    color: theme.colors.text,
  },
  hint: {
    marginTop: 2,
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  quickRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  quickPill: {
    flex: 1,
    minHeight: 44,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: theme.spacing.sm,
  },
  quickPillSelected: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  quickPillText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  quickPillTextSelected: {
    color: theme.colors.primaryDark,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  inputLabel: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    minHeight: 42,
    minWidth: 132,
  },
  inputBoxError: {
    borderColor: theme.colors.danger,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.text,
    paddingVertical: 6,
    textAlign: 'right',
    minWidth: 44,
  },
  unit: {
    marginLeft: 6,
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  errorText: {
    ...theme.typography.caption,
    color: theme.colors.danger,
  },
  pressed: {
    opacity: 0.82,
  },
});
