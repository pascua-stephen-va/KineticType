import { PersistentKeyStat } from '../types';

export const KEY_STATS_STORAGE_KEY = 'kinetictype_keystats_v1';

export type AccuracyTier = 'nodata' | 'optimal' | 'moderate' | 'hotspot';
export type LatencyTier = 'nodata' | 'fast' | 'medium' | 'slow';

const CHAR_TO_CODE_MAP: Record<string, string> = {
  ' ': 'Space',
  '`': 'Backquote',
  '~': 'Backquote',
  '-': 'Minus',
  '_': 'Minus',
  '=': 'Equal',
  '+': 'Equal',
  '[': 'BracketLeft',
  '{': 'BracketLeft',
  ']': 'BracketRight',
  '}': 'BracketRight',
  '\\': 'Backslash',
  '|': 'Backslash',
  ';': 'Semicolon',
  ':': 'Semicolon',
  "'": 'Quote',
  '"': 'Quote',
  ',': 'Comma',
  '<': 'Comma',
  '.': 'Period',
  '>': 'Period',
  '/': 'Slash',
  '?': 'Slash',
  '!': 'Digit1',
  '@': 'Digit2',
  '#': 'Digit3',
  '$': 'Digit4',
  '%': 'Digit5',
  '^': 'Digit6',
  '&': 'Digit7',
  '*': 'Digit8',
  '(': 'Digit9',
  ')': 'Digit0'
};

export function mapCharToKeyCode(char: string): string | null {
  if (!char) return null;
  if (CHAR_TO_CODE_MAP[char]) return CHAR_TO_CODE_MAP[char];
  if (/^[a-zA-Z]$/.test(char)) return `Key${char.toUpperCase()}`;
  if (/^[0-9]$/.test(char)) return `Digit${char}`;
  return null;
}

export function getDisplayLabelForCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'SPACE';
  if (code === 'BracketLeft') return '[';
  if (code === 'BracketRight') return ']';
  if (code === 'Semicolon') return ';';
  if (code === 'Quote') return "'";
  if (code === 'Comma') return ',';
  if (code === 'Period') return '.';
  if (code === 'Slash') return '/';
  if (code === 'Minus') return '-';
  if (code === 'Equal') return '=';
  if (code === 'Backquote') return '`';
  if (code === 'Backslash') return '\\';
  return code;
}

export function recordKeyObservation(
  stats: Record<string, PersistentKeyStat>,
  code: string,
  latencyMs: number,
  isError: boolean
): Record<string, PersistentKeyStat> {
  if (!code) return stats;
  const clampedLatency = Math.max(20, Math.min(2000, Math.round(latencyMs)));
  const existing = stats[code];

  if (!existing) {
    return {
      ...stats,
      [code]: {
        code,
        label: getDisplayLabelForCode(code),
        hits: 1,
        errors: isError ? 1 : 0,
        totalLatencyMs: clampedLatency,
        minLatencyMs: clampedLatency,
        maxLatencyMs: clampedLatency
      }
    };
  }

  return {
    ...stats,
    [code]: {
      ...existing,
      hits: existing.hits + 1,
      errors: existing.errors + (isError ? 1 : 0),
      totalLatencyMs: existing.totalLatencyMs + clampedLatency,
      minLatencyMs: Math.min(existing.minLatencyMs, clampedLatency),
      maxLatencyMs: Math.max(existing.maxLatencyMs, clampedLatency)
    }
  };
}

export function mergeKeyStatMaps(
  base: Record<string, PersistentKeyStat>,
  incoming: Record<string, PersistentKeyStat>
): Record<string, PersistentKeyStat> {
  const merged: Record<string, PersistentKeyStat> = { ...base };
  for (const [code, stat] of Object.entries(incoming)) {
    if (!stat || typeof stat.hits !== 'number' || stat.hits <= 0) continue;
    const prev = merged[code];
    if (!prev) {
      merged[code] = { ...stat, code, label: stat.label || getDisplayLabelForCode(code) };
    } else {
      merged[code] = {
        code,
        label: prev.label || stat.label || getDisplayLabelForCode(code),
        hits: prev.hits + stat.hits,
        errors: prev.errors + stat.errors,
        totalLatencyMs: prev.totalLatencyMs + stat.totalLatencyMs,
        minLatencyMs: Math.min(prev.minLatencyMs, stat.minLatencyMs),
        maxLatencyMs: Math.max(prev.maxLatencyMs, stat.maxLatencyMs)
      };
    }
  }
  return merged;
}

export function computeKeyAccuracyPct(stat: PersistentKeyStat | undefined): number | null {
  if (!stat || stat.hits <= 0) return null;
  const correct = Math.max(0, stat.hits - stat.errors);
  return Math.round((correct / stat.hits) * 100);
}

export function computeKeyAvgLatencyMs(stat: PersistentKeyStat | undefined): number | null {
  if (!stat || stat.hits <= 0) return null;
  return Math.round(stat.totalLatencyMs / stat.hits);
}

export function getAccuracyTier(stat: PersistentKeyStat | undefined): AccuracyTier {
  const pct = computeKeyAccuracyPct(stat);
  if (pct === null) return 'nodata';
  if (pct >= 96) return 'optimal';
  if (pct >= 88) return 'moderate';
  return 'hotspot';
}

export function getLatencyTier(stat: PersistentKeyStat | undefined): LatencyTier {
  const avg = computeKeyAvgLatencyMs(stat);
  if (avg === null) return 'nodata';
  if (avg <= 145) return 'fast';
  if (avg <= 220) return 'medium';
  return 'slow';
}

export function summarizeHeatmapHotspots(stats: Record<string, PersistentKeyStat>): {
  trackedKeys: number;
  totalHits: number;
  worstAccuracy: { code: string; label: string; accuracyPct: number; errors: number } | null;
  slowestKey: { code: string; label: string; avgLatencyMs: number } | null;
} {
  let trackedKeys = 0;
  let totalHits = 0;
  let worstAccuracy: { code: string; label: string; accuracyPct: number; errors: number } | null = null;
  let slowestKey: { code: string; label: string; avgLatencyMs: number } | null = null;

  for (const stat of Object.values(stats)) {
    if (!stat || stat.hits <= 0) continue;
    trackedKeys += 1;
    totalHits += stat.hits;
    const acc = computeKeyAccuracyPct(stat) ?? 100;
    const avg = computeKeyAvgLatencyMs(stat) ?? 0;

    if (
      stat.errors > 0 &&
      (!worstAccuracy ||
        acc < worstAccuracy.accuracyPct ||
        (acc === worstAccuracy.accuracyPct && stat.errors > worstAccuracy.errors))
    ) {
      worstAccuracy = { code: stat.code, label: stat.label, accuracyPct: acc, errors: stat.errors };
    }

    if (!slowestKey || avg > slowestKey.avgLatencyMs) {
      slowestKey = { code: stat.code, label: stat.label, avgLatencyMs: avg };
    }
  }

  return { trackedKeys, totalHits, worstAccuracy, slowestKey };
}

// Seed realistic baseline telemetry so first-time users can immediately inspect the heatmap
export const DEFAULT_SEED_KEY_STATS: Record<string, PersistentKeyStat> = {
  KeyE: { code: 'KeyE', label: 'E', hits: 64, errors: 1, totalLatencyMs: 6912, minLatencyMs: 74, maxLatencyMs: 170 },
  KeyT: { code: 'KeyT', label: 'T', hits: 52, errors: 1, totalLatencyMs: 6240, minLatencyMs: 82, maxLatencyMs: 195 },
  KeyA: { code: 'KeyA', label: 'A', hits: 48, errors: 1, totalLatencyMs: 6144, minLatencyMs: 86, maxLatencyMs: 210 },
  KeyO: { code: 'KeyO', label: 'O', hits: 44, errors: 2, totalLatencyMs: 6424, minLatencyMs: 92, maxLatencyMs: 230 },
  KeyI: { code: 'KeyI', label: 'I', hits: 46, errors: 1, totalLatencyMs: 5750, minLatencyMs: 84, maxLatencyMs: 185 },
  KeyN: { code: 'KeyN', label: 'N', hits: 45, errors: 1, totalLatencyMs: 5670, minLatencyMs: 80, maxLatencyMs: 190 },
  KeyS: { code: 'KeyS', label: 'S', hits: 42, errors: 2, totalLatencyMs: 5880, minLatencyMs: 88, maxLatencyMs: 225 },
  KeyR: { code: 'KeyR', label: 'R', hits: 41, errors: 1, totalLatencyMs: 5248, minLatencyMs: 79, maxLatencyMs: 184 },
  KeyH: { code: 'KeyH', label: 'H', hits: 32, errors: 2, totalLatencyMs: 5184, minLatencyMs: 105, maxLatencyMs: 245 },
  KeyD: { code: 'KeyD', label: 'D', hits: 35, errors: 1, totalLatencyMs: 4655, minLatencyMs: 90, maxLatencyMs: 198 },
  KeyL: { code: 'KeyL', label: 'L', hits: 34, errors: 2, totalLatencyMs: 5440, minLatencyMs: 112, maxLatencyMs: 260 },
  KeyP: { code: 'KeyP', label: 'P', hits: 22, errors: 4, totalLatencyMs: 5588, minLatencyMs: 165, maxLatencyMs: 390 },
  KeyB: { code: 'KeyB', label: 'B', hits: 18, errors: 3, totalLatencyMs: 4212, minLatencyMs: 145, maxLatencyMs: 340 },
  KeyZ: { code: 'KeyZ', label: 'Z', hits: 10, errors: 2, totalLatencyMs: 2560, minLatencyMs: 180, maxLatencyMs: 375 },
  KeyQ: { code: 'KeyQ', label: 'Q', hits: 11, errors: 2, totalLatencyMs: 2772, minLatencyMs: 174, maxLatencyMs: 365 },
  KeyM: { code: 'KeyM', label: 'M', hits: 24, errors: 1, totalLatencyMs: 3720, minLatencyMs: 102, maxLatencyMs: 220 },
  KeyC: { code: 'KeyC', label: 'C', hits: 27, errors: 1, totalLatencyMs: 4104, minLatencyMs: 96, maxLatencyMs: 215 },
  KeyF: { code: 'KeyF', label: 'F', hits: 26, errors: 0, totalLatencyMs: 3224, minLatencyMs: 84, maxLatencyMs: 175 },
  KeyJ: { code: 'KeyJ', label: 'J', hits: 16, errors: 0, totalLatencyMs: 2048, minLatencyMs: 88, maxLatencyMs: 180 },
  KeyK: { code: 'KeyK', label: 'K', hits: 19, errors: 1, totalLatencyMs: 3135, minLatencyMs: 108, maxLatencyMs: 235 },
  KeyU: { code: 'KeyU', label: 'U', hits: 28, errors: 1, totalLatencyMs: 4312, minLatencyMs: 98, maxLatencyMs: 220 },
  KeyG: { code: 'KeyG', label: 'G', hits: 21, errors: 2, totalLatencyMs: 3843, minLatencyMs: 114, maxLatencyMs: 278 },
  KeyV: { code: 'KeyV', label: 'V', hits: 15, errors: 2, totalLatencyMs: 3075, minLatencyMs: 132, maxLatencyMs: 295 },
  Space: { code: 'Space', label: 'SPACE', hits: 86, errors: 1, totalLatencyMs: 8772, minLatencyMs: 68, maxLatencyMs: 162 },
  BracketLeft: { code: 'BracketLeft', label: '[', hits: 12, errors: 2, totalLatencyMs: 3180, minLatencyMs: 185, maxLatencyMs: 410 },
  Semicolon: { code: 'Semicolon', label: ';', hits: 14, errors: 1, totalLatencyMs: 2660, minLatencyMs: 132, maxLatencyMs: 290 }
};

export function loadStoredKeyStats(): Record<string, PersistentKeyStat> {
  if (typeof window === 'undefined') return DEFAULT_SEED_KEY_STATS;
  try {
    const raw = window.localStorage.getItem(KEY_STATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, PersistentKeyStat>;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SEED_KEY_STATS;
}

export function saveStoredKeyStats(stats: Record<string, PersistentKeyStat>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEY_STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}
