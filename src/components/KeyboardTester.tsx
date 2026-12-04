import { motion } from 'motion/react';
import React, { useMemo, useState } from 'react';
import {
  KeyboardLayoutPreset,
  KeyboardOverlayMode,
  OSLayout,
  PersistentKeyStat,
  PollingDiagnostics
} from '../types';
import {
  computeKeyAccuracyPct,
  computeKeyAvgLatencyMs,
  getAccuracyTier,
  getLatencyTier,
  summarizeHeatmapHotspots
} from '../utils/heatmap';
import { KEYBOARD_PRESET_ORDER, KEYBOARD_PRESETS } from '../utils/keyboardLayout';
import { EASE_SMOOTH, SPRING_KEYCAP, SPRING_PILL } from '../utils/motion';

export const TOTAL_KEYS_COUNT = 108;

interface KeyboardTesterProps {
  osLayout: OSLayout;
  onOSLayoutChange: (os: OSLayout) => void;
  layoutPreset: KeyboardLayoutPreset;
  onLayoutPresetChange: (preset: KeyboardLayoutPreset) => void;
  pressedCodes: Set<string>;
  testedCodes: Set<string>;
  nextGuideCodes?: string[];
  showKeyGuide?: boolean;
  onToggleKeyGuide?: () => void;
  isCollapsed?: boolean;
  canCollapse?: boolean;
  onToggleCollapse?: () => void;
  errorFlashCode: string | null;
  lastPressedKey: string;
  lastPressedCode: string;
  keyStats: Record<string, PersistentKeyStat>;
  pollingDiagnostics: PollingDiagnostics;
  onClearMatrix: () => void;
  onClearHeatmap: () => void;
  onPracticeWeakKeys?: () => void;
}

const WinLogoIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
    <rect height="6.5" rx="0.5" width="6.5" x="1" y="1" />
    <rect height="6.5" rx="0.5" width="6.5" x="8.5" y="1" />
    <rect height="6.5" rx="0.5" width="6.5" x="1" y="8.5" />
    <rect height="6.5" rx="0.5" width="6.5" x="8.5" y="8.5" />
  </svg>
);

export const KeyboardTester: React.FC<KeyboardTesterProps> = ({
  osLayout,
  onOSLayoutChange,
  layoutPreset,
  onLayoutPresetChange,
  pressedCodes,
  testedCodes,
  nextGuideCodes = [],
  showKeyGuide = false,
  onToggleKeyGuide,
  isCollapsed = false,
  canCollapse = false,
  onToggleCollapse,
  errorFlashCode,
  lastPressedKey,
  lastPressedCode,
  keyStats,
  pollingDiagnostics,
  onClearMatrix,
  onClearHeatmap,
  onPracticeWeakKeys
}) => {
  const [overlayMode, setOverlayMode] = useState<KeyboardOverlayMode>('hardware');

  const presetMeta = KEYBOARD_PRESETS[layoutPreset];
  const nextGuideSet = useMemo(
    () => new Set(showKeyGuide ? nextGuideCodes : []),
    [showKeyGuide, nextGuideCodes]
  );

  const heatmapSummary = useMemo(() => summarizeHeatmapHotspots(keyStats), [keyStats]);
  const inspectedStat = lastPressedCode !== '---' ? keyStats[lastPressedCode] : undefined;

  const getKeyClass = (code: string, baseClass: string) => {
    const isPressed = pressedCodes.has(code);
    const isTested = testedCodes.has(code);
    const isError = errorFlashCode === code;
    const isNextGuide = nextGuideSet.has(code);
    const hasChatter = (pollingDiagnostics.chatterCountByCode[code] ?? 0) > 0;

    let overlayClass = '';
    if (overlayMode === 'hardware') {
      overlayClass = [isTested ? 'tested' : '', hasChatter ? 'key-chatter' : '']
        .filter(Boolean)
        .join(' ');
    } else if (overlayMode === 'accuracy') {
      const tier = getAccuracyTier(keyStats[code]);
      if (tier === 'optimal') overlayClass = 'key-heat-optimal';
      else if (tier === 'moderate') overlayClass = 'key-heat-moderate';
      else if (tier === 'hotspot') overlayClass = 'key-heat-hotspot';
    } else if (overlayMode === 'latency') {
      const tier = getLatencyTier(keyStats[code]);
      if (tier === 'fast') overlayClass = 'key-heat-optimal';
      else if (tier === 'medium') overlayClass = 'key-heat-moderate';
      else if (tier === 'slow') overlayClass = 'key-heat-hotspot';
    }

    return [
      'keycap',
      baseClass,
      overlayClass,
      isNextGuide ? 'key-next-guide' : '',
      isPressed ? 'pressed' : '',
      isError ? 'key-error' : ''
    ]
      .filter(Boolean)
      .join(' ');
  };

  const getKeyTooltip = (code: string, fallbackTitle?: string): string | undefined => {
    const stat = keyStats[code];
    const chatterCount = pollingDiagnostics.chatterCountByCode[code] ?? 0;
    if (overlayMode !== 'hardware' && stat && stat.hits > 0) {
      const acc = computeKeyAccuracyPct(stat);
      const avg = computeKeyAvgLatencyMs(stat);
      return `${stat.label} · ${acc}% accuracy · ${avg}ms avg (${stat.hits} hits, ${stat.errors} errors)`;
    }
    if (chatterCount > 0) {
      return `${fallbackTitle || code} · ${chatterCount} sub-25ms bounce event${chatterCount === 1 ? '' : 's'} detected`;
    }
    return fallbackTitle;
  };

  const renderHeatmapBadge = (code: string) => {
    if (overlayMode === 'hardware') return null;
    const stat = keyStats[code];
    if (!stat || stat.hits <= 0) return null;
    const metric =
      overlayMode === 'accuracy'
        ? `${computeKeyAccuracyPct(stat)}%`
        : `${computeKeyAvgLatencyMs(stat)}`;
    return (
      <span className="text-[7px] leading-none font-mono font-bold opacity-90 tabular-nums mt-0.5">
        {metric}
      </span>
    );
  };

  const renderMotionKey = (
    code: string,
    _label: string,
    className: string,
    children: React.ReactNode,
    opts?: { title?: string; ariaLabel?: string }
  ) => {
    const isPressed = pressedCodes.has(code);
    const isError = errorFlashCode === code;

    return (
      <motion.div
        key={code}
        role="presentation"
        aria-hidden="true"
        data-code={code}
        title={getKeyTooltip(code, opts?.title)}
        animate={{
          y: isPressed ? 2 : 0,
          scale: isPressed ? 0.95 : isError ? 1.04 : 1
        }}
        transition={SPRING_KEYCAP}
        className={getKeyClass(code, className)}
      >
        {children}
      </motion.div>
    );
  };

  const renderDualKey = (
    code: string,
    topLabel: string,
    bottomLabel: string,
    extraClass = 'flex-1 min-w-[34px] h-9'
  ) =>
    renderMotionKey(
      code,
      bottomLabel,
      `${extraClass} text-center rounded bg-surface-container-high border border-outline-variant/35 flex flex-col justify-between items-center leading-none py-1`,
      overlayMode !== 'hardware' && keyStats[code]?.hits ? (
        <>
          <span className="text-[10px] font-bold">{bottomLabel}</span>
          {renderHeatmapBadge(code)}
        </>
      ) : (
        <>
          <span className="text-[10px]">{topLabel}</span>
          <span className="text-[9px] text-on-surface-variant">{bottomLabel}</span>
        </>
      )
    );

  const renderAlphaKey = (code: string, label: string, homingBar?: 'primary' | 'secondary') =>
    renderMotionKey(
      code,
      label,
      'flex-1 min-w-[34px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex flex-col items-center justify-center font-bold text-on-surface leading-none',
      <>
        <span>{label}</span>
        {overlayMode !== 'hardware' && keyStats[code]?.hits ? (
          renderHeatmapBadge(code)
        ) : homingBar ? (
          <span
            className={`w-2 h-0.5 rounded-full mt-0.5 ${
              homingBar === 'secondary' ? 'bg-secondary' : 'bg-primary'
            }`}
          />
        ) : null}
      </>
    );

  const totalChatterEvents = pollingDiagnostics.chatterEvents.length;

  if (isCollapsed && canCollapse) {
    return (
      <section
        aria-label="Collapsed keyboard deck"
        className="bg-surface-container-low/80 backdrop-blur-xl px-4 py-2.5 rounded-xl border border-outline-variant/25 flex flex-wrap items-center justify-between gap-2 select-none"
      >
        <div className="flex items-center gap-2 font-mono text-xs text-on-surface-variant">
          <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
            keyboard
          </span>
          <span>
            Keyboard Deck Hidden · {presetMeta.label}
          </span>
          {totalChatterEvents > 0 && (
            <span className="text-amber-500 dark:text-amber-300 font-bold">
              · {totalChatterEvents} switch bounce detected
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {onPracticeWeakKeys && heatmapSummary.trackedKeys > 0 && (
            <button
              type="button"
              onClick={onPracticeWeakKeys}
              className="px-2.5 py-1 rounded-md bg-surface-container-high hover:bg-surface-container-highest text-secondary text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                fitness_center
              </span>
              <span>Practice Weak Keys</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Show Keyboard Deck"
            className="px-3 py-1 rounded-md bg-surface-container-high hover:bg-surface-container-highest text-primary text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              expand_more
            </span>
            <span>Show Keyboard</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: 0.12, ease: EASE_SMOOTH }}
      aria-label="Keyboard tester"
      className="bg-surface-container-low/90 backdrop-blur-2xl p-4 sm:p-5 rounded-xl shadow-xl flex flex-col gap-3 select-none border border-outline-variant/30"
    >
      {/* Header Bar with Live Diagnostics, Overlay Mode, Preset, OS Toggle & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-outline-variant/30">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 font-mono text-xs text-on-surface">
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              keyboard_command_key
            </span>
            <h2 className="font-bold text-xs sm:text-sm">Keyboard Deck</h2>
          </div>

          {/* Overlay Switcher: Hardware Test | Accuracy Heatmap | Latency Heatmap */}
          <div
            role="group"
            aria-label="Keyboard overlay mode"
            className="flex items-center bg-surface-container-high p-0.5 rounded-lg border border-outline-variant/40"
          >
            {(
              [
                { id: 'hardware', label: 'Hardware' },
                { id: 'accuracy', label: 'Accuracy' },
                { id: 'latency', label: 'Latency' }
              ] as const
            ).map((tab) => {
              const isActive = overlayMode === tab.id;
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setOverlayMode(tab.id)}
                  className={`relative px-2.5 py-1 rounded-md text-xs font-mono cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'text-on-primary font-bold'
                      : 'text-on-surface-variant hover:text-on-surface font-medium'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="kb-overlay-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-md bg-primary shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </motion.button>
              );
            })}
          </div>

          {/* Layout Preset Switcher: 60% | 75% | TKL | 109 */}
          <div
            role="group"
            aria-label="Keyboard layout preset"
            className="flex items-center bg-surface-container-high p-0.5 rounded-lg border border-outline-variant/40"
          >
            {KEYBOARD_PRESET_ORDER.map((presetId) => {
              const meta = KEYBOARD_PRESETS[presetId];
              const isActive = layoutPreset === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  title={meta.label}
                  onClick={() => onLayoutPresetChange(presetId)}
                  className={`relative px-2 py-1 rounded-md text-xs font-mono cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'text-on-primary font-bold'
                      : 'text-on-surface-variant hover:text-on-surface font-medium'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="kb-preset-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-md bg-primary shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Win / Mac OS Layout Toggle */}
          <div
            role="group"
            aria-label="Operating system key layout"
            className="flex items-center bg-surface-container-high p-0.5 rounded-lg border border-outline-variant/40"
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onOSLayoutChange('win')}
              title="Windows Standard Layout (Ctrl, Win, Alt)"
              className={`relative px-2 py-1 rounded-md text-xs font-mono flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                osLayout === 'win'
                  ? 'text-on-primary font-bold'
                  : 'text-on-surface-variant hover:text-on-surface font-medium'
              }`}
            >
              {osLayout === 'win' && (
                <motion.span
                  layoutId="os-layout-pill"
                  transition={SPRING_PILL}
                  className="absolute inset-0 rounded-md bg-primary shadow-sm"
                />
              )}
              <WinLogoIcon className="relative z-10 w-3 h-3" />
              <span className="relative z-10">Win</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onOSLayoutChange('mac')}
              title="Apple macOS Layout (Control, Option ⌥, Command ⌘)"
              className={`relative px-2 py-1 rounded-md text-xs font-mono flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                osLayout === 'mac'
                  ? 'text-on-primary font-bold'
                  : 'text-on-surface-variant hover:text-on-surface font-medium'
              }`}
            >
              {osLayout === 'mac' && (
                <motion.span
                  layoutId="os-layout-pill"
                  transition={SPRING_PILL}
                  className="absolute inset-0 rounded-md bg-primary shadow-sm"
                />
              )}
              <span className="relative z-10 text-xs font-bold leading-none">⌘</span>
              <span className="relative z-10">Mac</span>
            </motion.button>
          </div>
        </div>

        {/* Right Controls: Key Guide / Practice Weak Keys / Clear / Collapse */}
        <div className="flex flex-wrap items-center gap-1.5">
          {onToggleKeyGuide && canCollapse && (
            <button
              type="button"
              onClick={onToggleKeyGuide}
              aria-pressed={showKeyGuide}
              title="Highlight the next expected key (and Shift) on the deck"
              className={`px-2.5 py-1 rounded text-[11px] font-sans font-semibold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap border ${
                showKeyGuide
                  ? 'bg-primary/15 border-primary/50 text-primary'
                  : 'bg-surface-container-high border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                assistant_navigation
              </span>
              <span>Key Guide</span>
            </button>
          )}
          {onPracticeWeakKeys && heatmapSummary.trackedKeys > 0 && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.94 }}
              onClick={onPracticeWeakKeys}
              aria-label="Practice Weak Keys"
              title="Generate a custom typing drill targeting your 5 slowest or most-missed keys"
              className="px-2.5 py-1 rounded bg-secondary/15 hover:bg-secondary/25 text-secondary border border-secondary/35 text-[11px] font-sans font-semibold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                fitness_center
              </span>
              <span>Weak Keys</span>
            </motion.button>
          )}
          {overlayMode !== 'hardware' && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.94 }}
              onClick={onClearHeatmap}
              className="px-2.5 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-error-crimson text-[11px] font-sans font-semibold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                delete_sweep
              </span>
              <span>Reset Heatmap</span>
            </motion.button>
          )}
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.94 }}
            onClick={onClearMatrix}
            className="px-2.5 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-primary hover:text-on-surface text-[11px] font-sans font-semibold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
              restart_alt
            </span>
            <span>Clear</span>
          </motion.button>
          {canCollapse && onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Hide keyboard deck to focus on typing"
              aria-label="Hide Keyboard Deck"
              className="px-2.5 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface text-[11px] font-sans font-semibold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                expand_less
              </span>
              <span>Hide</span>
            </button>
          )}
        </div>
      </div>

      {/* Explicit Switch Chatter Detected Alert Banner */}
      {totalChatterEvents > 0 && (
        <div
          role="alert"
          data-testid="chatter-alert-banner"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-500/50 text-amber-600 dark:text-amber-300 text-xs font-mono"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              report_problem
            </span>
            <span>
              <strong>Switch Chatter Detected:</strong> Key{' '}
              <strong>{pollingDiagnostics.chatterEvents[0].label}</strong> double-triggered in{' '}
              <strong>{pollingDiagnostics.chatterEvents[0].deltaMs}ms</strong> (&lt;25ms bounce ·{' '}
              {totalChatterEvents} total)
            </span>
          </div>
          <button
            type="button"
            onClick={onClearMatrix}
            className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 font-semibold cursor-pointer whitespace-nowrap"
          >
            Dismiss &amp; Clear
          </button>
        </div>
      )}

      {/* Diagnostic Telemetry Strip (Switches cleanly between Hardware Chatter/Polling & Heatmap Inspector) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-on-surface-variant bg-surface-container/70 px-3 py-2 rounded-lg border border-outline-variant/25">
        {overlayMode === 'hardware' ? (
          <>
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <span>
                NKRO:{' '}
                <strong className="text-secondary">
                  {pressedCodes.size} {pressedCodes.size === 1 ? 'Key' : 'Keys'}
                </strong>
              </span>
              <span aria-hidden="true" className="text-outline-variant">
                ·
              </span>
              <span>
                Last Key: <strong className="text-primary uppercase">{lastPressedKey}</strong>{' '}
                <span className="text-[10px]">({lastPressedCode})</span>
              </span>
              <span aria-hidden="true" className="text-outline-variant">
                ·
              </span>
              <span
                title="Estimated from smallest stable inter-event intervals (<50ms). Rapidly tap or chord keys to sample USB polling rate."
                data-testid="polling-rate-readout"
              >
                Polling:{' '}
                <strong className="text-primary">
                  {pollingDiagnostics.estimatedHz
                    ? `~${pollingDiagnostics.estimatedHz} Hz`
                    : 'Sampling...'}
                </strong>
                {pollingDiagnostics.minIntervalMs !== null && (
                  <span className="text-[10px] ml-1">({pollingDiagnostics.minIntervalMs}ms min)</span>
                )}
              </span>
              <span aria-hidden="true" className="text-outline-variant">
                ·
              </span>
              <span data-testid="chatter-status-readout">
                Chatter (&lt;25ms):{' '}
                {totalChatterEvents === 0 ? (
                  <strong className="text-secondary">0 Clean</strong>
                ) : (
                  <strong className="text-amber-500 dark:text-amber-400">
                    {totalChatterEvents} bounce{totalChatterEvents === 1 ? '' : 's'} (
                    {pollingDiagnostics.chatterEvents[0].label}{' '}
                    {pollingDiagnostics.chatterEvents[0].deltaMs}ms)
                  </strong>
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-primary" /> Pressing
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-secondary/35 border border-secondary" />{' '}
                Tested OK
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm border-2 border-amber-500" /> Bounce
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 tabular-nums" data-testid="heatmap-inspector">
              {inspectedStat && inspectedStat.hits > 0 ? (
                <>
                  <span>
                    Key <strong className="text-primary">{inspectedStat.label}</strong>
                  </span>
                  <span aria-hidden="true" className="text-outline-variant">
                    ·
                  </span>
                  <span>
                    Acc:{' '}
                    <strong className="text-secondary">
                      {computeKeyAccuracyPct(inspectedStat)}%
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-outline-variant">
                    ·
                  </span>
                  <span>
                    Avg: <strong className="text-on-surface">{computeKeyAvgLatencyMs(inspectedStat)}ms</strong>
                  </span>
                  <span aria-hidden="true" className="text-outline-variant">
                    ·
                  </span>
                  <span>
                    {inspectedStat.hits} hits / {inspectedStat.errors} errors
                  </span>
                </>
              ) : (
                <>
                  <span>
                    Tracked: <strong className="text-on-surface">{heatmapSummary.trackedKeys} keys</strong> ({heatmapSummary.totalHits} hits)
                  </span>
                  {heatmapSummary.worstAccuracy && (
                    <>
                      <span aria-hidden="true" className="text-outline-variant">
                        ·
                      </span>
                      <span>
                        Error Hotspot:{' '}
                        <strong className="text-error-crimson">
                          {heatmapSummary.worstAccuracy.label} ({heatmapSummary.worstAccuracy.accuracyPct}%)
                        </strong>
                      </span>
                    </>
                  )}
                  {heatmapSummary.slowestKey && (
                    <>
                      <span aria-hidden="true" className="text-outline-variant">
                        ·
                      </span>
                      <span>
                        Slowest:{' '}
                        <strong className="text-amber-500 dark:text-amber-400">
                          {heatmapSummary.slowestKey.label} ({heatmapSummary.slowestKey.avgLatencyMs}ms)
                        </strong>
                      </span>
                    </>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/30 border border-emerald-500" />
                {overlayMode === 'accuracy' ? '≥96% Acc' : '≤145ms Fast'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/30 border border-amber-500" />
                {overlayMode === 'accuracy' ? '88–95%' : '146–220ms'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500/35 border border-rose-500" />
                {overlayMode === 'accuracy' ? '<88% Hotspot' : '>220ms Slow'}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Dynamic Preset Chassis Layout (60% / 75% / TKL / Full 108 — Physical Keyboard Only) */}
      <div className="w-full overflow-x-auto pb-1 pt-1">
        <div
          data-testid="keyboard-chassis"
          data-layout-preset={layoutPreset}
          className={`flex gap-2.5 font-mono text-[10px] sm:text-[11px] font-semibold text-on-surface-variant mx-auto pointer-events-none select-none touch-none ${
            presetMeta.showNumpad
              ? 'min-w-[940px]'
              : presetMeta.showNavCluster
                ? 'min-w-[760px] max-w-[920px]'
                : 'min-w-[600px] max-w-[780px]'
          }`}
        >
          {/* SECTION 1: MAIN ALPHANUMERIC CLUSTER */}
          <div className="flex-1 flex flex-col gap-1.5 min-w-[580px]">
            {/* F-Row (13 Keys — hidden on 60% preset) */}
            {presetMeta.showFunctionRow && (
              <div className="flex items-center gap-1 w-full">
                {renderMotionKey(
                  'Escape',
                  'ESC',
                  'flex-1 min-w-[34px] h-7 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center font-bold text-error-crimson',
                  'ESC'
                )}
                <div className="w-5 shrink-0" />
                {['F1', 'F2', 'F3', 'F4'].map((fKey) =>
                  renderMotionKey(
                    fKey,
                    fKey,
                    'flex-1 min-w-[34px] h-7 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center',
                    fKey
                  )
                )}
                <div className="w-3 shrink-0" />
                {['F5', 'F6', 'F7', 'F8'].map((fKey) =>
                  renderMotionKey(
                    fKey,
                    fKey,
                    'flex-1 min-w-[34px] h-7 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center',
                    fKey
                  )
                )}
                <div className="w-3 shrink-0" />
                {['F9', 'F10', 'F11', 'F12'].map((fKey) =>
                  renderMotionKey(
                    fKey,
                    fKey,
                    'flex-1 min-w-[34px] h-7 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center',
                    fKey
                  )
                )}
              </div>
            )}

            {/* Number Row (14 Keys) */}
            <div className="flex items-center gap-1 w-full">
              {renderDualKey('Backquote', '~', '`')}
              {renderDualKey('Digit1', '!', '1')}
              {renderDualKey('Digit2', '@', '2')}
              {renderDualKey('Digit3', '#', '3')}
              {renderDualKey('Digit4', '$', '4')}
              {renderDualKey('Digit5', '%', '5')}
              {renderDualKey('Digit6', '^', '6')}
              {renderDualKey('Digit7', '&', '7')}
              {renderDualKey('Digit8', '*', '8')}
              {renderDualKey('Digit9', '(', '9')}
              {renderDualKey('Digit0', ')', '0')}
              {renderDualKey('Minus', '_', '-')}
              {renderDualKey('Equal', '+', '=')}
              {renderMotionKey(
                'Backspace',
                'Backspace',
                'min-w-[82px] h-9 pr-2 rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-end gap-1 text-[10px] font-semibold text-on-surface-variant hover:text-on-surface',
                <>
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                    backspace
                  </span>
                  <span>{osLayout === 'mac' ? 'Delete' : 'BKSP'}</span>
                </>,
                { title: 'Backspace' }
              )}
            </div>

            {/* QWERTY Row (14 Keys) */}
            <div className="flex items-center gap-1 w-full">
              {renderMotionKey(
                'Tab',
                'Tab',
                'min-w-[48px] h-9 pl-2 rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-start text-[10px]',
                'TAB'
              )}
              {['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'].map((ch) =>
                renderAlphaKey(`Key${ch}`, ch)
              )}
              {renderDualKey('BracketLeft', '{', '[')}
              {renderDualKey('BracketRight', '}', ']')}
              {renderDualKey('Backslash', '|', '\\', 'min-w-[44px] h-9')}
            </div>

            {/* ASDF Home Row (13 Keys) */}
            <div className="flex items-center gap-1 w-full">
              {renderMotionKey(
                'CapsLock',
                'CapsLock',
                'min-w-[58px] h-9 pl-2 rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-start text-[10px]',
                'CAPS'
              )}
              {renderAlphaKey('KeyA', 'A')}
              {renderAlphaKey('KeyS', 'S')}
              {renderAlphaKey('KeyD', 'D')}
              {renderAlphaKey('KeyF', 'F', 'secondary')}
              {renderAlphaKey('KeyG', 'G')}
              {renderAlphaKey('KeyH', 'H')}
              {renderAlphaKey('KeyJ', 'J', 'primary')}
              {renderAlphaKey('KeyK', 'K')}
              {renderAlphaKey('KeyL', 'L')}
              {renderDualKey('Semicolon', ':', ';')}
              {renderDualKey('Quote', '"', "'")}
              {renderMotionKey(
                'Enter',
                'Enter',
                'min-w-[80px] h-9 pr-2 rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-end text-[10px] font-bold text-primary',
                <span>{osLayout === 'mac' ? 'Return ↩' : 'ENTER'}</span>
              )}
            </div>

            {/* ZXCV Row (12 Keys) */}
            <div className="flex items-center gap-1 w-full">
              {renderMotionKey(
                'ShiftLeft',
                'Shift',
                'min-w-[78px] h-9 pl-2 rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-start text-[10px]',
                'SHIFT'
              )}
              {['Z', 'X', 'C', 'V', 'B', 'N', 'M'].map((ch) => renderAlphaKey(`Key${ch}`, ch))}
              {renderDualKey('Comma', '<', ',')}
              {renderDualKey('Period', '>', '.')}
              {renderDualKey('Slash', '?', '/')}
              {renderMotionKey(
                'ShiftRight',
                'Shift',
                'min-w-[114px] h-9 pr-2 rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-end text-[10px]',
                'SHIFT'
              )}
            </div>

            {/* Bottom Modifier Row (8 Keys — Dynamic Win / Mac OS Mapping) */}
            <div className="flex items-center gap-1 w-full">
              {renderMotionKey(
                'ControlLeft',
                'Control',
                'min-w-[46px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                osLayout === 'mac' ? 'Control' : 'CTRL'
              )}

              {osLayout === 'mac' ? (
                <>
                  {renderMotionKey(
                    'AltLeft',
                    'Option',
                    'min-w-[40px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                    <span className="flex items-center gap-0.5 font-bold">
                      ⌥<span className="text-[9px] font-normal">opt</span>
                    </span>
                  )}
                  {renderMotionKey(
                    'MetaLeft',
                    'Command',
                    'min-w-[44px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                    <span className="flex items-center gap-0.5 font-bold text-primary">
                      ⌘<span className="text-[9px] font-normal text-on-surface">cmd</span>
                    </span>
                  )}
                </>
              ) : (
                <>
                  {renderMotionKey(
                    'MetaLeft',
                    'Win',
                    'min-w-[40px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                    <WinLogoIcon className="w-3.5 h-3.5 mx-auto text-on-surface-variant" />,
                    { ariaLabel: 'Windows key' }
                  )}
                  {renderMotionKey(
                    'AltLeft',
                    'Alt',
                    'min-w-[40px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                    'ALT'
                  )}
                </>
              )}

              {renderMotionKey(
                'Space',
                'Space',
                'flex-1 h-9 rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center gap-2 text-[10px] tracking-widest text-on-surface-variant font-bold',
                <>
                  <span>SPACEBAR</span>
                  {renderHeatmapBadge('Space')}
                </>
              )}

              {osLayout === 'mac' ? (
                <>
                  {renderMotionKey(
                    'MetaRight',
                    'Command',
                    'min-w-[44px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                    <span className="flex items-center gap-0.5 font-bold text-primary">
                      ⌘<span className="text-[9px] font-normal text-on-surface">cmd</span>
                    </span>
                  )}
                  {renderMotionKey(
                    'AltRight',
                    'Option',
                    'min-w-[40px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                    <span className="flex items-center gap-0.5 font-bold">
                      ⌥<span className="text-[9px] font-normal">opt</span>
                    </span>
                  )}
                  {renderMotionKey(
                    'ContextMenu',
                    'FN',
                    'min-w-[36px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                    'FN'
                  )}
                </>
              ) : (
                <>
                  {renderMotionKey(
                    'AltRight',
                    'Alt',
                    'min-w-[38px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                    'ALT'
                  )}
                  {renderMotionKey(
                    'MetaRight',
                    'FN',
                    'min-w-[36px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                    'FN'
                  )}
                  {renderMotionKey(
                    'ContextMenu',
                    'Menu',
                    'min-w-[38px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                    'MENU'
                  )}
                </>
              )}

              {renderMotionKey(
                'ControlRight',
                'Control',
                'min-w-[46px] h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                osLayout === 'mac' ? 'Control' : 'CTRL'
              )}
            </div>
          </div>

          {/* SECTION 2: NAVIGATION & EDITING CLUSTER (13 Keys — TKL & Full 109) */}
          {presetMeta.showNavCluster && (
            <div className="flex flex-col gap-1.5 w-[118px] shrink-0">
            <div className="flex items-center gap-1 w-full">
              {[
                { code: 'PrintScreen', label: 'PRT', title: 'Print Screen' },
                { code: 'ScrollLock', label: 'SCR', title: 'Scroll Lock' },
                { code: 'Pause', label: 'PAU', title: 'Pause / Break' }
              ].map((k) =>
                renderMotionKey(
                  k.code,
                  k.label,
                  'flex-1 h-7 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[8px]',
                  k.label,
                  { title: k.title }
                )
              )}
            </div>

            <div className="flex items-center gap-1 w-full">
              {[
                { code: 'Insert', label: 'INS' },
                { code: 'Home', label: 'HOME' },
                { code: 'PageUp', label: 'PGUP' }
              ].map((k) =>
                renderMotionKey(
                  k.code,
                  k.label,
                  'flex-1 h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[9px]',
                  k.label
                )
              )}
            </div>

            <div className="flex items-center gap-1 w-full">
              {[
                { code: 'Delete', label: 'DEL' },
                { code: 'End', label: 'END' },
                { code: 'PageDown', label: 'PGDN' }
              ].map((k) =>
                renderMotionKey(
                  k.code,
                  k.label,
                  'flex-1 h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[9px]',
                  k.label
                )
              )}
            </div>

            <div className="h-9 w-full" />

            <div className="flex items-center justify-center gap-1 w-full">
              <div className="w-9 h-9" />
              {renderMotionKey(
                'ArrowUp',
                'ArrowUp',
                'w-9 h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center',
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_upward
                </span>,
                { ariaLabel: 'Arrow Up' }
              )}
              <div className="w-9 h-9" />
            </div>

            <div className="flex items-center gap-1 w-full">
              {[
                { code: 'ArrowLeft', icon: 'arrow_back', label: 'ArrowLeft' },
                { code: 'ArrowDown', icon: 'arrow_downward', label: 'ArrowDown' },
                { code: 'ArrowRight', icon: 'arrow_forward', label: 'ArrowRight' }
              ].map((k) =>
                renderMotionKey(
                  k.code,
                  k.label,
                  'flex-1 h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center',
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {k.icon}
                  </span>,
                  { ariaLabel: k.label }
                )
              )}
            </div>
            </div>
          )}

          {/* SECTION 3: FULL NUMERIC KEYPAD & MULTIMEDIA MACROS (21 Keys — Full 108 only) */}
          {presetMeta.showNumpad && (
            <div className="flex flex-col gap-1.5 w-[156px] shrink-0 pl-2 border-l border-outline-variant/25">
              <div className="flex items-center gap-1 w-full">
                {renderMotionKey(
                  'AudioVolumeMute',
                  'Mute',
                  'flex-1 h-7 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-primary',
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                    volume_off
                  </span>,
                  { title: 'Mute Audio', ariaLabel: 'Mute Audio' }
                )}
                {renderMotionKey(
                  'AudioVolumeDown',
                  'Vol-',
                  'flex-1 h-7 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-primary',
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                    volume_down
                  </span>,
                  { title: 'Volume Down', ariaLabel: 'Volume Down' }
                )}
                {renderMotionKey(
                  'AudioVolumeUp',
                  'Vol+',
                  'flex-1 h-7 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-primary',
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                    volume_up
                  </span>,
                  { title: 'Volume Up', ariaLabel: 'Volume Up' }
                )}
                {renderMotionKey(
                  'LaunchCalculator',
                  'Calc',
                  'flex-1 h-7 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-secondary',
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                    calculate
                  </span>,
                  { title: 'Calculator', ariaLabel: 'Calculator' }
                )}
              </div>

              <div className="flex items-center gap-1 w-full">
                {[
                  { code: 'NumLock', label: 'NUM', extra: 'text-[8px] font-bold' },
                  { code: 'NumpadDivide', label: '/', extra: 'text-[10px]' },
                  { code: 'NumpadMultiply', label: '*', extra: 'text-[10px]' },
                  { code: 'NumpadSubtract', label: '-', extra: 'text-[10px]' }
                ].map((k) =>
                  renderMotionKey(
                    k.code,
                    k.label,
                    `flex-1 h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center ${k.extra}`,
                    k.label
                  )
                )}
              </div>

              {/* Lower 4 Numpad Rows: 2-row tall + (NumpadAdd) & 2-row tall ENT (NumpadEnter) */}
              <div className="grid grid-cols-4 grid-rows-4 gap-x-1 gap-y-1.5 w-full">
                {renderMotionKey(
                  'Numpad7',
                  '7',
                  'h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center font-bold text-on-surface',
                  '7'
                )}
                {renderMotionKey(
                  'Numpad8',
                  '8',
                  'h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center font-bold text-on-surface',
                  '8'
                )}
                {renderMotionKey(
                  'Numpad9',
                  '9',
                  'h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center font-bold text-on-surface',
                  '9'
                )}
                {renderMotionKey(
                  'NumpadAdd',
                  '+',
                  'row-span-2 h-full text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-sm font-bold text-on-surface-variant',
                  '+',
                  { title: 'Numpad Plus' }
                )}

                {renderMotionKey(
                  'Numpad4',
                  '4',
                  'h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center font-bold text-on-surface',
                  '4'
                )}
                {renderMotionKey(
                  'Numpad5',
                  '5',
                  'h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex flex-col items-center justify-center font-bold text-on-surface',
                  <>
                    <span>5</span>
                    <span className="w-1.5 h-0.5 bg-primary rounded-full mt-0.5" />
                  </>
                )}
                {renderMotionKey(
                  'Numpad6',
                  '6',
                  'h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center font-bold text-on-surface',
                  '6'
                )}

                {renderMotionKey(
                  'Numpad1',
                  '1',
                  'h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center font-bold text-on-surface',
                  '1'
                )}
                {renderMotionKey(
                  'Numpad2',
                  '2',
                  'h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center font-bold text-on-surface',
                  '2'
                )}
                {renderMotionKey(
                  'Numpad3',
                  '3',
                  'h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center font-bold text-on-surface',
                  '3'
                )}
                {renderMotionKey(
                  'NumpadEnter',
                  'Enter',
                  'row-span-2 h-full text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px] font-bold text-secondary',
                  'ENT',
                  { title: 'Numpad Enter' }
                )}

                {renderMotionKey(
                  'Numpad0',
                  '0',
                  'col-span-2 h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center font-bold text-on-surface',
                  '0'
                )}
                {renderMotionKey(
                  'NumpadDecimal',
                  '.',
                  'h-9 text-center rounded bg-surface-container-high border border-outline-variant/35 flex items-center justify-center text-[10px]',
                  '.'
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.section>
  );
};
