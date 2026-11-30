import { Difficulty, HistoryRecord, PacerSettings } from '../types';

export const PACER_STORAGE_KEY = 'kinetictype_pacer_v1';

export const DEFAULT_PACER_SETTINGS: PacerSettings = {
  mode: 'off',
  targetWpm: 80
};

export interface GhostCaretPosition {
  totalChars: number;
  wordIndex: number;
  charIndex: number;
  reachedEnd: boolean;
}

/**
 * Resolves the user's personal best WPM for a given difficulty (falling back to overall user PB, then 65 WPM).
 */
export function getPersonalBestWpm(
  records: HistoryRecord[],
  difficulty: Difficulty,
  fallbackWpm = 65
): number {
  const userRecords = records.filter((rec) => rec.isUser && rec.wpm > 0);
  const byDifficulty = userRecords.filter((rec) => rec.difficulty === difficulty);
  const pool = byDifficulty.length > 0 ? byDifficulty : userRecords;

  if (pool.length === 0) return fallbackWpm;
  return pool.reduce((best, rec) => Math.max(best, rec.wpm), 0);
}

/**
 * Computes effective ghost pacer target WPM given settings and history records.
 */
export function resolveActivePacerWpm(
  settings: PacerSettings,
  records: HistoryRecord[],
  difficulty: Difficulty
): number | null {
  if (settings.mode === 'off') return null;
  if (settings.mode === 'pb') {
    return getPersonalBestWpm(records, difficulty);
  }
  return Math.max(20, Math.min(240, Math.round(settings.targetWpm)));
}

/**
 * Converts elapsed milliseconds and target WPM into character offset, then maps to (wordIndex, charIndex) in `words`.
 */
export function computeGhostCaretPosition(
  words: string[],
  elapsedMs: number,
  targetWpm: number
): GhostCaretPosition {
  if (words.length === 0 || elapsedMs <= 0 || targetWpm <= 0) {
    return { totalChars: 0, wordIndex: 0, charIndex: 0, reachedEnd: false };
  }

  const charsPerMs = (targetWpm * 5) / 60000;
  const totalChars = Math.max(0, Math.floor(elapsedMs * charsPerMs));

  let remaining = totalChars;
  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    const word = words[wIdx];
    const isLast = wIdx === words.length - 1;
    const slotCount = isLast ? word.length : word.length + 1;

    if (remaining < slotCount) {
      return {
        totalChars,
        wordIndex: wIdx,
        charIndex: remaining,
        reachedEnd: false
      };
    }
    remaining -= slotCount;
  }

  const lastIdx = words.length - 1;
  return {
    totalChars,
    wordIndex: lastIdx,
    charIndex: Math.max(0, words[lastIdx].length - 1),
    reachedEnd: true
  };
}

/**
 * Computes linear character index of the user's current typing cursor.
 */
export function computeUserLinearCharIndex(
  words: string[],
  wordIndex: number,
  charIndex: number
): number {
  let offset = 0;
  const safeWordIdx = Math.min(wordIndex, words.length);
  for (let i = 0; i < safeWordIdx; i++) {
    offset += words[i].length + 1;
  }
  return offset + Math.max(0, charIndex);
}

/**
 * Computes lead/lag delta in characters between the user and the ghost pacer.
 */
export function computePacerLeadDelta(userCharOffset: number, ghostCharOffset: number): {
  charDelta: number;
  status: 'ahead' | 'even' | 'behind';
  label: string;
} {
  const charDelta = userCharOffset - ghostCharOffset;
  if (Math.abs(charDelta) <= 2) {
    return { charDelta, status: 'even', label: 'Neck & Neck' };
  }
  if (charDelta > 0) {
    return { charDelta, status: 'ahead', label: `+${charDelta} ch ahead` };
  }
  return { charDelta, status: 'behind', label: `${charDelta} ch behind` };
}

export function loadStoredPacerSettings(): PacerSettings {
  if (typeof window === 'undefined') return DEFAULT_PACER_SETTINGS;
  try {
    const raw = window.localStorage.getItem(PACER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PacerSettings>;
      if (parsed && (parsed.mode === 'off' || parsed.mode === 'pb' || parsed.mode === 'target')) {
        return {
          mode: parsed.mode,
          targetWpm: Math.max(20, Math.min(240, Math.round(Number(parsed.targetWpm) || 80)))
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PACER_SETTINGS;
}

export function saveStoredPacerSettings(settings: PacerSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PACER_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}
