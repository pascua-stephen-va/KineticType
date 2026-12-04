import { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useRef, useState } from 'react';
import {
  formatFirebaseAuthError,
  getCurrentFirebaseUser,
  isFirebaseConfigured,
  signInWithEmail,
  signInWithGoogle,
  signOutFirebase,
  signUpWithEmail
} from '../services/firebase';
import {
  DailyStreakState,
  HistoryRecord,
  KineticTypeBackupBundle,
  PersistentKeyStat,
  UserProfile
} from '../types';
import { parseBackupBundle } from '../utils/backup';
import { EASE_SMOOTH, modalBackdropVariants, modalPanelVariants, SPRING_PILL } from '../utils/motion';
import { getActiveDailyStreakCount } from '../utils/streak';
import {
  AVATAR_COLOR_OPTIONS,
  createFreshLevelOneProfile,
  DEFAULT_GUEST_PROFILE,
  getInitials,
  getRankTitleForLevel,
  getXpForNextLevel,
  isCompeteEnabled,
  needsFirstTimeProfileSetup
} from '../utils/profile';

type ProfileTab = 'cloud' | 'edit' | 'backup';

interface ProfileModalProps {
  isOpen: boolean;
  profile: UserProfile;
  historyRecords: HistoryRecord[];
  keyStats: Record<string, PersistentKeyStat>;
  cloudSyncStatus: string | null;
  dailyStreak?: DailyStreakState;
  isFirstTimeSetup?: boolean;
  onSaveProfile: (nextProfile: UserProfile) => void;
  onAuthSuccess?: (user: User) => Promise<{ isFirstTime: boolean } | void> | void;
  onExportBackup: () => void;
  onImportBackup: (bundle: KineticTypeBackupBundle, strategy: 'merge' | 'replace') => void;
  onTriggerCloudSync: () => Promise<void>;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  profile,
  historyRecords,
  keyStats,
  cloudSyncStatus,
  dailyStreak,
  isFirstTimeSetup = false,
  onSaveProfile,
  onAuthSuccess,
  onExportBackup,
  onImportBackup,
  onTriggerCloudSync,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('cloud');
  const [showLinkCloudForm, setShowLinkCloudForm] = useState<boolean>(false);
  const [showFirstTimeBanner, setShowFirstTimeBanner] = useState<boolean>(false);

  // Local profile edit state
  const [name, setName] = useState<string>(profile.name);
  const [email, setEmail] = useState<string>(profile.email);
  const [avatarColor, setAvatarColor] = useState<string>(profile.avatarColor || 'cyan');
  const [competeOnLeaderboard, setCompeteOnLeaderboard] = useState<boolean>(
    isCompeteEnabled(profile)
  );
  const [startAtLevelOne, setStartAtLevelOne] = useState<boolean>(false);

  // Firebase Email/Password auth form state
  const [emailAuthMode, setEmailAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authName, setAuthName] = useState<string>('');
  const [authEmail, setAuthEmail] = useState<string>('');
  const [authPassword, setAuthPassword] = useState<string>('');
  const [authBusy, setAuthBusy] = useState<boolean>(false);

  // Backup import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wasOpenRef = useRef<boolean>(false);
  const [importStrategy, setImportStrategy] = useState<'merge' | 'replace'>('merge');
  const [statusFeedback, setStatusFeedback] = useState<{
    kind: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const liveFirebaseUser = isOpen ? getCurrentFirebaseUser() : null;
  const isEffectivelyLoggedIn = Boolean(
    profile.isLoggedIn || profile.uid || liveFirebaseUser
  );
  const isCloudAuthenticated = Boolean(profile.uid || liveFirebaseUser);
  const requiresFirstTimeDetails = Boolean(isFirstTimeSetup || needsFirstTimeProfileSetup(profile));
  const displayAccountName =
    (profile.isLoggedIn ? profile.name : '') ||
    liveFirebaseUser?.displayName ||
    liveFirebaseUser?.email?.split('@')[0] ||
    profile.name;
  const displayAccountEmail = profile.email || liveFirebaseUser?.email || '';
  const activeStreakCount = dailyStreak ? getActiveDailyStreakCount(dailyStreak) : 0;

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setActiveTab(requiresFirstTimeDetails ? 'edit' : 'cloud');
      setShowFirstTimeBanner(requiresFirstTimeDetails);
      setShowLinkCloudForm(false);
      setName(isEffectivelyLoggedIn ? displayAccountName : '');
      setEmail(displayAccountEmail);
      setAvatarColor(profile.avatarColor || 'cyan');
      setCompeteOnLeaderboard(isCompeteEnabled(profile));
      setStartAtLevelOne(false);
      setAuthPassword('');
      setStatusFeedback(null);
      if (liveFirebaseUser && (!profile.isLoggedIn || !profile.uid) && onAuthSuccess) {
        void onAuthSuccess(liveFirebaseUser);
      }
    }
    wasOpenRef.current = isOpen;
  }, [
    displayAccountEmail,
    displayAccountName,
    isEffectivelyLoggedIn,
    isOpen,
    liveFirebaseUser,
    onAuthSuccess,
    profile,
    requiresFirstTimeDetails
  ]);

  // If first-time setup activates while modal is already open (e.g. right after Sign-In finishes),
  // switch smoothly to Profile Details and pre-fill the user's info.
  useEffect(() => {
    if (isOpen && requiresFirstTimeDetails) {
      setActiveTab('edit');
      setShowFirstTimeBanner(true);
      setName((prev) => prev.trim() || (displayAccountName !== 'Guest' ? displayAccountName : ''));
      setEmail((prev) => prev.trim() || displayAccountEmail);
      setCompeteOnLeaderboard(isCompeteEnabled(profile));
    }
  }, [displayAccountEmail, displayAccountName, isOpen, profile, requiresFirstTimeDetails]);

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setStatusFeedback({
        kind: 'error',
        text: 'Please enter a display name with at least 2 characters.'
      });
      return;
    }

    if (startAtLevelOne) {
      const fresh = createFreshLevelOneProfile(trimmedName, email.trim(), avatarColor);
      onSaveProfile({
        ...fresh,
        uid: profile.uid,
        authProvider: profile.authProvider ?? 'local',
        photoURL: profile.photoURL,
        competeOnLeaderboard,
        profileCompleted: true
      });
      setShowFirstTimeBanner(false);
      onClose();
      return;
    }

    onSaveProfile({
      ...profile,
      isLoggedIn: true,
      name: trimmedName,
      email: email.trim(),
      avatarColor,
      competeOnLeaderboard,
      profileCompleted: true,
      useDefaultPhoto: false
    });
    setShowFirstTimeBanner(false);
    onClose();
  };

  const handleGoogleLogin = async () => {
    if (!isFirebaseConfigured) {
      setStatusFeedback({
        kind: 'info',
        text: 'Firebase env vars (VITE_FIREBASE_*) are not set yet. Follow FIREBASE_SETUP.md to enable live Google and Email login.'
      });
      return;
    }

    setAuthBusy(true);
    setStatusFeedback(null);
    try {
      const signedInUser = await signInWithGoogle();
      const outcome = await onAuthSuccess?.(signedInUser);
      if (outcome?.isFirstTime) {
        setName(signedInUser.displayName || signedInUser.email?.split('@')[0] || '');
        setEmail(signedInUser.email || '');
        setCompeteOnLeaderboard(true);
        setShowFirstTimeBanner(true);
        setActiveTab('edit');
        setStatusFeedback({
          kind: 'info',
          text: 'Signed in with Google! Confirm your profile details below to finish setup.'
        });
      } else {
        setStatusFeedback({
          kind: 'success',
          text: 'Signed in with Google. Auto-sync is active!'
        });
        setTimeout(() => onClose(), 650);
      }
    } catch (err) {
      setStatusFeedback({ kind: 'error', text: formatFirebaseAuthError(err) });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseConfigured) {
      setStatusFeedback({
        kind: 'info',
        text: 'Add your Firebase config to .env (or GitHub Actions Secrets) to enable Email & Password cloud accounts. You can still use Local Profile or JSON Backup right now.'
      });
      return;
    }
    if (!authEmail.trim() || authPassword.length < 6) {
      setStatusFeedback({
        kind: 'error',
        text: 'Enter a valid email and a password of at least 6 characters.'
      });
      return;
    }
    if (emailAuthMode === 'signup' && authName.trim().length < 2) {
      setStatusFeedback({
        kind: 'error',
        text: 'Enter a display name (at least 2 characters) for your new account.'
      });
      return;
    }

    setAuthBusy(true);
    setStatusFeedback(null);
    try {
      const signedInUser =
        emailAuthMode === 'signup'
          ? await signUpWithEmail(authName.trim(), authEmail.trim(), authPassword)
          : await signInWithEmail(authEmail.trim(), authPassword);
      const outcome = await onAuthSuccess?.(signedInUser);
      if (outcome?.isFirstTime || emailAuthMode === 'signup') {
        setName(
          authName.trim() || signedInUser.displayName || signedInUser.email?.split('@')[0] || ''
        );
        setEmail(signedInUser.email || authEmail.trim());
        setCompeteOnLeaderboard(true);
        setShowFirstTimeBanner(true);
        setActiveTab('edit');
        setStatusFeedback({
          kind: 'info',
          text: 'Account connected! Review your profile details below to complete setup.'
        });
      } else {
        setStatusFeedback({
          kind: 'success',
          text: 'Signed in! Auto-sync is active.'
        });
        setTimeout(() => onClose(), 650);
      }
    } catch (err) {
      setStatusFeedback({ kind: 'error', text: formatFirebaseAuthError(err) });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if ((profile.uid || liveFirebaseUser) && isFirebaseConfigured) {
      await signOutFirebase().catch(() => undefined);
    }
    onSaveProfile(DEFAULT_GUEST_PROFILE);
    onClose();
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseBackupBundle(text);
      if (!parsed.ok) {
        setStatusFeedback({ kind: 'error', text: parsed.error });
        return;
      }

      onImportBackup(parsed.bundle, importStrategy);
      const keyCount = Object.keys(parsed.bundle.keyStats).length;
      setStatusFeedback({
        kind: 'success',
        text: `Imported "${parsed.bundle.profile.name}" (Lvl ${parsed.bundle.profile.level} · ${parsed.bundle.historyRecords.length} runs · ${keyCount} key stats) via ${importStrategy}.`
      });
    } catch {
      setStatusFeedback({ kind: 'error', text: 'Could not read the selected backup file.' });
    }
  };

  const nextLevelXp = getXpForNextLevel(profile.level);
  const xpProgress = Math.min(1, profile.xp / nextLevelXp);
  const selectedColor =
    AVATAR_COLOR_OPTIONS.find((opt) => opt.id === avatarColor) ?? AVATAR_COLOR_OPTIONS[0];
  const trackedKeysCount = Object.keys(keyStats).length;
  const userRunCount = historyRecords.filter((r) => r.isUser).length;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="profile-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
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
            className="w-full max-w-xl bg-surface-container-low rounded-2xl shadow-2xl p-6 flex flex-col gap-5 border border-outline-variant/30 max-h-[92vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-xs uppercase tracking-widest text-primary font-semibold">
                  {isCloudAuthenticated
                    ? `Cloud Account · ${profile.authProvider ?? 'Firebase'}`
                    : isEffectivelyLoggedIn
                      ? 'Local Profile'
                      : 'Guest Session'}
                </span>
                <h2
                  id="profile-modal-title"
                  className="font-sans text-xl sm:text-2xl font-bold text-on-surface mt-0.5"
                >
                  Account, Cloud Sync &amp; Backup
                </h2>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                onClick={onClose}
                aria-label="Close account modal"
                className="w-9 h-9 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant flex items-center justify-center transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </motion.button>
            </div>

            {/* Active Profile Summary */}
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container border border-outline-variant/25">
              <div className="flex items-center gap-3 min-w-0">
                {isEffectivelyLoggedIn && (profile.photoURL || liveFirebaseUser?.photoURL) ? (
                  <img
                    src={profile.photoURL || liveFirebaseUser?.photoURL || ''}
                    alt={displayAccountName}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover shrink-0 border border-outline-variant/40"
                  />
                ) : isEffectivelyLoggedIn ? (
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center font-mono font-bold text-sm border shrink-0 ${selectedColor.bg} ${selectedColor.text} ${selectedColor.ring}`}
                  >
                    {getInitials(name || displayAccountName)}
                  </div>
                ) : (
                  <div className="w-11 h-11 rounded-full flex items-center justify-center bg-surface-container-high border border-outline-variant/40 text-primary shrink-0">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      person_outline
                    </span>
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-sans font-bold text-sm text-on-surface truncate">
                    {isEffectivelyLoggedIn ? displayAccountName : 'Guest Session (Sign In Optional)'}
                  </div>
                  <div className="font-mono text-xs text-secondary tabular-nums">
                    {isEffectivelyLoggedIn
                      ? `Lvl ${profile.level} ${getRankTitleForLevel(profile.level)} · ${profile.xp}/${nextLevelXp} XP`
                      : `Lvl ${profile.level} ${getRankTitleForLevel(profile.level)} · Saved locally in this browser`}
                  </div>
                  {dailyStreak && (activeStreakCount > 0 || dailyStreak.bestStreak > 0) && (
                    <div className="font-mono text-[11px] text-amber-500 dark:text-amber-300 mt-0.5 tabular-nums">
                      Daily Streak: {activeStreakCount}d active · Best {dailyStreak.bestStreak}d
                    </div>
                  )}
                </div>
              </div>
              <div className="w-28 shrink-0">
                <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: Math.max(0.05, xpProgress) }}
                    transition={{ duration: 0.35, ease: EASE_SMOOTH }}
                    style={{ originX: 0 }}
                    className="h-full w-full bg-secondary rounded-full"
                  />
                </div>
                <div className="text-[10px] font-mono text-on-surface-variant text-right mt-1 tabular-nums">
                  {isCompeteEnabled(profile) ? 'Leaderboard: Competing' : 'Private Profile'}
                </div>
              </div>
            </div>

            {/* Mode Tabs: Cloud Auth | Profile Details | Backup & Sync */}
            <div
              role="tablist"
              aria-label="Account sections"
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-container border border-outline-variant/30"
            >
              {(
                [
                  { id: 'cloud', label: 'Cloud Sign-In' },
                  { id: 'edit', label: 'Profile Details' },
                  { id: 'backup', label: 'JSON Backup' }
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <motion.button
                    key={tab.id}
                    type="button"
                    role="tab"
                    whileTap={{ scale: 0.97 }}
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setStatusFeedback(null);
                    }}
                    className={`relative py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'text-on-primary font-bold'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="profile-modal-tab"
                        transition={SPRING_PILL}
                        className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </motion.button>
                );
              })}
            </div>

            {/* Inline Status Feedback */}
            {statusFeedback && (
              <div
                role="status"
                className={`px-3 py-2 rounded-lg border text-xs font-mono ${
                  statusFeedback.kind === 'error'
                    ? 'bg-error-crimson/10 border-error-crimson/40 text-error-crimson'
                    : statusFeedback.kind === 'success'
                      ? 'bg-secondary/15 border-secondary/40 text-secondary'
                      : 'bg-primary/10 border-primary/35 text-primary'
                }`}
              >
                {statusFeedback.text}
              </div>
            )}

            {/* TAB 1: FIREBASE CLOUD AUTH */}
            {activeTab === 'cloud' && (
              <div className="flex flex-col gap-4">
                {!isFirebaseConfigured && (
                  <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs text-on-surface-variant leading-relaxed">
                    <div className="font-semibold text-on-surface mb-1">
                      Manual Firebase Setup Ready
                    </div>
                    Firebase Auth (Google and Email/Password) and Firestore cloud sync
                    activate automatically once you add your{' '}
                    <code className="font-mono text-primary">VITE_FIREBASE_*</code> keys in{' '}
                    <code className="font-mono text-on-surface">.env</code> or GitHub Actions
                    Secrets. See <code className="font-mono text-on-surface">FIREBASE_SETUP.md</code>{' '}
                    for the exact steps.
                  </div>
                )}

                {isEffectivelyLoggedIn && (
                  <div
                    data-testid="logged-in-status-card"
                    className="p-4 rounded-xl bg-secondary/10 border border-secondary/40 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className="material-symbols-outlined text-[20px] text-secondary shrink-0 mt-0.5"
                          aria-hidden="true"
                        >
                          check_circle
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-mono uppercase tracking-wider text-secondary font-bold">
                            {isCloudAuthenticated
                              ? `Logged In · Auto-Sync Always Active (${profile.authProvider ?? 'Firebase'})`
                              : 'Logged In · Local Profile Auto-Save Active'}
                          </div>
                          <div className="text-sm font-semibold text-on-surface mt-0.5 truncate">
                            {displayAccountName}
                          </div>
                          <div className="text-xs text-on-surface-variant mt-0.5 truncate">
                            {displayAccountEmail || 'Local browser session'}
                            {isCloudAuthenticated
                              ? ` · ${cloudSyncStatus || 'Auto-sync active'}`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isCloudAuthenticated && (
                          <button
                            type="button"
                            onClick={() => void onTriggerCloudSync()}
                            className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                          >
                            Sync Now
                          </button>
                        )}
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => void handleSignOut()}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-error-crimson/15 text-error-crimson border border-error-crimson/40 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            logout
                          </span>
                          <span>Log Out</span>
                        </motion.button>
                      </div>
                    </div>

                    {!isCloudAuthenticated && isFirebaseConfigured && (
                      <div className="pt-2 border-t border-outline-variant/25 flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                        <span>Want to sync progress across devices with Firebase Cloud?</span>
                        <button
                          type="button"
                          onClick={() => setShowLinkCloudForm((v) => !v)}
                          className="font-mono text-primary hover:underline cursor-pointer whitespace-nowrap"
                        >
                          {showLinkCloudForm ? 'Hide Cloud Sign-In' : 'Connect Cloud Account'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {(!isEffectivelyLoggedIn || (!isCloudAuthenticated && showLinkCloudForm)) && (
                  <>
                    {/* Social Provider: Google */}
                    <motion.button
                      type="button"
                      disabled={authBusy}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => void handleGoogleLogin()}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/40 text-on-surface text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <span className="font-mono font-bold text-primary">G</span>
                      <span>Continue with Google</span>
                    </motion.button>

                    <div className="flex items-center gap-3 text-[11px] font-mono text-on-surface-variant">
                      <span className="h-px flex-1 bg-outline-variant/30" />
                      <span>or Email &amp; Password</span>
                      <span className="h-px flex-1 bg-outline-variant/30" />
                    </div>

                    {/* Email & Password Auth Form */}
                    <form onSubmit={(e) => void handleEmailAuthSubmit(e)} className="flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-on-surface">
                          {emailAuthMode === 'signin'
                            ? 'Sign in with Email'
                            : 'Create Cloud Account'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setEmailAuthMode((m) => (m === 'signin' ? 'signup' : 'signin'))
                          }
                          className="text-xs font-mono text-primary hover:underline cursor-pointer"
                        >
                          {emailAuthMode === 'signin'
                            ? 'Need an account? Sign up'
                            : 'Have an account? Sign in'}
                        </button>
                      </div>

                      {emailAuthMode === 'signup' && (
                        <input
                          type="text"
                          aria-label="Display name"
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          placeholder="Display name (shown on Global Leaderboard)"
                          className="w-full rounded-lg bg-surface-container border border-outline-variant/40 px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                        />
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="email"
                          aria-label="Email address"
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full rounded-lg bg-surface-container border border-outline-variant/40 px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                        />
                        <input
                          type="password"
                          aria-label="Password"
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="Password (6+ chars)"
                          className="w-full rounded-lg bg-surface-container border border-outline-variant/40 px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                        />
                      </div>

                      <motion.button
                        type="submit"
                        disabled={authBusy}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.97 }}
                        className="self-end px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-md hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {authBusy
                          ? 'Connecting...'
                          : emailAuthMode === 'signin'
                            ? 'Sign In with Email'
                            : 'Create Account'}
                      </motion.button>
                    </form>
                  </>
                )}
              </div>
            )}

            {/* TAB 2: PROFILE DETAILS & LEADERBOARD OPT-IN */}
            {activeTab === 'edit' && (
              <form onSubmit={handleSaveDetails} className="flex flex-col gap-4">
                {showFirstTimeBanner && (
                  <div
                    data-testid="first-time-profile-banner"
                    className="p-3.5 rounded-xl bg-primary/10 border border-primary/40 flex items-start gap-2.5 text-xs"
                  >
                    <span
                      className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                      aria-hidden="true"
                    >
                      waving_hand
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-semibold text-on-surface">
                        Welcome! Complete Your Profile Details
                      </span>
                      <span className="text-on-surface-variant leading-relaxed">
                        Set your display name and badge accent for your account and the Global
                        Leaderboard. Cloud auto-sync is always active once you are signed in.
                      </span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="profile-display-name"
                      className="text-xs font-mono uppercase tracking-wider text-on-surface-variant"
                    >
                      Display Name
                    </label>
                    <input
                      id="profile-display-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full rounded-lg bg-surface-container border border-outline-variant/40 px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="profile-email"
                      className="text-xs font-mono uppercase tracking-wider text-on-surface-variant"
                    >
                      Email (Optional)
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg bg-surface-container border border-outline-variant/40 px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Avatar Color Swatches */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-mono uppercase tracking-wider text-on-surface-variant">
                    Badge Accent
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {AVATAR_COLOR_OPTIONS.map((opt) => {
                      const isSelected = avatarColor === opt.id;
                      return (
                        <motion.button
                          key={opt.id}
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => setAvatarColor(opt.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                            isSelected
                              ? `${opt.bg} ${opt.text} ${opt.ring} font-bold`
                              : 'bg-surface-container border-outline-variant/30 text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {opt.label}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Global Leaderboard Competition Opt-In */}
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-surface-container border border-outline-variant/30 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={competeOnLeaderboard}
                    onChange={(e) => setCompeteOnLeaderboard(e.target.checked)}
                    className="mt-0.5 rounded border-outline-variant/50 bg-surface-container text-primary focus:ring-primary"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-on-surface">
                      Compete on the Global Leaderboard (Per Difficulty)
                    </span>
                    <span className="text-[11px] text-on-surface-variant mt-0.5">
                      Publishes your best WPM &amp; accuracy for Easy, Medium, Hard, Extreme, and
                      Code Mode so you can compete with other registered typists.
                    </span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-on-surface-variant cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={startAtLevelOne}
                    onChange={(e) => setStartAtLevelOne(e.target.checked)}
                    className="rounded border-outline-variant/50 bg-surface-container text-primary focus:ring-primary"
                  />
                  <span>Reset progress and start fresh from Level 1 (0 XP)</span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/20">
                  {profile.isLoggedIn ? (
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold text-error-crimson hover:bg-error-crimson/10 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        logout
                      </span>
                      <span>Log Out</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-2">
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
                      {startAtLevelOne ? 'Save & Start Level 1' : 'Save Profile'}
                    </motion.button>
                  </div>
                </div>
              </form>
            )}

            {/* TAB 3: EXPORTABLE / SYNCABLE JSON BACKUP */}
            {activeTab === 'backup' && (
              <div className="flex flex-col gap-4">
                <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/25 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-on-surface">Export Profile Bundle</h3>
                      <p className="text-xs text-on-surface-variant mt-0.5 tabular-nums">
                        Includes Level {profile.level} ({profile.xp} XP), {userRunCount} saved runs,
                        and {trackedKeysCount} key heatmap metrics.
                      </p>
                    </div>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        onExportBackup();
                        setStatusFeedback({
                          kind: 'success',
                          text: 'Downloaded full KineticType JSON profile backup.'
                        });
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        download
                      </span>
                      <span>Export JSON</span>
                    </motion.button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/25 flex flex-col gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface">Import Profile Bundle</h3>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Transfer your Level, XP, typing history, and heatmap across browsers or GitHub
                      Pages sessions.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      role="group"
                      aria-label="Import merge strategy"
                      className="flex items-center bg-surface-container-high p-0.5 rounded-lg border border-outline-variant/35"
                    >
                      <button
                        type="button"
                        onClick={() => setImportStrategy('merge')}
                        className={`px-3 py-1 rounded-md text-xs font-mono font-semibold cursor-pointer ${
                          importStrategy === 'merge'
                            ? 'bg-primary text-on-primary font-bold'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        Merge (Keep Best)
                      </button>
                      <button
                        type="button"
                        onClick={() => setImportStrategy('replace')}
                        className={`px-3 py-1 rounded-md text-xs font-mono font-semibold cursor-pointer ${
                          importStrategy === 'replace'
                            ? 'bg-primary text-on-primary font-bold'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        Replace Local
                      </button>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => void handleImportFileChange(e)}
                      className="sr-only"
                      aria-label="Choose backup JSON file"
                    />

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/40 text-on-surface text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        upload_file
                      </span>
                      <span>Import JSON File</span>
                    </motion.button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
