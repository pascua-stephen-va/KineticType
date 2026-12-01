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
  { id: 'extreme', label: 'Extreme' },
  { id: 'code', label: 'Code Mode' }
];

export const SEED_GLOBAL_LEADERBOARD: GlobalLeaderboardEntry[] = [];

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
