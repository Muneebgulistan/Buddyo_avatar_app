import {
  createDailyEntryFromInput,
  validateCheckIn,
  validateDailyEntry,
  validateHabitScores,
} from '../src/logic/scoring';

describe('validateCheckIn', () => {
  const validInput = {
    sleepHours: 7.5,
    moveMinutes: 30,
    studyMinutes: 60,
    waterGlasses: 8,
  };

  it('accepts valid minimum (0) and maximum upper-bound inputs', () => {
    expect(
      validateCheckIn({
        sleepHours: 0,
        moveMinutes: 0,
        studyMinutes: 0,
        waterGlasses: 0,
      })
    ).toBeNull();

    expect(
      validateCheckIn({
        sleepHours: 24,
        moveMinutes: 600,
        studyMinutes: 960,
        waterGlasses: 30,
      })
    ).toBeNull();
  });

  it('rejects null, undefined, primitive, and array payloads', () => {
    expect(validateCheckIn(null)).toBe('Check-in data is missing.');
    expect(validateCheckIn(undefined)).toBe('Check-in data is missing.');
    expect(validateCheckIn([])).toBe('Check-in data is missing.');
    expect(validateCheckIn('invalid')).toBe('Check-in data is missing.');
  });

  it('rejects empty, undefined, null, and whitespace-only values', () => {
    expect(validateCheckIn({ ...validInput, sleepHours: '' })).toBe(
      'Sleep hours cannot be empty.'
    );
    expect(validateCheckIn({ ...validInput, sleepHours: '   ' })).toBe(
      'Sleep hours cannot be empty.'
    );
    expect(validateCheckIn({ ...validInput, moveMinutes: undefined })).toBe(
      'Movement minutes cannot be empty.'
    );
    expect(validateCheckIn({ ...validInput, studyMinutes: null })).toBe(
      'Study minutes cannot be empty.'
    );
  });

  it('rejects non-numeric strings, booleans, NaN, and Infinity', () => {
    expect(validateCheckIn({ ...validInput, sleepHours: 'abc' })).toBe(
      'Sleep hours must be a valid number.'
    );
    expect(validateCheckIn({ ...validInput, moveMinutes: true })).toBe(
      'Movement minutes must be a valid number.'
    );
    expect(validateCheckIn({ ...validInput, studyMinutes: Number.NaN })).toBe(
      'Study minutes must be a valid number.'
    );
    expect(validateCheckIn({ ...validInput, waterGlasses: Number.POSITIVE_INFINITY })).toBe(
      'Water glasses must be a valid number.'
    );
  });

  it('rejects negative values for every habit', () => {
    expect(validateCheckIn({ ...validInput, sleepHours: -0.5 })).toBe(
      'Sleep hours cannot be negative.'
    );
    expect(validateCheckIn({ ...validInput, moveMinutes: -1 })).toBe(
      'Movement minutes cannot be negative.'
    );
    expect(validateCheckIn({ ...validInput, studyMinutes: -10 })).toBe(
      'Study minutes cannot be negative.'
    );
    expect(validateCheckIn({ ...validInput, waterGlasses: -2 })).toBe(
      'Water glasses cannot be negative.'
    );
  });

  it('rejects values exceeding each habit maximum (24, 600, 960, 30)', () => {
    expect(validateCheckIn({ ...validInput, sleepHours: 24.1 })).toBe(
      'Sleep hours cannot exceed 24.'
    );
    expect(validateCheckIn({ ...validInput, moveMinutes: 601 })).toBe(
      'Movement minutes cannot exceed 600.'
    );
    expect(validateCheckIn({ ...validInput, studyMinutes: 961 })).toBe(
      'Study minutes cannot exceed 960.'
    );
    expect(validateCheckIn({ ...validInput, waterGlasses: 31 })).toBe(
      'Water glasses cannot exceed 30.'
    );
  });
});

describe('validateHabitScores and validateDailyEntry', () => {
  it('validates per-habit 0..2 integer scores', () => {
    expect(validateHabitScores({ sleep: 2, movement: 1, study: 0, water: 2 })).toBeNull();
    expect(validateHabitScores(null)).toBe('Habit scores are missing.');
    expect(validateHabitScores({ sleep: -1, movement: 1, study: 0, water: 2 })).toBe(
      'Sleep score cannot be negative.'
    );
    expect(validateHabitScores({ sleep: 3, movement: 1, study: 0, water: 2 })).toBe(
      'Sleep score cannot exceed 2.'
    );
    expect(validateHabitScores({ sleep: 1.5, movement: 1, study: 0, water: 2 })).toBe(
      'Sleep score must be an integer between 0 and 2.'
    );
  });

  it('validates complete daily entries and rejects tampered totals, invalid dates, or state mismatches', () => {
    const validEntry = createDailyEntryFromInput('2026-12-01', {
      sleepHours: 7,
      moveMinutes: 30,
      studyMinutes: 60,
      waterGlasses: 8,
    });
    expect(validateDailyEntry(validEntry)).toBeNull();

    // Invalid calendar date (2026 is not a leap year)
    expect(validateDailyEntry({ ...validEntry, date: '2026-02-29' })).toBe(
      'Daily entry has an invalid date.'
    );

    // Mismatched total score
    expect(validateDailyEntry({ ...validEntry, totalScore: 5 })).toBe(
      'Daily entry total score is invalid.'
    );

    // Rest day without recovering state
    expect(validateDailyEntry({ ...validEntry, isRestDay: true, state: 'energized' })).toBe(
      'Rest-day entry must use the recovering avatar state.'
    );

    // Non-rest day claiming recovering state
    expect(validateDailyEntry({ ...validEntry, isRestDay: false, state: 'recovering' })).toBe(
      'Non-rest-day entry cannot use the recovering avatar state.'
    );
  });
});
