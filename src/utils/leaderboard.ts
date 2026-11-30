import {
  CompetitiveDifficulty,
  GlobalLeaderboardEntry,
  HistoryRecord,
  UserProfile
} from '../types';

export const COMPETITIVE_DIFFICULTIES: { id: CompetitiveDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'code', label: 'Code Mode' }
];

export const SEED_GLOBAL_LEADERBOARD: GlobalLeaderboardEntry[] = [
  {
    id: 'seed_easy_1',
    uid: 'seed-1',
    name: 'Sora Takahashi',
    level: 19,
    avatarColor: 'cyan',
    difficulty: 'easy',
    wpm: 134,
    accuracy: 99,
    consistency: 97.4,
    cpm: 678,
    durationSec: 60,
    completedAt: '2026-11-28T11:20:00.000Z',
    source: 'local'
  },
  {
    id: 'seed_easy_2',
    uid: 'seed-2',
    name: 'Liam OConnor',
    level: 15,
    avatarColor: 'emerald',
    difficulty: 'easy',
    wpm: 118,
    accuracy: 98,
    consistency: 95.2,
    cpm: 598,
    durationSec: 60,
    completedAt: '2026-11-29T08:45:00.000Z',
    source: 'local'
  },
  {
    id: 'seed_med_1',
    uid: 'seed-3',
    name: 'Marcus Chen',
    level: 17,
    avatarColor: 'indigo',
    difficulty: 'medium',
    wpm: 109,
    accuracy: 98,
    consistency: 96.1,
    cpm: 552,
    durationSec: 60,
    completedAt: '2026-11-29T09:15:00.000Z',
    source: 'local'
  },
  {
    id: 'seed_med_2',
    uid: 'seed-4',
    name: 'Priya Nair',
    level: 14,
    avatarColor: 'amber',
    difficulty: 'medium',
    wpm: 96,
    accuracy: 97,
    consistency: 94.8,
    cpm: 488,
    durationSec: 60,
    completedAt: '2026-11-29T18:40:00.000Z',
    source: 'local'
  },
  {
    id: 'seed_hard_1',
    uid: 'seed-5',
    name: 'Elena Vance',
    level: 21,
    avatarColor: 'rose',
    difficulty: 'hard',
    wpm: 118,
    accuracy: 99,
    consistency: 97.2,
    cpm: 598,
    durationSec: 60,
    completedAt: '2026-11-28T14:22:00.000Z',
    source: 'local'
  },
  {
    id: 'seed_hard_2',
    uid: 'seed-6',
    name: 'Noah Lindqvist',
    level: 13,
    avatarColor: 'cyan',
    difficulty: 'hard',
    wpm: 94,
    accuracy: 96,
    consistency: 93.0,
    cpm: 478,
    durationSec: 60,
    completedAt: '2026-11-29T16:05:00.000Z',
    source: 'local'
  },
  {
    id: 'seed_code_1',
    uid: 'seed-7',
    name: 'Devon Park',
    level: 18,
    avatarColor: 'emerald',
    difficulty: 'code',
    wpm: 102,
    accuracy: 98,
    consistency: 95.6,
    cpm: 518,
    durationSec: 60,
    completedAt: '2026-11-29T20:10:00.000Z',
    source: 'local'
  },
  {
    id: 'seed_code_2',
    uid: 'seed-8',
    name: 'Hannah Brooks',
    level: 12,
    avatarColor: 'indigo',
    difficulty: 'code',
    wpm: 86,
    accuracy: 96,
    consistency: 92.4,
    cpm: 438,
    durationSec: 60,
    completedAt: '2026-11-30T07:30:00.000Z',
    source: 'local'
  }
];

/**
 * Builds the local-fallback Global Leaderboard per difficulty, including the active user's best run if they opted in to compete.
 */
export function buildLocalLeaderboardForDifficulty(
  difficulty: CompetitiveDifficulty,
  profile: UserProfile,
  historyRecords: HistoryRecord[]
): GlobalLeaderboardEntry[] {
  const base = SEED_GLOBAL_LEADERBOARD.filter((entry) => entry.difficulty === difficulty);
  const entries: GlobalLeaderboardEntry[] = [...base];

  if (profile.competeOnLeaderboard) {
    const userRuns = historyRecords.filter(
      (rec) => rec.isUser && rec.difficulty === difficulty && rec.wpm > 0
    );
    if (userRuns.length > 0) {
      const best = [...userRuns].sort((a, b) => {
        if (b.wpm !== a.wpm) return b.wpm - a.wpm;
        return b.accuracy - a.accuracy;
      })[0];

      entries.push({
        id: `local_user_${difficulty}`,
        uid: profile.uid || 'local-user',
        name: profile.name,
        level: profile.level,
        avatarColor: profile.avatarColor,
        difficulty,
        wpm: best.wpm,
        accuracy: best.accuracy,
        consistency: best.consistency,
        cpm: best.cpm,
        durationSec: best.durationSec,
        completedAt: best.completedAt,
        isCurrentUser: true,
        source: 'local'
      });
    }
  }

  return entries.sort((a, b) => {
    if (b.wpm !== a.wpm) return b.wpm - a.wpm;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
  });
}
