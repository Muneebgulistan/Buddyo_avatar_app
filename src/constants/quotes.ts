import { getTodayDateString } from '../lib/dates';
import { GoalType } from '../types';

export const GOAL_LABELS: Record<GoalType, string> = {
  routine: 'Build routine',
  fitness: 'Get fit',
  focus: 'Study better',
};

export const DAILY_QUOTES: Record<GoalType, ReadonlyArray<string>> = {
  routine: [
    'A gentle routine works better than a strict rule.',
    'Showing up on ordinary days is how habits stick.',
    'Small, repeatable choices carry more weight than big bursts.',
    'Consistency leaves room for slow mornings and quiet evenings.',
    'One steady step today keeps tomorrow lighter.',
    'Rest and rhythm belong in the same week.',
  ],
  fitness: [
    'Moving a little today is enough to keep your momentum warm.',
    'Your body benefits from patience more than pressure.',
    'A short walk or stretch still counts as caring for yourself.',
    'Energy grows when movement and rest work side by side.',
    'Listen to how you feel today and move at a kind pace.',
    'Steady movement over weeks beats pushing too hard once.',
  ],
  focus: [
    'A calm twenty minutes of focus can open the whole afternoon.',
    'Clarity often arrives after you start, not before.',
    'Stepping back to rest helps your mind hold what you learn.',
    'Good focus grows out of enough sleep and water.',
    'Progress in study comes from steady sessions, not late nights.',
    'Give your attention to one small block at a time.',
  ],
};

function hashDateString(dateStr: string): number {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i += 1) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Picks a deterministic quote for the user's goal and local calendar date.
 */
export function getDailyQuote(
  goal: GoalType,
  dateStr: string = getTodayDateString()
): string {
  const list = DAILY_QUOTES[goal] ?? DAILY_QUOTES.routine;
  const index = hashDateString(`${goal}:${dateStr}`) % list.length;
  return list[index];
}
