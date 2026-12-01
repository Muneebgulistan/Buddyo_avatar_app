export interface CheckInInput {
  sleepHours: number;
  moveMinutes: number;
  studyMinutes: number;
  waterGlasses: number;
}

export type AvatarState = 'energized' | 'steady' | 'tired' | 'recovering';

export interface ScoreResult {
  total: number;
  max: number;
  state: 'energized' | 'steady' | 'tired';
}

export function scoreCheckIn(input: CheckInInput): ScoreResult {
  let sleepScore = 0;
  if (input.sleepHours >= 7) {
    sleepScore = 2;
  } else if (input.sleepHours >= 6) {
    sleepScore = 1;
  }

  let moveScore = 0;
  if (input.moveMinutes >= 30) {
    moveScore = 2;
  } else if (input.moveMinutes >= 15) {
    moveScore = 1;
  }

  let studyScore = 0;
  if (input.studyMinutes >= 60) {
    studyScore = 2;
  } else if (input.studyMinutes >= 20) {
    studyScore = 1;
  }

  let waterScore = 0;
  if (input.waterGlasses >= 8) {
    waterScore = 2;
  } else if (input.waterGlasses >= 4) {
    waterScore = 1;
  }

  const total = sleepScore + moveScore + studyScore + waterScore;
  const max = 8;

  let state: 'energized' | 'steady' | 'tired';
  if (total >= max * 0.7) {
    state = 'energized';
  } else if (total >= max * 0.4) {
    state = 'steady';
  } else {
    state = 'tired';
  }

  return { total, max, state };
}

export function validateCheckIn(input: any): string | null {
  if (!input || typeof input !== 'object') {
    return 'Check-in data is missing.';
  }

  const fields = [
    { key: 'sleepHours', label: 'Sleep hours', max: 24 },
    { key: 'moveMinutes', label: 'Movement minutes', max: 600 },
    { key: 'studyMinutes', label: 'Study minutes', max: 960 },
    { key: 'waterGlasses', label: 'Water glasses', max: 30 },
  ];

  for (const field of fields) {
    const val = input[field.key];
    if (val === undefined || val === null || val === '') {
      return `${field.label} cannot be empty.`;
    }

    const num = Number(val);
    if (Number.isNaN(num)) {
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
