import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGhostCaretPosition,
  computePacerLeadDelta,
  computeUserLinearCharIndex,
  getPersonalBestWpm,
  resolveActivePacerWpm
} from './pacer';
import { HistoryRecord } from '../types';

const sampleUserHistory: HistoryRecord[] = [
  {
    id: 'KT-84920-MED',
    name: 'Jordan Lee',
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

test('getPersonalBestWpm selects highest user record for matching difficulty', () => {
  const pb = getPersonalBestWpm(sampleUserHistory, 'medium');
  assert.equal(pb, 78);
  // Falls back to overall user PB when difficulty has no user run yet
  const pbCode = getPersonalBestWpm(sampleUserHistory, 'code');
  assert.equal(pbCode, 78);
  // Falls back to default 65 when no user records exist
  const pbEmpty = getPersonalBestWpm([], 'easy', 65);
  assert.equal(pbEmpty, 65);
});

test('resolveActivePacerWpm handles off, pb, and target modes', () => {
  assert.equal(resolveActivePacerWpm({ mode: 'off', targetWpm: 90 }, sampleUserHistory, 'medium'), null);
  assert.equal(resolveActivePacerWpm({ mode: 'pb', targetWpm: 90 }, sampleUserHistory, 'medium'), 78);
  assert.equal(resolveActivePacerWpm({ mode: 'target', targetWpm: 110 }, sampleUserHistory, 'medium'), 110);
});

test('computeGhostCaretPosition advances across words and spaces at target WPM', () => {
  const words = ['hello', 'world', 'code'];
  // 60 WPM = 5 chars per second. At 1200ms -> 6 chars ('hello ' -> word 1, char 0)
  const pos = computeGhostCaretPosition(words, 1200, 60);
  assert.equal(pos.totalChars, 6);
  assert.equal(pos.wordIndex, 1);
  assert.equal(pos.charIndex, 0);
  assert.equal(pos.reachedEnd, false);

  const userLinear = computeUserLinearCharIndex(words, 1, 3);
  assert.equal(userLinear, 9);
  const delta = computePacerLeadDelta(userLinear, pos.totalChars);
  assert.equal(delta.status, 'ahead');
  assert.equal(delta.charDelta, 3);
});
