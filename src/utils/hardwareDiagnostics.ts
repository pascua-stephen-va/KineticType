import { ChatterEvent, PollingDiagnostics } from '../types';

export const CHATTER_THRESHOLD_MS = 25;
export const MAX_CHATTER_LOG = 20;
export const MAX_POLLING_SAMPLES = 64;

export interface HardwareTrackerState {
  lastKeyDownByCode: Record<string, number>;
  lastKeyUpByCode: Record<string, number>;
  lastAnyEventMs: number | null;
  recentIntervalsMs: number[];
  chatterEvents: ChatterEvent[];
  chatterCountByCode: Record<string, number>;
}

export function createInitialHardwareTracker(): HardwareTrackerState {
  return {
    lastKeyDownByCode: {},
    lastKeyUpByCode: {},
    lastAnyEventMs: null,
    recentIntervalsMs: [],
    chatterEvents: [],
    chatterCountByCode: {}
  };
}

/**
 * Estimates effective USB/HID polling rate (Hz) from observed sub-50ms event intervals.
 * Filters out synchronous batch jitter (< 0.4ms) and slow human pauses (> 50ms).
 */
export function estimatePollingRateHz(intervalsMs: number[]): {
  estimatedHz: number | null;
  minIntervalMs: number | null;
  avgIntervalMs: number | null;
} {
  const valid = intervalsMs.filter((ms) => ms >= 0.4 && ms <= 50);
  if (valid.length === 0) {
    return { estimatedHz: null, minIntervalMs: null, avgIntervalMs: null };
  }

  const sorted = [...valid].sort((a, b) => a - b);
  // Use 10th-percentile / smallest stable sample to approximate hardware report interval
  const sampleIdx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.1));
  const representativeMs = sorted[sampleIdx];
  const minIntervalMs = Number(sorted[0].toFixed(2));
  const avgIntervalMs = Number(
    (valid.reduce((sum, v) => sum + v, 0) / valid.length).toFixed(2)
  );

  const rawHz = 1000 / Math.max(0.5, representativeMs);
  // Snap gently when very close to standard USB HID rates (125, 250, 500, 1000 Hz)
  const standardRates = [125, 250, 500, 1000];
  let estimatedHz = Math.round(rawHz);
  for (const rate of standardRates) {
    if (Math.abs(rawHz - rate) / rate <= 0.12) {
      estimatedHz = rate;
      break;
    }
  }
  estimatedHz = Math.max(30, Math.min(2000, estimatedHz));

  return { estimatedHz, minIntervalMs, avgIntervalMs };
}

/**
 * Records a physical keydown event and checks for switch chatter (sub-25ms double trigger).
 * OS auto-repeat events (`isRepeat = true`) are ignored for chatter detection.
 */
export function recordHardwareKeyDown(
  state: HardwareTrackerState,
  code: string,
  label: string,
  timestampMs: number,
  isRepeat: boolean
): { nextState: HardwareTrackerState; detectedChatter: ChatterEvent | null } {
  const nextIntervals = [...state.recentIntervalsMs];
  if (state.lastAnyEventMs !== null) {
    const dt = timestampMs - state.lastAnyEventMs;
    if (dt >= 0.4 && dt <= 50) {
      nextIntervals.push(dt);
      if (nextIntervals.length > MAX_POLLING_SAMPLES) {
        nextIntervals.shift();
      }
    }
  }

  let detectedChatter: ChatterEvent | null = null;
  let nextChatterEvents = state.chatterEvents;
  let nextChatterCounts = state.chatterCountByCode;

  if (!isRepeat) {
    const prevUp = state.lastKeyUpByCode[code];
    const prevDown = state.lastKeyDownByCode[code];

    // Switch bounce occurs when keydown fires <25ms after keyup on the same switch,
    // or <25ms after the previous non-repeat keydown on the same switch.
    let bounceDelta: number | null = null;
    if (prevUp !== undefined && timestampMs >= prevUp && timestampMs - prevUp < CHATTER_THRESHOLD_MS) {
      bounceDelta = timestampMs - prevUp;
    } else if (
      prevDown !== undefined &&
      timestampMs > prevDown &&
      timestampMs - prevDown < CHATTER_THRESHOLD_MS
    ) {
      bounceDelta = timestampMs - prevDown;
    }

    if (bounceDelta !== null) {
      detectedChatter = {
        id: `${code}-${Math.round(timestampMs)}-${Math.round(bounceDelta * 10)}`,
        code,
        label,
        deltaMs: Number(bounceDelta.toFixed(1)),
        timestamp: Date.now()
      };
      nextChatterEvents = [detectedChatter, ...state.chatterEvents].slice(0, MAX_CHATTER_LOG);
      nextChatterCounts = {
        ...state.chatterCountByCode,
        [code]: (state.chatterCountByCode[code] ?? 0) + 1
      };
    }
  }

  return {
    detectedChatter,
    nextState: {
      lastKeyDownByCode: isRepeat
        ? state.lastKeyDownByCode
        : { ...state.lastKeyDownByCode, [code]: timestampMs },
      lastKeyUpByCode: state.lastKeyUpByCode,
      lastAnyEventMs: timestampMs,
      recentIntervalsMs: nextIntervals,
      chatterEvents: nextChatterEvents,
      chatterCountByCode: nextChatterCounts
    }
  };
}

/**
 * Records a physical keyup event for accurate release-to-press chatter timing & polling intervals.
 */
export function recordHardwareKeyUp(
  state: HardwareTrackerState,
  code: string,
  timestampMs: number
): HardwareTrackerState {
  const nextIntervals = [...state.recentIntervalsMs];
  if (state.lastAnyEventMs !== null) {
    const dt = timestampMs - state.lastAnyEventMs;
    if (dt >= 0.4 && dt <= 50) {
      nextIntervals.push(dt);
      if (nextIntervals.length > MAX_POLLING_SAMPLES) {
        nextIntervals.shift();
      }
    }
  }

  return {
    ...state,
    lastKeyUpByCode: { ...state.lastKeyUpByCode, [code]: timestampMs },
    lastAnyEventMs: timestampMs,
    recentIntervalsMs: nextIntervals
  };
}

export function getPollingDiagnosticsSnapshot(state: HardwareTrackerState): PollingDiagnostics {
  const { estimatedHz, minIntervalMs, avgIntervalMs } = estimatePollingRateHz(
    state.recentIntervalsMs
  );
  return {
    estimatedHz,
    minIntervalMs,
    avgIntervalMs,
    sampleCount: state.recentIntervalsMs.length,
    chatterEvents: state.chatterEvents,
    chatterCountByCode: state.chatterCountByCode
  };
}
