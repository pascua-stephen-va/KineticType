import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CODE_LANGUAGE_META } from '../data/passages';
import { AppMode, CodeLanguage, Difficulty, PacerSettings } from '../types';
import {
  ArenaCaretStyle,
  ArenaFontSize,
  ArenaPreferences,
  getArenaTypographySpec
} from '../utils/arenaPrefs';
import { EASE_SMOOTH, SPRING_PILL, SPRING_SNAPPY } from '../utils/motion';
import {
  computeGhostCaretPosition,
  computePacerLeadDelta,
  computeUserLinearCharIndex
} from '../utils/pacer';

export type CharStatus = 'untyped' | 'correct' | 'error';

const CODE_LANGUAGES: CodeLanguage[] = ['typescript', 'python', 'json', 'bash'];

interface TypingArenaProps {
  words: string[];
  charStates: CharStatus[][];
  wordIndex: number;
  charIndex: number;
  mode: AppMode;
  difficulty: Difficulty;
  codeLanguage: CodeLanguage;
  onCodeLanguageChange: (lang: CodeLanguage) => void;
  onOpenCustomPassage: () => void;
  arenaPrefs: ArenaPreferences;
  onArenaPrefsChange: (next: ArenaPreferences) => void;
  isCapsLockOn: boolean;
  pacerSettings: PacerSettings;
  activePacerWpm: number | null;
  personalBestWpm: number;
  onPacerSettingsChange: (next: PacerSettings) => void;
  testStartPerfMs: number | null;
  statusMessage: string;
  isTestActive: boolean;
  isFocused: boolean;
  onFocusChange: (focused: boolean) => void;
  onNewPrompt: () => void;
  onRestart: () => void;
  onFinishRun?: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

export const TypingArena: React.FC<TypingArenaProps> = ({
  words,
  charStates,
  wordIndex,
  charIndex,
  mode,
  difficulty,
  codeLanguage,
  onCodeLanguageChange,
  onOpenCustomPassage,
  arenaPrefs,
  onArenaPrefsChange,
  isCapsLockOn,
  pacerSettings,
  activePacerWpm,
  personalBestWpm,
  onPacerSettingsChange,
  testStartPerfMs,
  statusMessage,
  isTestActive,
  isFocused,
  onFocusChange,
  onNewPrompt,
  onRestart,
  onFinishRun,
  inputRef
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const wordsContainerRef = useRef<HTMLDivElement>(null);
  const [caretPos, setCaretPos] = useState<{ left: number; top: number; width: number }>({
    left: 0,
    top: 6,
    width: 14
  });
  const [scrollOffsetY, setScrollOffsetY] = useState<number>(0);

  // Ghost Pacer live state (updates smoothly at 100ms only when active)
  const [ghostElapsedMs, setGhostElapsedMs] = useState<number>(0);
  const [ghostPos, setGhostPos] = useState<{ left: number; top: number; visible: boolean }>({
    left: 0,
    top: 6,
    visible: false
  });
  const [showPacerMenu, setShowPacerMenu] = useState<boolean>(false);
  const [showStyleMenu, setShowStyleMenu] = useState<boolean>(false);

  const typoSpec = useMemo(
    () => getArenaTypographySpec(arenaPrefs.fontSize, difficulty === 'code'),
    [arenaPrefs.fontSize, difficulty]
  );

  useEffect(() => {
    if (isTestActive) {
      if (showPacerMenu) setShowPacerMenu(false);
      if (showStyleMenu) setShowStyleMenu(false);
    }
  }, [isTestActive, showPacerMenu, showStyleMenu]);

  useEffect(() => {
    if (!isTestActive || !activePacerWpm || testStartPerfMs === null) {
      setGhostElapsedMs(0);
      return;
    }

    const tick = () => {
      setGhostElapsedMs(Math.max(0, performance.now() - testStartPerfMs));
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [isTestActive, activePacerWpm, testStartPerfMs]);

  const ghostCaret = useMemo(() => {
    if (!activePacerWpm) return null;
    return computeGhostCaretPosition(words, ghostElapsedMs, activePacerWpm);
  }, [words, ghostElapsedMs, activePacerWpm]);

  const pacerDelta = useMemo(() => {
    if (!ghostCaret || !isTestActive || !activePacerWpm) return null;
    const userLinear = computeUserLinearCharIndex(words, wordIndex, charIndex);
    return computePacerLeadDelta(userLinear, ghostCaret.totalChars);
  }, [ghostCaret, isTestActive, activePacerWpm, words, wordIndex, charIndex]);

  const updateCaretAndScroll = () => {
    const containerEl = wordsContainerRef.current;
    if (!containerEl) return;

    const activeWordEl = containerEl.children[wordIndex] as HTMLElement | undefined;
    if (!activeWordEl) return;

    const targetCharEl = activeWordEl.children[charIndex] as HTMLElement | undefined;
    if (!targetCharEl) return;

    const left = targetCharEl.offsetLeft;
    const top = targetCharEl.offsetTop;
    const charWidth = Math.max(10, targetCharEl.offsetWidth || 14);
    const lineHeight = typoSpec.lineHeightPx;

    const currentLine = Math.floor(top / lineHeight);
    const nextScroll = currentLine >= 2 ? (currentLine - 1) * lineHeight : 0;

    setScrollOffsetY(nextScroll);
    setCaretPos({ left, top: top - nextScroll + typoSpec.caretOffsetY, width: charWidth });

    // Compute Ghost Pacer coordinates relative to scrolled viewport
    if (ghostCaret && activePacerWpm) {
      const ghostWordEl = containerEl.children[ghostCaret.wordIndex] as HTMLElement | undefined;
      const ghostCharEl = ghostWordEl?.children[ghostCaret.charIndex] as HTMLElement | undefined;
      if (ghostCharEl) {
        const gTop = ghostCharEl.offsetTop - nextScroll + typoSpec.caretOffsetY;
        const isInViewport = gTop >= -10 && gTop <= typoSpec.viewportHeightPx - 14;
        setGhostPos({ left: ghostCharEl.offsetLeft, top: gTop, visible: isInViewport });
      } else {
        setGhostPos((prev) => ({ ...prev, visible: false }));
      }
    } else {
      setGhostPos((prev) => (prev.visible ? { ...prev, visible: false } : prev));
    }
  };

  useLayoutEffect(() => {
    updateCaretAndScroll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    wordIndex,
    charIndex,
    words,
    ghostCaret?.wordIndex,
    ghostCaret?.charIndex,
    activePacerWpm,
    arenaPrefs.fontSize,
    difficulty
  ]);

  useEffect(() => {
    const handleResize = () => updateCaretAndScroll();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    wordIndex,
    charIndex,
    words,
    ghostCaret?.wordIndex,
    ghostCaret?.charIndex,
    activePacerWpm,
    arenaPrefs.fontSize
  ]);

  const handleArenaClick = () => {
    if (showPacerMenu) setShowPacerMenu(false);
    if (showStyleMenu) setShowStyleMenu(false);
    inputRef.current?.focus();
    onFocusChange(true);
  };

  const pacerBadgeLabel =
    pacerSettings.mode === 'off'
      ? 'Ghost: Off'
      : pacerSettings.mode === 'pb'
        ? `Ghost: PB ${personalBestWpm} WPM`
        : `Ghost: ${pacerSettings.targetWpm} WPM`;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.08, ease: EASE_SMOOTH }}
      aria-label="Typing arena"
      onClick={handleArenaClick}
      className={`relative z-20 bg-surface-glass backdrop-blur-2xl p-4 sm:p-6 rounded-xl shadow-xl border transition-colors duration-200 cursor-text ${
        isFocused
          ? 'border-primary/45 shadow-[0_8px_32px_rgba(76,215,246,0.08)]'
          : 'border-outline-variant/30'
      }`}
    >
      {/* Ambient Live Session Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-2 text-on-surface-variant border-b border-outline-variant/20">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={statusMessage}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.15 }}
              className="text-on-surface-variant truncate max-w-[440px]"
            >
              {statusMessage}
            </motion.span>
          </AnimatePresence>

          {/* Live Ghost Pacer Lead/Lag Readout */}
          {pacerDelta && (
            <span
              className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                pacerDelta.status === 'ahead'
                  ? 'text-secondary'
                  : pacerDelta.status === 'behind'
                    ? 'text-amber-500 dark:text-amber-400'
                    : 'text-primary'
              }`}
            >
              · {pacerDelta.label}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Code Mode Language Switcher (shown cleanly when difficulty === 'code') */}
          {difficulty === 'code' && (
            <div
              role="group"
              aria-label="Code language"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center bg-surface-container-high p-0.5 rounded-lg border border-outline-variant/35"
            >
              {CODE_LANGUAGES.map((lang) => {
                const isActive = codeLanguage === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => onCodeLanguageChange(lang)}
                    title={`Practice ${CODE_LANGUAGE_META[lang].label} snippets`}
                    className={`relative px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive ? 'text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="code-lang-pill"
                        transition={SPRING_PILL}
                        className="absolute inset-0 rounded-md bg-primary"
                      />
                    )}
                    <span className="relative z-10">{CODE_LANGUAGE_META[lang].short}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Arena Style & Focus Preferences Popover */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              aria-expanded={showStyleMenu}
              aria-label="Customize typing arena style"
              onClick={() => {
                setShowStyleMenu((v) => !v);
                setShowPacerMenu(false);
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                showStyleMenu
                  ? 'bg-primary/15 border-primary/50 text-primary'
                  : 'bg-surface-container-high border-outline-variant/35 text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                text_fields
              </span>
              <span>Style</span>
            </motion.button>

            <AnimatePresence>
              {showStyleMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.14, ease: EASE_SMOOTH }}
                  className="absolute right-0 mt-1.5 w-64 rounded-xl bg-surface-container-low border border-outline-variant/40 shadow-2xl p-3 z-30 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant">
                      Arena Appearance
                    </span>
                    <button
                      type="button"
                      aria-label="Close style menu"
                      onClick={() => {
                        setShowStyleMenu(false);
                        inputRef.current?.focus();
                      }}
                      className="text-on-surface-variant hover:text-on-surface p-0.5 rounded cursor-pointer leading-none"
                    >
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </div>

                  {/* Font Size */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-mono text-on-surface-variant">Font Size</span>
                    <div className="grid grid-cols-3 gap-1 bg-surface-container p-1 rounded-lg border border-outline-variant/30">
                      {(
                        [
                          { id: 'compact', label: 'Compact' },
                          { id: 'standard', label: 'Standard' },
                          { id: 'large', label: 'Large' }
                        ] as { id: ArenaFontSize; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onArenaPrefsChange({ ...arenaPrefs, fontSize: opt.id })
                          }
                          className={`py-1 px-1.5 rounded-md text-[11px] font-mono font-semibold cursor-pointer whitespace-nowrap ${
                            arenaPrefs.fontSize === opt.id
                              ? 'bg-primary text-on-primary font-bold'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Caret Style */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-mono text-on-surface-variant">Caret Style</span>
                    <div className="grid grid-cols-3 gap-1 bg-surface-container p-1 rounded-lg border border-outline-variant/30">
                      {(
                        [
                          { id: 'line', label: 'Line' },
                          { id: 'block', label: 'Block' },
                          { id: 'underline', label: 'Underline' }
                        ] as { id: ArenaCaretStyle; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onArenaPrefsChange({ ...arenaPrefs, caretStyle: opt.id })
                          }
                          className={`py-1 px-1.5 rounded-md text-[11px] font-mono font-semibold cursor-pointer whitespace-nowrap ${
                            arenaPrefs.caretStyle === opt.id
                              ? 'bg-primary text-on-primary font-bold'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Focus Dimming & Key Guide Toggles */}
                  <div className="flex flex-col gap-2 pt-1 border-t border-outline-variant/25">
                    <label className="flex items-center justify-between gap-2 text-xs text-on-surface cursor-pointer select-none">
                      <span>Focus Mode Dimming</span>
                      <input
                        type="checkbox"
                        checked={arenaPrefs.focusDimming}
                        onChange={(e) =>
                          onArenaPrefsChange({ ...arenaPrefs, focusDimming: e.target.checked })
                        }
                        className="rounded border-outline-variant/50 bg-surface-container text-primary focus:ring-primary"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 text-xs text-on-surface cursor-pointer select-none">
                      <span>Next-Key Deck Guide</span>
                      <input
                        type="checkbox"
                        checked={arenaPrefs.keyGuide}
                        onChange={(e) =>
                          onArenaPrefsChange({ ...arenaPrefs, keyGuide: e.target.checked })
                        }
                        className="rounded border-outline-variant/50 bg-surface-container text-primary focus:ring-primary"
                      />
                    </label>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Ghost Pacer Dropdown Trigger */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              aria-expanded={showPacerMenu}
              aria-label="Configure Ghost Pacer caret"
              onClick={() => {
                setShowPacerMenu((v) => !v);
                setShowStyleMenu(false);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                pacerSettings.mode !== 'off'
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-600 dark:text-amber-300'
                  : 'bg-surface-container-high border-outline-variant/35 text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                directions_run
              </span>
              <span>{pacerBadgeLabel}</span>
            </motion.button>

            <AnimatePresence>
              {showPacerMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.14, ease: EASE_SMOOTH }}
                  className="absolute right-0 mt-1.5 w-64 rounded-xl bg-surface-container-low border border-outline-variant/40 shadow-2xl p-3 z-30 flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant">
                      Ghost Pacer Caret
                    </span>
                    <button
                      type="button"
                      aria-label="Close Ghost Pacer menu"
                      onClick={() => {
                        setShowPacerMenu(false);
                        inputRef.current?.focus();
                      }}
                      className="text-on-surface-variant hover:text-on-surface p-0.5 rounded cursor-pointer leading-none"
                    >
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-surface-container p-1 rounded-lg border border-outline-variant/30">
                    {(
                      [
                        { id: 'off', label: 'Off' },
                        { id: 'pb', label: `PB (${personalBestWpm})` },
                        { id: 'target', label: 'Target' }
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onPacerSettingsChange({ ...pacerSettings, mode: opt.id });
                          if (opt.id !== 'target') {
                            setShowPacerMenu(false);
                            inputRef.current?.focus();
                            onFocusChange(true);
                          }
                        }}
                        className={`py-1 px-1.5 rounded-md text-[11px] font-mono font-semibold cursor-pointer whitespace-nowrap ${
                          pacerSettings.mode === opt.id
                            ? 'bg-primary text-on-primary font-bold'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {pacerSettings.mode === 'target' && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <label htmlFor="pacer-wpm-range" className="text-on-surface-variant">
                          Target Pace
                        </label>
                        <span className="font-bold text-amber-500 dark:text-amber-300 tabular-nums">
                          {pacerSettings.targetWpm} WPM
                        </span>
                      </div>
                      <input
                        id="pacer-wpm-range"
                        type="range"
                        min={30}
                        max={180}
                        step={5}
                        value={pacerSettings.targetWpm}
                        onChange={(e) =>
                          onPacerSettingsChange({
                            mode: 'target',
                            targetWpm: Number(e.target.value)
                          })
                        }
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                      <div className="flex items-center justify-between gap-1">
                        {[50, 75, 100, 125].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              onPacerSettingsChange({ mode: 'target', targetWpm: preset })
                            }
                            className="flex-1 py-0.5 rounded bg-surface-container-high hover:bg-surface-container-highest text-[10px] font-mono text-on-surface cursor-pointer"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowPacerMenu(false);
                          inputRef.current?.focus();
                          onFocusChange(true);
                        }}
                        className="mt-1 w-full py-1.5 rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 text-xs font-bold font-mono cursor-pointer transition-colors"
                      >
                        Apply &amp; Race ({pacerSettings.targetWpm} WPM)
                      </button>
                    </div>
                  )}

                  <p className="text-[11px] text-on-surface-variant leading-snug">
                    Races a subtle amber caret across the passage once you type your first key.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Custom Passage Button */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            onClick={(e) => {
              e.stopPropagation();
              onOpenCustomPassage();
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
              difficulty === 'custom'
                ? 'bg-primary/15 border-primary/50 text-primary'
                : 'bg-surface-container-high border-outline-variant/35 text-on-surface hover:text-primary'
            }`}
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              edit_note
            </span>
            <span>Custom Text</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            onClick={(e) => {
              e.stopPropagation();
              onNewPrompt();
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-container-high text-on-surface hover:text-primary transition-colors text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              shuffle
            </span>
            <span>New Prompt</span>
          </motion.button>

          <AnimatePresence>
            {isTestActive && onFinishRun && (
              <motion.button
                key="finish-run-btn"
                type="button"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.16, ease: EASE_SMOOTH }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onFinishRun();
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-secondary text-on-secondary hover:opacity-90 transition-opacity text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  flag
                </span>
                <span>Finish Run</span>
              </motion.button>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            onClick={(e) => {
              e.stopPropagation();
              onRestart();
            }}
            title="Restart test (Tab + Enter)"
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-container-high text-on-surface-variant hover:text-primary transition-colors text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              replay
            </span>
            <span className="hidden sm:inline">Reset</span>
          </motion.button>
        </div>
      </div>

      {/* Inline Caps Lock Warning Banner */}
      <AnimatePresence>
        {isCapsLockOn && mode !== 'tester' && (
          <motion.div
            key="capslock-warning"
            role="alert"
            data-testid="capslock-warning"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_SMOOTH }}
            className="mb-2 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/45 text-amber-600 dark:text-amber-300 flex items-center gap-2 text-xs font-mono font-semibold"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              warning
            </span>
            <span>Caps Lock is ON — press Caps Lock to avoid unintended uppercase mismatches.</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Text Render Stream (Capped 3-Line Window with dynamic font size) */}
      <div
        ref={viewportRef}
        style={{
          height: `${typoSpec.viewportHeightPx}px`,
          lineHeight: `${typoSpec.lineHeightPx}px`
        }}
        className={`relative w-full overflow-hidden select-none font-mono tracking-wide ${typoSpec.textClass}`}
      >
        {/* Ghost Pacer Secondary Caret */}
        <AnimatePresence>
          {mode !== 'tester' && activePacerWpm !== null && ghostPos.visible && (
            <motion.div
              key="ghost-pacer-caret"
              data-testid="ghost-pacer-caret"
              aria-hidden="true"
              initial={{ opacity: 0, x: ghostPos.left, y: ghostPos.top }}
              animate={{
                opacity: isTestActive ? 0.9 : 0.45,
                x: ghostPos.left,
                y: ghostPos.top
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1, ease: 'linear' }}
              style={{ height: `${typoSpec.caretHeightPx}px` }}
              className="absolute top-0 left-0 w-[2.5px] bg-amber-400 rounded-full pointer-events-none z-15"
            >
              <span className="absolute -top-4 left-0 -translate-x-1/3 text-[9px] font-mono font-bold text-amber-500 dark:text-amber-300 whitespace-nowrap leading-none">
                {pacerSettings.mode === 'pb' ? `PB ${activePacerWpm}` : `${activePacerWpm}`}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Springy Framer Motion Caret (Line / Block / Underline) */}
        <AnimatePresence>
          {mode !== 'tester' && (
            <motion.div
              key={`typing-caret-${arenaPrefs.caretStyle}`}
              data-testid="typing-caret"
              data-caret-style={arenaPrefs.caretStyle}
              aria-hidden="true"
              initial={{ opacity: 0, x: caretPos.left, y: caretPos.top }}
              animate={{
                opacity: 1,
                x: caretPos.left,
                y:
                  arenaPrefs.caretStyle === 'underline'
                    ? caretPos.top + typoSpec.caretHeightPx - 3
                    : caretPos.top
              }}
              exit={{ opacity: 0 }}
              transition={SPRING_SNAPPY}
              style={
                arenaPrefs.caretStyle === 'block'
                  ? { width: `${caretPos.width}px`, height: `${typoSpec.caretHeightPx}px` }
                  : arenaPrefs.caretStyle === 'underline'
                    ? { width: `${caretPos.width}px`, height: '3px' }
                    : { width: '3px', height: `${typoSpec.caretHeightPx}px` }
              }
              className={`absolute top-0 left-0 pointer-events-none z-20 ${
                arenaPrefs.caretStyle === 'block'
                  ? 'bg-caret-glow/30 border border-caret-glow rounded-[3px]'
                  : 'bg-caret-glow rounded-full shadow-[0_0_12px_#22d3ee]'
              }`}
            />
          )}
        </AnimatePresence>

        {/* Rendered Interactive Words Stream */}
        <motion.div
          ref={wordsContainerRef}
          initial={{ y: 0, filter: 'blur(0px)' }}
          animate={{
            y: -scrollOffsetY,
            filter: mode === 'blind' ? 'blur(10px)' : 'blur(0px)'
          }}
          transition={{ duration: 0.22, ease: EASE_SMOOTH }}
          className="flex flex-wrap items-center gap-x-3 gap-y-0 relative z-10 select-none"
        >
          {words.map((wordStr, wIdx) => {
            const wordStates = charStates[wIdx] || [];
            const isLastWord = wIdx === words.length - 1;

            return (
              <span key={`${wIdx}-${wordStr}`} className="inline-flex items-center">
                {wordStr.split('').map((ch, cIdx) => {
                  const status = wordStates[cIdx] ?? 'untyped';
                  let colorClass = 'text-char-untyped';
                  if (status === 'correct') {
                    colorClass = 'text-on-surface';
                  } else if (status === 'error') {
                    colorClass =
                      'text-error-crimson underline decoration-wavy decoration-error-crimson';
                  }

                  return (
                    <span
                      key={cIdx}
                      className={`font-mono transition-colors duration-75 relative ${colorClass}`}
                    >
                      {ch}
                    </span>
                  );
                })}
                {!isLastWord && (
                  <span
                    className={`font-mono ${
                      (wordStates[wordStr.length] ?? 'untyped') === 'error'
                        ? 'bg-error-crimson/25 rounded-xs'
                        : 'text-char-untyped'
                    }`}
                  >
                    &nbsp;
                  </span>
                )}
              </span>
            );
          })}
        </motion.div>

        {/* Fog Blur Mask for subsequent lines */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-surface-container/60 to-transparent pointer-events-none z-20"
        />
      </div>

      {/* Blind mode subtle hint */}
      <AnimatePresence>
        {mode === 'blind' && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_SMOOTH }}
            className="mt-2 flex items-center justify-between text-xs font-mono text-on-surface-variant"
          >
            <span>Blind Typing active — characters stay masked until test completion</span>
            <span className="text-primary">Audio cues active</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden Master Input capturing focus smoothly */}
      <input
        ref={inputRef}
        type="text"
        aria-label="Typing input capture"
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
        className="sr-only"
      />
    </motion.section>
  );
};
