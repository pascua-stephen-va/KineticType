import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBackupBundle,
  mergeBackupWithLocalState,
  parseBackupBundle,
  serializeBackupBundle
} from './backup';
import { DEFAULT_SEED_KEY_STATS } from './heatmap';
import { DEFAULT_HISTORY_RECORDS } from './history';
import { DEFAULT_GUEST_PROFILE } from './profile';

test('createBackupBundle and parseBackupBundle round-trip valid backup JSON', () => {
  const bundle = createBackupBundle({
    profile: { ...DEFAULT_GUEST_PROFILE, name: 'Jordan Lee', level: 8, xp: 300, competeOnLeaderboard: true },
    historyRecords: DEFAULT_HISTORY_RECORDS,
    keyStats: DEFAULT_SEED_KEY_STATS,
    customPassage: 'custom test passage here',
    pacerSettings: { mode: 'pb', targetWpm: 95 }
  });

  const json = serializeBackupBundle(bundle);
  const parsed = parseBackupBundle(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.bundle.profile.name, 'Jordan Lee');
    assert.equal(parsed.bundle.profile.level, 8);
    assert.equal(parsed.bundle.profile.competeOnLeaderboard, true);
    assert.equal(parsed.bundle.historyRecords.length, DEFAULT_HISTORY_RECORDS.length);
    assert.equal(parsed.bundle.pacerSettings?.mode, 'pb');
  }
});

test('parseBackupBundle rejects malformed or non-KineticType JSON', () => {
  assert.equal(parseBackupBundle('{bad json').ok, false);
  assert.equal(parseBackupBundle(JSON.stringify({ source: 'OtherApp' })).ok, false);
  assert.equal(parseBackupBundle(JSON.stringify({ source: 'KineticType', profile: { name: 'A' } })).ok, false);
});

test('mergeBackupWithLocalState keeps highest level/XP and deduplicates history records', () => {
  const localProfile = { ...DEFAULT_GUEST_PROFILE, level: 5, xp: 100 };
  const incoming = createBackupBundle({
    profile: { ...DEFAULT_GUEST_PROFILE, name: 'Jordan Lee', level: 11, xp: 450 },
    historyRecords: [
      {
        ...DEFAULT_HISTORY_RECORDS[0],
        id: 'KT-99999-COD',
        difficulty: 'code',
        wpm: 92,
        isUser: true
      }
    ],
    keyStats: DEFAULT_SEED_KEY_STATS
  });

  const merged = mergeBackupWithLocalState({
    localProfile,
    localHistory: DEFAULT_HISTORY_RECORDS,
    localKeyStats: {},
    incoming,
    strategy: 'merge'
  });

  assert.equal(merged.profile.level, 11);
  assert.equal(merged.profile.xp, 450);
  assert.equal(merged.historyRecords.length, DEFAULT_HISTORY_RECORDS.length + 1);
  assert.ok(merged.keyStats.KeyE);
});
