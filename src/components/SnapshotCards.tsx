import { motion } from 'motion/react';
import React from 'react';
import { DIFFICULTY_META } from '../data/passages';
import { DailyStreakState, Difficulty, TestFormat } from '../types';
import { EASE_SMOOTH, fadeUpItem, staggerContainer } from '../utils/motion';
import { getActiveDailyStreakCount, getLocalDateKey } from '../utils/streak';

interface SnapshotCardsProps {
  difficulty: Difficulty;
  testFormat: TestFormat;
  consistency: number;
  historyCount: number;
  dailyStreak: DailyStreakState;
  isFocusDimmed?: boolean;
  onOpenLeaderboard: () => void;
  onStartDailyChallenge: () => void;
}

export const SnapshotCards: React.FC<SnapshotCardsProps> = ({
  difficulty,
  testFormat,
  consistency,
  historyCount,
  dailyStreak,
  isFocusDimmed = false,
  onOpenLeaderboard,
  onStartDailyChallenge
}) => {
  const meta = DIFFICULTY_META[difficulty];
  const barScale = Math.max(0.04, Math.min(1, consistency / 100));
  const todayKey = getLocalDateKey();
  const completedToday = dailyStreak.lastCompletedDate === todayKey;
  const activeStreak = getActiveDailyStreakCount(dailyStreak, todayKey);

  return (
    <motion.div
      animate={{ opacity: isFocusDimmed ? 0.2 : 1 }}
      transition={{ duration: 0.22, ease: EASE_SMOOTH }}
      className="hover:!opacity-100"
    >
      <motion.section
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        aria-label="Session performance snapshot"
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        {/* Card 1: Benchmark Category & Daily Challenge */}
        <motion.div
        variants={fadeUpItem}
        whileHover={{ y: -2 }}
        transition={{ duration: 0.16, ease: EASE_SMOOTH }}
        className="bg-surface-container-low/90 backdrop-blur-xl p-4 rounded-xl flex flex-col justify-between gap-2 shadow-md border border-outline-variant/25"
      >
        <div>
          <span className="font-mono text-xs text-on-surface-variant uppercase tracking-wider">
            {testFormat === 'daily' ? 'Daily Challenge' : 'Benchmark Category'}
          </span>
          <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
            <h3 className="font-sans text-lg text-on-surface font-bold">
              {testFormat === 'daily' ? `Daily Run · ${todayKey}` : meta.title}
            </h3>
            <span className="text-xs font-mono text-primary font-semibold">
              · {testFormat === 'daily' ? (completedToday ? 'Done Today' : 'Active') : meta.badge}
            </span>
          </div>
          <p className="text-[13px] leading-5 text-on-surface-variant mt-0.5">
            {testFormat === 'daily'
              ? 'Deterministic daily passage shared for all typists on today’s date. Finish it to extend your streak.'
              : meta.description}
          </p>
        </div>
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="font-mono text-xs text-amber-500 dark:text-amber-300 font-semibold tabular-nums">
            Streak: {activeStreak}d (Best {dailyStreak.bestStreak}d)
          </span>
          {testFormat !== 'daily' && (
            <button
              type="button"
              onClick={onStartDailyChallenge}
              className="text-xs font-mono font-semibold text-primary hover:underline cursor-pointer whitespace-nowrap"
            >
              Play Daily →
            </button>
          )}
        </div>
      </motion.div>

      {/* Card 2: Session Rhythm */}
      <motion.div
        variants={fadeUpItem}
        whileHover={{ y: -2 }}
        transition={{ duration: 0.16, ease: EASE_SMOOTH }}
        className="bg-surface-container-low/90 backdrop-blur-xl p-4 rounded-xl flex flex-col justify-between gap-2 shadow-md border border-outline-variant/25"
      >
        <div>
          <span className="font-mono text-xs text-on-surface-variant uppercase tracking-wider">
            Session Rhythm
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono text-2xl text-secondary font-bold tabular-nums">
              {consistency.toFixed(1)}%
            </span>
            <span className="font-mono text-xs text-on-surface-variant">Smoothness</span>
          </div>
        </div>
        <div className="w-full bg-surface-container-highest h-1.5 rounded-full overflow-hidden mt-1">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: barScale }}
            transition={{ duration: 0.45, ease: EASE_SMOOTH }}
            style={{ originX: 0 }}
            className="bg-secondary h-full w-full rounded-full"
          />
        </div>
      </motion.div>

      {/* Card 3: Leaderboard & History */}
      <motion.div
        variants={fadeUpItem}
        whileHover={{ y: -2 }}
        transition={{ duration: 0.16, ease: EASE_SMOOTH }}
        className="bg-surface-container-low/90 backdrop-blur-xl p-4 rounded-xl flex flex-col justify-between shadow-md border border-outline-variant/25"
      >
        <div>
          <span className="font-mono text-xs text-on-surface-variant uppercase tracking-wider">
            Leaderboard
          </span>
          <p className="text-[13px] leading-5 text-on-surface mt-1">
            {historyCount > 0
              ? `${historyCount} saved ${historyCount === 1 ? 'run' : 'runs'} ready to review, export, or compare on global standings.`
              : 'Compare your speed on the global standings or inspect and export your saved runs.'}
          </p>
        </div>
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={onOpenLeaderboard}
          className="mt-3 self-start flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            leaderboard
          </span>
          <span>Leaderboard</span>
        </motion.button>
      </motion.div>
      </motion.section>
    </motion.div>
  );
};
