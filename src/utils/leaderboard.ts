import {
  CompetitiveDifficulty,
  GlobalLeaderboardEntry,
  HistoryRecord,
  UserProfile
} from '../types';
import { isCompeteEnabled } from './profile';

export const COMPETITIVE_DIFFICULTIES: { id: CompetitiveDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'extreme', label: 'Extreme' },
  { id: 'code', label: 'Code Mode' }
];

export const COMPETITIVE_DIFFICULTY_IDS: CompetitiveDifficulty[] = COMPETITIVE_DIFFICULTIES.map(
  (item) => item.id
);

export const LOCAL_PUBLISHED_LEADERBOARD_KEY = 'kinetictype_published_leaderboard_v1';

export const SEED_GLOBAL_LEADERBOARD: GlobalLeaderboardEntry[] = [];

export function sortLeaderboardEntries(entries: GlobalLeaderboardEntry[]): GlobalLeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.wpm !== a.wpm) return b.wpm - a.wpm;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
  });
}

/**
 * Selects the single highest-scoring user run per competitive difficulty (Easy, Medium, Hard, Extreme, Code Mode).
 */
export function selectBestRunsByDifficulty(
  historyRecords: HistoryRecord[]
): Map<CompetitiveDifficulty, HistoryRecord> {
  const bestByDifficulty = new Map<CompetitiveDifficulty, HistoryRecord>();

  for (const rec of historyRecords) {
    if (!rec.isUser || rec.wpm <= 0) continue;
    const rawDiff = rec.difficulty as string;
    const normalizedDiff =
      rawDiff === 'symbols' || rawDiff === 'numbers' ? 'extreme' : rawDiff;
    if (!COMPETITIVE_DIFFICULTY_IDS.includes(normalizedDiff as CompetitiveDifficulty)) continue;

    const diff = normalizedDiff as CompetitiveDifficulty;
    const normalizedRec = rawDiff === diff ? rec : { ...rec, difficulty: diff };
    const prev = bestByDifficulty.get(diff);
    if (
      !prev ||
      normalizedRec.wpm > prev.wpm ||
      (normalizedRec.wpm === prev.wpm && normalizedRec.accuracy > prev.accuracy) ||
      (normalizedRec.wpm === prev.wpm &&
        normalizedRec.accuracy === prev.accuracy &&
        new Date(normalizedRec.completedAt).getTime() > new Date(prev.completedAt).getTime())
    ) {
      bestByDifficulty.set(diff, normalizedRec);
    }
  }

  return bestByDifficulty;
}

export function getProfileLeaderboardIdentity(profile: UserProfile): string {
  if (profile.uid && profile.uid.trim()) return profile.uid.trim();
  const normalizedName = profile.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const normalizedEmail = profile.email.trim().toLowerCase();
  if (normalizedEmail) return `local_${normalizedEmail}`;
  return `local_${normalizedName || 'guest'}`;
}

export function createLeaderboardEntryFromRecord(
  profile: UserProfile,
  record: HistoryRecord,
  source: 'cloud' | 'local' = 'local'
): GlobalLeaderboardEntry | null {
  if (!COMPETITIVE_DIFFICULTY_IDS.includes(record.difficulty as CompetitiveDifficulty)) {
    return null;
  }
  const difficulty = record.difficulty as CompetitiveDifficulty;
  const uid = getProfileLeaderboardIdentity(profile);
  const safeName = profile.name.trim().length >= 2 ? profile.name.trim().slice(0, 60) : 'Typist';

  return {
    id: `${uid}_${difficulty}`,
    uid,
    name: safeName,
    level: Math.max(1, Math.round(profile.level || 1)),
    avatarColor: profile.avatarColor || 'cyan',
    difficulty,
    wpm: Math.max(0, Math.min(350, Math.round(record.wpm))),
    accuracy: Math.max(0, Math.min(100, Math.round(record.accuracy))),
    consistency: Math.max(0, Math.min(100, Number(record.consistency) || 0)),
    cpm: Math.max(0, Math.min(2000, Math.round(record.cpm))),
    durationSec: Math.max(10, Math.min(3600, Math.round(record.durationSec || 60))),
    completedAt: record.completedAt,
    isCurrentUser: true,
    source
  };
}

export function loadPublishedLocalLeaderboard(): GlobalLeaderboardEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_PUBLISHED_LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is GlobalLeaderboardEntry =>
        Boolean(item && typeof item.id === 'string' && typeof item.uid === 'string')
    );
  } catch {
    return [];
  }
}

export function savePublishedLocalLeaderboard(entries: GlobalLeaderboardEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_PUBLISHED_LEADERBOARD_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage errors
  }
}

export function publishUserToLocalLeaderboard(
  profile: UserProfile,
  historyRecords: HistoryRecord[]
): GlobalLeaderboardEntry[] {
  const existing = loadPublishedLocalLeaderboard();
  const uid = getProfileLeaderboardIdentity(profile);

  if (!isCompeteEnabled(profile)) {
    const filtered = existing.filter((entry) => entry.uid !== uid);
    savePublishedLocalLeaderboard(filtered);
    return filtered;
  }

  const bestMap = selectBestRunsByDifficulty(historyRecords);
  const byId = new Map<string, GlobalLeaderboardEntry>();
  for (const item of existing) {
    if (item.uid === uid) {
      // Refresh display metadata on existing entries for this user
      byId.set(item.id, {
        ...item,
        name: profile.name.trim().length >= 2 ? profile.name.trim().slice(0, 60) : item.name,
        level: Math.max(1, Math.round(profile.level || 1)),
        avatarColor: profile.avatarColor || 'cyan'
      });
    } else {
      byId.set(item.id, item);
    }
  }

  bestMap.forEach((record) => {
    const nextEntry = createLeaderboardEntryFromRecord(profile, record, 'local');
    if (!nextEntry) return;
    const prev = byId.get(nextEntry.id);
    if (
      !prev ||
      nextEntry.wpm > prev.wpm ||
      (nextEntry.wpm === prev.wpm && nextEntry.accuracy >= prev.accuracy)
    ) {
      byId.set(nextEntry.id, nextEntry);
    }
  });

  const nextAll = sortLeaderboardEntries(Array.from(byId.values()));
  savePublishedLocalLeaderboard(nextAll);
  return nextAll;
}

export function removeUserFromLocalLeaderboard(profile: UserProfile): GlobalLeaderboardEntry[] {
  const uid = getProfileLeaderboardIdentity(profile);
  const nextAll = loadPublishedLocalLeaderboard().filter((entry) => entry.uid !== uid);
  savePublishedLocalLeaderboard(nextAll);
  return nextAll;
}

/**
 * Merges published entries (cloud or local) with the active user's best run for a difficulty,
 * ensuring all other users are preserved and deduplicated by uid while keeping the highest score.
 */
export function mergeLeaderboardEntries(
  publishedEntries: GlobalLeaderboardEntry[],
  difficulty: CompetitiveDifficulty,
  profile: UserProfile,
  historyRecords: HistoryRecord[]
): GlobalLeaderboardEntry[] {
  const currentUid = getProfileLeaderboardIdentity(profile);
  const byUid = new Map<string, GlobalLeaderboardEntry>();

  for (const entry of publishedEntries) {
    if (entry.difficulty !== difficulty) continue;
    const isMe = Boolean(
      (profile.uid && entry.uid === profile.uid) || entry.uid === currentUid
    );
    byUid.set(entry.uid, {
      ...entry,
      isCurrentUser: isMe
    });
  }

  if (isCompeteEnabled(profile)) {
    const bestMap = selectBestRunsByDifficulty(historyRecords);
    const bestRecord = bestMap.get(difficulty);
    if (bestRecord) {
      const candidate = createLeaderboardEntryFromRecord(profile, bestRecord, 'local');
      if (candidate) {
        const existing = byUid.get(candidate.uid);
        if (
          !existing ||
          candidate.wpm > existing.wpm ||
          (candidate.wpm === existing.wpm && candidate.accuracy > existing.accuracy)
        ) {
          byUid.set(candidate.uid, {
            ...candidate,
            source: existing?.source ?? candidate.source,
            isCurrentUser: true
          });
        } else {
          byUid.set(candidate.uid, {
            ...existing,
            name: candidate.name,
            level: Math.max(existing.level, candidate.level),
            avatarColor: candidate.avatarColor,
            isCurrentUser: true
          });
        }
      }
    }
  } else {
    byUid.delete(currentUid);
    if (profile.uid) byUid.delete(profile.uid);
  }

  return sortLeaderboardEntries(Array.from(byUid.values()));
}

/**
 * Builds the local-fallback Global Leaderboard per difficulty, including ALL locally published users
 * plus the active user's best run if they are competing.
 */
export function buildLocalLeaderboardForDifficulty(
  difficulty: CompetitiveDifficulty,
  profile: UserProfile,
  historyRecords: HistoryRecord[],
  publishedLocalEntries?: GlobalLeaderboardEntry[]
): GlobalLeaderboardEntry[] {
  const stored = publishedLocalEntries ?? loadPublishedLocalLeaderboard();
  const base = [...SEED_GLOBAL_LEADERBOARD, ...stored];
  return mergeLeaderboardEntries(base, difficulty, profile, historyRecords);
}
