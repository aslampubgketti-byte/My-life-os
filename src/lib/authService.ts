import {
  GoogleAuthProvider,
  EmailAuthProvider,
  User,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  verifyBeforeUpdateEmail,
  updatePassword,
  updateProfile,
  reauthenticateWithPopup,
  reauthenticateWithCredential,
  linkWithPopup,
  linkWithCredential,
  signOut as firebaseSignOut,
  reload,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  ensureFirestoreNetworkEnabled,
  FIREBASE_CONSOLE_AUTH_URL,
  formatSyncError,
  handleFirestoreError,
  OperationType,
  redactSensitiveText,
} from './firebase';
import {
  Language,
  ThemeMode,
  UserPrivateAccountDoc,
  UserProfileDoc,
} from '../types';
import {
  validateDisplayName,
  validatePhotoUrl,
  validateUsername,
} from './accountLogic';
import {setActiveSyncSession} from './syncEngine';

export function formatAuthError(error: unknown, lang: Language = 'uz'): {
  code: string;
  message: string;
  actionHint?: string;
} {
  const uz = lang === 'uz';
  if (error instanceof Error && error.name === 'SyncLockBusyError') {
    return {
      code: 'sync-lock-busy',
      message: uz
        ? 'Boshqa oyna (tab) sinxronizatsiya yoki hisob amalini bajarmoqda. Birozdan soʻng qayta urinib koʻring.'
        : 'Another tab is currently running a sync or account operation. Please try again shortly.',
    };
  }
  const code = (error as {code?: string})?.code || 'auth/unknown';

  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        code,
        message: uz
          ? 'Email/Parol orqali kirish Firebase Console sozlamalarida hali yoqilmagan.'
          : 'Email/Password sign-in is not enabled yet in Firebase Console.',
        actionHint: uz
          ? `Firebase Console → Authentication → Sign-in method → Email/Password ni yoqing: ${FIREBASE_CONSOLE_AUTH_URL}`
          : `Enable it in Firebase Console → Authentication → Sign-in method → Email/Password: ${FIREBASE_CONSOLE_AUTH_URL}`,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: uz
          ? 'Email yoki parol notoʻgʻri.'
          : 'Incorrect email or password.',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: uz
          ? 'Bu email manzili bilan allaqachon hisob mavjud. Kirish boʻlimidan foydalaning.'
          : 'An account with this email already exists. Please sign in instead.',
      };
    case 'auth/weak-password':
      return {
        code,
        message: uz
          ? 'Parol juda zaif. Kamida 6 ta belgi (raqam va harflar bilan) kiriting.'
          : 'Password is too weak. Use at least 6 characters.',
      };
    case 'auth/invalid-email':
      return {
        code,
        message: uz
          ? 'Email manzili notoʻgʻri kiritilgan.'
          : 'Please enter a valid email address.',
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: uz
          ? 'Kirish oynasi yopildi. Qayta urinib koʻring.'
          : 'Sign-in popup was closed. Please try again.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: uz
          ? 'Brauzer qalqib chiquvchi oynani blokladi. Popup ruxsatini yoqib qayta urining.'
          : 'The browser blocked the sign-in popup. Allow popups and try again.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: uz
          ? 'Internet aloqasi yoʻq. Ilova oflayn rejimda ishlashda davom etmoqda.'
          : 'Network error. The app continues working offline.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: uz
          ? 'Juda koʻp urinishlar. Biroz kutib, qayta urinib koʻring.'
          : 'Too many attempts. Please wait a moment and try again.',
      };
    case 'auth/requires-recent-login':
    case 'auth/user-token-expired':
      return {
        code,
        message: uz
          ? 'Xavfsizlik uchun qayta kirib tasdiqlashingiz kerak.'
          : 'For security, please re-authenticate before completing this action.',
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message: uz
          ? 'Bu email boshqa kirish usuli bilan bogʻlangan. Avval oʻsha usul bilan kiring, soʻngra hisob sozlamalarida ulang.'
          : 'This email is already associated with another sign-in method. Sign in with the existing method first, then link providers in Account Settings.',
      };
    case 'auth/credential-already-in-use':
      return {
        code,
        message: uz
          ? 'Bu kirish usuli boshqa MY LIFE OS hisobiga ulangan. Maʼlumotlar aralashib ketmasligi uchun avtomatik birlashtirish amalga oshirilmadi.'
          : 'This credential is already linked to a different account. Automatic merging is blocked to protect your data.',
      };
    case 'auth/provider-already-linked':
      return {
        code,
        message: uz
          ? 'Ushbu kirish usuli hisobingizga allaqachon ulangan.'
          : 'This provider is already linked to your account.',
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: uz
          ? 'Bu domen Firebase Authorized Domains roʻyxatiga qoʻshilmagan.'
          : 'This domain is not listed under Firebase Authorized Domains.',
        actionHint: uz
          ? 'Firebase Console → Authentication → Settings → Authorized domains boʻlimiga domenni qoʻshing.'
          : 'Add this domain in Firebase Console → Authentication → Settings → Authorized domains.',
      };
    case 'auth/user-mismatch':
      return {
        code,
        message: uz
          ? 'Tanlangan hisob joriy sessiyadagi hisobga mos kelmadi.'
          : 'The selected account does not match the currently signed-in account.',
      };
    case 'account-delete-incomplete':
      return {
        code,
        message: uz
          ? 'Hisobni oʻchirish toʻliq yakunlanmadi. Maʼlumotlaringizning bir qismi saqlanib qolgan boʻlishi mumkin — internet aloqasini tekshirib, qayta urinib koʻring.'
          : 'Account deletion did not finish completely. Some data may remain — check your connection and try again.',
      };
    case 'permission-denied':
    case 'firestore/permission-denied':
    case 'resource-exhausted':
    case 'firestore/resource-exhausted':
    case 'unavailable':
    case 'firestore/unavailable':
    case 'deadline-exceeded':
    case 'firestore/deadline-exceeded':
    case 'unauthenticated':
    case 'firestore/unauthenticated': {
      const syncFormatted = formatSyncError(error, lang);
      return {
        code: syncFormatted.code,
        message: syncFormatted.message,
      };
    }
    default: {
      const rawMessage =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
          ? error
          : '';
      // Log strictly redacted internal diagnostics — never expose raw secrets, emails, UIDs, or provider internals
      console.error('Auth Error:', {
        code: redactSensitiveText(code) || 'auth/unknown',
        errorName: error instanceof Error ? error.name : typeof error,
        message: redactSensitiveText(rawMessage),
      });
      return {
        code: code.startsWith('auth/') || /^[a-z0-9/_-]+$/i.test(code) ? code : 'auth/unknown',
        message: uz
          ? 'Kutilmagan autentifikatsiya xatosi yuz berdi. Qayta urinib koʻring.'
          : 'An unexpected authentication error occurred. Please try again.',
      };
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({prompt: 'select_account'});
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const safeName = displayName.trim().slice(0, 80);
  if (safeName) {
    await updateProfile(cred.user, {displayName: safeName});
  }
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function refreshAuthUser(user: User): Promise<User> {
  await reload(user);
  // Refresh ID token so email_verified claim updates immediately in Firestore Rules
  await user.getIdToken(true);
  return auth.currentUser || user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function updateUserEmail(user: User, newEmail: string): Promise<void> {
  await verifyBeforeUpdateEmail(user, newEmail.trim());
}

export async function updateUserPassword(user: User, newPassword: string): Promise<void> {
  await updatePassword(user, newPassword);
}

export async function reauthenticateUserWithGoogle(user: User): Promise<void> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({prompt: 'select_account'});
  await reauthenticateWithPopup(user, provider);
}

export async function reauthenticateUserWithPassword(
  user: User,
  currentPassword: string,
): Promise<void> {
  if (!user.email) throw new Error('Account has no email address');
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
}

export async function linkGoogleProvider(user: User): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({prompt: 'select_account'});
  const result = await linkWithPopup(user, provider);
  await syncPrivateAccountDoc(result.user);
  return result.user;
}

export async function linkEmailPasswordProvider(
  user: User,
  email: string,
  password: string,
): Promise<User> {
  const credential = EmailAuthProvider.credential(email.trim(), password);
  const result = await linkWithCredential(user, credential);
  await syncPrivateAccountDoc(result.user);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  // Immediately invalidate any in-flight sync session before Firebase Auth transitions
  setActiveSyncSession(null);
  await firebaseSignOut(auth);
}

export function getProviderIds(user: User): string[] {
  return Array.from(new Set(user.providerData.map((p) => p.providerId).filter(Boolean)));
}

export async function checkUsernameAvailability(
  rawUsername: string,
  currentUid?: string,
  lang: Language = 'uz',
): Promise<{available: boolean; normalized: string; error?: string}> {
  const validation = validateUsername(rawUsername, lang);
  if (!validation.valid) {
    return {available: false, normalized: validation.normalized, error: validation.error};
  }
  const path = `usernames/${validation.normalized}`;
  try {
    await ensureFirestoreNetworkEnabled();
    const snap = await getDoc(doc(db, 'usernames', validation.normalized));
    if (!snap.exists()) {
      return {available: true, normalized: validation.normalized};
    }
    const ownerUid = snap.data()?.uid as string | undefined;
    if (currentUid && ownerUid === currentUid) {
      return {available: true, normalized: validation.normalized};
    }
    return {
      available: false,
      normalized: validation.normalized,
      error:
        lang === 'uz'
          ? 'Bu foydalanuvchi nomi band. Boshqasini tanlang.'
          : 'This username is already taken. Please choose another.',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfileDoc | null> {
  const path = `users/${uid}/profile/main`;
  try {
    await ensureFirestoreNetworkEnabled();
    const snap = await getDoc(doc(db, 'users', uid, 'profile', 'main'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || uid),
      displayName: String(d.displayName || ''),
      username: typeof d.username === 'string' ? d.username : undefined,
      photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
      preferredLanguage: d.preferredLanguage === 'en' ? 'en' : 'uz',
      themePreference:
        d.themePreference === 'dark' || d.themePreference === 'system'
          ? d.themePreference
          : 'light',
      timeZone: String(d.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'),
      onboardingCompleted: Boolean(d.onboardingCompleted),
      createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : undefined,
      updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPrivateAccount(uid: string): Promise<UserPrivateAccountDoc | null> {
  const path = `users/${uid}/private/account`;
  try {
    await ensureFirestoreNetworkEnabled();
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'account'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || uid),
      email: String(d.email || ''),
      emailVerified: Boolean(d.emailVerified),
      providerIds: Array.isArray(d.providerIds) ? d.providerIds.map(String) : [],
      createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : undefined,
      updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncPrivateAccountDoc(user: User): Promise<UserPrivateAccountDoc> {
  const ref = doc(db, 'users', user.uid, 'private', 'account');
  const path = `users/${user.uid}/private/account`;
  try {
    await ensureFirestoreNetworkEnabled();
    const existing = await getDoc(ref);
    const email = (user.email || '').slice(0, 254);
    const emailVerified = Boolean(user.emailVerified);
    const providerIds = getProviderIds(user).slice(0, 10);
    const nowIso = new Date().toISOString();
    let createdAt: string | undefined = nowIso;
    if (!existing.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email,
        emailVerified,
        providerIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existing.data();
      createdAt = existingData.createdAt?.toDate
        ? existingData.createdAt.toDate().toISOString()
        : undefined;
      await updateDoc(ref, {
        email,
        emailVerified,
        providerIds,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      uid: user.uid,
      email,
      emailVerified,
      providerIds,
      createdAt,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureUserProfile(
  user: User,
  defaults: {preferredLanguage: Language; themePreference: ThemeMode},
  options?: {skipPrivateSync?: boolean},
): Promise<UserProfileDoc> {
  if (!options?.skipPrivateSync) {
    await syncPrivateAccountDoc(user);
  }
  const existing = await fetchUserProfile(user.uid);
  if (existing) return existing;

  const fallbackName =
    user.displayName?.trim().slice(0, 80) ||
    user.email?.split('@')[0]?.slice(0, 80) ||
    'MY LIFE OS User';
  const safePhoto = user.photoURL && /^https?:\/\//i.test(user.photoURL)
    ? user.photoURL.slice(0, 500)
    : '';
  const timeZone =
    Intl.DateTimeFormat().resolvedOptions().timeZone?.slice(0, 64) || 'Asia/Tashkent';

  const ref = doc(db, 'users', user.uid, 'profile', 'main');
  const path = `users/${user.uid}/profile/main`;
  try {
    const docData: Record<string, unknown> = {
      uid: user.uid,
      displayName: fallbackName,
      preferredLanguage: defaults.preferredLanguage,
      themePreference: defaults.themePreference,
      timeZone,
      onboardingCompleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (safePhoto) docData.photoUrl = safePhoto;
    await setDoc(ref, docData);
    return {
      uid: user.uid,
      displayName: fallbackName,
      photoUrl: safePhoto || undefined,
      preferredLanguage: defaults.preferredLanguage,
      themePreference: defaults.themePreference,
      timeZone,
      onboardingCompleted: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveUserProfileWithUsername(
  user: User,
  input: {
    displayName: string;
    username?: string;
    photoUrl?: string;
    preferredLanguage: Language;
    themePreference: ThemeMode;
    timeZone: string;
    onboardingCompleted: boolean;
  },
  previousUsername?: string,
): Promise<UserProfileDoc> {
  const lang = input.preferredLanguage;
  const nameCheck = validateDisplayName(input.displayName, lang);
  if (!nameCheck.valid) throw new Error(nameCheck.error);

  const photoCheck = validatePhotoUrl(input.photoUrl || '', lang);
  if (!photoCheck.valid) throw new Error(photoCheck.error);

  let nextUsername: string | undefined;
  if (input.username && input.username.trim().length > 0) {
    const check = validateUsername(input.username, lang);
    if (!check.valid) throw new Error(check.error);
    const availability = await checkUsernameAvailability(check.normalized, user.uid, lang);
    if (!availability.available) throw new Error(availability.error);
    nextUsername = check.normalized;
  }

  await ensureFirestoreNetworkEnabled();
  const profileRef = doc(db, 'users', user.uid, 'profile', 'main');
  const existingProfileSnap = await getDoc(profileRef);
  const safeTz = (input.timeZone || 'Asia/Tashkent').trim().slice(0, 64);

  try {
    const batch = writeBatch(db);

    if (nextUsername && nextUsername !== previousUsername) {
      batch.set(doc(db, 'usernames', nextUsername), {
        uid: user.uid,
        username: nextUsername,
        createdAt: serverTimestamp(),
      });
      if (previousUsername && /^[a-z0-9_]{3,30}$/.test(previousUsername)) {
        batch.delete(doc(db, 'usernames', previousUsername));
      }
    }

    if (!existingProfileSnap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName: nameCheck.cleaned,
        preferredLanguage: input.preferredLanguage,
        themePreference: input.themePreference,
        timeZone: safeTz,
        onboardingCompleted: input.onboardingCompleted,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (nextUsername) payload.username = nextUsername;
      if (photoCheck.cleaned) payload.photoUrl = photoCheck.cleaned;
      batch.set(profileRef, payload);
    } else {
      const payload: Record<string, unknown> = {
        displayName: nameCheck.cleaned,
        preferredLanguage: input.preferredLanguage,
        themePreference: input.themePreference,
        timeZone: safeTz,
        onboardingCompleted: input.onboardingCompleted,
        updatedAt: serverTimestamp(),
      };
      if (nextUsername) payload.username = nextUsername;
      if (photoCheck.cleaned || input.photoUrl === '') payload.photoUrl = photoCheck.cleaned;
      batch.update(profileRef, payload);
    }

    await batch.commit();

    // Best-effort sync to Firebase Auth display name / photoURL
    try {
      await updateProfile(user, {
        displayName: nameCheck.cleaned,
        photoURL: photoCheck.cleaned || user.photoURL || null,
      });
    } catch {
      // Non-fatal: Firestore profile is authoritative
    }

    return {
      uid: user.uid,
      displayName: nameCheck.cleaned,
      username: nextUsername || previousUsername,
      photoUrl: photoCheck.cleaned || undefined,
      preferredLanguage: input.preferredLanguage,
      themePreference: input.themePreference,
      timeZone: safeTz,
      onboardingCompleted: input.onboardingCompleted,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/profile/main`);
  }
}
