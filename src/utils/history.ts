import {
  DifficultyFilter,
  HistoryRecord,
  HistorySortBy,
  RankedHistoryRecord,
  TestSessionResult
} from '../types';

export const HISTORY_STORAGE_KEY = 'kinetictype_history_v1';
const LEGACY_LEADERBOARD_KEY = 'kinetictype_leaderboard';

export const DEFAULT_HISTORY_RECORDS: HistoryRecord[] = [
  {
    id: 'KT-90142-HAR',
    name: 'Elena Vance',
    wpm: 118,
    cpm: 598,
    accuracy: 99,
    consistency: 97.2,
    correctChars: 590,
    errorChars: 6,
    totalTypedChars: 596,
    difficulty: 'hard',
    mode: 'benchmark',
    durationSec: 60,
    elapsedSec: 60,
    osLayout: 'win',
    completedAt: '2026-11-28T14:22:00.000Z',
    isUser: false
  },
  {
    id: 'KT-88310-MED',
    name: 'Marcus Chen',
    wpm: 104,
    cpm: 530,
    accuracy: 98,
    consistency: 95.8,
    correctChars: 520,
    errorChars: 10,
    totalTypedChars: 530,
    difficulty: 'medium',
    mode: 'benchmark',
    durationSec: 60,
    elapsedSec: 60,
    osLayout: 'mac',
    completedAt: '2026-11-29T09:15:00.000Z',
    isUser: false
  },
  {
    id: 'KT-87504-MED',
    name: 'Priya Nair',
    wpm: 92,
    cpm: 474,
    accuracy: 97,
    consistency: 94.1,
    correctChars: 460,
    errorChars: 14,
    totalTypedChars: 474,
    difficulty: 'medium',
    mode: 'blind',
    durationSec: 60,
    elapsedSec: 60,
    osLayout: 'win',
    completedAt: '2026-11-29T18:40:00.000Z',
    isUser: false
  },
  {
    id: 'KT-84920-MED',
    name: 'Alex Rivera',
    wpm: 78,
    cpm: 412,
    accuracy: 98,
    consistency: 94.6,
    correctChars: 390,
    errorChars: 8,
    totalTypedChars: 398,
    difficulty: 'medium',
    mode: 'benchmark',
    durationSec: 60,
    elapsedSec: 60,
    osLayout: 'win',
    completedAt: '2026-11-30T10:05:00.000Z',
    isUser: true
  }
];

export function createHistoryRecordFromResult(
  result: TestSessionResult,
  name = 'Alex Rivera'
): HistoryRecord {
  return {
    id: result.id,
    name,
    wpm: result.wpm,
    cpm: result.cpm,
    accuracy: result.accuracy,
    consistency: result.consistency,
    correctChars: result.correctChars,
    errorChars: result.errorChars,
    totalTypedChars: result.totalTypedChars,
    difficulty: result.difficulty,
    mode: result.mode,
    durationSec: result.durationSec,
    elapsedSec: result.elapsedSec,
    osLayout: result.osLayout,
    completedAt: result.completedAt,
    isUser: true
  };
}

export function createResultFromHistoryRecord(record: HistoryRecord): TestSessionResult {
  const base = Math.max(20, record.wpm);
  return {
    id: record.id,
    wpm: record.wpm,
    cpm: record.cpm,
    accuracy: record.accuracy,
    consistency: record.consistency,
    correctChars: record.correctChars,
    errorChars: record.errorChars,
    totalTypedChars: record.totalTypedChars,
    durationSec: record.durationSec,
    elapsedSec: record.elapsedSec,
    difficulty: record.difficulty,
    mode: record.mode,
    osLayout: record.osLayout,
    wpmTimeline: [
      Math.round(base * 0.72),
      Math.round(base * 0.85),
      Math.round(base * 0.94),
      Math.round(base * 0.98),
      base,
      Math.round(base * 1.03),
      base
    ],
    trickyKeys: {
      slowest: null,
      mostErrored: null,
      fastest: null
    },
    completedAt: record.completedAt
  };
}

export function appendHistoryRecord(
  existing: HistoryRecord[],
  nextRecord: HistoryRecord
): HistoryRecord[] {
  const filtered = existing.filter((item) => item.id !== nextRecord.id);
  return [nextRecord, ...filtered];
}

export function removeHistoryRecord(
  existing: HistoryRecord[],
  recordId: string
): HistoryRecord[] {
  return existing.filter((item) => item.id !== recordId);
}

export function computeRankedRecords(
  records: HistoryRecord[],
  sortBy: HistorySortBy = 'recent',
  difficultyFilter: DifficultyFilter = 'all',
  onlyUserRecords = false
): RankedHistoryRecord[] {
  // Compute global leaderboard rank across all records by WPM desc, accuracy desc, date desc
  const rankedBySpeed = [...records].sort((a, b) => {
    if (b.wpm !== a.wpm) return b.wpm - a.wpm;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
  });

  const rankById = new Map<string, number>();
  rankedBySpeed.forEach((rec, index) => {
    rankById.set(rec.id, index + 1);
  });

  const filtered = records
    .filter((rec) => (difficultyFilter === 'all' ? true : rec.difficulty === difficultyFilter))
    .filter((rec) => (onlyUserRecords ? Boolean(rec.isUser) : true))
    .map((rec) => ({
      ...rec,
      rank: rankById.get(rec.id) ?? 1
    }));

  return filtered.sort((a, b) => {
    if (sortBy === 'wpm') {
      if (b.wpm !== a.wpm) return b.wpm - a.wpm;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    }
    return new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
  });
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const HISTORY_CSV_HEADERS = [
  'Assessment ID',
  'Completed At',
  'Typist',
  'Net WPM',
  'Gross CPM',
  'Accuracy (%)',
  'Consistency (%)',
  'Correct Chars',
  'Errors',
  'Total Chars',
  'Difficulty',
  'Mode',
  'Duration (s)',
  'Elapsed (s)',
  'OS Layout'
] as const;

export function serializeRecordsToCsv(records: HistoryRecord[]): string {
  const headerLine = HISTORY_CSV_HEADERS.map(escapeCsvCell).join(',');
  const rows = records.map((rec) =>
    [
      rec.id,
      rec.completedAt,
      rec.name,
      rec.wpm,
      rec.cpm,
      rec.accuracy,
      rec.consistency,
      rec.correctChars,
      rec.errorChars,
      rec.totalTypedChars,
      rec.difficulty,
      rec.mode,
      rec.durationSec,
      rec.elapsedSec,
      rec.osLayout
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headerLine, ...rows].join('\n');
}

export function serializeRecordsToJson(records: HistoryRecord[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      source: 'KineticType',
      totalRecords: records.length,
      records
    },
    null,
    2
  );
}

export function serializeSingleRecordToJson(record: HistoryRecord): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      source: 'KineticType',
      record
    },
    null,
    2
  );
}

export function formatRecordFilename(
  target: HistoryRecord | 'all',
  ext: 'csv' | 'json',
  dateStamp?: string
): string {
  const stamp = (dateStamp ?? new Date().toISOString().slice(0, 10)).replace(/[^0-9-]/g, '');
  if (target === 'all') {
    return `kinetictype-leaderboard-history-${stamp}.${ext}`;
  }
  const safeId = target.id.replace(/[^a-zA-Z0-9_-]/g, '');
  return `kinetictype-record-${safeId || 'session'}.${ext}`;
}

export function loadStoredHistory(): HistoryRecord[] {
  if (typeof window === 'undefined') return DEFAULT_HISTORY_RECORDS;
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as HistoryRecord[];
      }
    }
    // Migrate legacy leaderboard entries if present
    const legacyRaw = window.localStorage.getItem(LEGACY_LEADERBOARD_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Array<{
        id: string;
        name: string;
        wpm: number;
        accuracy: number;
        difficulty: HistoryRecord['difficulty'];
        durationSec: number;
        date: string;
        isUser?: boolean;
      }>;
      if (Array.isArray(legacy) && legacy.length > 0) {
        return legacy.map((entry) => ({
          id: entry.id,
          name: entry.name,
          wpm: entry.wpm,
          cpm: entry.wpm * 5,
          accuracy: entry.accuracy,
          consistency: 95,
          correctChars: Math.round((entry.wpm * 5 * entry.durationSec) / 60),
          errorChars: 0,
          totalTypedChars: Math.round((entry.wpm * 5 * entry.durationSec) / 60),
          difficulty: entry.difficulty,
          mode: 'benchmark',
          durationSec: entry.durationSec,
          elapsedSec: entry.durationSec,
          osLayout: 'win',
          completedAt: entry.date ? `${entry.date}T12:00:00.000Z` : new Date().toISOString(),
          isUser: entry.isUser
        }));
      }
    }
  } catch {
    // fallback to defaults if localStorage is unavailable or corrupt
  }
  return DEFAULT_HISTORY_RECORDS;
}

export function saveStoredHistory(records: HistoryRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore quota errors
  }
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
