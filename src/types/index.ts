export type AvatarState = 'energized' | 'steady' | 'tired' | 'recovering';

export type ActiveAvatarState = Exclude<AvatarState, 'recovering'>;

export type HabitKey = 'sleep' | 'movement' | 'study' | 'water';

export type HabitPoint = 0 | 1 | 2;

export interface CheckInInput {
  sleepHours: number;
  moveMinutes: number;
  studyMinutes: number;
  waterGlasses: number;
}

export interface HabitScores {
  sleep: HabitPoint;
  movement: HabitPoint;
  study: HabitPoint;
  water: HabitPoint;
}

export interface ScoreResult {
  total: number;
  max: number;
  state: ActiveAvatarState;
}

export interface DetailedScoreResult {
  total: number;
  max: number;
  percentage: number;
  state: AvatarState;
}

export type GoalType = 'routine' | 'fitness' | 'focus';

export type AgeRange = '13-15' | '16-17' | '18+';

export interface ReminderTime {
  hour: number;
  minute: number;
}

export interface UserProfile {
  name: string;
  goal: GoalType;
  ageRange?: AgeRange;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DailyEntry {
  /** Local calendar date formatted as YYYY-MM-DD */
  date: string;
  /** Raw numeric check-in values (optional on pure rest days) */
  rawInput?: CheckInInput;
  /** Individual habit scores (0..2 each) */
  habitScores: HabitScores;
  /** Sum of habit scores (0..8) */
  totalScore: number;
  /** Maximum possible daily score (8) */
  maxScore: number;
  /** Score percentage (0..100) */
  percentage: number;
  /** Resulting avatar state ('recovering' when isRestDay is true) */
  state: AvatarState;
  /** Whether this day was logged as the weekly rest day */
  isRestDay: boolean;
  /** ISO timestamp of creation/last update */
  updatedAt: string;
}

export interface RestDayState {
  /** Dates (YYYY-MM-DD) marked as rest days */
  restDates: string[];
  /** Most recent rest day date (YYYY-MM-DD) or null */
  lastRestDate: string | null;
}

export interface NotificationPreferences {
  enabled: boolean;
  reminderTime: ReminderTime;
  permissionStatus: 'undetermined' | 'granted' | 'denied';
  scheduledReminderId: string | null;
  /** Last entry date for which a welcome-back notification was already sent */
  lastWelcomeBackAnchorDate: string | null;
  /** Identifier for a scheduled future welcome-back notification */
  scheduledWelcomeBackId: string | null;
}

export interface HabitConsistencyItem {
  habit: HabitKey;
  label: string;
  /** Days in the week with at least 1 point on non-rest check-ins */
  consistentDays: number;
  /** Days in the week with full 2 points on non-rest check-ins */
  fullDays: number;
  /** Total non-rest check-in days in the week */
  checkInDays: number;
  /** Average points out of 2 across non-rest check-ins (0 if none) */
  averagePoints: number;
  /** Percentage of check-in days where the habit reached >= 1 point (0..100) */
  consistencyRate: number;
}

export type WeeklyReflectionCategory =
  | 'empty'
  | 'resting'
  | 'balanced_with_rest'
  | 'strong'
  | 'steady'
  | 'starting';

export interface WeeklySummary {
  weekStart: string;
  weekEnd: string;
  entries: DailyEntry[];
  /** Non-rest check-in count in current Monday-Sunday week */
  checkInDays: number;
  /** Rest days used in current Monday-Sunday week (0 or 1) */
  restDayCount: number;
  /** Rest day date in current week if used */
  restDayDate: string | null;
  /** Total logged days in current week (checkInDays + restDayCount) */
  loggedDays: number;
  /** Average score out of 8 across non-rest check-ins (0 when checkInDays === 0) */
  averageScore: number;
  /** Weekly percentage (0..100) */
  weeklyPercentage: number;
  /** Current active consecutive-day streak (check-ins + rest days) */
  currentStreak: number;
  /** All-time longest consecutive-day streak (check-ins + rest days) */
  longestStreak: number;
  /** Per-habit consistency breakdown */
  habitConsistency: Record<HabitKey, HabitConsistencyItem>;
  /** Representative avatar state for the week */
  weeklyAvatarState: AvatarState;
  /** Deterministic reflection category */
  reflectionCategory: WeeklyReflectionCategory;
  /** Supportive, data-backed reflection message */
  reflectionMessage: string;
}
