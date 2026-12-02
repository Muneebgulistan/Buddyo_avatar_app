export {
  MAX_DAILY_SCORE,
  MAX_HABIT_POINTS,
  calculateHabitScores,
  createDailyEntryFromInput,
  createRestDayEntry,
  evaluateCheckIn,
  getAvatarStateFromPercentage,
  scoreCheckIn,
  scoreHabitPoints,
  validateCheckIn,
  validateDailyEntry,
  validateHabitScores,
} from '../lib/scoring';

export type { AvatarState, CheckInInput, ScoreResult } from '../lib/scoring';
