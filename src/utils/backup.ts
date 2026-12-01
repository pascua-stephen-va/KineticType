import {
  Difficulty,
  HistoryRecord,
  KineticTypeBackupBundle,
  PacerSettings,
  PersistentKeyStat,
  UserProfile
} from '../types';
import { mergeKeyStatMaps } from './heatmap';
import { DEFAULT_GUEST_PROFILE } from './profile';

const VALID_DIFFICULTIES = new Set<Difficulty>([
  'easy',
  'medium',
  'hard',
  'extreme',
  'code',
  'custom'
]);
const VALID_AVATAR_COLORS = new Set(['cyan', 'emerald', 'amber', 'rose', 'indigo']);

export function createBackupBundle(params: {
  profile: UserProfile;
  historyRecords: HistoryRecord[];
  keyStats: Record<string, PersistentKeyStat>;
  customPassage?: string;
  pacerSettings?: PacerSettings;
}): KineticTypeBackupBundle {
  return {
    schemaVersion: 1,
    source: 'KineticType',
    exportedAt: new Date().toISOString(),
    profile: { ...params.profile },
    historyRecords: [...params.historyRecords],
    keyStats: { ...params.keyStats },
    customPassage: params.customPassage,
    pacerSettings: params.pacerSettings
  };
}

export function serializeBackupBundle(bundle: KineticTypeBackupBundle): string {
  return JSON.stringify(bundle, null, 2);
}

export function formatBackupFilename(dateStamp?: string): string {
  const stamp = (dateStamp ?? new Date().toISOString().slice(0, 10)).replace(/[^0-9-]/g, '');
  return `kinetictype-profile-backup-${stamp}.json`;
}

export type ParseBackupResult =
  | { ok: true; bundle: KineticTypeBackupBundle }
  | { ok: false; error: string };

function sanitizeHistoryRecord(raw: unknown): HistoryRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim()) return null;
  if (typeof r.name !== 'string' || !r.name.trim()) return null;

  const rawDifficulty = r.difficulty === 'symbols' || r.difficulty === 'numbers' ? 'extreme' : r.difficulty;
  const difficulty = VALID_DIFFICULTIES.has(rawDifficulty as Difficulty)
    ? (rawDifficulty as Difficulty)
    : 'medium';

  const mode = r.mode === 'blind' || r.mode === 'tester' ? r.mode : 'benchmark';
  const osLayout = r.osLayout === 'mac' ? 'mac' : 'win';

  return {
    id: r.id.trim().slice(0, 64),
    name: r.name.trim().slice(0, 60),
    wpm: Math.max(0, Math.min(350, Math.round(Number(r.wpm) || 0))),
    cpm: Math.max(0, Math.min(2000, Math.round(Number(r.cpm) || 0))),
    accuracy: Math.max(0, Math.min(100, Math.round(Number(r.accuracy) || 0))),
    consistency: Math.max(0, Math.min(100, Number(r.consistency) || 0)),
    correctChars: Math.max(0, Math.round(Number(r.correctChars) || 0)),
    errorChars: Math.max(0, Math.round(Number(r.errorChars) || 0)),
    totalTypedChars: Math.max(0, Math.round(Number(r.totalTypedChars) || 0)),
    difficulty,
    mode,
    durationSec: Math.max(10, Math.min(3600, Math.round(Number(r.durationSec) || 60))),
    elapsedSec: Math.max(1, Math.min(3600, Math.round(Number(r.elapsedSec) || 60))),
    osLayout,
    completedAt:
      typeof r.completedAt === 'string' && !Number.isNaN(new Date(r.completedAt).getTime())
        ? r.completedAt
        : new Date().toISOString(),
    isUser: Boolean(r.isUser)
  };
}

function sanitizeKeyStats(raw: unknown): Record<string, PersistentKeyStat> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, PersistentKeyStat> = {};
  for (const [code, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const s = val as Record<string, unknown>;
    const hits = Math.max(0, Math.round(Number(s.hits) || 0));
    if (hits <= 0) continue;
    result[code.slice(0, 32)] = {
      code: code.slice(0, 32),
      label: typeof s.label === 'string' && s.label.trim() ? s.label.trim().slice(0, 12) : code,
      hits,
      errors: Math.max(0, Math.min(hits, Math.round(Number(s.errors) || 0))),
      totalLatencyMs: Math.max(0, Math.round(Number(s.totalLatencyMs) || hits * 150)),
      minLatencyMs: Math.max(1, Math.round(Number(s.minLatencyMs) || 80)),
      maxLatencyMs: Math.max(1, Math.round(Number(s.maxLatencyMs) || 300))
    };
  }
  return result;
}

export function parseBackupBundle(rawJson: string): ParseBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please choose a KineticType backup (.json).' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup file structure is unrecognized.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.source !== 'KineticType' || !obj.profile || typeof obj.profile !== 'object') {
    return {
      ok: false,
      error: 'This JSON file is not a valid KineticType profile backup bundle.'
    };
  }

  const rawProfile = obj.profile as Record<string, unknown>;
  const name = typeof rawProfile.name === 'string' ? rawProfile.name.trim().slice(0, 60) : '';
  if (name.length < 2) {
    return { ok: false, error: 'Backup profile is missing a valid display name.' };
  }

  const avatarColor = VALID_AVATAR_COLORS.has(String(rawProfile.avatarColor))
    ? String(rawProfile.avatarColor)
    : 'cyan';

  const profile: UserProfile = {
    ...DEFAULT_GUEST_PROFILE,
    isLoggedIn: Boolean(rawProfile.isLoggedIn),
    name,
    email: typeof rawProfile.email === 'string' ? rawProfile.email.trim().slice(0, 120) : '',
    level: Math.max(1, Math.min(999, Math.round(Number(rawProfile.level) || 1))),
    xp: Math.max(0, Math.round(Number(rawProfile.xp) || 0)),
    avatarColor,
    useDefaultPhoto: Boolean(rawProfile.useDefaultPhoto),
    competeOnLeaderboard: Boolean(rawProfile.competeOnLeaderboard),
    createdAt:
      typeof rawProfile.createdAt === 'string'
        ? rawProfile.createdAt
        : new Date().toISOString()
  };

  const rawHistory = Array.isArray(obj.historyRecords) ? obj.historyRecords : [];
  const historyRecords = rawHistory
    .map(sanitizeHistoryRecord)
    .filter((rec): rec is HistoryRecord => rec !== null);

  const keyStats = sanitizeKeyStats(obj.keyStats);

  const customPassage =
    typeof obj.customPassage === 'string' ? obj.customPassage.slice(0, 4000) : undefined;

  let pacerSettings: PacerSettings | undefined;
  if (obj.pacerSettings && typeof obj.pacerSettings === 'object') {
    const p = obj.pacerSettings as Record<string, unknown>;
    if (p.mode === 'off' || p.mode === 'pb' || p.mode === 'target') {
      pacerSettings = {
        mode: p.mode,
        targetWpm: Math.max(20, Math.min(240, Math.round(Number(p.targetWpm) || 80)))
      };
    }
  }

  return {
    ok: true,
    bundle: {
      schemaVersion: 1,
      source: 'KineticType',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      profile,
      historyRecords,
      keyStats,
      customPassage,
      pacerSettings
    }
  };
}

export function mergeBackupWithLocalState(params: {
  localProfile: UserProfile;
  localHistory: HistoryRecord[];
  localKeyStats: Record<string, PersistentKeyStat>;
  incoming: KineticTypeBackupBundle;
  strategy: 'merge' | 'replace';
}): {
  profile: UserProfile;
  historyRecords: HistoryRecord[];
  keyStats: Record<string, PersistentKeyStat>;
} {
  if (params.strategy === 'replace') {
    return {
      profile: params.incoming.profile,
      historyRecords: params.incoming.historyRecords,
      keyStats: params.incoming.keyStats
    };
  }

  // Merge: keep higher level/XP progression, union history by ID (preferring incoming metadata if duplicate), merge key stats
  const incomingHigher =
    params.incoming.profile.level > params.localProfile.level ||
    (params.incoming.profile.level === params.localProfile.level &&
      params.incoming.profile.xp > params.localProfile.xp);

  const profile: UserProfile = {
    ...params.localProfile,
    ...params.incoming.profile,
    level: incomingHigher ? params.incoming.profile.level : params.localProfile.level,
    xp: incomingHigher ? params.incoming.profile.xp : params.localProfile.xp
  };

  const historyMap = new Map<string, HistoryRecord>();
  for (const rec of params.localHistory) historyMap.set(rec.id, rec);
  for (const rec of params.incoming.historyRecords) historyMap.set(rec.id, rec);

  const historyRecords = Array.from(historyMap.values()).sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );

  const keyStats = mergeKeyStatMaps(params.localKeyStats, params.incoming.keyStats);

  return { profile, historyRecords, keyStats };
}
