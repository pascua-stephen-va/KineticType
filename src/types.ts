export type AppMode = 'benchmark' | 'tester';
export type TestFormat = 'timed' | 'words' | 'quote' | 'daily';
export type KeyboardLayoutPreset = '60' | '75' | 'tkl' | 'full';
export type OSLayout = 'win' | 'mac';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'extreme' | 'code' | 'custom';
export type CompetitiveDifficulty = 'easy' | 'medium' | 'hard' | 'extreme' | 'code';
export type CodeLanguage = 'typescript' | 'python' | 'json' | 'bash';
export type SwitchProfile = 'blue' | 'brown' | 'red' | 'muted';
export type HistorySortBy = 'recent' | 'wpm';
export type DifficultyFilter = 'all' | Difficulty;
export type KeyboardOverlayMode = 'hardware' | 'accuracy' | 'latency';
export type PacerMode = 'off' | 'pb' | 'target';
export type AuthProviderKind = 'local' | 'google' | 'email';

export interface ConfusedKeyPair {
  expected: string;
  actual: string;
  count: number;
}

export interface MistypedWordSummary {
  word: string;
  errors: number;
}

export interface DailyStreakState {
  currentStreak: number;
  bestStreak: number;
  lastCompletedDate: string | null;
  completedDates: string[];
}

export interface KeyLatencyStat {
  key: string;
  totalTimeMs: number;
  count: number;
  errors: number;
  minTimeMs: number;
  maxTimeMs: number;
}

export interface PersistentKeyStat {
  code: string;
  label: string;
  hits: number;
  errors: number;
  totalLatencyMs: number;
  minLatencyMs: number;
  maxLatencyMs: number;
}

export interface ChatterEvent {
  id: string;
  code: string;
  label: string;
  deltaMs: number;
  timestamp: number;
}

export interface PollingDiagnostics {
  estimatedHz: number | null;
  minIntervalMs: number | null;
  avgIntervalMs: number | null;
  sampleCount: number;
  chatterEvents: ChatterEvent[];
  chatterCountByCode: Record<string, number>;
}

export interface PacerSettings {
  mode: PacerMode;
  targetWpm: number;
}

export interface TestSessionResult {
  id: string;
  wpm: number;
  cpm: number;
  accuracy: number;
  consistency: number;
  correctChars: number;
  errorChars: number;
  totalTypedChars: number;
  durationSec: number;
  elapsedSec: number;
  difficulty: Difficulty;
  codeLanguage?: CodeLanguage;
  mode: AppMode;
  testFormat?: TestFormat;
  wordCountTarget?: number;
  osLayout: OSLayout;
  wpmTimeline: number[];
  trickyKeys: {
    slowest: { key: string; avgMs: number } | null;
    mostErrored: { key: string; errors: number } | null;
    fastest: { key: string; avgMs: number } | null;
  };
  confusedPairs?: ConfusedKeyPair[];
  mistypedWords?: MistypedWordSummary[];
  completedAt: string;
}

export interface HistoryRecord {
  id: string;
  name: string;
  wpm: number;
  cpm: number;
  accuracy: number;
  consistency: number;
  correctChars: number;
  errorChars: number;
  totalTypedChars: number;
  difficulty: Difficulty;
  codeLanguage?: CodeLanguage;
  mode: AppMode;
  durationSec: number;
  elapsedSec: number;
  osLayout: OSLayout;
  completedAt: string;
  isUser?: boolean;
}

export interface RankedHistoryRecord extends HistoryRecord {
  rank: number;
}

export interface GlobalLeaderboardEntry {
  id: string;
  uid: string;
  name: string;
  level: number;
  avatarColor: string;
  difficulty: CompetitiveDifficulty;
  wpm: number;
  accuracy: number;
  consistency: number;
  cpm: number;
  durationSec: number;
  completedAt: string;
  isCurrentUser?: boolean;
  source: 'cloud' | 'local';
}

export interface UserProfile {
  isLoggedIn: boolean;
  uid?: string;
  authProvider?: AuthProviderKind;
  photoURL?: string;
  name: string;
  email: string;
  level: number;
  xp: number;
  avatarColor: string;
  useDefaultPhoto: boolean;
  competeOnLeaderboard?: boolean;
  profileCompleted?: boolean;
  createdAt: string;
}

export interface KineticTypeBackupBundle {
  schemaVersion: 1;
  source: 'KineticType';
  exportedAt: string;
  profile: UserProfile;
  historyRecords: HistoryRecord[];
  keyStats: Record<string, PersistentKeyStat>;
  customPassage?: string;
  pacerSettings?: PacerSettings;
}
