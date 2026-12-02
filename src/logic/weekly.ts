import {
  addDays,
  diffCalendarDays,
  getMondayOfWeek,
  getSundayOfWeek,
  getTodayDateString,
  isValidDateString,
} from '../lib/dates';
import { MAX_DAILY_SCORE, getAvatarStateFromPercentage } from './scoring';
import {
  AvatarState,
  DailyEntry,
  HabitConsistencyItem,
  HabitKey,
  WeeklyReflectionCategory,
  WeeklySummary,
} from '../types';

export const STREAK_POLICY_DESCRIPTION =
  'Every calendar day with a saved check-in or a weekly rest day counts toward your streak. Rest days preserve your streak and are excluded from your average score so taking a rest day never pulls down your numbers. If you have not checked in yet today, your active streak through yesterday stays intact until the end of today.';

const HABIT_LABELS: Record<HabitKey, string> = {
  sleep: 'Sleep',
  movement: 'Movement',
  study: 'Study / Work',
  water: 'Water',
};

const HABIT_ORDER: ReadonlyArray<HabitKey> = ['sleep', 'movement', 'study', 'water'];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Computes current active streak and longest historical streak across all stored entries.
 * Both regular check-ins and rest days count as active days and preserve streak continuity.
 */
export function calculateStreaks(
  entries: DailyEntry[],
  referenceDate: string = getTodayDateString()
): { currentStreak: number; longestStreak: number } {
  if (!isValidDateString(referenceDate)) {
    throw new Error(`Invalid reference date for calculateStreaks: "${referenceDate}"`);
  }

  const uniqueDates = Array.from(
    new Set(entries.map((entry) => entry.date).filter((date) => isValidDateString(date)))
  ).sort((a, b) => a.localeCompare(b));

  if (uniqueDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const dateSet = new Set(uniqueDates);

  // Longest streak across all unique valid entry dates
  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueDates.length; i += 1) {
    if (diffCalendarDays(uniqueDates[i - 1], uniqueDates[i]) === 1) {
      running += 1;
      if (running > longestStreak) {
        longestStreak = running;
      }
    } else {
      running = 1;
    }
  }

  // Current streak: start from referenceDate if logged, else yesterday
  const yesterday = addDays(referenceDate, -1);
  let cursor: string | null = null;
  if (dateSet.has(referenceDate)) {
    cursor = referenceDate;
  } else if (dateSet.has(yesterday)) {
    cursor = yesterday;
  }

  let currentStreak = 0;
  while (cursor !== null && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  return { currentStreak, longestStreak };
}

function buildEmptyHabitConsistency(checkInDays: number): Record<HabitKey, HabitConsistencyItem> {
  return {
    sleep: {
      habit: 'sleep',
      label: HABIT_LABELS.sleep,
      consistentDays: 0,
      fullDays: 0,
      checkInDays,
      averagePoints: 0,
      consistencyRate: 0,
    },
    movement: {
      habit: 'movement',
      label: HABIT_LABELS.movement,
      consistentDays: 0,
      fullDays: 0,
      checkInDays,
      averagePoints: 0,
      consistencyRate: 0,
    },
    study: {
      habit: 'study',
      label: HABIT_LABELS.study,
      consistentDays: 0,
      fullDays: 0,
      checkInDays,
      averagePoints: 0,
      consistencyRate: 0,
    },
    water: {
      habit: 'water',
      label: HABIT_LABELS.water,
      consistentDays: 0,
      fullDays: 0,
      checkInDays,
      averagePoints: 0,
      consistencyRate: 0,
    },
  };
}

function resolveReflection(
  checkInDays: number,
  restDayCount: number,
  weeklyPercentage: number
): { category: WeeklyReflectionCategory; message: string } {
  if (checkInDays === 0 && restDayCount === 0) {
    return {
      category: 'empty',
      message: "A fresh week is open whenever you're ready to check in.",
    };
  }

  if (checkInDays === 0 && restDayCount > 0) {
    return {
      category: 'resting',
      message: 'You gave yourself space to rest this week. That counts too.',
    };
  }

  if (restDayCount > 0 && checkInDays > 0) {
    return {
      category: 'balanced_with_rest',
      message: 'Your week included both effort and rest.',
    };
  }

  if (checkInDays >= 4 && weeklyPercentage >= 70) {
    return {
      category: 'strong',
      message: 'You made steady space for your routine this week.',
    };
  }

  if (checkInDays >= 3) {
    return {
      category: 'steady',
      message: 'You showed up for your routine across the week.',
    };
  }

  return {
    category: 'starting',
    message: 'A few small moments of consistency can matter.',
  };
}

/**
 * Summarizes the Monday-Sunday week containing `referenceDate` using only real stored entries.
 */
export function calculateWeeklySummary(
  allEntries: DailyEntry[],
  referenceDate: string = getTodayDateString()
): WeeklySummary {
  if (!isValidDateString(referenceDate)) {
    throw new Error(`Invalid reference date for calculateWeeklySummary: "${referenceDate}"`);
  }

  const weekStart = getMondayOfWeek(referenceDate);
  const weekEnd = getSundayOfWeek(referenceDate);

  const dedupedWeek = new Map<string, DailyEntry>();
  for (const entry of allEntries) {
    if (isValidDateString(entry.date) && entry.date >= weekStart && entry.date <= weekEnd) {
      dedupedWeek.set(entry.date, entry);
    }
  }

  const entries = Array.from(dedupedWeek.values()).sort((a, b) => a.date.localeCompare(b.date));
  const checkInEntries = entries.filter((entry) => !entry.isRestDay);
  const restEntries = entries.filter((entry) => entry.isRestDay);

  const checkInDays = checkInEntries.length;
  const restDayCount = restEntries.length;
  const restDayDate = restEntries.length > 0 ? restEntries[restEntries.length - 1].date : null;
  const loggedDays = entries.length;

  const totalScoreSum = checkInEntries.reduce((sum, entry) => sum + entry.totalScore, 0);
  const averageScore = checkInDays > 0 ? round1(totalScoreSum / checkInDays) : 0;
  const weeklyPercentage = checkInDays > 0 ? Math.round((averageScore / MAX_DAILY_SCORE) * 100) : 0;

  const { currentStreak, longestStreak } = calculateStreaks(allEntries, referenceDate);

  const habitConsistency = buildEmptyHabitConsistency(checkInDays);
  if (checkInDays > 0) {
    for (const habit of HABIT_ORDER) {
      let consistentDays = 0;
      let fullDays = 0;
      let pointsSum = 0;

      for (const entry of checkInEntries) {
        const pts = entry.habitScores[habit];
        pointsSum += pts;
        if (pts >= 1) {
          consistentDays += 1;
        }
        if (pts === 2) {
          fullDays += 1;
        }
      }

      habitConsistency[habit] = {
        habit,
        label: HABIT_LABELS[habit],
        consistentDays,
        fullDays,
        checkInDays,
        averagePoints: round1(pointsSum / checkInDays),
        consistencyRate: Math.round((consistentDays / checkInDays) * 100),
      };
    }
  }

  let weeklyAvatarState: AvatarState;
  if (loggedDays === 0) {
    weeklyAvatarState = 'steady';
  } else if (checkInDays === 0 && restDayCount > 0) {
    weeklyAvatarState = 'recovering';
  } else {
    weeklyAvatarState = getAvatarStateFromPercentage(weeklyPercentage, false);
  }

  const reflection = resolveReflection(checkInDays, restDayCount, weeklyPercentage);

  return {
    weekStart,
    weekEnd,
    entries,
    checkInDays,
    restDayCount,
    restDayDate,
    loggedDays,
    averageScore,
    weeklyPercentage,
    currentStreak,
    longestStreak,
    habitConsistency,
    weeklyAvatarState,
    reflectionCategory: reflection.category,
    reflectionMessage: reflection.message,
  };
}

function formatDayPlural(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

const HABIT_WIN_COPY: Record<HabitKey, { full: string; steady: string }> = {
  sleep: { full: 'slept 7+ hours', steady: 'slept 6+ hours' },
  movement: { full: 'moved 30+ minutes', steady: 'moved 15+ minutes' },
  study: { full: 'studied or focused 60+ minutes', steady: 'studied or focused 20+ minutes' },
  water: { full: 'had 8+ glasses of water', steady: 'had 4+ glasses of water' },
};

/**
 * Generates up to 3 honest, data-backed wins when at least 3 days are logged this week.
 * Returns an empty list when fewer than 3 days are logged.
 */
export function getWeeklyHighlights(summary: WeeklySummary): string[] {
  if (summary.loggedDays < 3) {
    return [];
  }

  const habitWins: Array<{ weight: number; text: string }> = [];

  for (const habit of HABIT_ORDER) {
    const item = summary.habitConsistency[habit];
    if (item.fullDays >= 3) {
      habitWins.push({
        weight: item.fullDays * 2 + 1,
        text: `You ${HABIT_WIN_COPY[habit].full} on ${formatDayPlural(item.fullDays)}.`,
      });
    } else if (item.consistentDays >= 2) {
      habitWins.push({
        weight: item.consistentDays * 2,
        text: `You ${HABIT_WIN_COPY[habit].steady} on ${formatDayPlural(item.consistentDays)}.`,
      });
    }
  }

  habitWins.sort((a, b) => b.weight - a.weight);

  const highlights: string[] = habitWins.slice(0, 2).map((item) => item.text);

  if (summary.currentStreak >= 3) {
    highlights.push(`You built a ${summary.currentStreak}-day routine streak.`);
  } else if (summary.restDayCount > 0) {
    highlights.push('You made room for a weekly rest day.');
  }

  if (highlights.length < 2 && habitWins.length > highlights.length) {
    for (const win of habitWins) {
      if (!highlights.includes(win.text) && highlights.length < 3) {
        highlights.push(win.text);
      }
    }
  }

  if (highlights.length < 2) {
    highlights.push(`You logged ${formatDayPlural(summary.loggedDays)} this week.`);
  }

  return highlights.slice(0, 3);
}
