import {
  calculateHabitScores,
  createDailyEntryFromInput,
  createRestDayEntry,
  evaluateCheckIn,
  getAvatarStateFromPercentage,
  scoreCheckIn,
  scoreHabitPoints,
} from '../src/logic/scoring';

describe('scoreCheckIn and habit boundary rules', () => {
  it('awards 0 points when all habits are below the lower threshold (0% minimum score)', () => {
    const result = scoreCheckIn({
      sleepHours: 0,
      moveMinutes: 0,
      studyMinutes: 0,
      waterGlasses: 0,
    });
    expect(result).toEqual({ total: 0, max: 8, state: 'tired' });
  });

  it('awards 2 points per habit at or above full healthy thresholds (100% maximum score)', () => {
    const result = scoreCheckIn({
      sleepHours: 7,
      moveMinutes: 30,
      studyMinutes: 60,
      waterGlasses: 8,
    });
    expect(result).toEqual({ total: 8, max: 8, state: 'energized' });
  });

  it('accurately evaluates sleep boundaries (<6 => 0, 6..6.99 => 1, >=7 => 2)', () => {
    expect(
      calculateHabitScores({ sleepHours: 5.9, moveMinutes: 0, studyMinutes: 0, waterGlasses: 0 })
        .sleep
    ).toBe(0);
    expect(
      calculateHabitScores({ sleepHours: 6, moveMinutes: 0, studyMinutes: 0, waterGlasses: 0 })
        .sleep
    ).toBe(1);
    expect(
      calculateHabitScores({ sleepHours: 6.9, moveMinutes: 0, studyMinutes: 0, waterGlasses: 0 })
        .sleep
    ).toBe(1);
    expect(
      calculateHabitScores({ sleepHours: 7, moveMinutes: 0, studyMinutes: 0, waterGlasses: 0 })
        .sleep
    ).toBe(2);
  });

  it('accurately evaluates movement boundaries (<15 => 0, 15..29 => 1, >=30 => 2)', () => {
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 14, studyMinutes: 0, waterGlasses: 0 })
        .movement
    ).toBe(0);
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 15, studyMinutes: 0, waterGlasses: 0 })
        .movement
    ).toBe(1);
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 29, studyMinutes: 0, waterGlasses: 0 })
        .movement
    ).toBe(1);
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 30, studyMinutes: 0, waterGlasses: 0 })
        .movement
    ).toBe(2);
  });

  it('accurately evaluates study/work boundaries (<20 => 0, 20..59 => 1, >=60 => 2)', () => {
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 0, studyMinutes: 19, waterGlasses: 0 })
        .study
    ).toBe(0);
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 0, studyMinutes: 20, waterGlasses: 0 })
        .study
    ).toBe(1);
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 0, studyMinutes: 59, waterGlasses: 0 })
        .study
    ).toBe(1);
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 0, studyMinutes: 60, waterGlasses: 0 })
        .study
    ).toBe(2);
  });

  it('accurately evaluates water boundaries (<4 => 0, 4..7 => 1, >=8 => 2)', () => {
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 0, studyMinutes: 0, waterGlasses: 3 })
        .water
    ).toBe(0);
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 0, studyMinutes: 0, waterGlasses: 4 })
        .water
    ).toBe(1);
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 0, studyMinutes: 0, waterGlasses: 7 })
        .water
    ).toBe(1);
    expect(
      calculateHabitScores({ sleepHours: 0, moveMinutes: 0, studyMinutes: 0, waterGlasses: 8 })
        .water
    ).toBe(2);
  });
});

describe('percentage thresholds and rest-day avatar mapping', () => {
  it('maps exact percentage boundaries: 0%, 39%, 40%, 69%, 70%, 100%', () => {
    expect(getAvatarStateFromPercentage(0)).toBe('tired');
    expect(getAvatarStateFromPercentage(39)).toBe('tired');
    expect(getAvatarStateFromPercentage(40)).toBe('steady');
    expect(getAvatarStateFromPercentage(69)).toBe('steady');
    expect(getAvatarStateFromPercentage(70)).toBe('energized');
    expect(getAvatarStateFromPercentage(100)).toBe('energized');
  });

  it('maps discrete 0..8 daily totals accurately to percentages and states', () => {
    // 3 / 8 = 37.5% => tired
    expect(scoreHabitPoints({ sleep: 2, movement: 1, study: 0, water: 0 })).toEqual({
      total: 3,
      max: 8,
      percentage: 37.5,
      state: 'tired',
    });

    // 4 / 8 = 50% => steady
    expect(scoreHabitPoints({ sleep: 1, movement: 1, study: 1, water: 1 })).toEqual({
      total: 4,
      max: 8,
      percentage: 50,
      state: 'steady',
    });

    // 5 / 8 = 62.5% => steady
    expect(scoreHabitPoints({ sleep: 2, movement: 1, study: 1, water: 1 })).toEqual({
      total: 5,
      max: 8,
      percentage: 62.5,
      state: 'steady',
    });

    // 6 / 8 = 75% => energized
    expect(scoreHabitPoints({ sleep: 2, movement: 2, study: 1, water: 1 })).toEqual({
      total: 6,
      max: 8,
      percentage: 75,
      state: 'energized',
    });
  });

  it('overrides tired, steady, and energized states to recovering on a rest day', () => {
    expect(getAvatarStateFromPercentage(0, true)).toBe('recovering');
    expect(getAvatarStateFromPercentage(50, true)).toBe('recovering');
    expect(getAvatarStateFromPercentage(100, true)).toBe('recovering');

    const evaluatedRest = evaluateCheckIn(
      { sleepHours: 5, moveMinutes: 0, studyMinutes: 0, waterGlasses: 2 },
      { isRestDay: true }
    );
    expect(evaluatedRest.state).toBe('recovering');
    expect(evaluatedRest.total).toBe(0);

    const baseEntry = createDailyEntryFromInput('2026-12-01', {
      sleepHours: 7.5,
      moveMinutes: 30,
      studyMinutes: 60,
      waterGlasses: 8,
    });
    const restEntry = createRestDayEntry('2026-12-01', baseEntry);
    expect(restEntry.isRestDay).toBe(true);
    expect(restEntry.state).toBe('recovering');
    expect(restEntry.totalScore).toBe(8);
  });
});
