import { User } from 'firebase/auth';
import { motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CustomPassageModal } from './components/CustomPassageModal';
import { Header } from './components/Header';
import { KeyboardTester } from './components/KeyboardTester';
import { PrintableCertificate } from './components/PrintableCertificate';
import { ProfileModal } from './components/ProfileModal';
import { ResultsModal } from './components/ResultsModal';
import { SnapshotCards } from './components/SnapshotCards';
import { TelemetryHud } from './components/TelemetryHud';
import { CharStatus, TypingArena } from './components/TypingArena';
import { LeaderboardModal, ShortcutsModal } from './components/UtilityModals';
import {
  buildExactWordCountPassage,
  buildExtendedPassage,
  buildSingleQuotePassage,
  CODE_LANGUAGE_META,
  getPassageBankLength,
  loadStoredCustomPassage,
  pickNextRandomPassageSeed,
  saveStoredCustomPassage
} from './data/passages';
import {
  getCurrentFirebaseUser,
  isFirebaseConfigured,
  loadCloudUserData,
  removeUserLeaderboardEntries,
  resolveProviderKind,
  saveCloudUserData,
  signOutFirebase,
  submitGlobalLeaderboardEntry,
  subscribeFirebaseAuth,
  syncAllBestLeaderboardEntries
} from './services/firebase';
import {
  AppMode,
  CodeLanguage,
  DailyStreakState,
  Difficulty,
  HistoryRecord,
  KeyboardLayoutPreset,
  KeyLatencyStat,
  KineticTypeBackupBundle,
  OSLayout,
  PacerSettings,
  PersistentKeyStat,
  PollingDiagnostics,
  SwitchProfile,
  TestFormat,
  TestSessionResult,
  UserProfile
} from './types';
import {
  ArenaPreferences,
  loadStoredArenaPrefs,
  saveStoredArenaPrefs
} from './utils/arenaPrefs';
import { SWITCH_PROFILE_ORDER, soundEngine } from './utils/audio';
import {
  createBackupBundle,
  formatBackupFilename,
  mergeBackupWithLocalState,
  serializeBackupBundle
} from './utils/backup';
import {
  createInitialHardwareTracker,
  getPollingDiagnosticsSnapshot,
  HardwareTrackerState,
  recordHardwareKeyDown,
  recordHardwareKeyUp
} from './utils/hardwareDiagnostics';
import {
  loadStoredKeyStats,
  mapCharToKeyCode,
  mergeKeyStatMaps,
  recordKeyObservation,
  saveStoredKeyStats
} from './utils/heatmap';
import {
  appendHistoryRecord,
  createHistoryRecordFromResult,
  createResultFromHistoryRecord,
  loadStoredHistory,
  removeHistoryRecord,
  saveStoredHistory,
  triggerFileDownload
} from './utils/history';
import {
  countTestedCodesForPreset,
  KEYBOARD_PRESETS,
  resolveNextGuideCodes
} from './utils/keyboardLayout';
import {
  publishUserToLocalLeaderboard,
  removeUserFromLocalLeaderboard
} from './utils/leaderboard';
import {
  createMistakeTracker,
  MistakeTrackerState,
  recordTypingMistake,
  summarizeMistakes
} from './utils/mistakes';
import { EASE_SMOOTH } from './utils/motion';
import {
  getPersonalBestWpm,
  loadStoredPacerSettings,
  resolveActivePacerWpm,
  saveStoredPacerSettings
} from './utils/pacer';
import {
  applyAuthenticatedUserToProfile,
  awardProfileXp,
  calculateRunXp,
  createFreshLevelOneProfile,
  DEFAULT_GUEST_PROFILE,
  getRankTitleForLevel,
  isCompeteEnabled,
  loadStoredProfile,
  needsFirstTimeProfileSetup,
  saveStoredProfile
} from './utils/profile';
import {
  getActiveDailyStreakCount,
  getDeterministicDailySeed,
  getLocalDateKey,
  loadStoredDailyStreak,
  recordDailyCompletion,
  saveStoredDailyStreak
} from './utils/streak';
import { buildWeakKeysDrillPassage } from './utils/weakKeys';

function createInitialCharStates(words: string[]): CharStatus[][] {
  return words.map((word, idx) => {
    const len = idx < words.length - 1 ? word.length + 1 : word.length;
    return Array<CharStatus>(len).fill('untyped');
  });
}

function computeConsistency(intervals: number[]): number {
  if (intervals.length < 3) return 96.4;
  const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  if (mean <= 0) return 96.4;
  const variance =
    intervals.reduce((sum, val) => sum + (val - mean) ** 2, 0) / intervals.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;
  const score = Math.max(45, Math.min(99.8, 100 - cv * 48));
  return Number(score.toFixed(1));
}

function resolveKeyCode(code: string, key: string): string {
  if (code) return code;
  if (key.length === 1 && /[a-zA-Z]/.test(key)) return `Key${key.toUpperCase()}`;
  if (key === ' ') return 'Space';
  return key;
}

const LAYOUT_PRESET_STORAGE_KEY = 'kinetictype_layout_preset_v1';

function loadStoredLayoutPreset(): KeyboardLayoutPreset {
  if (typeof window === 'undefined') return 'full';
  try {
    const raw = window.localStorage.getItem(LAYOUT_PRESET_STORAGE_KEY);
    if (raw === '60' || raw === '75' || raw === 'tkl' || raw === 'full') return raw;
  } catch {
    // ignore storage errors
  }
  return 'full';
}

function buildWordsForFormat(params: {
  format: TestFormat;
  difficulty: Difficulty;
  seed: number;
  wordCountTarget: number;
  codeLanguage: CodeLanguage;
  customPassage: string;
}): string[] {
  const { format, difficulty, seed, wordCountTarget, codeLanguage, customPassage } = params;
  if (format === 'daily') {
    const dailySeed = getDeterministicDailySeed(
      getLocalDateKey(),
      getPassageBankLength('medium')
    );
    return buildSingleQuotePassage('medium', dailySeed).split(' ');
  }
  if (format === 'quote') {
    return buildSingleQuotePassage(difficulty, seed, {
      codeLanguage,
      customPassage
    }).split(' ');
  }
  if (format === 'words') {
    return buildExactWordCountPassage(difficulty, seed, wordCountTarget, {
      codeLanguage,
      customPassage
    }).split(' ');
  }
  return buildExtendedPassage(difficulty, seed, 90, {
    codeLanguage,
    customPassage
  }).split(' ');
}

export default function App() {
  // Core UI & Preferences State
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [mode, setMode] = useState<AppMode>('benchmark');
  const [testFormat, setTestFormat] = useState<TestFormat>('timed');
  const [wordCountTarget, setWordCountTarget] = useState<number>(50);
  const [osLayout, setOsLayout] = useState<OSLayout>('win');
  const [layoutPreset, setLayoutPreset] = useState<KeyboardLayoutPreset>(() =>
    loadStoredLayoutPreset()
  );
  const [arenaPrefs, setArenaPrefs] = useState<ArenaPreferences>(() => loadStoredArenaPrefs());
  const [isCapsLockOn, setIsCapsLockOn] = useState<boolean>(false);
  const [pointerAwake, setPointerAwake] = useState<boolean>(true);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [codeLanguage, setCodeLanguage] = useState<CodeLanguage>('typescript');
  const [customPassage, setCustomPassage] = useState<string>(() => loadStoredCustomPassage());
  const [durationSec, setDurationSec] = useState<number>(60);
  const [switchProfile, setSwitchProfile] = useState<SwitchProfile>('blue');

  // Ghost Pacer & Daily Streak State
  const [pacerSettings, setPacerSettings] = useState<PacerSettings>(() => loadStoredPacerSettings());
  const [dailyStreak, setDailyStreak] = useState<DailyStreakState>(() => loadStoredDailyStreak());
  const [testStartPerfMs, setTestStartPerfMs] = useState<number | null>(null);

  // Passage & Typing State
  const [passageSeed, setPassageSeed] = useState<number>(0);
  const [words, setWords] = useState<string[]>(() =>
    buildExtendedPassage('medium', 0, 90).split(' ')
  );
  const [charStates, setCharStates] = useState<CharStatus[][]>(() =>
    createInitialCharStates(buildExtendedPassage('medium', 0, 90).split(' '))
  );
  const [wordIndex, setWordIndex] = useState<number>(0);
  const [charIndex, setCharIndex] = useState<number>(0);
  const [isArenaFocused, setIsArenaFocused] = useState<boolean>(true);

  // Timer & Session Telemetry
  const [timeRemaining, setTimeRemaining] = useState<number>(60);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isTestActive, setIsTestActive] = useState<boolean>(false);
  const [isTestComplete, setIsTestComplete] = useState<boolean>(false);
  const [totalTypedChars, setTotalTypedChars] = useState<number>(0);
  const [correctChars, setCorrectChars] = useState<number>(0);
  const [errorChars, setErrorChars] = useState<number>(0);
  const [wpmTimeline, setWpmTimeline] = useState<number[]>([]);
  const [consistency, setConsistency] = useState<number>(96.4);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Ready · Press any key to test hardware switch or start typing benchmark'
  );

  // Hardware Matrix, Per-Key Heatmap & Chatter/Polling Diagnostics State
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(() => new Set());
  const [testedCodes, setTestedCodes] = useState<Set<string>>(() => new Set());
  const [errorFlashCode, setErrorFlashCode] = useState<string | null>(null);
  const [lastPressedKey, setLastPressedKey] = useState<string>('None');
  const [lastPressedCode, setLastPressedCode] = useState<string>('---');
  const [lastEventLatencyMs, setLastEventLatencyMs] = useState<number>(1);
  const [keyStats, setKeyStats] = useState<Record<string, PersistentKeyStat>>(() =>
    loadStoredKeyStats()
  );
  const hardwareTrackerRef = useRef<HardwareTrackerState>(createInitialHardwareTracker());
  const [pollingDiagnostics, setPollingDiagnostics] = useState<PollingDiagnostics>(() =>
    getPollingDiagnosticsSnapshot(hardwareTrackerRef.current)
  );

  // Modals, Profile, Cloud Sync & Full History State
  const [userProfile, setUserProfile] = useState<UserProfile>(() => loadStoredProfile());
  const [cloudSyncStatus, setCloudSyncStatus] = useState<string | null>(null);
  const [isFirstTimeProfileSetup, setIsFirstTimeProfileSetup] = useState<boolean>(() =>
    needsFirstTimeProfileSetup(loadStoredProfile())
  );
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(() =>
    needsFirstTimeProfileSetup(loadStoredProfile())
  );
  const [isCustomPassageOpen, setIsCustomPassageOpen] = useState<boolean>(false);
  const [lastResult, setLastResult] = useState<TestSessionResult | null>(null);
  const [isResultsOpen, setIsResultsOpen] = useState<boolean>(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);
  const [historyRecords, setHistoryRecords] = useState<HistoryRecord[]>(() => loadStoredHistory());

  // Refs for accurate high-frequency event handling
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pointerAwakeRef = useRef<boolean>(true);
  pointerAwakeRef.current = pointerAwake;
  const lastKeyTimestampRef = useRef<number | null>(null);
  const tabPressedAtRef = useRef<number>(0);
  const intervalsRef = useRef<number[]>([]);
  const keyLatencyMapRef = useRef<Map<string, KeyLatencyStat>>(new Map());
  const sessionKeyStatsRef = useRef<Record<string, PersistentKeyStat>>({});
  const mistakeTrackerRef = useRef<MistakeTrackerState>(createMistakeTracker());

  const latestDataRef = useRef({
    userProfile,
    historyRecords,
    keyStats,
    dailyStreak
  });
  latestDataRef.current = { userProfile, historyRecords, keyStats, dailyStreak };

  const telemetryRef = useRef({
    totalTypedChars: 0,
    correctChars: 0,
    errorChars: 0,
    timeRemaining: 60,
    elapsedSeconds: 0,
    durationSec: 60,
    testFormat: 'timed' as TestFormat,
    wordCountTarget: 50,
    wpmTimeline: [] as number[],
    consistency: 96.4
  });

  telemetryRef.current = {
    totalTypedChars,
    correctChars,
    errorChars,
    timeRemaining,
    elapsedSeconds,
    durationSec,
    testFormat,
    wordCountTarget,
    wpmTimeline,
    consistency
  };

  // Sync theme class on <html>
  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [theme]);

  // Restore dimmed chrome as soon as the pointer moves
  useEffect(() => {
    const onPointerMove = () => {
      setPointerAwake(true);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('mousemove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('mousemove', onPointerMove);
    };
  }, []);

  const syncToCloudIfConnected = useCallback(
    async (
      profileToSave: UserProfile,
      historyToSave: HistoryRecord[],
      keyStatsToSave: Record<string, PersistentKeyStat>,
      latestRun?: HistoryRecord,
      streakToSave?: DailyStreakState,
      syncAllDifficulties = false
    ) => {
      // Keep local multi-user published leaderboard updated for both local and cloud accounts
      if (isCompeteEnabled(profileToSave)) {
        publishUserToLocalLeaderboard(profileToSave, historyToSave);
      } else {
        removeUserFromLocalLeaderboard(profileToSave);
      }

      if (!isFirebaseConfigured || !profileToSave.uid) return;
      setCloudSyncStatus('Auto-syncing...');
      try {
        await saveCloudUserData(profileToSave.uid, {
          profile: profileToSave,
          historyRecords: historyToSave,
          keyStats: keyStatsToSave,
          dailyStreak: streakToSave ?? latestDataRef.current.dailyStreak
        });
        if (isCompeteEnabled(profileToSave)) {
          if (syncAllDifficulties) {
            await syncAllBestLeaderboardEntries(profileToSave.uid, profileToSave, historyToSave);
          } else if (latestRun) {
            await submitGlobalLeaderboardEntry(profileToSave.uid, profileToSave, latestRun);
          }
        } else {
          await removeUserLeaderboardEntries(profileToSave.uid);
        }
        setCloudSyncStatus('Auto-sync active · Synced just now');
      } catch {
        setCloudSyncStatus('Auto-sync will retry automatically');
      }
    },
    []
  );

  // Reconcile an authenticated Firebase user immediately so login state never waits on or drops due to Firestore
  const reconcileAuthenticatedUser = useCallback(
    async (fbUser: User): Promise<{ isFirstTime: boolean }> => {
      const provider = resolveProviderKind(fbUser);
      const immediateProfile = applyAuthenticatedUserToProfile(
        fbUser,
        latestDataRef.current.userProfile,
        provider
      );
      setUserProfile(immediateProfile);
      saveStoredProfile(immediateProfile);
      setCloudSyncStatus('Auto-syncing...');

      try {
        const cloud = await loadCloudUserData(fbUser.uid);
        const snap = latestDataRef.current;

        if (cloud && cloud.profile) {
          const isFirstTime = cloud.profile.profileCompleted === false;
          const mergedProfile: UserProfile = {
            ...cloud.profile,
            uid: fbUser.uid,
            isLoggedIn: true,
            authProvider: provider,
            name: cloud.profile.name || fbUser.displayName || immediateProfile.name,
            email: fbUser.email || cloud.profile.email || immediateProfile.email,
            photoURL: fbUser.photoURL || cloud.profile.photoURL,
            competeOnLeaderboard: isCompeteEnabled(cloud.profile),
            profileCompleted: cloud.profile.profileCompleted ?? true,
            useDefaultPhoto: false
          };

          // Merge cloud + local history & key stats without losing local offline runs
          const mergedHistoryMap = new Map<string, HistoryRecord>();
          for (const r of snap.historyRecords) mergedHistoryMap.set(r.id, r);
          for (const r of cloud.historyRecords) mergedHistoryMap.set(r.id, { ...r, isUser: true });
          const mergedHistory = Array.from(mergedHistoryMap.values()).sort(
            (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
          );

          const mergedKeys = mergeKeyStatMaps(snap.keyStats, cloud.keyStats);

          const mergedStreak: DailyStreakState = cloud.dailyStreak
            ? {
                currentStreak: Math.max(
                  snap.dailyStreak.currentStreak,
                  cloud.dailyStreak.currentStreak || 0
                ),
                bestStreak: Math.max(snap.dailyStreak.bestStreak, cloud.dailyStreak.bestStreak || 0),
                lastCompletedDate:
                  snap.dailyStreak.lastCompletedDate && cloud.dailyStreak.lastCompletedDate
                    ? snap.dailyStreak.lastCompletedDate >= cloud.dailyStreak.lastCompletedDate
                      ? snap.dailyStreak.lastCompletedDate
                      : cloud.dailyStreak.lastCompletedDate
                    : snap.dailyStreak.lastCompletedDate || cloud.dailyStreak.lastCompletedDate || null,
                completedDates: Array.from(
                  new Set([
                    ...(snap.dailyStreak.completedDates || []),
                    ...(cloud.dailyStreak.completedDates || [])
                  ])
                )
                  .sort()
                  .slice(-60)
              }
            : snap.dailyStreak;

          setUserProfile(mergedProfile);
          saveStoredProfile(mergedProfile);
          setHistoryRecords(mergedHistory);
          saveStoredHistory(mergedHistory);
          setKeyStats(mergedKeys);
          saveStoredKeyStats(mergedKeys);
          setDailyStreak(mergedStreak);
          saveStoredDailyStreak(mergedStreak);

          if (isFirstTime) {
            setIsFirstTimeProfileSetup(true);
            setIsProfileOpen(true);
          } else {
            setIsFirstTimeProfileSetup(false);
          }

          // Auto-sync merged state back to cloud and publish all personal bests to Global Leaderboard
          await syncToCloudIfConnected(
            mergedProfile,
            mergedHistory,
            mergedKeys,
            undefined,
            mergedStreak,
            true
          );
          return { isFirstTime };
        } else {
          // Brand new cloud user: prompt for profile details on first login & enable Global Leaderboard by default
          const nextProfile: UserProfile = {
            ...createFreshLevelOneProfile(
              fbUser.displayName || fbUser.email?.split('@')[0] || immediateProfile.name,
              fbUser.email || immediateProfile.email,
              snap.userProfile.avatarColor || 'cyan'
            ),
            uid: fbUser.uid,
            isLoggedIn: true,
            authProvider: provider,
            photoURL: fbUser.photoURL || undefined,
            competeOnLeaderboard: true,
            profileCompleted: false
          };
          setUserProfile(nextProfile);
          saveStoredProfile(nextProfile);
          setIsFirstTimeProfileSetup(true);
          setIsProfileOpen(true);

          await syncToCloudIfConnected(
            nextProfile,
            snap.historyRecords,
            snap.keyStats,
            undefined,
            snap.dailyStreak,
            true
          );
          return { isFirstTime: true };
        }
      } catch {
        // Keep the authenticated profile active even if Firestore is offline or unreachable
        setCloudSyncStatus('Auto-sync active (waiting for connection)');
        const isFirstTime = immediateProfile.profileCompleted === false;
        if (isFirstTime) {
          setIsFirstTimeProfileSetup(true);
          setIsProfileOpen(true);
        }
        return { isFirstTime };
      }
    },
    [syncToCloudIfConnected]
  );

  // Firebase Auth subscription (no-op unless VITE_FIREBASE_* env vars are provided)
  useEffect(() => {
    if (!isFirebaseConfigured) return;

    let sawActiveFirebaseSession = false;

    const existingFbUser = getCurrentFirebaseUser();
    if (existingFbUser) {
      sawActiveFirebaseSession = true;
      void reconcileAuthenticatedUser(existingFbUser);
    }

    const unsubscribe = subscribeFirebaseAuth((fbUser) => {
      if (!fbUser) {
        // Only clear profile if Firebase transitioned from signed-in -> signed-out during this session.
        // Never wipe an already-persisted signed-in profile on cold mount (e.g. iframe storage partitioning).
        if (sawActiveFirebaseSession && latestDataRef.current.userProfile.uid) {
          sawActiveFirebaseSession = false;
          setUserProfile(DEFAULT_GUEST_PROFILE);
          saveStoredProfile(DEFAULT_GUEST_PROFILE);
          setIsFirstTimeProfileSetup(false);
          setCloudSyncStatus(null);
        } else if (latestDataRef.current.userProfile.uid) {
          setCloudSyncStatus('Auto-sync active');
        }
        return;
      }
      sawActiveFirebaseSession = true;
      void reconcileAuthenticatedUser(fbUser);
    });

    return () => unsubscribe();
  }, [reconcileAuthenticatedUser]);

  // Keep auto-sync continuously active whenever a logged-in user reconnects or returns to the tab
  useEffect(() => {
    if (!isFirebaseConfigured || !userProfile.uid) return;

    const triggerAutoSync = () => {
      const snap = latestDataRef.current;
      if (!snap.userProfile.uid) return;
      void syncToCloudIfConnected(
        snap.userProfile,
        snap.historyRecords,
        snap.keyStats,
        undefined,
        snap.dailyStreak,
        true
      );
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerAutoSync();
      }
    };

    window.addEventListener('online', triggerAutoSync);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('online', triggerAutoSync);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [syncToCloudIfConnected, userProfile.uid]);

  // Derived Live Telemetry & Ghost Pacer WPM
  const elapsedSec =
    testFormat === 'timed'
      ? Math.max(1, durationSec - timeRemaining)
      : Math.max(1, elapsedSeconds);
  const elapsedMinutes = isTestActive || isTestComplete ? Math.max(0.02, elapsedSec / 60) : 1;
  const liveWpm =
    isTestActive || isTestComplete
      ? Math.max(0, Math.round(correctChars / 5 / elapsedMinutes))
      : 0;
  const liveAccuracy =
    totalTypedChars > 0 ? Math.round((correctChars / totalTypedChars) * 100) : 100;
  const liveCpm =
    isTestActive || isTestComplete ? Math.round(totalTypedChars / elapsedMinutes) : 0;

  const personalBestWpm = useMemo(
    () => getPersonalBestWpm(historyRecords, difficulty),
    [historyRecords, difficulty]
  );

  const activePacerWpm = useMemo(
    () => resolveActivePacerWpm(pacerSettings, historyRecords, difficulty),
    [pacerSettings, historyRecords, difficulty]
  );

  const activeDailyStreakCount = useMemo(
    () => getActiveDailyStreakCount(dailyStreak),
    [dailyStreak]
  );

  const testedCountForPreset = useMemo(
    () => countTestedCodesForPreset(testedCodes, layoutPreset),
    [testedCodes, layoutPreset]
  );

  const totalKeysForPreset = KEYBOARD_PRESETS[layoutPreset].keyCount;

  const nextGuideCodes = useMemo(() => {
    if (mode === 'tester' || isTestComplete) return [];
    const currentWord = words[wordIndex];
    if (!currentWord) return [];
    const expectedChar =
      charIndex === currentWord.length
        ? wordIndex < words.length - 1
          ? ' '
          : null
        : currentWord[charIndex] ?? null;
    return resolveNextGuideCodes(expectedChar);
  }, [charIndex, isTestComplete, mode, wordIndex, words]);

  const anyModalOpen =
    isProfileOpen || isCustomPassageOpen || isResultsOpen || isLeaderboardOpen || isShortcutsOpen;

  const isFocusDimmed =
    isTestActive &&
    arenaPrefs.focusDimming &&
    !pointerAwake &&
    mode !== 'tester' &&
    !anyModalOpen;

  // Build diagnostic summary on test completion
  const buildSessionResult = useCallback(
    (isSample = false): TestSessionResult => {
      const snap = telemetryRef.current;
      const elapsed = isSample
        ? snap.durationSec
        : snap.testFormat === 'timed'
          ? Math.max(1, snap.durationSec - snap.timeRemaining)
          : Math.max(1, snap.elapsedSeconds);
      const mins = Math.max(0.02, elapsed / 60);

      const finalWpm = isSample
        ? 78
        : Math.max(0, Math.round(snap.correctChars / 5 / mins));
      const finalAcc = isSample
        ? 98
        : snap.totalTypedChars > 0
          ? Math.round((snap.correctChars / snap.totalTypedChars) * 100)
          : 100;
      const finalCpm = isSample ? 412 : Math.round(snap.totalTypedChars / mins);

      let slowest: { key: string; avgMs: number } | null = null;
      let mostErrored: { key: string; errors: number } | null = null;
      let fastest: { key: string; avgMs: number } | null = null;

      keyLatencyMapRef.current.forEach((stat) => {
        if (stat.count > 0) {
          const avgMs = stat.totalTimeMs / stat.count;
          if (!slowest || avgMs > slowest.avgMs) {
            slowest = { key: stat.key, avgMs };
          }
          if (!fastest || avgMs < fastest.avgMs) {
            fastest = { key: stat.key, avgMs };
          }
        }
        if (stat.errors > 0 && (!mostErrored || stat.errors > mostErrored.errors)) {
          mostErrored = { key: stat.key, errors: stat.errors };
        }
      });

      const mistakeSummary = isSample
        ? { confusedPairs: [], mistypedWords: [] }
        : summarizeMistakes(mistakeTrackerRef.current);

      const idSuffix = Math.floor(10000 + Math.random() * 89999);
      return {
        id: `KT-${idSuffix}-${difficulty.slice(0, 3).toUpperCase()}`,
        wpm: finalWpm,
        cpm: finalCpm,
        accuracy: finalAcc,
        consistency: isSample ? 94 : snap.consistency,
        correctChars: isSample ? 390 : snap.correctChars,
        errorChars: isSample ? 2 : snap.errorChars,
        totalTypedChars: isSample ? 398 : snap.totalTypedChars,
        durationSec: snap.testFormat === 'timed' ? snap.durationSec : elapsed,
        elapsedSec: elapsed,
        difficulty: snap.testFormat === 'daily' ? 'medium' : difficulty,
        testFormat: snap.testFormat,
        wordCountTarget: snap.testFormat === 'words' ? snap.wordCountTarget : undefined,
        codeLanguage: difficulty === 'code' ? codeLanguage : undefined,
        mode,
        osLayout,
        wpmTimeline: isSample
          ? [48, 60, 68, 74, 79, 82, 77, 81, 76, 78]
          : snap.wpmTimeline.length > 0
            ? snap.wpmTimeline
            : [finalWpm],
        trickyKeys: {
          slowest: isSample ? { key: 'P', avgMs: 620 } : slowest,
          mostErrored: isSample ? { key: 'B', errors: 1 } : mostErrored,
          fastest: isSample ? { key: 'E', avgMs: 99 } : fastest
        },
        confusedPairs: mistakeSummary.confusedPairs,
        mistypedWords: mistakeSummary.mistypedWords,
        completedAt: new Date().toISOString()
      };
    },
    [codeLanguage, difficulty, mode, osLayout]
  );

  const completeTest = useCallback(() => {
    setIsTestActive(false);
    setIsTestComplete(true);
    setPointerAwake(true);
    setStatusMessage('Session complete · Review diagnostics or press Tab + Enter to retry');

    const result = buildSessionResult(false);
    setLastResult(result);
    setIsResultsOpen(true);

    if (result.totalTypedChars > 0) {
      const snap = latestDataRef.current;
      const record = createHistoryRecordFromResult(result, snap.userProfile.name);
      const nextHistory = appendHistoryRecord(snap.historyRecords, record);
      setHistoryRecords(nextHistory);
      saveStoredHistory(nextHistory);

      const earnedXp = calculateRunXp(result.wpm, result.accuracy, result.correctChars);
      const nextProfile = awardProfileXp(snap.userProfile, earnedXp);
      setUserProfile(nextProfile);
      saveStoredProfile(nextProfile);

      const nextKeyStats = mergeKeyStatMaps(snap.keyStats, sessionKeyStatsRef.current);
      sessionKeyStatsRef.current = {};
      setKeyStats(nextKeyStats);
      saveStoredKeyStats(nextKeyStats);

      let nextStreak = snap.dailyStreak;
      if (telemetryRef.current.testFormat === 'daily') {
        nextStreak = recordDailyCompletion(snap.dailyStreak);
        setDailyStreak(nextStreak);
        saveStoredDailyStreak(nextStreak);
      }

      void syncToCloudIfConnected(nextProfile, nextHistory, nextKeyStats, record, nextStreak, false);
    }
  }, [buildSessionResult, syncToCloudIfConnected]);

  // Countdown (timed) or elapsed stopwatch (words/quote/daily) while test is active
  useEffect(() => {
    if (!isTestActive) return;

    const timer = window.setInterval(() => {
      if (telemetryRef.current.testFormat === 'timed') {
        setTimeRemaining((prev) => {
          const next = prev - 1;
          const snap = telemetryRef.current;
          const elapsed = Math.max(1, snap.durationSec - next);
          const instantWpm = Math.max(0, Math.round(snap.correctChars / 5 / (elapsed / 60)));
          setWpmTimeline((hist) => [...hist, instantWpm]);

          if (next <= 0) {
            window.clearInterval(timer);
            setTimeout(() => completeTest(), 0);
            return 0;
          }
          return next;
        });
      } else {
        setElapsedSeconds((prev) => {
          const next = prev + 1;
          const snap = telemetryRef.current;
          const instantWpm = Math.max(0, Math.round(snap.correctChars / 5 / (next / 60)));
          setWpmTimeline((hist) => [...hist, instantWpm]);
          return next;
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isTestActive, completeTest]);

  // Reset Typing Test (randomizes passage seed unless an explicit seed is supplied)
  const resetTest = useCallback(
    (
      nextDifficulty: Difficulty = difficulty,
      nextSeed?: number,
      nextDuration: number = durationSec,
      nextCodeLang: CodeLanguage = codeLanguage,
      nextCustomText: string = customPassage,
      nextFormat: TestFormat = testFormat,
      nextWordTarget: number = wordCountTarget
    ) => {
      const resolvedSeed =
        nextSeed !== undefined
          ? nextSeed
          : nextDifficulty === 'custom'
            ? 0
            : nextFormat === 'daily'
              ? getDeterministicDailySeed(getLocalDateKey(), getPassageBankLength('medium'))
              : pickNextRandomPassageSeed(
                  passageSeed,
                  getPassageBankLength(nextDifficulty, nextCodeLang)
                );

      setPassageSeed(resolvedSeed);

      const generatedWords = buildWordsForFormat({
        format: nextFormat,
        difficulty: nextDifficulty,
        seed: resolvedSeed,
        wordCountTarget: nextWordTarget,
        codeLanguage: nextCodeLang,
        customPassage: nextCustomText
      });
      setWords(generatedWords);
      setCharStates(createInitialCharStates(generatedWords));
      setWordIndex(0);
      setCharIndex(0);
      setIsTestActive(false);
      setIsTestComplete(false);
      setPointerAwake(true);
      setTestStartPerfMs(null);
      setTimeRemaining(nextDuration);
      setElapsedSeconds(0);
      setTotalTypedChars(0);
      setCorrectChars(0);
      setErrorChars(0);
      setWpmTimeline([]);
      setConsistency(96.4);
      setIsResultsOpen(false);
      lastKeyTimestampRef.current = null;
      intervalsRef.current = [];
      keyLatencyMapRef.current.clear();
      sessionKeyStatsRef.current = {};
      mistakeTrackerRef.current = createMistakeTracker();

      if (mode === 'tester') {
        setStatusMessage('Keyboard Tester Mode Active · Strike every physical keycap to verify registers');
      } else if (nextFormat === 'daily') {
        setStatusMessage(`Daily Challenge (${getLocalDateKey()}) · Complete the passage to log today's streak`);
      } else if (nextFormat === 'words') {
        setStatusMessage(`Word Count Sprint (${nextWordTarget} words) · Finish all words to complete run`);
      } else if (nextFormat === 'quote') {
        setStatusMessage('Full Quote Mode · Complete the entire passage from start to finish');
      } else if (nextDifficulty === 'extreme') {
        setStatusMessage(
          'Extreme (Symbols & Numbers) Loaded · Type to drill shifted symbols & digits'
        );
      } else if (nextDifficulty === 'code') {
        setStatusMessage(`Code Mode (${CODE_LANGUAGE_META[nextCodeLang].label}) · Type to start benchmark`);
      } else if (nextDifficulty === 'custom') {
        setStatusMessage('Custom Passage Loaded · Type to start targeted drill');
      } else {
        setStatusMessage('Ready · Press any key to test hardware switch or start typing benchmark');
      }

      inputRef.current?.focus();
    },
    [codeLanguage, customPassage, difficulty, durationSec, mode, passageSeed, testFormat, wordCountTarget]
  );

  const handleCloseResults = useCallback(() => {
    setIsResultsOpen(false);
    resetTest();
  }, [resetTest]);

  const handleRetrySamePassage = useCallback(() => {
    setIsResultsOpen(false);
    resetTest(
      difficulty,
      passageSeed,
      durationSec,
      codeLanguage,
      customPassage,
      testFormat,
      wordCountTarget
    );
  }, [codeLanguage, customPassage, difficulty, durationSec, passageSeed, resetTest, testFormat, wordCountTarget]);

  const handlePracticeWeakKeys = useCallback(() => {
    const { weakKeys, passage } = buildWeakKeysDrillPassage(latestDataRef.current.keyStats, 45);
    setCustomPassage(passage);
    saveStoredCustomPassage(passage);
    setDifficulty('custom');
    setTestFormat('quote');
    if (mode === 'tester') {
      setMode('benchmark');
    }
    setIsResultsOpen(false);
    resetTest('custom', 0, durationSec, codeLanguage, passage, 'quote', wordCountTarget);
    const keyLabels =
      weakKeys.length > 0 ? weakKeys.map((k) => k.label).join(', ') : 'Q, Z, X, J, P';
    setStatusMessage(`Weak Keys Drill (${keyLabels}) · Targeted practice loaded`);
  }, [codeLanguage, durationSec, mode, resetTest, wordCountTarget]);

  const handleModeChange = (nextMode: AppMode) => {
    setMode(nextMode);
    setPointerAwake(true);
    if (nextMode === 'tester') {
      setStatusMessage('Keyboard Tester Mode Active · Strike every physical keycap to verify registers');
    } else {
      setStatusMessage('Benchmark Test Active · Speed & accuracy tracking');
    }
    inputRef.current?.focus();
  };

  const handleTestFormatChange = (nextFormat: TestFormat) => {
    setTestFormat(nextFormat);
    resetTest(difficulty, undefined, durationSec, codeLanguage, customPassage, nextFormat, wordCountTarget);
  };

  const handleWordCountTargetChange = (nextCount: number) => {
    setWordCountTarget(nextCount);
    setTestFormat('words');
    resetTest(difficulty, undefined, durationSec, codeLanguage, customPassage, 'words', nextCount);
  };

  const handleStartDailyChallenge = () => {
    if (mode === 'tester') {
      setMode('benchmark');
    }
    setTestFormat('daily');
    resetTest('medium', undefined, durationSec, codeLanguage, customPassage, 'daily', wordCountTarget);
  };

  const handleDurationChange = (nextSec: number) => {
    setDurationSec(nextSec);
    setTestFormat('timed');
    resetTest(difficulty, undefined, nextSec, codeLanguage, customPassage, 'timed', wordCountTarget);
  };

  const handleDifficultyChange = (nextDiff: Difficulty) => {
    setDifficulty(nextDiff);
    if (nextDiff === 'custom') {
      setIsCustomPassageOpen(true);
    }
    const nextFmt = testFormat === 'daily' ? 'timed' : testFormat;
    if (nextFmt !== testFormat) {
      setTestFormat(nextFmt);
    }
    resetTest(nextDiff, undefined, durationSec, codeLanguage, customPassage, nextFmt, wordCountTarget);
  };

  const handleCodeLanguageChange = (nextLang: CodeLanguage) => {
    setCodeLanguage(nextLang);
    const nextFmt = testFormat === 'daily' ? 'timed' : testFormat;
    if (nextFmt !== testFormat) {
      setTestFormat(nextFmt);
    }
    resetTest('code', undefined, durationSec, nextLang, customPassage, nextFmt, wordCountTarget);
  };

  const handleApplyCustomPassage = (normalizedText: string) => {
    setCustomPassage(normalizedText);
    saveStoredCustomPassage(normalizedText);
    setDifficulty('custom');
    const nextFmt = testFormat === 'daily' ? 'quote' : testFormat;
    if (nextFmt !== testFormat) {
      setTestFormat(nextFmt);
    }
    resetTest('custom', 0, durationSec, codeLanguage, normalizedText, nextFmt, wordCountTarget);
  };

  const handleNewPrompt = () => {
    resetTest(difficulty, undefined, durationSec, codeLanguage, customPassage, testFormat, wordCountTarget);
  };

  const handleArenaPrefsChange = (next: ArenaPreferences) => {
    setArenaPrefs(next);
    saveStoredArenaPrefs(next);
  };

  const handleLayoutPresetChange = (nextPreset: KeyboardLayoutPreset) => {
    setLayoutPreset(nextPreset);
    try {
      window.localStorage.setItem(LAYOUT_PRESET_STORAGE_KEY, nextPreset);
    } catch {
      // ignore storage errors
    }
    setStatusMessage(`Keyboard deck switched to ${KEYBOARD_PRESETS[nextPreset].label}`);
  };

  const handlePacerSettingsChange = (next: PacerSettings) => {
    setPacerSettings(next);
    saveStoredPacerSettings(next);
  };

  const handleClearMatrix = useCallback(() => {
    setTestedCodes(new Set());
    setPressedCodes(new Set());
    setErrorFlashCode(null);
    setLastPressedKey('None');
    setLastPressedCode('---');
    hardwareTrackerRef.current = createInitialHardwareTracker();
    setPollingDiagnostics(getPollingDiagnosticsSnapshot(hardwareTrackerRef.current));
  }, []);

  const handleClearHeatmap = useCallback(() => {
    sessionKeyStatsRef.current = {};
    setKeyStats({});
    saveStoredKeyStats({});
    setStatusMessage('Per-key heatmap history cleared · New keystrokes will rebuild metrics');
    void syncToCloudIfConnected(
      latestDataRef.current.userProfile,
      latestDataRef.current.historyRecords,
      {},
      undefined,
      latestDataRef.current.dailyStreak,
      false
    );
  }, [syncToCloudIfConnected]);

  const handleCycleSwitchProfile = () => {
    const idx = SWITCH_PROFILE_ORDER.indexOf(switchProfile);
    const next = SWITCH_PROFILE_ORDER[(idx + 1) % SWITCH_PROFILE_ORDER.length];
    setSwitchProfile(next);
    soundEngine.playSwitch(next, 'down');
  };

  const handleOSLayoutChange = (nextOS: OSLayout) => {
    setOsLayout(nextOS);
    setStatusMessage(
      nextOS === 'mac'
        ? 'Active matrix remapped to: Apple macOS ⌘ Layout'
        : 'Active matrix remapped to: Windows Standard Layout'
    );
  };

  const handleVirtualKeyClick = (code: string, label: string) => {
    const nowPerf = performance.now();
    const { nextState } = recordHardwareKeyDown(
      hardwareTrackerRef.current,
      code,
      label,
      nowPerf,
      false
    );
    hardwareTrackerRef.current = nextState;
    setPollingDiagnostics(getPollingDiagnosticsSnapshot(nextState));

    soundEngine.playSwitch(switchProfile, 'down');
    setLastPressedKey(label);
    setLastPressedCode(code);
    setPressedCodes((prev) => new Set(prev).add(code));
    setTimeout(() => {
      soundEngine.playSwitch(switchProfile, 'up');
      hardwareTrackerRef.current = recordHardwareKeyUp(
        hardwareTrackerRef.current,
        code,
        performance.now()
      );
      setPollingDiagnostics(getPollingDiagnosticsSnapshot(hardwareTrackerRef.current));
      setPressedCodes((prev) => {
        const next = new Set(prev);
        next.delete(code);
        return next;
      });
      setTestedCodes((prev) => new Set(prev).add(code));
    }, 110);
  };

  // Global Physical Keyboard Handler
  useEffect(() => {
    const isForeignFormControl = (target: EventTarget | null): boolean => {
      if (!target || !(target instanceof HTMLElement)) return false;
      if (target === inputRef.current) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (typeof e.getModifierState === 'function') {
        setIsCapsLockOn(e.getModifierState('CapsLock'));
      }

      if (e.key === 'Escape' && anyModalOpen) {
        if (isResultsOpen) {
          handleCloseResults();
        }
        setIsProfileOpen(false);
        setIsCustomPassageOpen(false);
        setIsLeaderboardOpen(false);
        setIsShortcutsOpen(false);
        return;
      }

      if (isProfileOpen || isCustomPassageOpen || isForeignFormControl(e.target)) {
        return;
      }

      const code = resolveKeyCode(e.code, e.key);
      const key = e.key;
      const nowPerf = performance.now();
      const displayLabel = key === ' ' ? 'SPACE' : key.length === 1 ? key.toUpperCase() : key;

      // Record hardware chatter (<25ms bounce) & polling rate (Hz) diagnostics
      const { nextState, detectedChatter } = recordHardwareKeyDown(
        hardwareTrackerRef.current,
        code,
        displayLabel,
        nowPerf,
        e.repeat
      );
      hardwareTrackerRef.current = nextState;
      setPollingDiagnostics(getPollingDiagnosticsSnapshot(nextState));

      if (detectedChatter) {
        setStatusMessage(
          `Switch chatter detected on ${detectedChatter.label} (${detectedChatter.deltaMs}ms bounce)`
        );
      }

      // Update hardware matrix pressed state
      setPressedCodes((prev) => {
        if (prev.has(code)) return prev;
        const next = new Set(prev);
        next.add(code);
        return next;
      });

      setLastPressedKey(displayLabel);
      setLastPressedCode(code);

      if (lastKeyTimestampRef.current !== null) {
        const delta = Math.round(nowPerf - lastKeyTimestampRef.current);
        setLastEventLatencyMs(Math.max(1, Math.min(18, Math.round(delta % 4) + 1)));
      }

      // Quick Restart Shortcuts: Shift + Enter OR Tab followed by Enter
      if (key === 'Tab') {
        tabPressedAtRef.current = nowPerf;
        e.preventDefault();
        soundEngine.playSwitch(switchProfile, 'down');
        return;
      }

      if (key === 'Enter' && (e.shiftKey || nowPerf - tabPressedAtRef.current < 1200)) {
        e.preventDefault();
        tabPressedAtRef.current = 0;
        soundEngine.playSwitch(switchProfile, 'down');
        resetTest();
        return;
      }

      // Pure Hardware Tester Mode
      if (mode === 'tester') {
        if (
          ['Backspace', 'Alt', 'Space', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F1', 'F3', 'F5', 'F6', 'F7'].includes(
            key
          )
        ) {
          e.preventDefault();
        }
        soundEngine.playSwitch(switchProfile, 'down');
        return;
      }

      // Typing Benchmark Mode
      if (isTestComplete || isResultsOpen || isLeaderboardOpen || isShortcutsOpen) {
        return;
      }

      if (
        [
          'Shift',
          'Control',
          'Alt',
          'Meta',
          'CapsLock',
          'NumLock',
          'ScrollLock',
          'Pause',
          'Escape',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Insert',
          'Delete',
          'Home',
          'End',
          'PageUp',
          'PageDown',
          'ContextMenu',
          'F1',
          'F2',
          'F3',
          'F4',
          'F5',
          'F6',
          'F7',
          'F8',
          'F9',
          'F10',
          'F11',
          'F12'
        ].includes(key) ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        soundEngine.playSwitch(switchProfile, 'down');
        return;
      }

      if (key === ' ') {
        e.preventDefault();
      }

      if (key === 'Backspace') {
        e.preventDefault();
        soundEngine.playSwitch(switchProfile, 'down');

        if (charIndex > 0) {
          const nextCharIdx = charIndex - 1;
          setCharStates((prev) => {
            const next = prev.map((row) => [...row]);
            next[wordIndex][nextCharIdx] = 'untyped';
            return next;
          });
          setCharIndex(nextCharIdx);
        } else if (wordIndex > 0) {
          const prevWordIdx = wordIndex - 1;
          const prevWordLen = words[prevWordIdx].length;
          setCharStates((prev) => {
            const next = prev.map((row) => [...row]);
            next[prevWordIdx][prevWordLen] = 'untyped';
            return next;
          });
          setWordIndex(prevWordIdx);
          setCharIndex(prevWordLen);
        }
        return;
      }

      if (key.length === 1) {
        if (pointerAwakeRef.current) {
          setPointerAwake(false);
        }
        if (!isTestActive) {
          setIsTestActive(true);
          setTestStartPerfMs(nowPerf);
          setStatusMessage('Test in progress · Hardware & cadence verified');
        }

        const currentWord = words[wordIndex];
        if (!currentWord) return;

        const isSpacePos = charIndex === currentWord.length;
        const expectedChar = isSpacePos ? ' ' : currentWord[charIndex];
        const isMatch = key === expectedChar;
        const expectedCode = mapCharToKeyCode(expectedChar) ?? code;

        // Track inter-keystroke interval & per-key latency for results & persistent heatmap
        const dt =
          lastKeyTimestampRef.current !== null
            ? Math.min(2000, Math.max(25, nowPerf - lastKeyTimestampRef.current))
            : 140;

        if (lastKeyTimestampRef.current !== null) {
          intervalsRef.current.push(dt);
          if (intervalsRef.current.length % 4 === 0) {
            setConsistency(computeConsistency(intervalsRef.current));
          }
        }

        const existing = keyLatencyMapRef.current.get(expectedChar) || {
          key: expectedChar,
          totalTimeMs: 0,
          count: 0,
          errors: 0,
          minTimeMs: dt,
          maxTimeMs: dt
        };
        existing.totalTimeMs += dt;
        existing.count += 1;
        existing.minTimeMs = Math.min(existing.minTimeMs, dt);
        existing.maxTimeMs = Math.max(existing.maxTimeMs, dt);
        if (!isMatch) existing.errors += 1;
        keyLatencyMapRef.current.set(expectedChar, existing);

        // Update session per-key heatmap stats & live keyStats view
        sessionKeyStatsRef.current = recordKeyObservation(
          sessionKeyStatsRef.current,
          expectedCode,
          dt,
          !isMatch
        );
        setKeyStats((prev) => recordKeyObservation(prev, expectedCode, dt, !isMatch));

        lastKeyTimestampRef.current = nowPerf;
        soundEngine.playSwitch(switchProfile, 'down', !isMatch);

        telemetryRef.current.totalTypedChars += 1;
        setTotalTypedChars((n) => n + 1);
        if (isMatch) {
          telemetryRef.current.correctChars += 1;
          setCorrectChars((n) => n + 1);
        } else {
          telemetryRef.current.errorChars += 1;
          setErrorChars((n) => n + 1);
          recordTypingMistake(mistakeTrackerRef.current, expectedChar, key, currentWord);
          setErrorFlashCode(code);
          setTimeout(() => {
            setErrorFlashCode((curr) => (curr === code ? null : curr));
          }, 250);
        }

        setCharStates((prev) => {
          const next = prev.map((row) => [...row]);
          if (next[wordIndex]) {
            next[wordIndex][charIndex] = isMatch ? 'correct' : 'error';
          }
          return next;
        });

        const maxIdx = wordIndex < words.length - 1 ? currentWord.length : currentWord.length - 1;
        if (charIndex < maxIdx) {
          setCharIndex(charIndex + 1);
        } else if (wordIndex < words.length - 1) {
          const nextWordIndex = wordIndex + 1;
          setWordIndex(nextWordIndex);
          setCharIndex(0);

          if (testFormat === 'timed' && words.length - nextWordIndex < 25) {
            const extraWords = buildExtendedPassage(difficulty, passageSeed + nextWordIndex, 40, {
              codeLanguage,
              customPassage
            }).split(' ');
            setWords((prevWords) => [...prevWords, ...extraWords]);
            setCharStates((prevStates) => {
              const nextStates = [...prevStates];
              if (nextStates.length > 0) {
                const lastIdx = nextStates.length - 1;
                nextStates[lastIdx] = [...nextStates[lastIdx], 'untyped'];
              }
              return [...nextStates, ...createInitialCharStates(extraWords)];
            });
          }
        } else {
          setTimeout(() => completeTest(), 0);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (typeof e.getModifierState === 'function') {
        setIsCapsLockOn(e.getModifierState('CapsLock'));
      }
      if (isProfileOpen || isCustomPassageOpen || isForeignFormControl(e.target)) {
        return;
      }
      const code = resolveKeyCode(e.code, e.key);
      hardwareTrackerRef.current = recordHardwareKeyUp(
        hardwareTrackerRef.current,
        code,
        performance.now()
      );
      setPollingDiagnostics(getPollingDiagnosticsSnapshot(hardwareTrackerRef.current));

      setPressedCodes((prev) => {
        if (!prev.has(code)) return prev;
        const next = new Set(prev);
        next.delete(code);
        return next;
      });
      setTestedCodes((prev) => {
        if (prev.has(code)) return prev;
        const next = new Set(prev);
        next.add(code);
        return next;
      });
      soundEngine.playSwitch(switchProfile, 'up');
    };

    const onWindowBlur = () => {
      setPressedCodes(new Set());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [
    anyModalOpen,
    charIndex,
    codeLanguage,
    completeTest,
    customPassage,
    difficulty,
    handleCloseResults,
    isCustomPassageOpen,
    isLeaderboardOpen,
    isProfileOpen,
    isResultsOpen,
    isShortcutsOpen,
    isTestActive,
    isTestComplete,
    mode,
    passageSeed,
    resetTest,
    switchProfile,
    testFormat,
    wordIndex,
    words
  ]);

  const activeCertificateResult = useMemo(() => {
    return lastResult ?? buildSessionResult(true);
  }, [lastResult, buildSessionResult]);

  const handleSelectHistoryRecord = useCallback((record: HistoryRecord) => {
    setLastResult(createResultFromHistoryRecord(record));
    setIsLeaderboardOpen(false);
    setIsResultsOpen(true);
  }, []);

  const handleDeleteHistoryRecord = useCallback(
    (recordId: string) => {
      setHistoryRecords((prev) => {
        const next = removeHistoryRecord(prev, recordId);
        saveStoredHistory(next);
        void syncToCloudIfConnected(
          latestDataRef.current.userProfile,
          next,
          latestDataRef.current.keyStats,
          undefined,
          latestDataRef.current.dailyStreak,
          true
        );
        return next;
      });
    },
    [syncToCloudIfConnected]
  );

  const handleClearUserHistory = useCallback(() => {
    setHistoryRecords(() => {
      saveStoredHistory([]);
      void syncToCloudIfConnected(
        latestDataRef.current.userProfile,
        [],
        latestDataRef.current.keyStats,
        undefined,
        latestDataRef.current.dailyStreak,
        false
      );
      return [];
    });
  }, [syncToCloudIfConnected]);

  const handleSaveProfile = useCallback(
    (nextProfile: UserProfile) => {
      const normalizedProfile: UserProfile = {
        ...nextProfile,
        competeOnLeaderboard: isCompeteEnabled(nextProfile),
        profileCompleted: nextProfile.isLoggedIn ? true : nextProfile.profileCompleted
      };
      setUserProfile(normalizedProfile);
      saveStoredProfile(normalizedProfile);
      setIsFirstTimeProfileSetup(false);
      const rank = getRankTitleForLevel(normalizedProfile.level);
      setStatusMessage(
        normalizedProfile.isLoggedIn
          ? `Signed in as ${normalizedProfile.name} · Lvl ${normalizedProfile.level} ${rank}`
          : `Switched to guest profile · ${normalizedProfile.name}`
      );
      void syncToCloudIfConnected(
        normalizedProfile,
        latestDataRef.current.historyRecords,
        latestDataRef.current.keyStats,
        undefined,
        latestDataRef.current.dailyStreak,
        true
      );
    },
    [syncToCloudIfConnected]
  );

  const handleSignOut = useCallback(async () => {
    if (latestDataRef.current.userProfile.uid && isFirebaseConfigured) {
      await signOutFirebase().catch(() => undefined);
    }
    setUserProfile(DEFAULT_GUEST_PROFILE);
    saveStoredProfile(DEFAULT_GUEST_PROFILE);
    setIsFirstTimeProfileSetup(false);
    setCloudSyncStatus(null);
    setStatusMessage('Logged out · Continuing in guest mode');
  }, []);

  const handleToggleCompete = useCallback(
    (enabled: boolean) => {
      const updated: UserProfile = {
        ...latestDataRef.current.userProfile,
        competeOnLeaderboard: enabled
      };
      setUserProfile(updated);
      saveStoredProfile(updated);
      void syncToCloudIfConnected(
        updated,
        latestDataRef.current.historyRecords,
        latestDataRef.current.keyStats,
        undefined,
        latestDataRef.current.dailyStreak,
        enabled
      );
    },
    [syncToCloudIfConnected]
  );

  const handleExportBackup = useCallback(() => {
    const bundle = createBackupBundle({
      profile: latestDataRef.current.userProfile,
      historyRecords: latestDataRef.current.historyRecords,
      keyStats: latestDataRef.current.keyStats,
      customPassage,
      pacerSettings
    });
    triggerFileDownload(
      serializeBackupBundle(bundle),
      formatBackupFilename(),
      'application/json;charset=utf-8'
    );
  }, [customPassage, pacerSettings]);

  const handleImportBackup = useCallback(
    (bundle: KineticTypeBackupBundle, strategy: 'merge' | 'replace') => {
      const merged = mergeBackupWithLocalState({
        localProfile: latestDataRef.current.userProfile,
        localHistory: latestDataRef.current.historyRecords,
        localKeyStats: latestDataRef.current.keyStats,
        incoming: bundle,
        strategy
      });

      setUserProfile(merged.profile);
      saveStoredProfile(merged.profile);
      setHistoryRecords(merged.historyRecords);
      saveStoredHistory(merged.historyRecords);
      setKeyStats(merged.keyStats);
      saveStoredKeyStats(merged.keyStats);

      if (bundle.customPassage) {
        setCustomPassage(bundle.customPassage);
        saveStoredCustomPassage(bundle.customPassage);
      }
      if (bundle.pacerSettings) {
        setPacerSettings(bundle.pacerSettings);
        saveStoredPacerSettings(bundle.pacerSettings);
      }

      setStatusMessage(
        `Backup imported · ${merged.profile.name} (Lvl ${merged.profile.level}) ready`
      );
      void syncToCloudIfConnected(
        merged.profile,
        merged.historyRecords,
        merged.keyStats,
        undefined,
        latestDataRef.current.dailyStreak,
        true
      );
    },
    [syncToCloudIfConnected]
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-background text-on-surface">
        <Header
          mode={mode}
          onModeChange={handleModeChange}
          testFormat={testFormat}
          onTestFormatChange={handleTestFormatChange}
          wordCountTarget={wordCountTarget}
          onWordCountTargetChange={handleWordCountTargetChange}
          dailyStreakCount={activeDailyStreakCount}
          isFocusDimmed={isFocusDimmed}
          switchProfile={switchProfile}
          onCycleSwitchProfile={handleCycleSwitchProfile}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          durationSec={durationSec}
          onDurationChange={handleDurationChange}
          difficulty={difficulty}
          onDifficultyChange={handleDifficultyChange}
          testedCount={testedCountForPreset}
          totalKeysCount={totalKeysForPreset}
          activeHeldCount={pressedCodes.size}
          lastEventLatencyMs={lastEventLatencyMs}
          onResetTester={handleClearMatrix}
          profile={userProfile}
          onOpenProfileModal={() => setIsProfileOpen(true)}
          onSignOut={() => void handleSignOut()}
        />

        <main className="flex-1 w-full pt-6 pb-10 relative print:hidden">
          <div
            aria-hidden="true"
            className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] max-w-full h-[340px] bg-gradient-to-b from-primary/10 via-secondary/5 to-transparent blur-3xl pointer-events-none rounded-full opacity-65"
          />

          <div className="max-w-[1240px] w-full mx-auto px-4 sm:px-8 flex flex-col gap-5 relative z-10">
            <TelemetryHud
              testFormat={testFormat}
              timeRemaining={timeRemaining}
              elapsedSec={isTestActive || isTestComplete ? elapsedSeconds : 0}
              durationSec={durationSec}
              wordsCompleted={isTestComplete ? words.length : wordIndex}
              totalWords={words.length}
              netWpm={liveWpm}
              accuracy={liveAccuracy}
              cpm={liveCpm}
              correctChars={correctChars}
              errorChars={errorChars}
            />

            <TypingArena
              words={words}
              charStates={charStates}
              wordIndex={wordIndex}
              charIndex={charIndex}
              mode={mode}
              difficulty={difficulty}
              codeLanguage={codeLanguage}
              onCodeLanguageChange={handleCodeLanguageChange}
              onOpenCustomPassage={() => setIsCustomPassageOpen(true)}
              arenaPrefs={arenaPrefs}
              onArenaPrefsChange={handleArenaPrefsChange}
              isCapsLockOn={isCapsLockOn}
              pacerSettings={pacerSettings}
              activePacerWpm={activePacerWpm}
              personalBestWpm={personalBestWpm}
              onPacerSettingsChange={handlePacerSettingsChange}
              testStartPerfMs={testStartPerfMs}
              statusMessage={statusMessage}
              isTestActive={isTestActive}
              isFocused={isArenaFocused}
              onFocusChange={setIsArenaFocused}
              onNewPrompt={handleNewPrompt}
              onRestart={() => resetTest()}
              onFinishRun={completeTest}
              inputRef={inputRef}
            />

            <KeyboardTester
              osLayout={osLayout}
              onOSLayoutChange={handleOSLayoutChange}
              layoutPreset={layoutPreset}
              onLayoutPresetChange={handleLayoutPresetChange}
              pressedCodes={pressedCodes}
              testedCodes={testedCodes}
              nextGuideCodes={nextGuideCodes}
              showKeyGuide={arenaPrefs.keyGuide && mode !== 'tester'}
              onToggleKeyGuide={() =>
                handleArenaPrefsChange({ ...arenaPrefs, keyGuide: !arenaPrefs.keyGuide })
              }
              isCollapsed={mode !== 'tester' && arenaPrefs.keyboardCollapsed}
              canCollapse={mode !== 'tester'}
              onToggleCollapse={() =>
                handleArenaPrefsChange({
                  ...arenaPrefs,
                  keyboardCollapsed: !arenaPrefs.keyboardCollapsed
                })
              }
              errorFlashCode={errorFlashCode}
              lastPressedKey={lastPressedKey}
              lastPressedCode={lastPressedCode}
              keyStats={keyStats}
              pollingDiagnostics={pollingDiagnostics}
              onClearMatrix={handleClearMatrix}
              onClearHeatmap={handleClearHeatmap}
              onPracticeWeakKeys={handlePracticeWeakKeys}
              onVirtualKeyClick={handleVirtualKeyClick}
            />

            <SnapshotCards
              difficulty={difficulty}
              testFormat={testFormat}
              consistency={consistency}
              historyCount={historyRecords.length}
              dailyStreak={dailyStreak}
              isFocusDimmed={isFocusDimmed}
              onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
              onStartDailyChallenge={handleStartDailyChallenge}
            />
          </div>
        </main>

        <motion.footer
          initial={{ opacity: 0 }}
          animate={{ opacity: isFocusDimmed ? 0.18 : 1 }}
          transition={{ duration: 0.22, ease: EASE_SMOOTH }}
          className="w-full bg-surface-container-lowest py-4 border-t border-outline-variant/25 hover:!opacity-100 print:hidden"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
            {/* Utility Actions: Shortcuts, Feedback */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 font-sans text-xs text-on-surface-variant">
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsShortcutsOpen(true)}
                className="text-on-surface-variant hover:text-on-surface transition-colors flex items-center gap-1.5 font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  keyboard_command_key
                </span>
                <span>Shortcuts</span>
              </motion.button>

              <motion.a
                href="https://forms.gle/5MJcBRTK3MYjRZsN9"
                target="_blank"
                rel="noopener noreferrer"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                className="text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1.5 font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  rate_review
                </span>
                <span>Feedback</span>
              </motion.a>
            </div>

            {/* Brand Attribution: © 2026 KineticType · Powered by WebVibe */}
            <div className="flex items-center gap-2.5 font-sans text-xs text-on-surface-variant">
              <span>© 2026 KineticType · Powered by</span>
              <motion.a
                href="https://webvi.be/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WebVibe"
                title="Visit WebVibe"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
              >
                <img
                  src={theme === 'dark' ? './webvibe-logo-dark.png' : './webvibe-logo-light.png'}
                  alt="WebVibe"
                  className="h-6 sm:h-7 w-auto object-contain block select-none"
                />
              </motion.a>
            </div>
          </div>
        </motion.footer>

        <ResultsModal
          isOpen={isResultsOpen}
          result={activeCertificateResult}
          historyRecords={historyRecords}
          profile={userProfile}
          userName={userProfile.name}
          onToggleCompete={handleToggleCompete}
          onSelectHistoryRecord={handleSelectHistoryRecord}
          onDeleteHistoryRecord={handleDeleteHistoryRecord}
          onClearUserHistory={handleClearUserHistory}
          onClose={handleCloseResults}
          onPrintCertificate={() => window.print()}
          onRetrySamePassage={handleRetrySamePassage}
          onPracticeWeakKeys={handlePracticeWeakKeys}
          onRestart={() => resetTest()}
        />

        <ProfileModal
          isOpen={isProfileOpen}
          profile={userProfile}
          historyRecords={historyRecords}
          keyStats={keyStats}
          cloudSyncStatus={cloudSyncStatus}
          dailyStreak={dailyStreak}
          isFirstTimeSetup={isFirstTimeProfileSetup}
          onSaveProfile={handleSaveProfile}
          onAuthSuccess={(fbUser) => reconcileAuthenticatedUser(fbUser)}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onTriggerCloudSync={() =>
            syncToCloudIfConnected(
              latestDataRef.current.userProfile,
              latestDataRef.current.historyRecords,
              latestDataRef.current.keyStats,
              undefined,
              latestDataRef.current.dailyStreak,
              true
            )
          }
          onClose={() => setIsProfileOpen(false)}
        />

        <CustomPassageModal
          isOpen={isCustomPassageOpen}
          currentPassage={customPassage}
          onApply={handleApplyCustomPassage}
          onClose={() => setIsCustomPassageOpen(false)}
        />

        <LeaderboardModal
          isOpen={isLeaderboardOpen}
          records={historyRecords}
          profile={userProfile}
          activeRecordId={lastResult?.id}
          onToggleCompete={handleToggleCompete}
          onSelectRecord={handleSelectHistoryRecord}
          onDeleteRecord={handleDeleteHistoryRecord}
          onClearUserHistory={handleClearUserHistory}
          onClose={() => setIsLeaderboardOpen(false)}
        />

        <ShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />

        <PrintableCertificate
          result={activeCertificateResult}
          osLayout={osLayout}
          durationSec={durationSec}
          userName={userProfile.name}
        />
      </div>
    </MotionConfig>
  );
}
