import { DailyStreakState } from '../types';

export const DAILY_STREAK_STORAGE_KEY = 'kinetictype_daily_streak_v1';

export const DEFAULT_DAILY_STREAK: DailyStreakState = {
  currentStreak: 0,
  bestStreak: 0,
  lastCompletedDate: null,
  completedDates: []
};

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDeterministicDailySeed(dateKey: string, bankLength: number): number {
  if (bankLength <= 1) return 0;
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % bankLength;
}

function daysBetweenDateKeys(prevKey: string, nextKey: string): number {
  const [py, pm, pd] = prevKey.split('-').map(Number);
  const [ny, nm, nd] = nextKey.split('-').map(Number);
  const prevUtc = Date.UTC(py, (pm || 1) - 1, pd || 1);
  const nextUtc = Date.UTC(ny, (nm || 1) - 1, nd || 1);
  return Math.round((nextUtc - prevUtc) / 86_400_000);
}

export function recordDailyCompletion(
  state: DailyStreakState,
  todayKey: string = getLocalDateKey()
): DailyStreakState {
  if (state.lastCompletedDate === todayKey) {
    return state;
  }

  let nextCurrent = 1;
  if (state.lastCompletedDate) {
    const gap = daysBetweenDateKeys(state.lastCompletedDate, todayKey);
    if (gap === 1) {
      nextCurrent = state.currentStreak + 1;
    } else if (gap <= 0) {
      nextCurrent = Math.max(1, state.currentStreak);
    }
  }

  const nextBest = Math.max(state.bestStreak, nextCurrent);
  const nextDates = Array.from(new Set([...state.completedDates, todayKey])).slice(-90);

  return {
    currentStreak: nextCurrent,
    bestStreak: nextBest,
    lastCompletedDate: todayKey,
    completedDates: nextDates
  };
}

export function getActiveDailyStreakCount(
  state: DailyStreakState,
  todayKey: string = getLocalDateKey()
): number {
  if (!state.lastCompletedDate) return 0;
  const gap = daysBetweenDateKeys(state.lastCompletedDate, todayKey);
  if (gap > 1) return 0;
  return state.currentStreak;
}

export function loadStoredDailyStreak(): DailyStreakState {
  if (typeof window === 'undefined') return DEFAULT_DAILY_STREAK;
  try {
    const raw = window.localStorage.getItem(DAILY_STREAK_STORAGE_KEY);
    if (!raw) return DEFAULT_DAILY_STREAK;
    const parsed = JSON.parse(raw) as Partial<DailyStreakState>;
    return {
      currentStreak: Math.max(0, Number(parsed.currentStreak) || 0),
      bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
      lastCompletedDate:
        typeof parsed.lastCompletedDate === 'string' ? parsed.lastCompletedDate : null,
      completedDates: Array.isArray(parsed.completedDates)
        ? parsed.completedDates.filter((d): d is string => typeof d === 'string')
        : []
    };
  } catch {
    return DEFAULT_DAILY_STREAK;
  }
}

export function saveStoredDailyStreak(state: DailyStreakState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DAILY_STREAK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}
