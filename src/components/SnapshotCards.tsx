import { motion } from 'motion/react';
import React from 'react';
import { DIFFICULTY_META } from '../data/passages';
import { Difficulty } from '../types';
import { EASE_SMOOTH, fadeUpItem, staggerContainer } from '../utils/motion';

interface SnapshotCardsProps {
  difficulty: Difficulty;
  consistency: number;
  hasCompletedRun: boolean;
  onOpenCertificateView: () => void;
}

export const SnapshotCards: React.FC<SnapshotCardsProps> = ({
  difficulty,
  consistency,
  hasCompletedRun,
  onOpenCertificateView
}) => {
  const meta = DIFFICULTY_META[difficulty];
  const barScale = Math.max(0.04, Math.min(1, consistency / 100));

  return (
    <motion.section
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      aria-label="Session performance snapshot"
      className="grid grid-cols-1 md:grid-cols-3 gap-4"
    >
      {/* Card 1: Benchmark Category */}
      <motion.div
        variants={fadeUpItem}
        whileHover={{ y: -2 }}
        transition={{ duration: 0.16, ease: EASE_SMOOTH }}
        className="bg-surface-container-low/90 backdrop-blur-xl p-4 rounded-xl flex flex-col gap-1.5 shadow-md border border-outline-variant/25"
      >
        <span className="font-mono text-xs text-on-surface-variant uppercase tracking-wider">
          Benchmark Category
        </span>
        <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
          <h3 className="font-sans text-lg text-on-surface font-bold">{meta.title}</h3>
          <span className="text-xs font-mono text-primary font-semibold">· {meta.badge}</span>
        </div>
        <p className="text-[13px] leading-5 text-on-surface-variant mt-0.5">{meta.description}</p>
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

      {/* Card 3: Official Record */}
      <motion.div
        variants={fadeUpItem}
        whileHover={{ y: -2 }}
        transition={{ duration: 0.16, ease: EASE_SMOOTH }}
        className="bg-surface-container-low/90 backdrop-blur-xl p-4 rounded-xl flex flex-col justify-between shadow-md border border-outline-variant/25"
      >
        <div>
          <span className="font-mono text-xs text-on-surface-variant uppercase tracking-wider">
            Official Record
          </span>
          <p className="text-[13px] leading-5 text-on-surface mt-1">
            {hasCompletedRun
              ? 'Your latest benchmark run is ready for certification and diagnostic review.'
              : 'Complete your test run to generate an accredited Typing Speed Certificate.'}
          </p>
        </div>
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={onOpenCertificateView}
          className="mt-3 self-start flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            visibility
          </span>
          <span>{hasCompletedRun ? 'View Official Certificate' : 'Sample Certificate View'}</span>
        </motion.button>
      </motion.div>
    </motion.section>
  );
};
