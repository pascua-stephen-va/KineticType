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
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where
} from 'firebase/firestore';
import {
  AuthProviderKind,
  CompetitiveDifficulty,
  GlobalLeaderboardEntry,
  HistoryRecord,
  PersistentKeyStat,
  UserProfile
} from '../types';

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
        : {}
  };
}

export async function saveCloudUserData(uid: string, payload: CloudUserDocument): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  // Cap stored user history to latest 100 runs to stay well within Firestore 1MB doc limit
  const trimmedHistory = payload.historyRecords.filter((r) => r.isUser).slice(0, 100);
  await setDoc(
    doc(fb.db, 'users', uid),
    {
      uid,
      profile: {
        ...payload.profile,
        uid,
        isLoggedIn: true
      },
      historyRecords: trimmedHistory,
      keyStats: payload.keyStats,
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
  if (!fb || !profile.competeOnLeaderboard) return false;
  if (record.difficulty === 'custom') return false;

  const difficulty = record.difficulty as CompetitiveDifficulty;
  const docId = `${uid}_${difficulty}`;
  const ref = doc(fb.db, 'leaderboard', docId);
  const existing = await getDoc(ref);

  if (existing.exists()) {
    const prev = existing.data();
    const prevWpm = Number(prev.wpm) || 0;
    const prevAcc = Number(prev.accuracy) || 0;
    if (record.wpm < prevWpm || (record.wpm === prevWpm && record.accuracy <= prevAcc)) {
      return false;
    }
  }

  await setDoc(ref, {
    uid,
    name: profile.name.slice(0, 60),
    level: Math.max(1, Math.round(profile.level)),
    avatarColor: profile.avatarColor || 'cyan',
    difficulty,
    wpm: Math.max(0, Math.min(350, Math.round(record.wpm))),
    accuracy: Math.max(0, Math.min(100, Math.round(record.accuracy))),
    consistency: Math.max(0, Math.min(100, Number(record.consistency) || 0)),
    cpm: Math.max(0, Math.min(2000, Math.round(record.cpm))),
    durationSec: Math.max(10, Math.min(3600, Math.round(record.durationSec))),
    completedAt: record.completedAt,
    updatedAt: serverTimestamp()
  });

  return true;
}

export async function removeUserLeaderboardEntries(uid: string): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  const difficulties: CompetitiveDifficulty[] = ['easy', 'medium', 'hard', 'extreme', 'code'];
  await Promise.all(
    difficulties.map((diff) =>
      deleteDoc(doc(fb.db, 'leaderboard', `${uid}_${diff}`)).catch(() => undefined)
    )
  );
}

export async function fetchGlobalLeaderboardByDifficulty(
  difficulty: CompetitiveDifficulty,
  currentUid?: string
): Promise<GlobalLeaderboardEntry[]> {
  const fb = ensureFirebase();
  if (!fb) return [];

  const q = query(
    collection(fb.db, 'leaderboard'),
    where('difficulty', '==', difficulty),
    orderBy('wpm', 'desc'),
    orderBy('accuracy', 'desc'),
    limit(50)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map((snap) => {
    const d = snap.data();
    return {
      id: snap.id,
      uid: String(d.uid || snap.id),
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
      isCurrentUser: Boolean(currentUid && d.uid === currentUid),
      source: 'cloud'
    };
  });
}
