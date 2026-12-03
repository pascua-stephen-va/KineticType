import { AnimatePresence, motion } from 'motion/react';
import React, { useState } from 'react';
import { AppMode, Difficulty, SwitchProfile, TestFormat, UserProfile } from '../types';
import { SWITCH_PROFILE_LABELS } from '../utils/audio';
import { EASE_SMOOTH, SPRING_PILL } from '../utils/motion';
import { AVATAR_COLOR_OPTIONS, getInitials, getRankTitleForLevel } from '../utils/profile';

interface HeaderProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  testFormat: TestFormat;
  onTestFormatChange: (format: TestFormat) => void;
  wordCountTarget: number;
  onWordCountTargetChange: (count: number) => void;
  dailyStreakCount: number;
  isFocusDimmed?: boolean;
  switchProfile: SwitchProfile;
  onCycleSwitchProfile: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  durationSec: number;
  onDurationChange: (sec: number) => void;
  difficulty: Difficulty;
  onDifficultyChange: (diff: Difficulty) => void;
  testedCount: number;
  totalKeysCount: number;
  activeHeldCount: number;
  lastEventLatencyMs: number;
  onResetTester: () => void;
  profile: UserProfile;
  onOpenProfileModal: () => void;
  onSignOut: () => void;
}

const TEST_FORMAT_OPTIONS: { id: TestFormat; label: string; icon: string }[] = [
  { id: 'timed', label: 'Timed', icon: 'schedule' },
  { id: 'words', label: 'Words', icon: 'format_list_numbered' },
  { id: 'quote', label: 'Quote', icon: 'format_quote' },
  { id: 'daily', label: 'Daily', icon: 'calendar_today' }
];

export const Header: React.FC<HeaderProps> = ({
  mode,
  onModeChange,
  testFormat,
  onTestFormatChange,
  wordCountTarget,
  onWordCountTargetChange,
  dailyStreakCount,
  isFocusDimmed = false,
  switchProfile,
  onCycleSwitchProfile,
  theme,
  onToggleTheme,
  durationSec,
  onDurationChange,
  difficulty,
  onDifficultyChange,
  testedCount,
  totalKeysCount,
  activeHeldCount,
  lastEventLatencyMs,
  onResetTester,
  profile,
  onOpenProfileModal,
  onSignOut
}) => {
  const [logoError, setLogoError] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const testedPct = totalKeysCount > 0 ? Math.round((testedCount / totalKeysCount) * 100) : 0;
  const rankTitle = getRankTitleForLevel(profile.level);
  const colorStyle =
    AVATAR_COLOR_OPTIONS.find((opt) => opt.id === profile.avatarColor) ?? AVATAR_COLOR_OPTIONS[0];
  const isLoggedIn = Boolean(profile.isLoggedIn || profile.uid);

  const modeOptions: { id: AppMode; label: string; shortLabel: string; icon: string }[] = [
    { id: 'benchmark', label: 'Benchmark Test', shortLabel: 'Benchmark', icon: 'timer' },
    { id: 'tester', label: 'Keyboard Tester', shortLabel: 'Keyboard Tester', icon: 'keyboard' },
    { id: 'blind', label: 'Blind Typing', shortLabel: 'Blind', icon: 'visibility_off' }
  ];

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: isFocusDimmed ? 0.22 : 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE_SMOOTH }}
      className="sticky top-0 z-40 w-full bg-surface-container-lowest/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.12)] dark:shadow-[0_1px_8px_rgba(0,0,0,0.28)] border-b border-outline-variant/25 print:hidden hover:!opacity-100"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col justify-between py-1.5 gap-1.5">
        {/* Top Navigation Row */}
        <div className="h-11 flex items-center justify-between gap-4">
          {/* Brand Zone */}
          <motion.div
            whileHover={{ scale: 1.02 }}
            transition={{ duration: 0.16, ease: EASE_SMOOTH }}
            className="flex items-center gap-2.5 shrink-0"
          >
            {!logoError ? (
              <img
                src={`${import.meta.env.BASE_URL}logo.png`}
                alt="KineticType Logo"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-8 w-8 object-contain rounded-lg"
              />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-primary/15 border border-primary/40 flex items-center justify-center text-primary font-mono font-bold text-sm">
                KT
              </div>
            )}
            <span className="font-sans text-[20px] font-bold tracking-tight text-on-surface whitespace-nowrap">
              Kinetic<span className="text-primary">Type</span>
            </span>
          </motion.div>

          {/* Core Mode Switcher (Desktop) with shared layoutId pill */}
          <nav
            aria-label="Workspace modes"
            className="hidden lg:flex items-center bg-surface-container-lowest p-1 rounded-full border border-outline-variant/40"
          >
            {modeOptions.map((item) => {
              const isActive = mode === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onModeChange(item.id)}
                  className={`relative px-3.5 py-1 rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-on-primary font-bold'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="header-mode-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-full bg-primary shadow-[0_0_12px_rgba(76,215,246,0.35)]"
                    />
                  )}
                  <span className="relative z-10 material-symbols-outlined text-[15px]" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="relative z-10">{item.label}</span>
                </motion.button>
              );
            })}
          </nav>

          {/* Utility Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Mechanical Audio Switch Simulator */}
            <div className="flex items-center bg-surface-container-high rounded-full p-0.5 border border-outline-variant/30">
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                onClick={onCycleSwitchProfile}
                title="Cycle Mechanical Switch Acoustic Profile"
                className="px-2.5 py-1 rounded-full text-primary font-mono text-[11px] font-medium flex items-center gap-1.5 hover:bg-surface-container transition-colors whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  {switchProfile === 'muted' ? 'volume_off' : 'volume_up'}
                </span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={switchProfile}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                  >
                    {SWITCH_PROFILE_LABELS[switchProfile]}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
            </div>

            {/* Single Theme Toggle Button */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              onClick={onToggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              className="w-8 h-8 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-primary flex items-center justify-center transition-colors border border-outline-variant/30 cursor-pointer overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={theme}
                  initial={{ rotate: -45, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 45, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.16, ease: EASE_SMOOTH }}
                  className="material-symbols-outlined text-[16px]"
                  aria-hidden="true"
                >
                  {theme === 'dark' ? 'dark_mode' : 'light_mode'}
                </motion.span>
              </AnimatePresence>
            </motion.button>

            {/* Interactive Optional Sign In / User Profile + Log Out Controls */}
            {isLoggedIn ? (
              <div className="flex items-center gap-1.5">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={onOpenProfileModal}
                  title="Manage account, cloud sync, or backup"
                  aria-label={`Account: ${profile.name}, Level ${profile.level} ${rankTitle}. Click to manage account.`}
                  className="flex items-center gap-2 pl-1 bg-surface-container-low hover:bg-surface-container-high py-1 pr-2.5 sm:pr-3 rounded-full border border-outline-variant/35 hover:border-primary/50 transition-colors cursor-pointer"
                >
                  {profile.photoURL && !avatarError ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-mono font-bold border shrink-0 ${colorStyle.bg} ${colorStyle.text} ${colorStyle.ring}`}
                    >
                      {getInitials(profile.name)}
                    </div>
                  )}
                  <div className="hidden sm:flex flex-col text-left">
                    <span className="text-[11px] font-semibold text-on-surface leading-tight whitespace-nowrap max-w-[115px] truncate">
                      {profile.name}
                    </span>
                    <span className="font-mono text-[9px] leading-tight text-secondary whitespace-nowrap">
                      Lvl {profile.level} {rankTitle}
                    </span>
                  </div>
                  <span
                    className="material-symbols-outlined text-[14px] text-on-surface-variant shrink-0"
                    aria-hidden="true"
                  >
                    manage_accounts
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={onSignOut}
                  title="Log Out"
                  aria-label="Log Out"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-surface-container-low hover:bg-error-crimson/15 text-on-surface-variant hover:text-error-crimson border border-outline-variant/35 hover:border-error-crimson/45 transition-colors text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    logout
                  </span>
                  <span className="hidden xl:inline">Log Out</span>
                </motion.button>
              </div>
            ) : (
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={onOpenProfileModal}
                title="Optional sign in for cloud sync, global leaderboard, or JSON backup"
                aria-label="Sign In (optional)"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container-high text-on-surface hover:text-primary border border-outline-variant/35 hover:border-primary/50 transition-colors text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                  login
                </span>
                <span>Sign In</span>
              </motion.button>
            )}
          </div>
        </div>

        {/* Mobile / Tablet Mode Switcher */}
        <div className="flex lg:hidden items-center justify-center gap-1 bg-surface-container-low p-1 rounded-xl border border-outline-variant/30 overflow-x-auto no-scrollbar">
          {modeOptions.map((item) => {
            const isActive = mode === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => onModeChange(item.id)}
                className={`relative flex-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'text-on-primary font-bold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-mode-pill"
                    transition={SPRING_PILL}
                    className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                  />
                )}
                <span className="relative z-10 material-symbols-outlined text-[14px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="relative z-10">{item.shortLabel}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Mode-Aware Compact Context Bar */}
        <div
          data-testid="header-context-bar"
          className="min-h-9 py-1 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 bg-surface-container-low/80 px-3 rounded-xl backdrop-blur-md border border-outline-variant/25 overflow-x-auto no-scrollbar"
        >
          {mode === 'tester' ? (
            /* Hardware Tester Context Controls */
            <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 w-full">
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  data-testid="hardware-tested-counter"
                  className="flex items-center gap-1.5 bg-surface-container-high/80 px-2.5 py-1 rounded-md border border-outline-variant/30 text-xs font-mono tabular-nums whitespace-nowrap"
                >
                  <span className="text-on-surface-variant">Hardware Tested:</span>
                  <motion.span
                    key={testedCount}
                    initial={{ scale: 1.15 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.16 }}
                    className="font-bold text-secondary"
                  >
                    {testedCount} / {totalKeysCount}
                  </motion.span>
                  <span className="text-[10px] text-on-surface-variant">({testedPct}%)</span>
                </div>

                <div className="hidden sm:flex items-center gap-1.5 bg-surface-container-high/80 px-2.5 py-1 rounded-md border border-outline-variant/30 text-xs font-mono text-on-surface-variant tabular-nums whitespace-nowrap">
                  <span className="material-symbols-outlined text-[13px] text-primary" aria-hidden="true">
                    speed
                  </span>
                  <span>
                    Response:{' '}
                    <strong className="text-primary font-bold">
                      {lastEventLatencyMs > 0 ? `${lastEventLatencyMs}ms` : '1ms'}
                    </strong>
                  </span>
                  <span className="text-outline-variant">|</span>
                  <span className="text-secondary font-semibold">
                    {activeHeldCount > 0 ? `${activeHeldCount} Held (NKRO)` : 'NKRO Ready'}
                  </span>
                </div>
              </div>

              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.94 }}
                onClick={onResetTester}
                title="Clear all tested key states"
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-container-high hover:bg-surface-container-highest text-primary border border-outline-variant/30 transition-colors text-xs font-sans font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  refresh
                </span>
                <span>Reset Tester</span>
              </motion.button>
            </div>
          ) : (
            /* Benchmark & Blind Typing Context Controls */
            <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 w-full">
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* Test Format Segmented Control: Timed | Words | Quote | Daily */}
                <div
                  role="group"
                  aria-label="Test format"
                  className="flex items-center bg-surface-container-high p-0.5 rounded-lg border border-outline-variant/35"
                >
                  {TEST_FORMAT_OPTIONS.map((fmt) => {
                    const isActive = testFormat === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => onTestFormatChange(fmt.id)}
                        className={`relative px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'text-on-primary font-bold'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="test-format-pill"
                            transition={SPRING_PILL}
                            className="absolute inset-0 rounded-md bg-primary shadow-xs"
                          />
                        )}
                        <span
                          className="relative z-10 material-symbols-outlined text-[13px]"
                          aria-hidden="true"
                        >
                          {fmt.icon}
                        </span>
                        <span className="relative z-10">{fmt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Timed Length OR Word Count Selector */}
                {testFormat === 'timed' && (
                  <div className="relative inline-flex items-center">
                    <span
                      className="material-symbols-outlined pointer-events-none absolute left-2.5 text-[15px] text-primary"
                      aria-hidden="true"
                    >
                      schedule
                    </span>
                    <select
                      aria-label="Select Test Length"
                      value={durationSec}
                      onChange={(e) => onDurationChange(Number(e.target.value))}
                      className="bg-surface-container-high text-on-surface border border-outline-variant/40 rounded-lg pl-8 pr-7 py-1 text-xs font-mono cursor-pointer focus:outline-none focus:border-primary appearance-none transition-colors hover:border-primary/50"
                    >
                      <option value={30}>30s</option>
                      <option value={60}>1 min</option>
                      <option value={120}>2 mins</option>
                      <option value={180}>3 mins</option>
                      <option value={300}>5 mins</option>
                      <option value={600}>10 mins</option>
                    </select>
                    <span
                      className="material-symbols-outlined pointer-events-none absolute right-2 text-[14px] text-on-surface-variant"
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                  </div>
                )}

                {testFormat === 'words' && (
                  <div
                    role="group"
                    aria-label="Word count target"
                    className="flex items-center bg-surface-container-high p-0.5 rounded-lg border border-outline-variant/35"
                  >
                    {[25, 50, 100].map((count) => {
                      const active = wordCountTarget === count;
                      return (
                        <button
                          key={count}
                          type="button"
                          onClick={() => onWordCountTargetChange(count)}
                          className={`px-2 py-0.5 rounded-md text-xs font-mono font-semibold cursor-pointer tabular-nums whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-secondary text-on-secondary font-bold'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {count}w
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Difficulty Selector */}
                {testFormat !== 'daily' && (
                  <div className="relative inline-flex items-center">
                    <span
                      className="material-symbols-outlined pointer-events-none absolute left-2.5 text-[15px] text-primary"
                      aria-hidden="true"
                    >
                      tune
                    </span>
                    <select
                      aria-label="Select Test Difficulty"
                      value={difficulty}
                      onChange={(e) => onDifficultyChange(e.target.value as Difficulty)}
                      className="bg-surface-container-high text-on-surface border border-outline-variant/40 rounded-lg pl-8 pr-7 py-1 text-xs font-mono cursor-pointer focus:outline-none focus:border-primary appearance-none transition-colors hover:border-primary/50"
                    >
                      <option value="easy">Easy (Top 200)</option>
                      <option value="medium">Medium (Standard)</option>
                      <option value="hard">Hard (Advanced Prose)</option>
                      <option value="extreme">Extreme (Symbols &amp; Numbers)</option>
                      <option value="code">Code Mode (TS/PY/JSON/SH)</option>
                      <option value="custom">Custom Passage</option>
                    </select>
                    <span
                      className="material-symbols-outlined pointer-events-none absolute right-2 text-[14px] text-on-surface-variant"
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                  </div>
                )}

                {testFormat === 'daily' && (
                  <span className="font-mono text-xs text-amber-500 dark:text-amber-300 font-semibold whitespace-nowrap tabular-nums">
                    Today&apos;s Global Seed · {dailyStreakCount > 0 ? `${dailyStreakCount}d Streak` : 'Start Streak'}
                  </span>
                )}
              </div>

              <div className="hidden lg:flex items-center gap-3 font-mono text-xs text-on-surface-variant whitespace-nowrap shrink-0">
                {dailyStreakCount > 0 && testFormat !== 'daily' && (
                  <span className="text-amber-500 dark:text-amber-300 font-semibold tabular-nums">
                    Streak: {dailyStreakCount}d
                  </span>
                )}
                <div className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
                    restart_alt
                  </span>
                  <span>Restart:</span>
                  <kbd className="px-1.5 py-0.5 bg-surface-container-highest rounded text-on-surface font-bold text-[10px]">
                    Tab
                  </kbd>
                  <span>+</span>
                  <kbd className="px-1.5 py-0.5 bg-surface-container-highest rounded text-on-surface font-bold text-[10px]">
                    Enter
                  </kbd>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.header>
  );
};
