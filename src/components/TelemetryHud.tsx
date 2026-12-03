import { motion } from 'motion/react';
import React from 'react';
import { TestFormat } from '../types';
import { EASE_SMOOTH, fadeUpItem, staggerContainer } from '../utils/motion';

interface TelemetryHudProps {
  testFormat: TestFormat;
  timeRemaining: number;
  elapsedSec: number;
  durationSec: number;
  wordsCompleted: number;
  totalWords: number;
  netWpm: number;
  accuracy: number;
  cpm: number;
  correctChars: number;
  errorChars: number;
}

export const TelemetryHud: React.FC<TelemetryHudProps> = ({
  testFormat,
  timeRemaining,
  elapsedSec,
  durationSec,
  wordsCompleted,
  totalWords,
  netWpm,
  accuracy,
  cpm,
  correctChars,
  errorChars
}) => {
  const circumference = 125.66;
  const isTimed = testFormat === 'timed';
  const progressRatio = isTimed
    ? durationSec > 0
      ? Math.max(0, Math.min(1, timeRemaining / durationSec))
      : 1
    : totalWords > 0
      ? Math.max(0, Math.min(1, wordsCompleted / totalWords))
      : 0;
  const strokeDashoffset = circumference - progressRatio * circumference;

  const progressLabel = isTimed
    ? 'Remaining'
    : testFormat === 'daily'
      ? 'Daily Progress'
      : testFormat === 'quote'
        ? 'Quote Progress'
        : 'Words Done';

  return (
    <motion.section
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      aria-label="Live typing telemetry"
      className="grid grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4 w-full"
    >
      {/* 1. Primary Anchor: Real-time Net WPM */}
      <motion.div
        variants={fadeUpItem}
        whileHover={{ y: -2 }}
        transition={{ duration: 0.16, ease: EASE_SMOOTH }}
        className="lg:col-span-4 bg-surface-container-low/95 backdrop-blur-xl px-5 py-4 rounded-xl flex items-center justify-between gap-2 shadow-md border border-primary/35 min-w-0"
      >
        <div className="flex flex-col min-w-0">
          <span className="font-mono text-[11px] sm:text-xs font-semibold text-primary tracking-wider uppercase whitespace-nowrap">
            Net Speed
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono text-4xl sm:text-[46px] leading-none tracking-tight text-on-surface font-bold tabular-nums">
              {netWpm}
            </span>
            <span className="font-mono text-xs text-secondary font-bold">WPM</span>
          </div>
        </div>
        <div className="w-11 h-11 rounded-xl bg-primary/12 border border-primary/25 flex items-center justify-center text-primary shrink-0">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            bolt
          </span>
        </div>
      </motion.div>

      {/* 2. Primary Anchor: Countdown Timer or Words Progress */}
      <motion.div
        variants={fadeUpItem}
        whileHover={{ y: -2 }}
        transition={{ duration: 0.16, ease: EASE_SMOOTH }}
        className="lg:col-span-4 bg-surface-container-low/95 backdrop-blur-xl px-5 py-4 rounded-xl flex items-center justify-between gap-2 shadow-md border border-outline-variant/35 min-w-0"
      >
        <div className="flex flex-col min-w-0">
          <span className="font-mono text-[11px] sm:text-xs font-semibold text-on-surface-variant tracking-wider uppercase whitespace-nowrap">
            {progressLabel}
          </span>
          {isTimed ? (
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="font-mono text-4xl sm:text-[46px] leading-none tracking-tight text-primary font-bold tabular-nums">
                {timeRemaining}
              </span>
              <span className="font-mono text-xs text-on-surface-variant">sec</span>
            </div>
          ) : (
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="font-mono text-3xl sm:text-[42px] leading-none tracking-tight text-primary font-bold tabular-nums">
                {wordsCompleted}/{totalWords}
              </span>
              <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                · {elapsedSec}s
              </span>
            </div>
          )}
        </div>
        <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
          <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
            <circle
              className="stroke-surface-container-highest"
              cx="24"
              cy="24"
              fill="none"
              r="20"
              strokeWidth="3.5"
            />
            <motion.circle
              className="stroke-primary"
              cx="24"
              cy="24"
              fill="none"
              r="20"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: 0 }}
              animate={{ strokeDashoffset: Number.isFinite(strokeDashoffset) ? strokeDashoffset : 0 }}
              transition={{ duration: 0.25, ease: 'linear' }}
              strokeLinecap="round"
              strokeWidth="3.5"
            />
          </svg>
          <span className="material-symbols-outlined absolute text-[18px] text-primary" aria-hidden="true">
            {isTimed ? 'timer' : 'track_changes'}
          </span>
        </div>
      </motion.div>

      {/* 3. Secondary Metric: Live Accuracy */}
      <motion.div
        variants={fadeUpItem}
        whileHover={{ y: -1 }}
        transition={{ duration: 0.16, ease: EASE_SMOOTH }}
        className="lg:col-span-2 bg-surface-container-low/80 backdrop-blur-xl px-4 py-3.5 rounded-xl flex flex-col justify-center border border-outline-variant/25 min-w-0"
      >
        <span className="font-mono text-[11px] font-medium text-on-surface-variant tracking-wider uppercase whitespace-nowrap">
          Accuracy
        </span>
        <div className="flex items-baseline gap-1 mt-1">
          <span className="font-mono text-2xl sm:text-[32px] leading-none tracking-tight text-secondary font-bold tabular-nums">
            {accuracy}
          </span>
          <span className="font-mono text-xs text-on-surface-variant">%</span>
        </div>
      </motion.div>

      {/* 4. Secondary Metric: Keystrokes & Errors */}
      <motion.div
        variants={fadeUpItem}
        whileHover={{ y: -1 }}
        transition={{ duration: 0.16, ease: EASE_SMOOTH }}
        className="lg:col-span-2 bg-surface-container-low/80 backdrop-blur-xl px-4 py-3.5 rounded-xl flex flex-col justify-center border border-outline-variant/25 min-w-0"
      >
        <span className="font-mono text-[11px] font-medium text-on-surface-variant tracking-wider uppercase whitespace-nowrap">
          Keystrokes
        </span>
        <div className="flex items-baseline gap-2 mt-1">
          <span className="font-mono text-2xl sm:text-[32px] leading-none tracking-tight text-on-surface font-semibold tabular-nums">
            {cpm}
          </span>
          <div className="flex flex-col text-[10px] font-mono leading-tight tabular-nums whitespace-nowrap">
            <span className="text-secondary font-medium">{correctChars} ok</span>
            <span className="text-error-crimson font-medium">{errorChars} err</span>
          </div>
        </div>
      </motion.div>
    </motion.section>
  );
};
