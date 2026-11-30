import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialHardwareTracker,
  estimatePollingRateHz,
  getPollingDiagnosticsSnapshot,
  recordHardwareKeyDown,
  recordHardwareKeyUp
} from './hardwareDiagnostics';

test('estimatePollingRateHz accurately estimates standard USB polling intervals', () => {
  // ~8ms intervals -> 125 Hz
  const res125 = estimatePollingRateHz([8.1, 7.9, 8.0, 16.0, 8.2]);
  assert.equal(res125.estimatedHz, 125);

  // ~1ms intervals -> 1000 Hz
  const res1000 = estimatePollingRateHz([1.0, 1.05, 2.0, 1.02, 1.0]);
  assert.equal(res1000.estimatedHz, 1000);

  // Empty or human pause intervals only -> null
  assert.equal(estimatePollingRateHz([120, 240, 90]).estimatedHz, null);
});

test('recordHardwareKeyDown flags sub-25ms bounce chatter and ignores OS auto-repeat', () => {
  let state = createInitialHardwareTracker();
  // Normal press & release
  ({ nextState: state } = recordHardwareKeyDown(state, 'KeyA', 'A', 100, false));
  state = recordHardwareKeyUp(state, 'KeyA', 140);

  // Auto-repeat within 10ms should NOT flag chatter
  const repeatRes = recordHardwareKeyDown(state, 'KeyA', 'A', 150, true);
  assert.equal(repeatRes.detectedChatter, null);

  // Real bounce (fresh keydown 12ms after keyup) MUST flag chatter
  const chatterRes = recordHardwareKeyDown(repeatRes.nextState, 'KeyA', 'A', 152, false);
  assert.ok(chatterRes.detectedChatter);
  assert.equal(chatterRes.detectedChatter.code, 'KeyA');
  assert.equal(chatterRes.detectedChatter.deltaMs, 12);

  const snap = getPollingDiagnosticsSnapshot(chatterRes.nextState);
  assert.equal(snap.chatterEvents.length, 1);
  assert.equal(snap.chatterCountByCode.KeyA, 1);
});
