import { AnimatePresence, motion } from 'motion/react';
import React from 'react';
import { HistoryRecord, UserProfile } from '../types';
import { modalBackdropVariants, modalPanelVariants } from '../utils/motion';
import { LeaderboardHistoryView } from './LeaderboardHistoryView';

interface LeaderboardModalProps {
  isOpen: boolean;
  records: HistoryRecord[];
  profile: UserProfile;
  activeRecordId?: string | null;
  onToggleCompete?: (enabled: boolean) => void;
  onSelectRecord: (record: HistoryRecord) => void;
  onDeleteRecord: (recordId: string) => void;
  onClearUserHistory: () => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  records,
  profile,
  activeRecordId,
  onToggleCompete,
  onSelectRecord,
  onDeleteRecord,
  onClearUserHistory,
  onClose
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="leaderboard-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="leaderboard-title"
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
            className="w-full max-w-4xl bg-surface-container-low rounded-2xl shadow-2xl p-6 sm:p-7 flex flex-col gap-5 max-h-[88vh] overflow-y-auto border border-outline-variant/30"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-xs uppercase tracking-widest text-secondary font-semibold">
                  Benchmark Standings &amp; Archive
                </span>
                <h2
                  id="leaderboard-title"
                  className="font-sans text-2xl font-bold text-on-surface mt-0.5"
                >
                  Leaderboard History
                </h2>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                onClick={onClose}
                aria-label="Close leaderboard"
                className="w-9 h-9 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant flex items-center justify-center transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </motion.button>
            </div>

            <LeaderboardHistoryView
              records={records}
              profile={profile}
              activeRecordId={activeRecordId}
              defaultSection="global"
              onToggleCompete={onToggleCompete}
              onSelectRecord={onSelectRecord}
              onDeleteRecord={onDeleteRecord}
              onClearUserHistory={onClearUserHistory}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  const shortcuts = [
    { keys: ['Tab', 'Enter'], desc: 'Restart current typing benchmark and reset timer' },
    { keys: ['Shift', 'Enter'], desc: 'Instant quick-restart without leaving keyboard' },
    { keys: ['Backspace'], desc: 'Correct current or previous character in typing arena' },
    { keys: ['Any Key'], desc: 'Register switch actuation in 109-Key Hardware Matrix' },
    { keys: ['Click Keycap'], desc: 'Audition switch sound and mark virtual key tested' }
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="shortcuts-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-title"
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
            className="w-full max-w-lg bg-surface-container-low rounded-2xl shadow-2xl p-6 flex flex-col gap-5 border border-outline-variant/30"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-xs uppercase tracking-widest text-primary font-semibold">
                  Command Reference
                </span>
                <h2
                  id="shortcuts-title"
                  className="font-sans text-xl font-bold text-on-surface mt-0.5"
                >
                  Keyboard Shortcuts
                </h2>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                onClick={onClose}
                aria-label="Close shortcuts"
                className="w-9 h-9 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant flex items-center justify-center transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </motion.button>
            </div>

            <div className="flex flex-col divide-y divide-outline-variant/20 bg-surface-container rounded-xl border border-outline-variant/25 px-4">
              {shortcuts.map((item) => (
                <div key={item.desc} className="py-3 flex items-center justify-between gap-4">
                  <span className="text-xs sm:text-sm text-on-surface-variant">{item.desc}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {item.keys.map((k, idx) => (
                      <React.Fragment key={k}>
                        {idx > 0 && <span className="text-xs text-on-surface-variant">+</span>}
                        <kbd className="px-2 py-1 bg-surface-container-highest rounded text-on-surface font-mono font-bold text-[11px] border border-outline-variant/40">
                          {k}
                        </kbd>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
