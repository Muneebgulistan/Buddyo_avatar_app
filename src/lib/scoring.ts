import {
  ActiveAvatarState,
  AvatarState,
  CheckInInput,
  DailyEntry,
  DetailedScoreResult,
  HabitKey,
  HabitPoint,
  HabitScores,
  ScoreResult,
} from '../types';
import { isValidDateString } from './dates';

export type { AvatarState, CheckInInput, ScoreResult };

export const MAX_HABIT_POINTS = 2;
export const MAX_DAILY_SCORE = 8;

const VALID_AVATAR_STATES: ReadonlySet<string> = new Set([
  'energized',
  'steady',
  'tired',
  'recovering',
]);

export function calculateHabitScores(input: CheckInInput): HabitScores {
  let sleep: HabitPoint = 0;
  if (input.sleepHours >= 7) {
    sleep = 2;
  } else if (input.sleepHours >= 6) {
    sleep = 1;
  }

  let movement: HabitPoint = 0;
  if (input.moveMinutes >= 30) {
    movement = 2;
  } else if (input.moveMinutes >= 15) {
    movement = 1;
  }

  let study: HabitPoint = 0;
  if (input.studyMinutes >= 60) {
    study = 2;
  } else if (input.studyMinutes >= 20) {
    study = 1;
  }

  let water: HabitPoint = 0;
  if (input.waterGlasses >= 8) {
    water = 2;
  } else if (input.waterGlasses >= 4) {
    water = 1;
  }

  return { sleep, movement, study, water };
}

export function getAvatarStateFromPercentage(
  percentage: number,
  isRestDay = false
): AvatarState {
  if (isRestDay) {
    return 'recovering';
  }
  if (percentage >= 70) {
    return 'energized';
  }
  if (percentage >= 40) {
    return 'steady';
  }
  return 'tired';
}

export function scoreCheckIn(input: CheckInInput): ScoreResult {
  const habits = calculateHabitScores(input);
  const total = habits.sleep + habits.movement + habits.study + habits.water;
  const max = MAX_DAILY_SCORE;

  let state: ActiveAvatarState;
  if (total >= max * 0.7) {
    state = 'energized';
  } else if (total >= max * 0.4) {
    state = 'steady';
  } else {
    state = 'tired';
  }

  return { total, max, state };
}

export function scoreHabitPoints(
  scores: HabitScores,
  options?: { isRestDay?: boolean }
): DetailedScoreResult {
  const isRestDay = Boolean(options?.isRestDay);
  const total = scores.sleep + scores.movement + scores.study + scores.water;
  const max = MAX_DAILY_SCORE;
  const percentage = Math.round(((total / max) * 100) * 100) / 100;
  const state = getAvatarStateFromPercentage(percentage, isRestDay);

  return {
    total,
    max,
    percentage,
    state,
  };
}

export function evaluateCheckIn(
  input: CheckInInput,
  options?: { isRestDay?: boolean }
): DetailedScoreResult & { habitScores: HabitScores } {
  const habitScores = calculateHabitScores(input);
  const detailed = scoreHabitPoints(habitScores, options);
  return {
    ...detailed,
    habitScores,
  };
}

const RAW_FIELDS: ReadonlyArray<{
  key: keyof CheckInInput;
  label: string;
  max: number;
}> = [
  { key: 'sleepHours', label: 'Sleep hours', max: 24 },
  { key: 'moveMinutes', label: 'Movement minutes', max: 600 },
  { key: 'studyMinutes', label: 'Study minutes', max: 960 },
  { key: 'waterGlasses', label: 'Water glasses', max: 30 },
];

export function validateCheckIn(input: unknown): string | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return 'Check-in data is missing.';
  }

  const record = input as Record<string, unknown>;

  for (const field of RAW_FIELDS) {
    const val = record[field.key];
    if (
      val === undefined ||
      val === null ||
      val === '' ||
      (typeof val === 'string' && val.trim() === '')
    ) {
      return `${field.label} cannot be empty.`;
    }

    if (typeof val !== 'number' && typeof val !== 'string') {
      return `${field.label} must be a valid number.`;
    }

    const num = Number(val);
    if (!Number.isFinite(num)) {
      return `${field.label} must be a valid number.`;
    }

    if (num < 0) {
      return `${field.label} cannot be negative.`;
    }

    if (num > field.max) {
      return `${field.label} cannot exceed ${field.max}.`;
    }
  }

  return null;
}

const HABIT_KEYS: ReadonlyArray<{ key: HabitKey; label: string }> = [
  { key: 'sleep', label: 'Sleep score' },
  { key: 'movement', label: 'Movement score' },
  { key: 'study', label: 'Study/work score' },
  { key: 'water', label: 'Water score' },
];

export function validateHabitScores(scores: unknown): string | null {
  if (!scores || typeof scores !== 'object' || Array.isArray(scores)) {
    return 'Habit scores are missing.';
  }

  const record = scores as Record<string, unknown>;
  for (const { key, label } of HABIT_KEYS) {
    const val = record[key];
    if (val === undefined || val === null) {
      return `${label} is missing.`;
    }
    if (typeof val !== 'number' || !Number.isFinite(val) || !Number.isInteger(val)) {
      return `${label} must be an integer between 0 and ${MAX_HABIT_POINTS}.`;
    }
    if (val < 0) {
      return `${label} cannot be negative.`;
    }
    if (val > MAX_HABIT_POINTS) {
      return `${label} cannot exceed ${MAX_HABIT_POINTS}.`;
    }
  }

  return null;
}

export function validateDailyEntry(entry: unknown): string | null {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    return 'Daily entry is missing.';
  }

  const record = entry as Record<string, unknown>;
  if (!isValidDateString(record.date)) {
    return 'Daily entry has an invalid date.';
  }

  if (typeof record.isRestDay !== 'boolean') {
    return 'Daily entry rest-day flag must be a boolean.';
  }

  const habitError = validateHabitScores(record.habitScores);
  if (habitError) {
    return habitError;
  }

  if (record.rawInput !== undefined) {
    const rawError = validateCheckIn(record.rawInput);
    if (rawError) {
      return rawError;
    }
  }

  const habits = record.habitScores as HabitScores;
  const expectedTotal = habits.sleep + habits.movement + habits.study + habits.water;

  if (
    typeof record.totalScore !== 'number' ||
    !Number.isFinite(record.totalScore) ||
    record.totalScore < 0 ||
    record.totalScore > MAX_DAILY_SCORE ||
    record.totalScore !== expectedTotal
  ) {
    return 'Daily entry total score is invalid.';
  }

  if (record.maxScore !== MAX_DAILY_SCORE) {
    return `Daily entry max score must be ${MAX_DAILY_SCORE}.`;
  }

  if (
    typeof record.percentage !== 'number' ||
    !Number.isFinite(record.percentage) ||
    record.percentage < 0 ||
    record.percentage > 100
  ) {
    return 'Daily entry percentage must be between 0 and 100.';
  }

  if (typeof record.state !== 'string' || !VALID_AVATAR_STATES.has(record.state)) {
    return 'Daily entry avatar state is invalid.';
  }

  if (record.isRestDay && record.state !== 'recovering') {
    return 'Rest-day entry must use the recovering avatar state.';
  }

  if (!record.isRestDay && record.state === 'recovering') {
    return 'Non-rest-day entry cannot use the recovering avatar state.';
  }

  return null;
}

export function createDailyEntryFromInput(
  date: string,
  input: CheckInInput,
  options?: { isRestDay?: boolean; now?: Date }
): DailyEntry {
  const validationError = validateCheckIn(input);
  if (validationError) {
    throw new Error(validationError);
  }
  if (!isValidDateString(date)) {
    throw new Error('Daily entry has an invalid date.');
  }

  const isRestDay = Boolean(options?.isRestDay);
  const evaluated = evaluateCheckIn(input, { isRestDay });

  return {
    date,
    rawInput: { ...input },
    habitScores: evaluated.habitScores,
    totalScore: evaluated.total,
    maxScore: evaluated.max,
    percentage: evaluated.percentage,
    state: evaluated.state,
    isRestDay,
    updatedAt: (options?.now ?? new Date()).toISOString(),
  };
}

export function createRestDayEntry(
  date: string,
  existingEntry?: DailyEntry | null,
  now: Date = new Date()
): DailyEntry {
  if (!isValidDateString(date)) {
    throw new Error('Daily entry has an invalid date.');
  }

  const habitScores: HabitScores = existingEntry
    ? { ...existingEntry.habitScores }
    : { sleep: 0, movement: 0, study: 0, water: 0 };

  const detailed = scoreHabitPoints(habitScores, { isRestDay: true });

  return {
    date,
    ...(existingEntry?.rawInput ? { rawInput: { ...existingEntry.rawInput } } : {}),
    habitScores,
    totalScore: detailed.total,
    maxScore: detailed.max,
    percentage: detailed.percentage,
    state: 'recovering',
    isRestDay: true,
    updatedAt: now.toISOString(),
  };
}
