import { AuthProviderKind, UserProfile } from '../types';

export const PROFILE_STORAGE_KEY = 'kinetictype_profile_v1';

export const AVATAR_COLOR_OPTIONS = [
  { id: 'cyan', label: 'Cyan', bg: 'bg-cyan-500/20', text: 'text-cyan-400', ring: 'border-cyan-400/50' },
  { id: 'emerald', label: 'Emerald', bg: 'bg-emerald-500/20', text: 'text-emerald-400', ring: 'border-emerald-400/50' },
  { id: 'amber', label: 'Amber', bg: 'bg-amber-500/20', text: 'text-amber-400', ring: 'border-amber-400/50' },
  { id: 'rose', label: 'Rose', bg: 'bg-rose-500/20', text: 'text-rose-400', ring: 'border-rose-400/50' },
  { id: 'indigo', label: 'Indigo', bg: 'bg-indigo-500/20', text: 'text-indigo-400', ring: 'border-indigo-400/50' }
] as const;

export const DEFAULT_GUEST_PROFILE: UserProfile = {
  isLoggedIn: false,
  name: 'Guest',
  email: '',
  level: 1,
  xp: 0,
  avatarColor: 'cyan',
  useDefaultPhoto: false,
  competeOnLeaderboard: true,
  createdAt: '2026-11-01T00:00:00.000Z'
};

export function isCompeteEnabled(profile: Pick<UserProfile, 'competeOnLeaderboard'>): boolean {
  return profile.competeOnLeaderboard !== false;
}

export function needsFirstTimeProfileSetup(profile: UserProfile): boolean {
  return Boolean((profile.isLoggedIn || profile.uid) && profile.profileCompleted === false);
}

export function getRankTitleForLevel(level: number): string {
  if (level <= 1) return 'Rookie';
  if (level <= 3) return 'Apprentice';
  if (level <= 6) return 'Tactician';
  if (level <= 9) return 'Velocity Striker';
  if (level <= 13) return 'Precision Ace';
  return 'Speedster';
}

export function getXpForNextLevel(level: number): number {
  return Math.max(100, level * 120);
}

export function calculateRunXp(wpm: number, accuracy: number, correctChars: number): number {
  if (correctChars <= 0) return 0;
  const speedBonus = Math.round(Math.max(0, wpm) * 0.8);
  const accuracyMultiplier = Math.max(0.5, Math.min(1.2, accuracy / 90));
  const volumeBonus = Math.round(correctChars * 0.25);
  return Math.max(15, Math.round((speedBonus + volumeBonus) * accuracyMultiplier));
}

export function awardProfileXp(profile: UserProfile, earnedXp: number): UserProfile {
  if (earnedXp <= 0) return profile;
  let level = Math.max(1, profile.level);
  let xp = Math.max(0, profile.xp) + earnedXp;

  while (xp >= getXpForNextLevel(level)) {
    xp -= getXpForNextLevel(level);
    level += 1;
  }

  return {
    ...profile,
    level,
    xp
  };
}

export function createFreshLevelOneProfile(
  name: string,
  email: string,
  avatarColor = 'cyan'
): UserProfile {
  return {
    isLoggedIn: true,
    name: name.trim(),
    email: email.trim(),
    level: 1,
    xp: 0,
    avatarColor,
    useDefaultPhoto: false,
    competeOnLeaderboard: true,
    createdAt: new Date().toISOString()
  };
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'KT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface AuthUserLike {
  uid: string;
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
}

/**
 * Immediately reconciles an authenticated Firebase user into the local UserProfile
 * so login state is recognized right away even if cloud Firestore sync is offline or delayed.
 */
export function applyAuthenticatedUserToProfile(
  authUser: AuthUserLike,
  currentProfile: UserProfile,
  provider: AuthProviderKind
): UserProfile {
  const isSameCloudUser = currentProfile.uid === authUser.uid;
  const fallbackName =
    authUser.displayName?.trim() ||
    authUser.email?.split('@')[0]?.trim() ||
    (currentProfile.name && currentProfile.name !== 'Guest' ? currentProfile.name : 'Typist');

  const resolvedName =
    isSameCloudUser && currentProfile.name && currentProfile.name !== 'Guest'
      ? currentProfile.name
      : fallbackName;

  return {
    ...currentProfile,
    isLoggedIn: true,
    uid: authUser.uid,
    authProvider: provider,
    name: resolvedName,
    email: authUser.email || currentProfile.email || '',
    photoURL: authUser.photoURL || currentProfile.photoURL,
    useDefaultPhoto: false,
    competeOnLeaderboard: isCompeteEnabled(currentProfile),
    profileCompleted: isSameCloudUser ? currentProfile.profileCompleted : undefined,
    level: Math.max(1, currentProfile.level || 1),
    xp: Math.max(0, currentProfile.xp || 0)
  };
}

export function loadStoredProfile(): UserProfile {
  if (typeof window === 'undefined') return DEFAULT_GUEST_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (parsed && typeof parsed.name === 'string' && parsed.name.trim().length > 0) {
        // Migrate legacy Alex Rivera placeholder guest sessions cleanly
        if (!parsed.isLoggedIn && !parsed.uid && parsed.name === 'Alex Rivera') {
          return DEFAULT_GUEST_PROFILE;
        }
        // Any profile with a cloud uid or explicit logged-in flag stays logged in
        const normalizedLoggedIn = Boolean(
          parsed.isLoggedIn || (typeof parsed.uid === 'string' && parsed.uid.trim().length > 0)
        );
        return {
          ...DEFAULT_GUEST_PROFILE,
          ...parsed,
          isLoggedIn: normalizedLoggedIn,
          useDefaultPhoto: false,
          competeOnLeaderboard: parsed.competeOnLeaderboard !== false,
          level: Math.max(1, Number(parsed.level) || 1),
          xp: Math.max(0, Number(parsed.xp) || 0)
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_GUEST_PROFILE;
}

export function saveStoredProfile(profile: UserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}
