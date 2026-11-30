import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useState } from 'react';
import { CUSTOM_PASSAGE_PRESETS, normalizeCustomPassage } from '../data/passages';
import { modalBackdropVariants, modalPanelVariants } from '../utils/motion';

interface CustomPassageModalProps {
  isOpen: boolean;
  currentPassage: string;
  onApply: (normalizedText: string) => void;
  onClose: () => void;
}

export const CustomPassageModal: React.FC<CustomPassageModalProps> = ({
  isOpen,
  currentPassage,
  onApply,
  onClose
}) => {
  const [draft, setDraft] = useState<string>(currentPassage);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(currentPassage);
      setErrorMsg(null);
    }
  }, [isOpen, currentPassage]);

  const normalizedPreview = normalizeCustomPassage(draft);
  const wordCount = normalizedPreview ? normalizedPreview.split(' ').filter(Boolean).length : 0;
  const charCount = normalizedPreview.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (normalizedPreview.length < 10) {
      setErrorMsg('Please enter or paste at least 10 characters to practice.');
      return;
    }
    onApply(normalizedPreview);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="custom-passage-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-passage-title"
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
            className="w-full max-w-2xl bg-surface-container-low rounded-2xl shadow-2xl p-6 flex flex-col gap-4 border border-outline-variant/30 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-xs uppercase tracking-widest text-primary font-semibold">
                  Targeted Practice
                </span>
                <h2
                  id="custom-passage-title"
                  className="font-sans text-xl sm:text-2xl font-bold text-on-surface mt-0.5"
                >
                  Custom Typing Passage
                </h2>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                onClick={onClose}
                aria-label="Close custom passage modal"
                className="w-9 h-9 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant flex items-center justify-center transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </motion.button>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono text-on-surface-variant">Quick drills:</span>
              {CUSTOM_PASSAGE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setDraft(preset.text);
                    setErrorMsg(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-xs font-medium text-on-surface border border-outline-variant/35 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="custom-passage-textarea"
                  className="text-xs font-mono uppercase tracking-wider text-on-surface-variant"
                >
                  Paste Text or Code Snippet
                </label>
                <textarea
                  id="custom-passage-textarea"
                  rows={6}
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Paste any paragraph, technical docs, or code snippet you want to practice..."
                  className="w-full rounded-xl bg-surface-container border border-outline-variant/40 px-3.5 py-2.5 text-sm font-mono text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary resize-y"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-on-surface-variant tabular-nums">
                  <span>Smart quotes &amp; line breaks normalize automatically to typeable ASCII</span>
                  <span>
                    {wordCount} words · {charCount} chars
                  </span>
                </div>
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs font-mono text-error-crimson">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-md hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  Load Custom Passage
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
