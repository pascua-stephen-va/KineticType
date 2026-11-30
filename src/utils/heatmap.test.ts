import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeKeyAccuracyPct,
  computeKeyAvgLatencyMs,
  getAccuracyTier,
  getLatencyTier,
  mapCharToKeyCode,
  mergeKeyStatMaps,
  recordKeyObservation,
  summarizeHeatmapHotspots
} from './heatmap';

test('mapCharToKeyCode maps letters, numbers, and shifted code symbols cleanly', () => {
  assert.equal(mapCharToKeyCode('a'), 'KeyA');
  assert.equal(mapCharToKeyCode('Z'), 'KeyZ');
  assert.equal(mapCharToKeyCode(' '), 'Space');
  assert.equal(mapCharToKeyCode('{'), 'BracketLeft');
  assert.equal(mapCharToKeyCode('!'), 'Digit1');
  assert.equal(mapCharToKeyCode(';'), 'Semicolon');
});

test('recordKeyObservation accumulates hits, errors, and latency bounds', () => {
  let stats = recordKeyObservation({}, 'KeyP', 180, false);
  stats = recordKeyObservation(stats, 'KeyP', 240, true);
  stats = recordKeyObservation(stats, 'KeyP', 210, false);

  assert.equal(stats.KeyP.hits, 3);
  assert.equal(stats.KeyP.errors, 1);
  assert.equal(computeKeyAccuracyPct(stats.KeyP), 67);
  assert.equal(computeKeyAvgLatencyMs(stats.KeyP), 210);
  assert.equal(getAccuracyTier(stats.KeyP), 'hotspot');
  assert.equal(getLatencyTier(stats.KeyP), 'medium');
});

test('mergeKeyStatMaps combines disjoint and overlapping keys accurately', () => {
  const base = recordKeyObservation({}, 'KeyE', 100, false);
  const incoming = recordKeyObservation(recordKeyObservation({}, 'KeyE', 140, true), 'KeyQ', 280, true);
  const merged = mergeKeyStatMaps(base, incoming);

  assert.equal(merged.KeyE.hits, 2);
  assert.equal(merged.KeyE.errors, 1);
  assert.equal(computeKeyAvgLatencyMs(merged.KeyE), 120);
  assert.equal(merged.KeyQ.hits, 1);

  const summary = summarizeHeatmapHotspots(merged);
  assert.equal(summary.trackedKeys, 2);
  assert.equal(summary.worstAccuracy?.code, 'KeyQ');
  assert.equal(summary.slowestKey?.code, 'KeyQ');
});
