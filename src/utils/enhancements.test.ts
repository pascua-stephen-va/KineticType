import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExactWordCountPassage,
  buildSingleQuotePassage
} from '../data/passages';
import {
  countTestedCodesForPreset,
  isCodeInLayoutPreset,
  KEYBOARD_PRESETS,
  resolveNextGuideCodes
} from './keyboardLayout';
import {
  mergeLeaderboardEntries,
  selectBestRunsByDifficulty
} from './leaderboard';
import { createMistakeTracker, recordTypingMistake, summarizeMistakes } from './mistakes';
import {
  applyAuthenticatedUserToProfile,
  createFreshLevelOneProfile,
  DEFAULT_GUEST_PROFILE,
  isCompeteEnabled,
  needsFirstTimeProfileSetup
} from './profile';
import { formatResultCardFilename } from './resultCard';
import {
  DEFAULT_DAILY_STREAK,
  getActiveDailyStreakCount,
  getDeterministicDailySeed,
  recordDailyCompletion
} from './streak';
import { buildWeakKeysDrillPassage, selectWeakKeys } from './weakKeys';
import { GlobalLeaderboardEntry, HistoryRecord, PersistentKeyStat } from '../types';

test('applyAuthenticatedUserToProfile immediately marks user as logged in even before Firestore sync', () => {
  const reconciled = applyAuthenticatedUserToProfile(
    {
      uid: 'uid-abc-123',
      displayName: 'Stephen P.',
      email: 'stephen@example.com',
      photoURL: 'https://example.com/avatar.png'
    },
    DEFAULT_GUEST_PROFILE,
    'google'
  );

  assert.equal(reconciled.isLoggedIn, true);
  assert.equal(reconciled.uid, 'uid-abc-123');
  assert.equal(reconciled.authProvider, 'google');
  assert.equal(reconciled.name, 'Stephen P.');
  assert.equal(reconciled.email, 'stephen@example.com');
  assert.equal(reconciled.photoURL, 'https://example.com/avatar.png');
});

test('keyboard layout presets accurately filter clusters and compute tested key counts', () => {
  assert.equal(KEYBOARD_PRESETS['60'].keyCount, 61);
  assert.equal(KEYBOARD_PRESETS['75'].keyCount, 74);
  assert.equal(KEYBOARD_PRESETS.tkl.keyCount, 87);
  assert.equal(KEYBOARD_PRESETS.full.keyCount, 108);

  assert.equal(isCodeInLayoutPreset('Numpad1', '60'), false);
  assert.equal(isCodeInLayoutPreset('F1', '60'), false);
  assert.equal(isCodeInLayoutPreset('F1', '75'), true);
  assert.equal(isCodeInLayoutPreset('ArrowUp', '75'), false);
  assert.equal(isCodeInLayoutPreset('ArrowUp', 'tkl'), true);
  assert.equal(isCodeInLayoutPreset('Numpad1', 'full'), true);

  const tested = new Set(['KeyA', 'KeyS', 'F1', 'ArrowUp', 'Numpad1']);
  assert.equal(countTestedCodesForPreset(tested, '60'), 2);
  assert.equal(countTestedCodesForPreset(tested, '75'), 3);
  assert.equal(countTestedCodesForPreset(tested, 'tkl'), 4);
  assert.equal(countTestedCodesForPreset(tested, 'full'), 5);
});

test('resolveNextGuideCodes highlights expected key plus opposite-hand Shift when required', () => {
  assert.deepEqual(resolveNextGuideCodes('a'), ['KeyA']);
  assert.deepEqual(resolveNextGuideCodes('A'), ['KeyA', 'ShiftRight']);
  assert.deepEqual(resolveNextGuideCodes('P'), ['KeyP', 'ShiftLeft']);
  assert.deepEqual(resolveNextGuideCodes('!'), ['Digit1', 'ShiftRight']);
  assert.deepEqual(resolveNextGuideCodes('?'), ['Slash', 'ShiftLeft']);
  assert.deepEqual(resolveNextGuideCodes(' '), ['Space']);
});

test('weak keys analyzer ranks error-prone and slow keys and builds a targeted drill', () => {
  const stats: Record<string, PersistentKeyStat> = {
    KeyE: { code: 'KeyE', label: 'E', hits: 50, errors: 0, totalLatencyMs: 5000, minLatencyMs: 80, maxLatencyMs: 140 },
    KeyQ: { code: 'KeyQ', label: 'Q', hits: 10, errors: 4, totalLatencyMs: 2800, minLatencyMs: 200, maxLatencyMs: 390 },
    KeyZ: { code: 'KeyZ', label: 'Z', hits: 12, errors: 3, totalLatencyMs: 3000, minLatencyMs: 180, maxLatencyMs: 350 }
  };

  const weak = selectWeakKeys(stats, 2);
  assert.equal(weak.length, 2);
  assert.equal(weak[0].code, 'KeyQ');
  assert.equal(weak[1].code, 'KeyZ');

  const drill = buildWeakKeysDrillPassage(stats, 30);
  const words = drill.passage.split(' ');
  assert.equal(words.length, 30);
  assert.ok(words.some((w) => w.includes('q')));
  assert.ok(words.some((w) => w.includes('z')));
});

test('mistake tracker records confused pairs and mistyped words sorted by frequency', () => {
  const tracker = createMistakeTracker();
  recordTypingMistake(tracker, 't', 'r', 'typing');
  recordTypingMistake(tracker, 't', 'r', 'target');
  recordTypingMistake(tracker, 't', 'r', 'typing');
  recordTypingMistake(tracker, 'e', 'w', 'speed');

  const summary = summarizeMistakes(tracker);
  assert.equal(summary.confusedPairs[0].expected, 't');
  assert.equal(summary.confusedPairs[0].actual, 'r');
  assert.equal(summary.confusedPairs[0].count, 3);
  assert.equal(summary.mistypedWords[0].word, 'typing');
  assert.equal(summary.mistypedWords[0].errors, 2);
});

test('daily challenge seeding is deterministic and streak increments across consecutive days', () => {
  const seedA = getDeterministicDailySeed('2026-12-03', 12);
  const seedB = getDeterministicDailySeed('2026-12-03', 12);
  assert.equal(seedA, seedB);
  assert.ok(seedA >= 0 && seedA < 12);

  const day1 = recordDailyCompletion(DEFAULT_DAILY_STREAK, '2026-12-01');
  assert.equal(day1.currentStreak, 1);
  assert.equal(day1.bestStreak, 1);

  const sameDay = recordDailyCompletion(day1, '2026-12-01');
  assert.equal(sameDay.currentStreak, 1);

  const day2 = recordDailyCompletion(sameDay, '2026-12-02');
  assert.equal(day2.currentStreak, 2);
  assert.equal(day2.bestStreak, 2);

  const skipped = recordDailyCompletion(day2, '2026-12-05');
  assert.equal(skipped.currentStreak, 1);
  assert.equal(skipped.bestStreak, 2);
  assert.equal(getActiveDailyStreakCount(day2, '2026-12-03'), 2);
  assert.equal(getActiveDailyStreakCount(day2, '2026-12-05'), 0);
});

test('quote and exact word-count passage builders produce expected word counts', () => {
  const quote = buildSingleQuotePassage('medium', 0);
  assert.ok(quote.split(' ').length >= 12);

  const exact25 = buildExactWordCountPassage('easy', 2, 25);
  assert.equal(exact25.split(' ').length, 25);

  const exact50 = buildExactWordCountPassage('hard', 1, 50);
  assert.equal(exact50.split(' ').length, 50);
});

test('competeOnLeaderboard defaults to enabled and first-time login triggers profile setup check', () => {
  assert.equal(isCompeteEnabled(DEFAULT_GUEST_PROFILE), true);

  const fresh = createFreshLevelOneProfile('Maya Lin', 'maya@example.com');
  assert.equal(fresh.competeOnLeaderboard, true);
  assert.equal(isCompeteEnabled(fresh), true);

  const newCloudUser = {
    ...fresh,
    uid: 'uid-new-1',
    profileCompleted: false
  };
  assert.equal(needsFirstTimeProfileSetup(newCloudUser), true);
  assert.equal(needsFirstTimeProfileSetup({ ...newCloudUser, profileCompleted: true }), false);

  const optedOut = { ...newCloudUser, competeOnLeaderboard: false };
  assert.equal(isCompeteEnabled(optedOut), false);
});

test('selectBestRunsByDifficulty and mergeLeaderboardEntries publish all other users alongside current user', () => {
  const profile = {
    ...createFreshLevelOneProfile('Stephen P.', 'stephen@example.com', 'cyan'),
    uid: 'uid-stephen',
    level: 5
  };

  const history: HistoryRecord[] = [
    {
      id: 'run-1',
      name: 'Stephen P.',
      wpm: 84,
      cpm: 420,
      accuracy: 97,
      consistency: 93,
      correctChars: 420,
      errorChars: 12,
      totalTypedChars: 432,
      difficulty: 'medium',
      mode: 'benchmark',
      durationSec: 60,
      elapsedSec: 60,
      osLayout: 'win',
      completedAt: '2026-12-04T01:00:00.000Z',
      isUser: true
    },
    {
      id: 'run-2',
      name: 'Stephen P.',
      wpm: 96,
      cpm: 480,
      accuracy: 99,
      consistency: 95,
      correctChars: 480,
      errorChars: 4,
      totalTypedChars: 484,
      difficulty: 'medium',
      mode: 'benchmark',
      durationSec: 60,
      elapsedSec: 60,
      osLayout: 'win',
      completedAt: '2026-12-04T02:00:00.000Z',
      isUser: true
    },
    {
      id: 'run-custom',
      name: 'Stephen P.',
      wpm: 140,
      cpm: 700,
      accuracy: 100,
      consistency: 99,
      correctChars: 300,
      errorChars: 0,
      totalTypedChars: 300,
      difficulty: 'custom',
      mode: 'benchmark',
      durationSec: 30,
      elapsedSec: 30,
      osLayout: 'win',
      completedAt: '2026-12-04T02:10:00.000Z',
      isUser: true
    }
  ];

  const bestMap = selectBestRunsByDifficulty(history);
  assert.equal(bestMap.size, 1);
  assert.equal(bestMap.get('medium')?.wpm, 96);

  const otherUsers: GlobalLeaderboardEntry[] = [
    {
      id: 'uid-alice_medium',
      uid: 'uid-alice',
      name: 'Alice Chen',
      level: 8,
      avatarColor: 'emerald',
      difficulty: 'medium',
      wpm: 112,
      accuracy: 99,
      consistency: 96,
      cpm: 560,
      durationSec: 60,
      completedAt: '2026-12-03T18:00:00.000Z',
      source: 'cloud'
    },
    {
      id: 'uid-marco_medium',
      uid: 'uid-marco',
      name: 'Marco Silva',
      level: 4,
      avatarColor: 'amber',
      difficulty: 'medium',
      wpm: 88,
      accuracy: 98,
      consistency: 92,
      cpm: 440,
      durationSec: 60,
      completedAt: '2026-12-03T19:00:00.000Z',
      source: 'cloud'
    }
  ];

  const merged = mergeLeaderboardEntries(otherUsers, 'medium', profile, history);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].name, 'Alice Chen');
  assert.equal(merged[0].isCurrentUser, false);
  assert.equal(merged[1].name, 'Stephen P.');
  assert.equal(merged[1].wpm, 96);
  assert.equal(merged[1].isCurrentUser, true);
  assert.equal(merged[2].name, 'Marco Silva');
  assert.equal(merged[2].isCurrentUser, false);
});

test('formatResultCardFilename generates clean lowercase PNG filenames', () => {
  assert.equal(
    formatResultCardFilename({ wpm: 94, id: 'KT-8421' }),
    'kinetictype-94wpm-kt-8421.png'
  );
  assert.equal(
    formatResultCardFilename({ wpm: 112, id: 'RUN 01/ABC' }),
    'kinetictype-112wpm-run-01-abc.png'
  );
});


