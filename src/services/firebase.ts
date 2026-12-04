import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where
} from 'firebase/firestore';
import {
  AuthProviderKind,
  CompetitiveDifficulty,
  DailyStreakState,
  GlobalLeaderboardEntry,
  HistoryRecord,
  PersistentKeyStat,
  UserProfile
} from '../types';
import {
  COMPETITIVE_DIFFICULTY_IDS,
  selectBestRunsByDifficulty,
  sortLeaderboardEntries
} from '../utils/leaderboard';
import { isCompeteEnabled } from '../utils/profile';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
  appId: env.VITE_FIREBASE_APP_ID?.trim() || ''
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let persistenceConfigured = false;

function ensureFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!isFirebaseConfigured) return null;
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
  }
  if (authInstance && !persistenceConfigured) {
    persistenceConfigured = true;
    void setPersistence(authInstance, browserLocalPersistence).catch(() => undefined);
  }
  return { app: appInstance, auth: authInstance!, db: dbInstance! };
}

export function getCurrentFirebaseUser(): User | null {
  const fb = ensureFirebase();
  return fb?.auth.currentUser ?? null;
}

export function resolveProviderKind(user: User): AuthProviderKind {
  const pid = user.providerData[0]?.providerId ?? '';
  if (pid.includes('google')) return 'google';
  return 'email';
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups and retry.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled yet in your Firebase Console (Authentication -> Sign-in method).';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Console (Authentication -> Settings -> Authorized domains).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in provider.';
    default:
      return error instanceof Error ? error.message : 'Unable to complete Firebase authentication.';
  }
}

export async function signInWithGoogle(): Promise<User> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* env vars first.');
  await setPersistence(fb.auth, browserLocalPersistence).catch(() => undefined);
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(fb.auth, provider);
  return result.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* env vars first.');
  await setPersistence(fb.auth, browserLocalPersistence).catch(() => undefined);
  const result = await signInWithEmailAndPassword(fb.auth, email.trim(), password);
  return result.user;
}

export async function signUpWithEmail(
  displayName: string,
  email: string,
  password: string
): Promise<User> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* env vars first.');
  await setPersistence(fb.auth, browserLocalPersistence).catch(() => undefined);
  const result = await createUserWithEmailAndPassword(fb.auth, email.trim(), password);
  if (displayName.trim()) {
    await updateProfile(result.user, { displayName: displayName.trim() });
  }
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  await signOut(fb.auth);
}

export function subscribeFirebaseAuth(callback: (user: User | null) => void): () => void {
  const fb = ensureFirebase();
  if (!fb) return () => {};
  return onAuthStateChanged(fb.auth, callback);
}

export interface CloudUserDocument {
  profile: UserProfile;
  historyRecords: HistoryRecord[];
  keyStats: Record<string, PersistentKeyStat>;
  dailyStreak?: DailyStreakState;
}

function sanitizeDisplayName(name: string | undefined): string {
  const trimmed = (name || '').trim();
  if (trimmed.length >= 2) return trimmed.slice(0, 60);
  return 'Typist';
}

export async function loadCloudUserData(uid: string): Promise<CloudUserDocument | null> {
  const fb = ensureFirebase();
  if (!fb) return null;
  const snap = await getDoc(doc(fb.db, 'users', uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    profile: data.profile as UserProfile,
    historyRecords: Array.isArray(data.historyRecords) ? (data.historyRecords as HistoryRecord[]) : [],
    keyStats:
      data.keyStats && typeof data.keyStats === 'object'
        ? (data.keyStats as Record<string, PersistentKeyStat>)
        : {},
    dailyStreak:
      data.dailyStreak && typeof data.dailyStreak === 'object'
        ? (data.dailyStreak as DailyStreakState)
        : undefined
  };
}

export async function saveCloudUserData(uid: string, payload: CloudUserDocument): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  // Cap stored user history to latest 100 runs to stay well within Firestore 1MB doc limit
  const trimmedHistory = payload.historyRecords.filter((r) => r.isUser).slice(0, 100);
  const safeName = sanitizeDisplayName(payload.profile.name);
  await setDoc(
    doc(fb.db, 'users', uid),
    {
      uid,
      profile: {
        ...payload.profile,
        uid,
        name: safeName,
        isLoggedIn: true,
        competeOnLeaderboard: isCompeteEnabled(payload.profile)
      },
      historyRecords: trimmedHistory,
      keyStats: payload.keyStats,
      ...(payload.dailyStreak ? { dailyStreak: payload.dailyStreak } : {}),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function submitGlobalLeaderboardEntry(
  uid: string,
  profile: UserProfile,
  record: HistoryRecord
): Promise<boolean> {
  const fb = ensureFirebase();
  if (!fb || !isCompeteEnabled(profile)) return false;
  if (!COMPETITIVE_DIFFICULTY_IDS.includes(record.difficulty as CompetitiveDifficulty)) {
    return false;
  }

  const difficulty = record.difficulty as CompetitiveDifficulty;
  const docId = `${uid}_${difficulty}`;
  const ref = doc(fb.db, 'leaderboard', docId);
  const existing = await getDoc(ref);

  const safeName = sanitizeDisplayName(profile.name);
  const safeLevel = Math.max(1, Math.min(999, Math.round(profile.level || 1)));
  const safeAvatarColor = profile.avatarColor || 'cyan';
  const nextWpm = Math.max(0, Math.min(350, Math.round(record.wpm)));
  const nextAcc = Math.max(0, Math.min(100, Math.round(record.accuracy)));

  if (existing.exists()) {
    const prev = existing.data();
    const prevWpm = Number(prev.wpm) || 0;
    const prevAcc = Number(prev.accuracy) || 0;
    const isNewBest = nextWpm > prevWpm || (nextWpm === prevWpm && nextAcc > prevAcc);

    if (!isNewBest) {
      // Keep the best score intact, while refreshing display name / level / avatarColor if updated
      const metadataChanged =
        prev.name !== safeName ||
        Number(prev.level) !== safeLevel ||
        prev.avatarColor !== safeAvatarColor;

      if (metadataChanged) {
        await setDoc(ref, {
          uid,
          name: safeName,
          level: safeLevel,
          avatarColor: safeAvatarColor,
          difficulty,
          wpm: Math.max(0, Math.min(350, Math.round(prevWpm))),
          accuracy: Math.max(0, Math.min(100, Math.round(prevAcc))),
          consistency: Math.max(0, Math.min(100, Number(prev.consistency) || 0)),
          cpm: Math.max(0, Math.min(2000, Math.round(Number(prev.cpm) || 0))),
          durationSec: Math.max(10, Math.min(3600, Math.round(Number(prev.durationSec) || 60))),
          completedAt: String(prev.completedAt || record.completedAt),
          updatedAt: serverTimestamp()
        });
        return true;
      }
      return false;
    }
  }

  await setDoc(ref, {
    uid,
    name: safeName,
    level: safeLevel,
    avatarColor: safeAvatarColor,
    difficulty,
    wpm: nextWpm,
    accuracy: nextAcc,
    consistency: Math.max(0, Math.min(100, Number(record.consistency) || 0)),
    cpm: Math.max(0, Math.min(2000, Math.round(record.cpm))),
    durationSec: Math.max(10, Math.min(3600, Math.round(record.durationSec || 60))),
    completedAt: record.completedAt,
    updatedAt: serverTimestamp()
  });

  return true;
}

/**
 * Publishes or refreshes the user's personal best across every competitive difficulty
 * (Easy, Medium, Hard, Extreme, Code Mode) so all opted-in users appear on the Global Leaderboard.
 */
export async function syncAllBestLeaderboardEntries(
  uid: string,
  profile: UserProfile,
  historyRecords: HistoryRecord[]
): Promise<number> {
  const fb = ensureFirebase();
  if (!fb) return 0;
  if (!isCompeteEnabled(profile)) {
    await removeUserLeaderboardEntries(uid);
    return 0;
  }

  const bestByDiff = selectBestRunsByDifficulty(historyRecords);
  const safeName = sanitizeDisplayName(profile.name);
  const safeLevel = Math.max(1, Math.min(999, Math.round(profile.level || 1)));
  const safeAvatarColor = profile.avatarColor || 'cyan';

  let updatedCount = 0;

  await Promise.all(
    COMPETITIVE_DIFFICULTY_IDS.map(async (diff) => {
      const record = bestByDiff.get(diff);
      if (record) {
        const didUpdate = await submitGlobalLeaderboardEntry(uid, profile, record).catch(() => false);
        if (didUpdate) updatedCount += 1;
        return;
      }

      // If no local record for this difficulty, still refresh profile name/level on any existing cloud entry
      try {
        const ref = doc(fb.db, 'leaderboard', `${uid}_${diff}`);
        const existing = await getDoc(ref);
        if (!existing.exists()) return;
        const prev = existing.data();
        if (
          prev.name !== safeName ||
          Number(prev.level) !== safeLevel ||
          prev.avatarColor !== safeAvatarColor
        ) {
          await setDoc(ref, {
            uid,
            name: safeName,
            level: safeLevel,
            avatarColor: safeAvatarColor,
            difficulty: diff,
            wpm: Math.max(0, Math.min(350, Math.round(Number(prev.wpm) || 0))),
            accuracy: Math.max(0, Math.min(100, Math.round(Number(prev.accuracy) || 0))),
            consistency: Math.max(0, Math.min(100, Number(prev.consistency) || 0)),
            cpm: Math.max(0, Math.min(2000, Math.round(Number(prev.cpm) || 0))),
            durationSec: Math.max(10, Math.min(3600, Math.round(Number(prev.durationSec) || 60))),
            completedAt: String(prev.completedAt || new Date().toISOString()),
            updatedAt: serverTimestamp()
          });
          updatedCount += 1;
        }
      } catch {
        // ignore per-difficulty refresh errors
      }
    })
  );

  return updatedCount;
}

export async function removeUserLeaderboardEntries(uid: string): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  await Promise.all(
    COMPETITIVE_DIFFICULTY_IDS.map((diff) =>
      deleteDoc(doc(fb.db, 'leaderboard', `${uid}_${diff}`)).catch(() => undefined)
    )
  );
}

function mapLeaderboardSnapshotDocs(
  docs: { id: string; data: () => Record<string, unknown> }[],
  difficulty: CompetitiveDifficulty,
  currentUid?: string
): GlobalLeaderboardEntry[] {
  const byUid = new Map<string, GlobalLeaderboardEntry>();
  for (const snap of docs) {
    const d = snap.data();
    const rawDiff = String(d.difficulty || '');
    const normalizedDiff =
      rawDiff === 'symbols' || rawDiff === 'numbers' ? 'extreme' : rawDiff;
    if (normalizedDiff !== difficulty) continue;

    const uid = String(d.uid || snap.id);
    const candidate: GlobalLeaderboardEntry = {
      id: snap.id,
      uid,
      name: String(d.name || 'Typist'),
      level: Math.max(1, Number(d.level) || 1),
      avatarColor: String(d.avatarColor || 'cyan'),
      difficulty,
      wpm: Number(d.wpm) || 0,
      accuracy: Number(d.accuracy) || 0,
      consistency: Number(d.consistency) || 0,
      cpm: Number(d.cpm) || 0,
      durationSec: Number(d.durationSec) || 60,
      completedAt: String(d.completedAt || new Date().toISOString()),
      isCurrentUser: Boolean(currentUid && uid === currentUid),
      source: 'cloud'
    };

    const existing = byUid.get(uid);
    if (
      !existing ||
      candidate.wpm > existing.wpm ||
      (candidate.wpm === existing.wpm && candidate.accuracy > existing.accuracy)
    ) {
      byUid.set(uid, candidate);
    }
  }
  return sortLeaderboardEntries(Array.from(byUid.values())).slice(0, 50);
}

function buildLeaderboardQuery(db: Firestore, difficulty: CompetitiveDifficulty) {
  if (difficulty === 'extreme') {
    return query(
      collection(db, 'leaderboard'),
      where('difficulty', 'in', ['extreme', 'symbols', 'numbers'])
    );
  }
  return query(collection(db, 'leaderboard'), where('difficulty', '==', difficulty));
}

/**
 * Queries the Global Leaderboard using a single-field filter and sorts client-side,
 * so it NEVER fails with a missing Firestore composite index error and displays all published users.
 */
export async function fetchGlobalLeaderboardByDifficulty(
  difficulty: CompetitiveDifficulty,
  currentUid?: string
): Promise<GlobalLeaderboardEntry[]> {
  const fb = ensureFirebase();
  if (!fb) return [];

  const q = buildLeaderboardQuery(fb.db, difficulty);
  const snapshot = await getDocs(q);
  return mapLeaderboardSnapshotDocs(snapshot.docs, difficulty, currentUid);
}

export function subscribeGlobalLeaderboardByDifficulty(
  difficulty: CompetitiveDifficulty,
  currentUid: string | undefined,
  onEntries: (entries: GlobalLeaderboardEntry[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const fb = ensureFirebase();
  if (!fb) return () => {};

  const q = buildLeaderboardQuery(fb.db, difficulty);
  return onSnapshot(
    q,
    (snapshot) => {
      onEntries(mapLeaderboardSnapshotDocs(snapshot.docs, difficulty, currentUid));
    },
    (error) => {
      onError?.(error);
    }
  );
}
