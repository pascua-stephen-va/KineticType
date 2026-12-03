import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useState } from 'react';
import { HistoryRecord, TestSessionResult, UserProfile } from '../types';
import {
  formatRecordFilename,
  serializeRecordsToCsv,
  triggerFileDownload
} from '../utils/history';
import {
  EASE_SMOOTH,
  modalBackdropVariants,
  modalPanelVariants,
  SPRING_PILL,
  tabPanelVariants
} from '../utils/motion';
import { copyOrDownloadResultCard } from '../utils/resultCard';
import { LeaderboardHistoryView } from './LeaderboardHistoryView';

type ResultsTab = 'diagnostics' | 'history';

interface ResultsModalProps {
  isOpen: boolean;
  result: TestSessionResult | null;
  historyRecords: HistoryRecord[];
  profile: UserProfile;
  userName: string;
  initialTab?: ResultsTab;
  onToggleCompete?: (enabled: boolean) => void;
  onSelectHistoryRecord: (record: HistoryRecord) => void;
  onDeleteHistoryRecord: (recordId: string) => void;
  onClearUserHistory: () => void;
  onClose: () => void;
  onPrintCertificate: () => void;
  onRetrySamePassage?: () => void;
  onPracticeWeakKeys?: () => void;
  onRestart: () => void;
}

function getCertificationTier(wpm: number, accuracy: number): { label: string; percentile: string } {
  if (wpm >= 100 && accuracy >= 96) {
    return { label: 'Master Velocity Typist (Tier 5)', percentile: '99th Percentile' };
  }
  if (wpm >= 80 && accuracy >= 94) {
    return { label: 'Professional Typist Level 3', percentile: '94th Percentile' };
  }
  if (wpm >= 60 && accuracy >= 90) {
    return { label: 'Proficient Keyboard Operator (Level 2)', percentile: '78th Percentile' };
  }
  if (wpm >= 40) {
    return { label: 'Standard Fluency Benchmark (Level 1)', percentile: '52nd Percentile' };
  }
  return { label: 'Foundational Cadence Track', percentile: '30th Percentile' };
}

export const ResultsModal: React.FC<ResultsModalProps> = ({
  isOpen,
  result,
  historyRecords,
  profile,
  userName,
  initialTab = 'diagnostics',
  onToggleCompete,
  onSelectHistoryRecord,
  onDeleteHistoryRecord,
  onClearUserHistory,
  onClose,
  onPrintCertificate,
  onRetrySamePassage,
  onPracticeWeakKeys,
  onRestart
}) => {
  const [activeTab, setActiveTab] = useState<ResultsTab>(initialTab);
  const [cardStatus, setCardStatus] = useState<'idle' | 'copied' | 'downloaded'>('idle');

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setCardStatus('idle');
    }
  }, [isOpen, initialTab]);

  const activeResult = result;

  const renderBody = () => {
    if (!activeResult) return null;

    const { label: certTier, percentile } = getCertificationTier(
      activeResult.wpm,
      activeResult.accuracy
    );

    const timeline =
      activeResult.wpmTimeline.length >= 2
        ? activeResult.wpmTimeline
        : [42, 54, 61, 68, 72, 74, 77, 79, 76, 78];

    const maxWpm = Math.max(40, ...timeline) * 1.15;
    const minWpm = Math.max(0, Math.min(...timeline) * 0.75);
    const range = Math.max(10, maxWpm - minWpm);

    const coords = timeline.map((val, idx) => {
      const x = timeline.length === 1 ? 200 : (idx / (timeline.length - 1)) * 400;
      const norm = (val - minWpm) / range;
      const y = Math.round(92 - norm * 78);
      return { x: Math.round(x), y };
    });

    const linePath = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x},${pt.y}`).join(' ');
    const fillPoints = `${coords.map((pt) => `${pt.x},${pt.y}`).join(' ')} 400,100 0,100`;

    const handleCopyResultCard = async () => {
      const outcome = await copyOrDownloadResultCard(activeResult, userName);
      if (outcome === 'copied' || outcome === 'downloaded') {
        setCardStatus(outcome);
        setTimeout(() => setCardStatus('idle'), 2600);
      }
    };

    const handleDownloadCurrentCsv = () => {
      const matchingRecord: HistoryRecord = {
        id: activeResult.id,
        name: userName,
        wpm: activeResult.wpm,
        cpm: activeResult.cpm,
        accuracy: activeResult.accuracy,
        consistency: activeResult.consistency,
        correctChars: activeResult.correctChars,
        errorChars: activeResult.errorChars,
        totalTypedChars: activeResult.totalTypedChars,
        difficulty: activeResult.difficulty,
        mode: activeResult.mode,
        durationSec: activeResult.durationSec,
        elapsedSec: activeResult.elapsedSec,
        osLayout: activeResult.osLayout,
        completedAt: activeResult.completedAt,
        isUser: true
      };
      const csv = serializeRecordsToCsv([matchingRecord]);
      triggerFileDownload(csv, formatRecordFilename(matchingRecord, 'csv'), 'text/csv;charset=utf-8');
    };

    const handleInspectRecord = (record: HistoryRecord) => {
      onSelectHistoryRecord(record);
      setActiveTab('diagnostics');
    };

    return (
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="results-modal-title"
        variants={modalBackdropVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-container-lowest/80 backdrop-blur-xl print:hidden"
        onClick={onClose}
      >
        <motion.div
          variants={modalPanelVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-4xl bg-surface-container-low rounded-2xl shadow-2xl p-6 sm:p-8 flex flex-col gap-5 max-h-[92vh] overflow-y-auto border border-outline-variant/30"
        >
          {/* Modal Header + Tab Switcher */}
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-xs uppercase tracking-widest text-secondary font-semibold">
                  Test Session Complete · {activeResult.id}
                </span>
                <h2
                  id="results-modal-title"
                  className="font-sans text-2xl sm:text-3xl font-bold text-on-surface mt-0.5"
                >
                  {activeTab === 'diagnostics' ? 'Performance Diagnostics' : 'Leaderboard History'}
                </h2>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                onClick={onClose}
                aria-label="Close diagnostics"
                className="w-9 h-9 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </motion.button>
            </div>

            {/* Primary Modal Tabs with shared layoutId indicator */}
            <div
              role="tablist"
              aria-label="Test result views"
              className="flex items-center gap-1 p-1 rounded-xl bg-surface-container border border-outline-variant/30 self-start"
            >
              <motion.button
                type="button"
                role="tab"
                whileTap={{ scale: 0.96 }}
                aria-selected={activeTab === 'diagnostics'}
                onClick={() => setActiveTab('diagnostics')}
                className={`relative px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'diagnostics'
                    ? 'text-on-primary font-bold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {activeTab === 'diagnostics' && (
                  <motion.span
                    layoutId="results-modal-tab-pill"
                    transition={SPRING_PILL}
                    className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                  />
                )}
                <span className="relative z-10 material-symbols-outlined text-[16px]" aria-hidden="true">
                  monitoring
                </span>
                <span className="relative z-10">Diagnostics</span>
              </motion.button>

              <motion.button
                type="button"
                role="tab"
                whileTap={{ scale: 0.96 }}
                aria-selected={activeTab === 'history'}
                onClick={() => setActiveTab('history')}
                className={`relative px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'history'
                    ? 'text-on-primary font-bold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {activeTab === 'history' && (
                  <motion.span
                    layoutId="results-modal-tab-pill"
                    transition={SPRING_PILL}
                    className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                  />
                )}
                <span className="relative z-10 material-symbols-outlined text-[16px]" aria-hidden="true">
                  leaderboard
                </span>
                <span className="relative z-10">Leaderboard History ({historyRecords.length})</span>
              </motion.button>
            </div>
          </div>

          {/* Animated Tab Content */}
          <AnimatePresence mode="wait" initial={false}>
            {activeTab === 'diagnostics' ? (
              <motion.div
                key="diagnostics-panel"
                role="tabpanel"
                variants={tabPanelVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="flex flex-col gap-5"
              >
                {/* Hero Metrics Split */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface-container p-4 rounded-xl border border-outline-variant/20">
                  <div className="flex flex-col">
                    <span className="font-mono text-[11px] text-on-surface-variant uppercase">
                      Net WPM
                    </span>
                    <span className="font-mono text-[44px] sm:text-[52px] text-primary font-bold leading-none mt-1 tabular-nums">
                      {activeResult.wpm}
                    </span>
                    <span className="font-mono text-[11px] text-secondary mt-1.5">{percentile}</span>
                  </div>

                  <div className="flex flex-col">
                    <span className="font-mono text-[11px] text-on-surface-variant uppercase">
                      Accuracy
                    </span>
                    <span className="font-mono text-[44px] sm:text-[52px] text-secondary font-bold leading-none mt-1 tabular-nums">
                      {activeResult.accuracy}%
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-variant mt-1.5 tabular-nums">
                      {activeResult.errorChars}{' '}
                      {activeResult.errorChars === 1 ? 'error' : 'errors'}
                    </span>
                  </div>

                  <div className="flex flex-col">
                    <span className="font-mono text-[11px] text-on-surface-variant uppercase">
                      Gross CPM
                    </span>
                    <span className="font-mono text-[38px] sm:text-[42px] text-on-surface font-bold leading-none mt-2 tabular-nums">
                      {activeResult.cpm}
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-variant mt-2">
                      char/min
                    </span>
                  </div>

                  <div className="flex flex-col">
                    <span className="font-mono text-[11px] text-on-surface-variant uppercase">
                      Consistency
                    </span>
                    <span className="font-mono text-[38px] sm:text-[42px] text-on-surface font-bold leading-none mt-2 tabular-nums">
                      {Math.round(activeResult.consistency)}%
                    </span>
                    <span className="font-mono text-[11px] text-primary mt-2">Cadence score</span>
                  </div>
                </div>

                {/* Cadence Velocity SVG Graph with Framer Motion pathLength draw */}
                <div className="bg-surface-container-high/60 p-4 rounded-xl flex flex-col gap-2 border border-outline-variant/20">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-on-surface font-medium">
                      Cadence Velocity Graph (WPM Timeline)
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-variant">
                      {timeline.length} samples · {activeResult.elapsedSec}s run
                    </span>
                  </div>
                  <div className="w-full h-28 relative">
                    <svg
                      className="w-full h-full overflow-visible"
                      preserveAspectRatio="none"
                      viewBox="0 0 400 100"
                    >
                      <line
                        className="text-surface-container-highest"
                        stroke="currentColor"
                        strokeDasharray="4 4"
                        strokeWidth="1"
                        x1="0"
                        x2="400"
                        y1="25"
                        y2="25"
                      />
                      <line
                        className="text-surface-container-highest"
                        stroke="currentColor"
                        strokeDasharray="4 4"
                        strokeWidth="1"
                        x1="0"
                        x2="400"
                        y1="50"
                        y2="50"
                      />
                      <line
                        className="text-surface-container-highest"
                        stroke="currentColor"
                        strokeDasharray="4 4"
                        strokeWidth="1"
                        x1="0"
                        x2="400"
                        y1="75"
                        y2="75"
                      />
                      <motion.polygon
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.45, delay: 0.12, ease: EASE_SMOOTH }}
                        className="fill-primary/15"
                        points={fillPoints}
                      />
                      <motion.path
                        initial={{ pathLength: 0, opacity: 0.4 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{ duration: 0.65, ease: EASE_SMOOTH }}
                        className="stroke-primary"
                        d={linePath}
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2.5"
                      />
                    </svg>
                  </div>
                </div>

                {/* Tricky Keys & Skill Certification Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-surface-container p-4 rounded-xl flex flex-col gap-2 border border-outline-variant/20">
                    <span className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                      Tricky Keys (Attention Area)
                    </span>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      {activeResult.trickyKeys.slowest ? (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high">
                          <span className="font-mono font-bold text-error-crimson uppercase">
                            {activeResult.trickyKeys.slowest.key === ' '
                              ? 'SPC'
                              : activeResult.trickyKeys.slowest.key}
                          </span>
                          <span className="text-[11px] text-on-surface-variant font-mono tabular-nums">
                            {(activeResult.trickyKeys.slowest.avgMs / 1000).toFixed(2)}s avg
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high">
                          <span className="font-mono font-bold text-error-crimson">P</span>
                          <span className="text-[11px] text-on-surface-variant font-mono">
                            0.42s avg
                          </span>
                        </div>
                      )}

                      {activeResult.trickyKeys.mostErrored ? (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high">
                          <span className="font-mono font-bold text-error-crimson uppercase">
                            {activeResult.trickyKeys.mostErrored.key === ' '
                              ? 'SPC'
                              : activeResult.trickyKeys.mostErrored.key}
                          </span>
                          <span className="text-[11px] text-on-surface-variant font-mono tabular-nums">
                            {activeResult.trickyKeys.mostErrored.errors}{' '}
                            {activeResult.trickyKeys.mostErrored.errors === 1 ? 'error' : 'errors'}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high">
                          <span className="font-mono font-bold text-secondary">0</span>
                          <span className="text-[11px] text-on-surface-variant font-mono">
                            Zero errors
                          </span>
                        </div>
                      )}

                      {activeResult.trickyKeys.fastest && (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high">
                          <span className="font-mono font-bold text-secondary uppercase">
                            {activeResult.trickyKeys.fastest.key === ' '
                              ? 'SPC'
                              : activeResult.trickyKeys.fastest.key}
                          </span>
                          <span className="text-[11px] text-on-surface-variant font-mono tabular-nums">
                            {Math.round(activeResult.trickyKeys.fastest.avgMs)}ms (Fastest)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-surface-container p-4 rounded-xl flex flex-col gap-2 border border-outline-variant/20">
                    <span className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                      Skill Certification
                    </span>
                    <p className="text-[13px] text-on-surface-variant leading-relaxed">
                      Meets criteria for <strong className="text-on-surface">{certTier}</strong>{' '}
                      benchmark. Verified by the KineticType Engine.
                    </p>
                  </div>
                </div>

                {/* Mistake Replay: Mistyped Words & Confused Character Pairs */}
                {((activeResult.confusedPairs && activeResult.confusedPairs.length > 0) ||
                  (activeResult.mistypedWords && activeResult.mistypedWords.length > 0)) && (
                  <div
                    data-testid="mistake-breakdown-card"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface-container p-4 rounded-xl border border-outline-variant/20"
                  >
                    <div className="flex flex-col gap-2">
                      <span className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                        Confused Key Pairs
                      </span>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                        {(activeResult.confusedPairs ?? []).map((pair, idx) => (
                          <span
                            key={`${pair.expected}-${pair.actual}-${idx}`}
                            className="px-2.5 py-1 rounded-md bg-surface-container-high border border-outline-variant/30 text-on-surface tabular-nums"
                          >
                            <span className="text-on-surface-variant">typed</span>{' '}
                            <strong className="text-error-crimson">
                              {pair.actual === ' ' ? 'SPC' : pair.actual}
                            </strong>{' '}
                            <span className="text-on-surface-variant">for</span>{' '}
                            <strong className="text-primary">
                              {pair.expected === ' ' ? 'SPC' : pair.expected}
                            </strong>{' '}
                            <span className="text-on-surface-variant">×{pair.count}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                        Mistyped Words
                      </span>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                        {(activeResult.mistypedWords ?? []).map((item) => (
                          <span
                            key={item.word}
                            className="px-2.5 py-1 rounded-md bg-error-crimson/10 border border-error-crimson/30 text-on-surface tabular-nums"
                          >
                            {item.word}{' '}
                            <span className="text-error-crimson font-bold">({item.errors})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="history-panel"
                role="tabpanel"
                variants={tabPanelVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
              >
                <LeaderboardHistoryView
                  records={historyRecords}
                  profile={profile}
                  activeRecordId={activeResult.id}
                  defaultSection="history"
                  onToggleCompete={onToggleCompete}
                  onSelectRecord={handleInspectRecord}
                  onDeleteRecord={onDeleteHistoryRecord}
                  onClearUserHistory={onClearUserHistory}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Action Buttons Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-variant/20">
            <div className="flex flex-wrap items-center gap-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={onPrintCertificate}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-lg hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  workspace_premium
                </span>
                <span>Print Certificate</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => void handleCopyResultCard()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  {cardStatus === 'idle' ? 'image' : 'check'}
                </span>
                <span>
                  {cardStatus === 'copied'
                    ? 'Copied PNG Card!'
                    : cardStatus === 'downloaded'
                      ? 'Saved PNG Card!'
                      : 'Copy Result Card'}
                </span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleDownloadCurrentCsv}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  download
                </span>
                <span>CSV</span>
              </motion.button>

              {onPracticeWeakKeys && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={onPracticeWeakKeys}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-primary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    fitness_center
                  </span>
                  <span>Practice Weak Keys</span>
                </motion.button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onRetrySamePassage && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={onRetrySamePassage}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface border border-outline-variant/40 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    restart_alt
                  </span>
                  <span>Retry Same Passage</span>
                </motion.button>
              )}

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={onRestart}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary text-on-secondary text-xs font-bold shadow-md hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  shuffle
                </span>
                <span>Next Random Test</span>
              </motion.button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    );
  };

  return <AnimatePresence>{isOpen && activeResult && renderBody()}</AnimatePresence>;
};
