import assert from 'node:assert/strict';
import test from 'node:test';
import { HistoryRecord } from '../types';
import {
  appendHistoryRecord,
  computeRankedRecords,
  DEFAULT_HISTORY_RECORDS,
  formatRecordFilename,
  removeHistoryRecord,
  serializeRecordsToCsv,
  serializeRecordsToJson,
  serializeSingleRecordToJson
} from './history';

const sampleRunA: HistoryRecord = {
  id: 'KT-10001-EAS',
  name: 'Jordan Lee',
  wpm: 88,
  cpm: 445,
  accuracy: 97,
  consistency: 93.5,
  correctChars: 440,
  errorChars: 5,
  totalTypedChars: 445,
  difficulty: 'easy',
  mode: 'benchmark',
  durationSec: 60,
  elapsedSec: 60,
  osLayout: 'win',
  completedAt: '2026-11-30T15:00:00.000Z',
  isUser: true
};

const sampleRunB: HistoryRecord = {
  id: 'KT-10002-HAR',
  name: 'Jordan, "Fast" Lee',
  wpm: 118,
  cpm: 600,
  accuracy: 100,
  consistency: 98.1,
  correctChars: 590,
  errorChars: 0,
  totalTypedChars: 590,
  difficulty: 'hard',
  mode: 'benchmark',
  durationSec: 60,
  elapsedSec: 60,
  osLayout: 'mac',
  completedAt: '2026-11-30T16:30:00.000Z',
  isUser: true
};

const sampleRunC: HistoryRecord = {
  id: 'KT-10003-EXT',
  name: 'Elena Vance',
  wpm: 118,
  cpm: 598,
  accuracy: 99,
  consistency: 97.2,
  correctChars: 590,
  errorChars: 6,
  totalTypedChars: 596,
  difficulty: 'extreme',
  mode: 'benchmark',
  durationSec: 60,
  elapsedSec: 60,
  osLayout: 'win',
  completedAt: '2026-11-28T14:22:00.000Z',
  isUser: false
};

test('DEFAULT_HISTORY_RECORDS starts clean with zero pre-seeded records', () => {
  assert.equal(DEFAULT_HISTORY_RECORDS.length, 0);
});

test('appendHistoryRecord keeps all prior records and deduplicates by id', () => {
  const afterFirst = appendHistoryRecord(DEFAULT_HISTORY_RECORDS, sampleRunA);
  assert.equal(afterFirst.length, 1);
  assert.equal(afterFirst[0].id, sampleRunA.id);

  const updatedA = { ...sampleRunA, wpm: 95 };
  const afterDup = appendHistoryRecord(afterFirst, updatedA);
  assert.equal(afterDup.length, 1);
  assert.equal(afterDup[0].wpm, 95);
});

test('removeHistoryRecord removes only the specified record', () => {
  const list = appendHistoryRecord([sampleRunC], sampleRunA);
  const removed = removeHistoryRecord(list, sampleRunA.id);
  assert.equal(removed.length, 1);
  assert.equal(
    removed.some((r) => r.id === sampleRunA.id),
    false
  );
});

test('computeRankedRecords ranks by WPM and tie-breaks by accuracy while supporting sort and filter', () => {
  const records = appendHistoryRecord(
    appendHistoryRecord([sampleRunC], sampleRunA),
    sampleRunB
  );

  // sampleRunB has 118 WPM & 100% accuracy -> beats sampleRunC (118 WPM & 99% accuracy) for rank #1
  const bySpeed = computeRankedRecords(records, 'wpm', 'all');
  assert.equal(bySpeed[0].id, sampleRunB.id);
  assert.equal(bySpeed[0].rank, 1);
  assert.equal(bySpeed[1].id, sampleRunC.id);
  assert.equal(bySpeed[1].rank, 2);

  // Recent sort puts newest timestamp first while preserving global WPM rank
  const byRecent = computeRankedRecords(records, 'recent', 'all');
  assert.equal(byRecent[0].id, sampleRunB.id);
  assert.equal(byRecent[1].id, sampleRunA.id);

  // Difficulty filter isolates extreme records only
  const extremeOnly = computeRankedRecords(records, 'wpm', 'extreme');
  assert.equal(extremeOnly.length, 1);
  assert.equal(extremeOnly[0].difficulty, 'extreme');

  // User-only filter returns only isUser runs
  const userOnly = computeRankedRecords(records, 'recent', 'all', true);
  assert.equal(
    userOnly.every((r) => r.isUser === true),
    true
  );
  assert.equal(userOnly.length, 2);
});

test('serializeRecordsToCsv produces RFC 4180 valid CSV and escapes commas and quotes', () => {
  const csv = serializeRecordsToCsv([sampleRunA, sampleRunB]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.match(lines[0], /^Assessment ID,Completed At,Typist,Net WPM/);
  assert.match(lines[2], /"Jordan, ""Fast"" Lee"/);
});

test('JSON serialization and filename formatting produce valid downloadable artifacts', () => {
  const bulkJson = JSON.parse(serializeRecordsToJson([sampleRunA, sampleRunB])) as {
    totalRecords: number;
    records: HistoryRecord[];
  };
  assert.equal(bulkJson.totalRecords, 2);
  assert.equal(bulkJson.records[1].id, sampleRunB.id);

  const singleJson = JSON.parse(serializeSingleRecordToJson(sampleRunA)) as {
    record: HistoryRecord;
  };
  assert.equal(singleJson.record.id, sampleRunA.id);
  assert.equal(singleJson.record.wpm, 88);

  assert.equal(
    formatRecordFilename('all', 'csv', '2026-11-30'),
    'kinetictype-leaderboard-history-2026-11-30.csv'
  );
  assert.equal(
    formatRecordFilename(sampleRunA, 'json', '2026-11-30'),
    'kinetictype-record-KT-10001-EAS.json'
  );
});
