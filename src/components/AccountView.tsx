import React, {useEffect, useMemo, useState} from 'react';
import {User} from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  KeyRound,
  Link2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import {
  AppDataState,
  Language,
  MigrationMode,
  MigrationProgress,
  SyncConflict,
  SyncMetaDoc,
  SyncModuleToggles,
  SyncStatus,
  ThemeMode,
  UserPrivateAccountDoc,
  UserProfileDoc,
} from '../types';
import {
  GlassBottomSheet,
  GlassButton,
  GlassCard,
  GlassDialog,
  GlassDropdown,
  GlassInput,
  GlassProgressBar,
  GlassSwitch,
  GlassTabBar,
} from './glass';
import {
  detectLocalDataSummary,
  validateDisplayName,
  validatePhotoUrl,
  validateUsername,
} from '../lib/accountLogic';
import {
  checkUsernameAvailability,
  formatAuthError,
  getProviderIds,
  linkEmailPasswordProvider,
  linkGoogleProvider,
  reauthenticateUserWithGoogle,
  reauthenticateUserWithPassword,
  refreshAuthUser,
  registerWithEmail,
  resendVerificationEmail,
  saveUserProfileWithUsername,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutAccount,
  updateUserEmail,
  updateUserPassword,
} from '../lib/authService';
import {
  FIREBASE_CONSOLE_AUTH_URL,
  FIREBASE_CONSOLE_DATA_URL,
  FIREBASE_DATABASE_ID,
  FIREBASE_PROJECT_ID,
  sanitizeErrorForDisplay,
} from '../lib/firebase';
import {
  SYNC_MODULE_META,
  deleteAccountAndCloudData,
  exportAccountDataJson,
} from '../lib/syncEngine';

interface AccountViewProps {
  state: AppDataState;
  lang: Language;
  isOnline: boolean;
  authReady: boolean;
  user: User | null;
  profile: UserProfileDoc | null;
  privateAccount: UserPrivateAccountDoc | null;
  syncMeta: SyncMetaDoc | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncIso: string | null;
  syncToggles: SyncModuleToggles;
  conflicts: SyncConflict[];
  hasCloudData: boolean | null;
  migrationProgress: MigrationProgress;
  onProfileUpdated: (next: UserProfileDoc) => void;
  onLanguageChange: (lang: Language) => void;
  onThemeChange: (theme: ThemeMode) => void;
  onToggleModule: (key: keyof SyncModuleToggles, enabled: boolean) => void;
  onManualSync: () => Promise<void>;
  onStartMigration: (mode: MigrationMode) => Promise<void>;
  onResolveConflict: (conflict: SyncConflict, choice: 'local' | 'cloud') => Promise<void>;
  onRefreshAuth: () => Promise<void>;
  onNotify: (msg: string, tone?: 'accent' | 'danger' | 'neutral') => void;
}

type AuthScreen = 'welcome' | 'login' | 'register' | 'reset';
type AccountTab = 'profile' | 'sync' | 'privacy';

const TIME_ZONES = [
  'Asia/Tashkent',
  'Asia/Samarkand',
  'Europe/Istanbul',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'UTC',
];

function safePhotoSrc(url?: string | null): string | undefined {
  if (!url) return undefined;
  return /^https?:\/\//i.test(url) ? url : undefined;
}

export const AccountView: React.FC<AccountViewProps> = ({
  state,
  lang,
  isOnline,
  authReady,
  user,
  profile,
  privateAccount,
  syncMeta,
  syncStatus,
  syncError,
  lastSyncIso,
  syncToggles,
  conflicts,
  hasCloudData,
  migrationProgress,
  onProfileUpdated,
  onLanguageChange,
  onThemeChange,
  onToggleModule,
  onManualSync,
  onStartMigration,
  onResolveConflict,
  onRefreshAuth,
  onNotify,
}) => {
  const uz = lang === 'uz';
  const [authScreen, setAuthScreen] = useState<AuthScreen>('welcome');
  const [activeTab, setActiveTab] = useState<AccountTab>('profile');

  // Auth form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registerName, setRegisterName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{
    tone: 'error' | 'success' | 'info';
    message: string;
    hint?: string;
  } | null>(null);

  // Onboarding & Profile Edit states
  const [editName, setEditName] = useState(profile?.displayName || user?.displayName || '');
  const [editUsername, setEditUsername] = useState(profile?.username || '');
  const [editPhoto, setEditPhoto] = useState(profile?.photoUrl || user?.photoURL || '');
  const [editLang, setEditLang] = useState<Language>(profile?.preferredLanguage || lang);
  const [editTheme, setEditTheme] = useState<ThemeMode>(profile?.themePreference || state.settings.theme);
  const [editTz, setEditTz] = useState(
    profile?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tashkent',
  );
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available?: boolean;
    message?: string;
  }>({checking: false});
  const [profileBusy, setProfileBusy] = useState(false);

  // Security / Account Linking states
  const [linkEmailOpen, setLinkEmailOpen] = useState(false);
  const [linkEmailVal, setLinkEmailVal] = useState(user?.email || '');
  const [linkPassVal, setLinkPassVal] = useState('');
  const [changeEmailOpen, setChangeEmailOpen] = useState(false);
  const [newEmailVal, setNewEmailVal] = useState('');
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [newPassVal, setNewPassVal] = useState('');
  const [secBusy, setSecBusy] = useState(false);

  // Migration modal
  const [migrationOpen, setMigrationOpen] = useState(false);

  // Delete account modal
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [reauthPassword, setReauthPassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const localSummary = useMemo(() => detectLocalDataSummary(state), [state]);

  useEffect(() => {
    if (profile) {
      setEditName(profile.displayName || user?.displayName || '');
      setEditUsername(profile.username || '');
      setEditPhoto(profile.photoUrl || '');
      setEditLang(profile.preferredLanguage);
      setEditTheme(profile.themePreference);
      setEditTz(profile.timeZone);
    } else if (user) {
      setEditName(user.displayName || user.email?.split('@')[0] || '');
      setEditPhoto(safePhotoSrc(user.photoURL) || '');
      setLinkEmailVal(user.email || '');
    }
  }, [profile, user]);

  const providerIds = user ? getProviderIds(user) : [];
  const hasGoogle = providerIds.includes('google.com');
  const hasPassword = providerIds.includes('password');
  const needsOnboarding = Boolean(user && profile && !profile.onboardingCompleted);
  const needsMigrationBanner = Boolean(
    user &&
      user.emailVerified &&
      (!syncMeta || syncMeta.migrationStatus === 'pending' || syncMeta.migrationStatus === 'in_progress'),
  );

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      await signInWithGoogle();
      onNotify(uz ? 'Google orqali muvaffaqiyatli kirdingiz.' : 'Signed in with Google.');
    } catch (err) {
      const f = formatAuthError(err, lang);
      setAuthFeedback({
        tone: 'error',
        message:
          sanitizeErrorForDisplay(f.message, lang) ||
          (uz ? 'Xatolik yuz berdi. Qayta urinib koʻring.' : 'An error occurred. Please try again.'),
        hint: f.actionHint,
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      const signed = await signInWithEmail(email, password);
      setPassword('');
      if (!signed.emailVerified) {
        onNotify(
          uz
            ? 'Email manzilingizni tasdiqlang — bulut sinxronizatsiyasi tasdiqdan keyin yoqiladi.'
            : 'Verify your email to unlock cloud synchronization.',
          'neutral',
        );
      } else {
        onNotify(uz ? 'Hisobga muvaffaqiyatli kirdingiz.' : 'Signed in successfully.');
      }
    } catch (err) {
      const f = formatAuthError(err, lang);
      setAuthFeedback({
        tone: 'error',
        message:
          sanitizeErrorForDisplay(f.message, lang) ||
          (uz ? 'Xatolik yuz berdi. Qayta urinib koʻring.' : 'An error occurred. Please try again.'),
        hint: f.actionHint,
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameCheck = validateDisplayName(registerName, lang);
    if (!nameCheck.valid) {
      setAuthFeedback({tone: 'error', message: nameCheck.error || ''});
      return;
    }
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      await registerWithEmail(email, password, nameCheck.cleaned);
      setPassword('');
      onNotify(
        uz
          ? 'Hisob yaratildi! Tasdiqlash xati email manzilingizga yuborildi.'
          : 'Account created! A verification email has been sent.',
      );
    } catch (err) {
      const f = formatAuthError(err, lang);
      setAuthFeedback({
        tone: 'error',
        message:
          sanitizeErrorForDisplay(f.message, lang) ||
          (uz ? 'Xatolik yuz berdi. Qayta urinib koʻring.' : 'An error occurred. Please try again.'),
        hint: f.actionHint,
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      await sendPasswordReset(email);
      setAuthFeedback({
        tone: 'success',
        message: uz
          ? 'Parolni tiklash havolasi email manzilingizga yuborildi.'
          : 'A password reset link has been sent to your email.',
      });
    } catch (err) {
      const f = formatAuthError(err, lang);
      setAuthFeedback({
        tone: 'error',
        message:
          sanitizeErrorForDisplay(f.message, lang) ||
          (uz ? 'Xatolik yuz berdi. Qayta urinib koʻring.' : 'An error occurred. Please try again.'),
        hint: f.actionHint,
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCheckUsername = async () => {
    if (!editUsername.trim()) {
      setUsernameStatus({checking: false});
      return;
    }
    const localVal = validateUsername(editUsername, lang);
    if (!localVal.valid) {
      setUsernameStatus({checking: false, available: false, message: localVal.error});
      return;
    }
    setUsernameStatus({checking: true});
    try {
      const res = await checkUsernameAvailability(localVal.normalized, user?.uid, lang);
      setUsernameStatus({
        checking: false,
        available: res.available,
        message: res.available
          ? uz
            ? `@${res.normalized} boʻsh!`
            : `@${res.normalized} is available!`
          : res.error,
      });
    } catch (err) {
      setUsernameStatus({
        checking: false,
        available: false,
        message: err instanceof Error ? err.message : 'Check failed',
      });
    }
  };

  const handleSaveProfile = async (markOnboardingDone = true, skipOptional = false) => {
    if (!user) return;
    const nameCheck = validateDisplayName(editName, lang);
    if (!nameCheck.valid) {
      onNotify(nameCheck.error || '', 'danger');
      return;
    }
    const photoToSave = skipOptional ? '' : editPhoto;
    const photoCheck = validatePhotoUrl(photoToSave, lang);
    if (!photoCheck.valid) {
      onNotify(photoCheck.error || '', 'danger');
      return;
    }
    setProfileBusy(true);
    try {
      const saved = await saveUserProfileWithUsername(
        user,
        {
          displayName: nameCheck.cleaned,
          username: skipOptional ? undefined : editUsername.trim() || undefined,
          photoUrl: photoCheck.cleaned,
          preferredLanguage: editLang,
          themePreference: editTheme,
          timeZone: editTz,
          onboardingCompleted: markOnboardingDone || Boolean(profile?.onboardingCompleted),
        },
        profile?.username,
      );
      onProfileUpdated(saved);
      if (editLang !== lang) onLanguageChange(editLang);
      if (editTheme !== state.settings.theme) onThemeChange(editTheme);
      onNotify(uz ? 'Profil saqlandi.' : 'Profile saved.');
    } catch (err) {
      const f = formatAuthError(err, lang);
      const safeMsg =
        sanitizeErrorForDisplay(f.message, lang) ||
        (uz ? 'Profilni saqlashda xatolik.' : 'Failed to save profile.');
      onNotify(safeMsg, 'danger');
    } finally {
      setProfileBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setSecBusy(true);
    try {
      await resendVerificationEmail(user);
      onNotify(uz ? 'Tasdiqlash xati qayta yuborildi.' : 'Verification email resent.');
    } catch (err) {
      const f = formatAuthError(err, lang);
      onNotify(
        sanitizeErrorForDisplay(f.message, lang) ||
          (uz ? 'Xatolik yuz berdi. Qayta urinib koʻring.' : 'An error occurred. Please try again.'),
        'danger',
      );
    } finally {
      setSecBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!user) return;
    setSecBusy(true);
    try {
      const refreshed = await refreshAuthUser(user);
      await onRefreshAuth();
      onNotify(
        refreshed.emailVerified
          ? uz
            ? 'Email tasdiqlandi! Bulut sinxronizatsiyasi tayyor.'
            : 'Email verified! Cloud synchronization is ready.'
          : uz
          ? 'Email hali tasdiqlanmagan. Pochtangizni tekshiring.'
          : 'Email is not verified yet. Please check your inbox.',
        refreshed.emailVerified ? 'accent' : 'neutral',
      );
    } catch (err) {
      const f = formatAuthError(err, lang);
      onNotify(
        sanitizeErrorForDisplay(f.message, lang) ||
          (uz ? 'Xatolik yuz berdi. Qayta urinib koʻring.' : 'An error occurred. Please try again.'),
        'danger',
      );
    } finally {
      setSecBusy(false);
    }
  };

  const handleLinkGoogle = async () => {
    if (!user) return;
    setSecBusy(true);
    try {
      await linkGoogleProvider(user);
      await onRefreshAuth();
      onNotify(uz ? 'Google hisob ulandi.' : 'Google account linked.');
    } catch (err) {
      const f = formatAuthError(err, lang);
      onNotify(
        sanitizeErrorForDisplay(f.message, lang) ||
          (uz ? 'Xatolik yuz berdi. Qayta urinib koʻring.' : 'An error occurred. Please try again.'),
        'danger',
      );
    } finally {
      setSecBusy(false);
    }
  };

  const handleLinkEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSecBusy(true);
    try {
      await linkEmailPasswordProvider(user, linkEmailVal, linkPassVal);
      setLinkPassVal('');
      setLinkEmailOpen(false);
      await onRefreshAuth();
      onNotify(uz ? 'Email/parol kirish usuli ulandi.' : 'Email/Password login linked.');
    } catch (err) {
      const f = formatAuthError(err, lang);
      onNotify(
        sanitizeErrorForDisplay(f.message, lang) ||
          (uz ? 'Xatolik yuz berdi. Qayta urinib koʻring.' : 'An error occurred. Please try again.'),
        'danger',
      );
    } finally {
      setSecBusy(false);
    }
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSecBusy(true);
    try {
      await updateUserEmail(user, newEmailVal);
      setChangeEmailOpen(false);
      setNewEmailVal('');
      onNotify(
        uz
          ? 'Yangi email manzilingizga tasdiqlash havolasi yuborildi.'
          : 'A confirmation link was sent to your new email address.',
      );
    } catch (err) {
      const f = formatAuthError(err, lang);
      onNotify(
        sanitizeErrorForDisplay(f.message, lang) ||
          (uz ? 'Xatolik yuz berdi. Qayta urinib koʻring.' : 'An error occurred. Please try again.'),
        'danger',
      );
    } finally {
      setSecBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSecBusy(true);
    try {
      await updateUserPassword(user, newPassVal);
      setChangePassOpen(false);
      setNewPassVal('');
      onNotify(uz ? 'Parol yangilandi.' : 'Password updated.');
    } catch (err) {
      const f = formatAuthError(err, lang);
      onNotify(
        sanitizeErrorForDisplay(f.message, lang) ||
          (uz ? 'Xatolik yuz berdi. Qayta urinib koʻring.' : 'An error occurred. Please try again.'),
        'danger',
      );
    } finally {
      setSecBusy(false);
    }
  };

  const handleExportJson = () => {
    const json = exportAccountDataJson(state, profile);
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-life-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(uz ? 'Maʼlumotlar JSON fayl sifatida yuklandi.' : 'Data exported as JSON.');
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError(uz ? 'Tasdiqlash uchun DELETE soʻzini yozing.' : 'Type DELETE to confirm.');
      return;
    }
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      let reauthenticatedJustNow = false;
      if (hasPassword && reauthPassword) {
        await reauthenticateUserWithPassword(user, reauthPassword);
        reauthenticatedJustNow = true;
      } else if (hasGoogle) {
        await reauthenticateUserWithGoogle(user);
        reauthenticatedJustNow = true;
      }
      await deleteAccountAndCloudData(user, profile?.username, {reauthenticatedJustNow});
      setDeleteOpen(false);
      setDeleteConfirmText('');
      setReauthPassword('');
      onNotify(
        uz
          ? 'Hisob, bulut maʼlumotlari va shu hisobga tegishli lokal nusxa oʻchirildi.'
          : 'Account, cloud data, and this account’s local copy were deleted.',
      );
    } catch (err) {
      const f = formatAuthError(err, lang);
      const safeMessage =
        sanitizeErrorForDisplay(f.message, lang) ||
        (uz
          ? 'Hisobni oʻchirishda xatolik yuz berdi. Qayta urinib koʻring.'
          : 'An error occurred while deleting your account. Please try again.');
      setDeleteError(safeMessage);
    } finally {
      setDeleteBusy(false);
    }
  };

  const syncStatusMeta = useMemo(() => {
    switch (syncStatus) {
      case 'synced':
        return {
          label: uz ? 'Bulut bilan sinxronlangan' : 'Synced with cloud',
          color: 'text-emerald-500',
          icon: CheckCircle2,
        };
      case 'syncing':
        return {
          label: uz ? 'Sinxronlanmoqda...' : 'Syncing...',
          color: 'text-[var(--lg-accent)]',
          icon: RefreshCw,
        };
      case 'pending':
        return {
          label: uz ? 'Kutilayotgan oʻzgarishlar bor' : 'Pending changes to sync',
          color: 'text-amber-500',
          icon: RefreshCw,
        };
      case 'offline':
        return {
          label: uz ? 'Oflayn — lokal saqlash faol' : 'Offline — saved locally',
          color: 'text-amber-500',
          icon: WifiOff,
        };
      case 'conflict':
        return {
          label: uz ? `${conflicts.length} ta ziddiyat tekshirilmoqda` : `${conflicts.length} conflict(s) need review`,
          color: 'text-amber-500',
          icon: AlertTriangle,
        };
      case 'verification_required':
        return {
          label: uz ? 'Email tasdiqlash kutilmoqda' : 'Email verification required',
          color: 'text-amber-500',
          icon: Mail,
        };
      case 'failed':
        return {
          label: uz ? 'Sinxronizatsiya xatosi' : 'Sync failed',
          color: 'text-red-500',
          icon: CloudOff,
        };
      default:
        return {
          label: uz ? 'Faqat qurilmada (hisobga kirilmagan)' : 'Local only (signed out)',
          color: 'text-[var(--lg-text-secondary)]',
          icon: Cloud,
        };
    }
  }, [syncStatus, conflicts.length, uz]);

  const StatusIcon = syncStatusMeta.icon;

  if (!authReady) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <GlassCard className="p-6 text-center space-y-2">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[var(--lg-accent)]" />
          <p className="text-sm text-[var(--lg-text-secondary)]">
            {uz ? 'Hisob holati tekshirilmoqda...' : 'Checking account session...'}
          </p>
        </GlassCard>
      </div>
    );
  }

  // =========================================================================
  // SIGNED-OUT FLOW: WELCOME / LOGIN / REGISTER / FORGOT PASSWORD
  // =========================================================================
  if (!user) {
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <GlassCard variant="elevated" className="p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] flex items-center justify-center shrink-0">
              <Cloud className="w-6 h-6 text-[var(--lg-accent)]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-[var(--lg-text)]">
                {uz ? 'MY LIFE OS hisobi va bulut' : 'MY LIFE OS Account & Cloud'}
              </h2>
              <p className="text-sm text-[var(--lg-text-secondary)] mt-1 leading-relaxed">
                {uz
                  ? 'Barcha maʼlumotlaringiz qurilmangizda oflayn saqlanadi. Hisobga kirsangiz, vazifalar, odatlar, fitness, taʼlim va kundalik boshqa qurilmalarda xavfsiz sinxronlanadi.'
                  : 'All data works offline on your device. Sign in to securely synchronize tasks, habits, fitness, learning, and journal across devices.'}
              </p>
            </div>
          </div>

          {!isOnline && (
            <div className="p-3.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex items-center gap-2.5 text-xs text-amber-600 dark:text-amber-400">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                {uz
                  ? 'Internet aloqasi yoʻq. Ilovadan oflayn foydalanishda davom eting.'
                  : 'You are offline. Continue using the app locally.'}
              </span>
            </div>
          )}

          {authFeedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                authFeedback.tone === 'error'
                  ? 'border-red-500/35 bg-red-500/10 text-red-600 dark:text-red-400'
                  : authFeedback.tone === 'success'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'border-[var(--lg-accent-border)] bg-[var(--lg-accent-soft)] text-[var(--lg-text)]'
              }`}
            >
              <p className="font-medium leading-relaxed">
                {sanitizeErrorForDisplay(authFeedback.message, lang)}
              </p>
              {authFeedback.hint && (
                <a
                  href={FIREBASE_CONSOLE_AUTH_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline font-medium"
                >
                  {uz ? 'Firebase Console ni ochish' : 'Open Firebase Console'}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {/* Local data snapshot reassurance */}
          <div className="p-3.5 rounded-2xl glass-surface-subtle flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--lg-text)]">
                {uz ? 'Qurilmadagi mavjud maʼlumotlar' : 'Existing local data on device'}
              </p>
              <p className="text-xs text-[var(--lg-text-secondary)] mt-0.5 tabular-nums">
                {uz
                  ? `${localSummary.totalRecords} ta yozuv (hech biri oʻchirilmaydi)`
                  : `${localSummary.totalRecords} records (never deleted on sign-in)`}
              </p>
            </div>
            <ShieldCheck className="w-5 h-5 text-[var(--lg-accent)] shrink-0" />
          </div>

          {authScreen === 'welcome' && (
            <div className="space-y-3 pt-1">
              <GlassButton
                variant="primary"
                size="lg"
                className="w-full"
                loading={authBusy}
                disabled={!isOnline}
                onClick={handleGoogleSignIn}
              >
                <UserCheck className="w-4 h-4" />
                {uz ? 'Google orqali davom etish' : 'Continue with Google'}
              </GlassButton>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <GlassButton
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    setAuthFeedback(null);
                    setAuthScreen('login');
                  }}
                >
                  <Mail className="w-4 h-4" />
                  {uz ? 'Email bilan kirish' : 'Sign in with Email'}
                </GlassButton>
                <GlassButton
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    setAuthFeedback(null);
                    setAuthScreen('register');
                  }}
                >
                  <UserPlus className="w-4 h-4" />
                  {uz ? 'Hisob yaratish' : 'Create account'}
                </GlassButton>
              </div>
            </div>
          )}

          {authScreen === 'login' && (
            <form onSubmit={handleEmailLogin} className="space-y-3.5">
              <GlassInput
                id="login-email"
                type="email"
                required
                label="Email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
              <GlassInput
                id="login-password"
                type="password"
                required
                label={uz ? 'Parol' : 'Password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthFeedback(null);
                    setAuthScreen('reset');
                  }}
                  className="text-[var(--lg-accent)] hover:underline cursor-pointer"
                >
                  {uz ? 'Parolni unutdingizmi?' : 'Forgot password?'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthFeedback(null);
                    setAuthScreen('register');
                  }}
                  className="text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] cursor-pointer"
                >
                  {uz ? 'Roʻyxatdan oʻtish' : 'Create account'}
                </button>
              </div>
              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                loading={authBusy}
                disabled={!isOnline}
              >
                {uz ? 'Kirish' : 'Sign in'}
              </GlassButton>
              <GlassButton
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setAuthFeedback(null);
                  setAuthScreen('welcome');
                }}
              >
                {uz ? 'Orqaga' : 'Back'}
              </GlassButton>
            </form>
          )}

          {authScreen === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <GlassInput
                id="reg-name"
                type="text"
                required
                label={uz ? 'Ismingiz' : 'Display name'}
                placeholder={uz ? 'Masalan, Abdulloh' : 'Your name'}
                value={registerName}
                onChange={(e) => setRegisterName(e.target.value)}
                maxLength={80}
              />
              <GlassInput
                id="reg-email"
                type="email"
                required
                label="Email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
              <GlassInput
                id="reg-password"
                type="password"
                required
                minLength={6}
                label={uz ? 'Parol (kamida 6 ta belgi)' : 'Password (min 6 characters)'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                loading={authBusy}
                disabled={!isOnline}
              >
                <UserPlus className="w-4 h-4" />
                {uz ? 'Hisob yaratish' : 'Create account'}
              </GlassButton>
              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthFeedback(null);
                    setAuthScreen('login');
                  }}
                  className="text-[var(--lg-accent)] hover:underline cursor-pointer"
                >
                  {uz ? 'Allaqachon hisobim bor' : 'Already have an account?'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthFeedback(null);
                    setAuthScreen('welcome');
                  }}
                  className="text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] cursor-pointer"
                >
                  {uz ? 'Orqaga' : 'Back'}
                </button>
              </div>
            </form>
          )}

          {authScreen === 'reset' && (
            <form onSubmit={handlePasswordReset} className="space-y-3.5">
              <p className="text-xs text-[var(--lg-text-secondary)] leading-relaxed">
                {uz
                  ? 'Email manzilingizni kiriting — parolni tiklash havolasini yuboramiz.'
                  : 'Enter your email address and we will send a password reset link.'}
              </p>
              <GlassInput
                id="reset-email"
                type="email"
                required
                label="Email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                loading={authBusy}
                disabled={!isOnline}
              >
                {uz ? 'Tiklash havolasini yuborish' : 'Send reset link'}
              </GlassButton>
              <GlassButton
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setAuthFeedback(null);
                  setAuthScreen('login');
                }}
              >
                {uz ? 'Kirishga qaytish' : 'Back to sign in'}
              </GlassButton>
            </form>
          )}
        </GlassCard>

        <GlassCard variant="subtle" className="p-4 text-xs text-[var(--lg-text-secondary)] space-y-1.5 leading-relaxed">
          <p className="font-semibold text-[var(--lg-text)]">
            {uz ? 'Email/Parol kirish haqida eslatma' : 'Email/Password setup note'}
          </p>
          <p>
            {uz
              ? 'Google Sign-In avtomatik sozlangan. Email/Parol kirishni ishlatish uchun Firebase Console → Authentication → Sign-in method boʻlimida yoqilishi kerak.'
              : 'Google Sign-In is pre-configured. To enable Email/Password login, activate it under Firebase Console → Authentication → Sign-in method.'}
          </p>
          <a
            href={FIREBASE_CONSOLE_AUTH_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[var(--lg-accent)] hover:underline font-medium pt-0.5"
          >
            {uz ? 'Authentication sozlamalarini ochish' : 'Open Authentication settings'}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </GlassCard>
      </div>
    );
  }

  // =========================================================================
  // ONBOARDING WIZARD (first sign-in, optional fields skippable)
  // =========================================================================
  if (needsOnboarding) {
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <GlassCard variant="elevated" className="p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-[var(--lg-accent)] uppercase tracking-wider">
              {uz ? 'Xush kelibsiz' : 'Welcome'}
            </p>
            <h2 className="text-xl font-semibold text-[var(--lg-text)] mt-1">
              {uz ? 'Profilingizni sozlang' : 'Set up your profile'}
            </h2>
            <p className="text-sm text-[var(--lg-text-secondary)] mt-1">
              {uz
                ? 'Foydalanuvchi nomi va rasm havolasi ixtiyoriy — xohlasangiz oʻtkazib yuborishingiz mumkin.'
                : 'Username and photo URL are optional — you can skip them for now.'}
            </p>
          </div>

          <div className="space-y-3.5">
            <GlassInput
              id="onb-name"
              label={uz ? 'Koʻrinadigan ism' : 'Display name'}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={80}
              required
            />

            <div className="space-y-1.5">
              <div className="flex items-end gap-2">
                <GlassInput
                  id="onb-username"
                  label={uz ? 'Foydalanuvchi nomi (ixtiyoriy)' : 'Username (optional)'}
                  placeholder="abdulloh_dev"
                  value={editUsername}
                  onChange={(e) => {
                    setEditUsername(e.target.value.toLowerCase());
                    setUsernameStatus({checking: false});
                  }}
                  maxLength={30}
                />
                <GlassButton
                  variant="secondary"
                  loading={usernameStatus.checking}
                  onClick={handleCheckUsername}
                  disabled={!isOnline || !editUsername.trim()}
                >
                  {uz ? 'Tekshirish' : 'Check'}
                </GlassButton>
              </div>
              {usernameStatus.message && (
                <p
                  className={`text-xs ${
                    usernameStatus.available ? 'text-emerald-500' : 'text-red-500'
                  }`}
                >
                  {usernameStatus.message}
                </p>
              )}
            </div>

            <GlassInput
              id="onb-photo"
              type="url"
              label={uz ? 'Profil rasmi havolasi (https://, ixtiyoriy)' : 'Photo URL (https://, optional)'}
              placeholder="https://..."
              value={editPhoto}
              onChange={(e) => setEditPhoto(e.target.value)}
              maxLength={500}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <GlassDropdown
                label={uz ? 'Til' : 'Language'}
                value={editLang}
                onChange={(v) => setEditLang(v === 'en' ? 'en' : 'uz')}
                options={[
                  {value: 'uz', label: 'Oʻzbekcha'},
                  {value: 'en', label: 'English'},
                ]}
              />
              <GlassDropdown
                label={uz ? 'Mavzu' : 'Theme'}
                value={editTheme}
                onChange={(v) => setEditTheme(v as ThemeMode)}
                options={[
                  {value: 'light', label: uz ? 'Yorugʻ' : 'Light'},
                  {value: 'dark', label: uz ? 'Qorongʻu' : 'Dark'},
                  {value: 'system', label: uz ? 'Tizim' : 'System'},
                ]}
              />
            </div>

            <GlassDropdown
              label={uz ? 'Vaqt mintaqasi' : 'Time zone'}
              value={TIME_ZONES.includes(editTz) ? editTz : 'Asia/Tashkent'}
              onChange={setEditTz}
              options={TIME_ZONES.map((tz) => ({value: tz, label: tz}))}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <GlassButton
              variant="primary"
              className="flex-1"
              loading={profileBusy}
              onClick={() => handleSaveProfile(true, false)}
            >
              {uz ? 'Saqlash va davom etish' : 'Save & continue'}
            </GlassButton>
            <GlassButton
              variant="ghost"
              disabled={profileBusy}
              onClick={() => handleSaveProfile(true, true)}
            >
              {uz ? 'Ixtiyoriy maydonlarni oʻtkazib yuborish' : 'Skip optional'}
            </GlassButton>
          </div>
        </GlassCard>
      </div>
    );
  }

  // =========================================================================
  // AUTHENTICATED ACCOUNT & CLOUD HUB
  // =========================================================================
  const avatarUrl = safePhotoSrc(profile?.photoUrl || user.photoURL);
  const initials = (profile?.displayName || user.displayName || user.email || 'U')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Top Identity & Sync Summary Card */}
      <GlassCard variant="elevated" className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={profile?.displayName || 'User'}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-2xl object-cover border border-[var(--lg-border-strong)] shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] flex items-center justify-center text-lg font-semibold text-[var(--lg-accent)] shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[var(--lg-text)] truncate">
              {profile?.displayName || user.displayName || (uz ? 'Foydalanuvchi' : 'User')}
            </h2>
            <p className="text-xs text-[var(--lg-text-secondary)] truncate">
              {profile?.username ? `@${profile.username} · ` : ''}
              {privateAccount?.email || user.email || ''}
            </p>
            <div className={`flex items-center gap-1.5 text-xs font-medium mt-1.5 ${syncStatusMeta.color}`}>
              <StatusIcon className={`w-3.5 h-3.5 shrink-0 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
              <span>{syncStatusMeta.label}</span>
              {lastSyncIso && (
                <span className="text-[var(--lg-text-muted)] font-normal tabular-nums">
                  · {new Date(lastSyncIso).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <GlassButton
            variant="secondary"
            size="sm"
            loading={syncStatus === 'syncing'}
            disabled={!isOnline || !user.emailVerified}
            onClick={onManualSync}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {uz ? 'Sinxronlash' : 'Sync now'}
          </GlassButton>
          <GlassButton
            variant="ghost"
            size="sm"
            onClick={async () => {
              await signOutAccount();
              onNotify(uz ? 'Hisobdan chiqdingiz. Lokal maʼlumotlar saqlandi.' : 'Signed out. Local data is preserved.');
            }}
          >
            <LogOut className="w-3.5 h-3.5" />
            {uz ? 'Chiqish' : 'Sign out'}
          </GlassButton>
        </div>
      </GlassCard>

      {/* Email Verification Gate Banner */}
      {!user.emailVerified && (
        <GlassCard className="p-4 border-amber-500/35 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="flex items-start gap-2.5">
            <Mail className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-semibold text-[var(--lg-text)]">
                {uz ? 'Email manzilingizni tasdiqlang' : 'Please verify your email address'}
              </p>
              <p className="text-[var(--lg-text-secondary)]">
                {uz
                  ? 'Xavfsizlik uchun bulut sinxronizatsiyasi email tasdiqlangandan keyin faollashadi. Hozircha lokal rejim toʻliq ishlaydi.'
                  : 'For security, cloud sync activates after email verification. Local mode remains fully usable.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <GlassButton variant="secondary" size="sm" loading={secBusy} onClick={handleResendVerification}>
              {uz ? 'Qayta yuborish' : 'Resend'}
            </GlassButton>
            <GlassButton variant="primary" size="sm" loading={secBusy} onClick={handleCheckVerified}>
              {uz ? 'Tasdiqladim' : 'I verified'}
            </GlassButton>
          </div>
        </GlassCard>
      )}

      {/* Migration / Reconciliation Banner */}
      {needsMigrationBanner && (
        <GlassCard className="p-4 border-[var(--lg-accent-border)] bg-[var(--lg-accent-soft)] flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="text-xs space-y-1">
            <p className="font-semibold text-[var(--lg-text)]">
              {hasCloudData
                ? uz
                  ? 'Bulutda mavjud maʼlumotlar aniqlandi'
                  : 'Existing cloud data detected'
                : uz
                ? 'Lokal maʼlumotlarni bulutga koʻchirish'
                : 'Migrate local data to the cloud'}
            </p>
            <p className="text-[var(--lg-text-secondary)]">
              {uz
                ? `Qurilmada ${localSummary.totalRecords} ta yozuv bor. Hech bir maʼlumot oʻz-oʻzidan ustidan yozilmaydi.`
                : `${localSummary.totalRecords} local records found. Nothing will be overwritten silently.`}
            </p>
          </div>
          <GlassButton variant="primary" size="sm" onClick={() => setMigrationOpen(true)}>
            {uz ? 'Rejani tanlash' : 'Review & migrate'}
          </GlassButton>
        </GlassCard>
      )}

      {syncError && (
        <GlassCard className="p-3.5 border-red-500/35 bg-red-500/10 text-xs text-red-600 dark:text-red-400">
          {sanitizeErrorForDisplay(syncError, lang)}
        </GlassCard>
      )}

      <GlassTabBar
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as AccountTab)}
        tabs={[
          {id: 'profile', label: uz ? 'Profil va kirish' : 'Profile & Auth', icon: UserCheck},
          {
            id: 'sync',
            label: conflicts.length > 0 ? `${uz ? 'Sinxronizatsiya' : 'Sync'} (${conflicts.length})` : uz ? 'Sinxronizatsiya' : 'Sync',
            icon: Cloud,
          },
          {id: 'privacy', label: uz ? 'Maxfiylik va maʼlumot' : 'Privacy & Data', icon: ShieldCheck},
        ]}
      />

      {/* PROFILE TAB */}
      {activeTab === 'profile' && (
        <div className="space-y-4">
          <GlassCard className="p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--lg-text)]">
              {uz ? 'Shaxsiy profil' : 'Profile details'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <GlassInput
                id="prof-name"
                label={uz ? 'Koʻrinadigan ism' : 'Display name'}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={80}
              />
              <div className="space-y-1.5">
                <div className="flex items-end gap-2">
                  <GlassInput
                    id="prof-username"
                    label={uz ? 'Foydalanuvchi nomi' : 'Username'}
                    value={editUsername}
                    onChange={(e) => {
                      setEditUsername(e.target.value.toLowerCase());
                      setUsernameStatus({checking: false});
                    }}
                    maxLength={30}
                  />
                  <GlassButton
                    variant="secondary"
                    size="sm"
                    loading={usernameStatus.checking}
                    disabled={!isOnline || !editUsername.trim()}
                    onClick={handleCheckUsername}
                  >
                    {uz ? 'Tekshir' : 'Check'}
                  </GlassButton>
                </div>
                {usernameStatus.message && (
                  <p className={`text-xs ${usernameStatus.available ? 'text-emerald-500' : 'text-red-500'}`}>
                    {usernameStatus.message}
                  </p>
                )}
              </div>
              <GlassInput
                id="prof-photo"
                type="url"
                label={uz ? 'Rasm havolasi (https://)' : 'Photo URL (https://)'}
                value={editPhoto}
                onChange={(e) => setEditPhoto(e.target.value)}
                maxLength={500}
              />
              <GlassDropdown
                label={uz ? 'Vaqt mintaqasi' : 'Time zone'}
                value={TIME_ZONES.includes(editTz) ? editTz : 'Asia/Tashkent'}
                onChange={setEditTz}
                options={TIME_ZONES.map((tz) => ({value: tz, label: tz}))}
              />
              <GlassDropdown
                label={uz ? 'Til' : 'Language'}
                value={editLang}
                onChange={(v) => setEditLang(v === 'en' ? 'en' : 'uz')}
                options={[
                  {value: 'uz', label: 'Oʻzbekcha'},
                  {value: 'en', label: 'English'},
                ]}
              />
              <GlassDropdown
                label={uz ? 'Mavzu' : 'Theme'}
                value={editTheme}
                onChange={(v) => setEditTheme(v as ThemeMode)}
                options={[
                  {value: 'light', label: uz ? 'Yorugʻ' : 'Light'},
                  {value: 'dark', label: uz ? 'Qorongʻu' : 'Dark'},
                  {value: 'system', label: uz ? 'Tizim' : 'System'},
                ]}
              />
            </div>

            <div className="flex justify-end pt-1">
              <GlassButton variant="primary" loading={profileBusy} onClick={() => handleSaveProfile(true, false)}>
                {uz ? 'Oʻzgarishlarni saqlash' : 'Save changes'}
              </GlassButton>
            </div>
          </GlassCard>

          {/* Connected Providers & Account Linking */}
          <GlassCard className="p-5 space-y-3.5">
            <h3 className="text-sm font-semibold text-[var(--lg-text)] flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[var(--lg-accent)]" />
              {uz ? 'Ulangan kirish usullari' : 'Connected sign-in providers'}
            </h3>
            <div className="space-y-2.5">
              <div className="p-3.5 rounded-2xl glass-surface-subtle flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[var(--lg-text)]">Google</p>
                  <p className="text-xs text-[var(--lg-text-secondary)]">
                    {hasGoogle ? (uz ? 'Ulangan' : 'Connected') : uz ? 'Ulanmagan' : 'Not connected'}
                  </p>
                </div>
                {!hasGoogle && (
                  <GlassButton variant="secondary" size="sm" loading={secBusy} onClick={handleLinkGoogle}>
                    {uz ? 'Ulash' : 'Link Google'}
                  </GlassButton>
                )}
              </div>

              <div className="p-3.5 rounded-2xl glass-surface-subtle flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[var(--lg-text)]">{uz ? 'Email va parol' : 'Email & Password'}</p>
                  <p className="text-xs text-[var(--lg-text-secondary)]">
                    {hasPassword ? (uz ? 'Ulangan' : 'Connected') : uz ? 'Ulanmagan' : 'Not connected'}
                  </p>
                </div>
                {!hasPassword ? (
                  <GlassButton variant="secondary" size="sm" onClick={() => setLinkEmailOpen(true)}>
                    {uz ? 'Ulash' : 'Link Email'}
                  </GlassButton>
                ) : (
                  <div className="flex items-center gap-2">
                    <GlassButton variant="ghost" size="sm" onClick={() => setChangeEmailOpen(true)}>
                      {uz ? 'Email' : 'Email'}
                    </GlassButton>
                    <GlassButton variant="ghost" size="sm" onClick={() => setChangePassOpen(true)}>
                      <KeyRound className="w-3.5 h-3.5" />
                      {uz ? 'Parol' : 'Password'}
                    </GlassButton>
                  </div>
                )}
              </div>
            </div>
            <p className="text-xs text-[var(--lg-text-muted)]">
              {uz
                ? 'Turli hisoblar (har xil UID) maʼlumotlar xavfsizligi uchun hech qachon avtomatik birlashtirilmaydi.'
                : 'Different accounts (different UIDs) are never automatically merged to prevent data leakage.'}
            </p>
          </GlassCard>

          <GlassCard variant="subtle" className="p-4 text-xs text-[var(--lg-text-secondary)] grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <span className="font-medium text-[var(--lg-text)]">UID:</span>{' '}
              <span className="font-mono break-all">{user.uid}</span>
            </div>
            <div>
              <span className="font-medium text-[var(--lg-text)]">{uz ? 'Yaratilgan sana:' : 'Created:'}</span>{' '}
              <span>{user.metadata.creationTime || '—'}</span>
            </div>
          </GlassCard>
        </div>
      )}

      {/* SYNC TAB */}
      {activeTab === 'sync' && (
        <div className="space-y-4">
          {conflicts.length > 0 && (
            <GlassCard className="p-5 border-amber-500/35 space-y-3">
              <div className="flex items-center gap-2 text-amber-500">
                <AlertTriangle className="w-4 h-4" />
                <h3 className="text-sm font-semibold">
                  {uz ? `Sinxronizatsiya ziddiyatlari (${conflicts.length})` : `Sync conflicts (${conflicts.length})`}
                </h3>
              </div>
              <p className="text-xs text-[var(--lg-text-secondary)]">
                {uz
                  ? 'Kundalik, moliya yoki vazifa matni ikkita qurilmada farq qilgan. Qaysi versiyani saqlashni tanlang:'
                  : 'Divergent edits were detected across devices. Choose which version to keep:'}
              </p>
              <div className="space-y-3">
                {conflicts.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-2xl glass-surface-subtle space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[var(--lg-text)] truncate">{c.label}</p>
                      <span className="text-xs text-[var(--lg-text-muted)] uppercase">{c.domain}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-xl border border-[var(--lg-border)] space-y-1">
                        <p className="font-medium text-[var(--lg-text)]">{uz ? 'Qurilmadagi (lokal)' : 'Local device'}</p>
                        <p className="text-[var(--lg-text-secondary)] line-clamp-3">{c.localPreview || '—'}</p>
                      </div>
                      <div className="p-2.5 rounded-xl border border-[var(--lg-border)] space-y-1">
                        <p className="font-medium text-[var(--lg-text)]">{uz ? 'Bulutdagi' : 'Cloud version'}</p>
                        <p className="text-[var(--lg-text-secondary)] line-clamp-3">{c.cloudPreview || '—'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 justify-end">
                      <GlassButton variant="secondary" size="sm" onClick={() => onResolveConflict(c, 'local')}>
                        {c.conflictKind === 'local_delete_vs_cloud_edit'
                          ? uz
                            ? 'Oʻchirilgan holda qoldirish'
                            : 'Keep deleted'
                          : uz
                          ? 'Lokalni saqlash'
                          : 'Keep local'}
                      </GlassButton>
                      <GlassButton variant="primary" size="sm" onClick={() => onResolveConflict(c, 'cloud')}>
                        {c.conflictKind === 'local_delete_vs_cloud_edit'
                          ? uz
                            ? 'Bulutnikini tiklash'
                            : 'Restore cloud'
                          : c.conflictKind === 'delete_vs_edit'
                          ? uz
                            ? 'Oʻchirishni qabul qilish'
                            : 'Accept deletion'
                          : uz
                          ? 'Bulutnikini olish'
                          : 'Use cloud'}
                      </GlassButton>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}

          <GlassCard className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--lg-text)]">
                  {uz ? 'Modullar boʻyicha bulut sinxronizatsiyasi' : 'Per-module cloud sync'}
                </h3>
                <p className="text-xs text-[var(--lg-text-secondary)] mt-0.5">
                  {uz
                    ? 'Qaysi maʼlumotlar bulutga yuborilishini oʻzingiz boshqaring. Katta video, PDF va audio fayllar hech qachon Firestorega yuklanmaydi.'
                    : 'Choose which categories sync to Firestore. Large videos, PDFs, and audio blobs are never uploaded.'}
                </p>
              </div>
              <GlassButton variant="secondary" size="sm" onClick={() => setMigrationOpen(true)} disabled={!user.emailVerified}>
                {uz ? 'Migratsiya / Tekshiruv' : 'Migration / Reconcile'}
              </GlassButton>
            </div>

            <div className="divide-y divide-[var(--lg-border)]">
              {SYNC_MODULE_META.map((item) => (
                <div key={item.key} className="py-3">
                  <GlassSwitch
                    checked={Boolean(syncToggles[item.key])}
                    onChange={(checked) => onToggleModule(item.key, checked)}
                    label={uz ? item.labelUz : item.labelEn}
                    description={uz ? item.descUz : item.descEn}
                  />
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}

      {/* PRIVACY & DATA TAB */}
      {activeTab === 'privacy' && (
        <div className="space-y-4">
          <GlassCard className="p-5 space-y-3.5">
            <h3 className="text-sm font-semibold text-[var(--lg-text)]">
              {uz ? 'Maʼlumotlar nazorati va eksport' : 'Data control & export'}
            </h3>
            <p className="text-xs text-[var(--lg-text-secondary)] leading-relaxed">
              {uz
                ? 'MY LIFE OS oflayn-birinchi (offline-first) arxitekturada ishlaydi. Barcha yozuvlaringizni istalgan payt JSON formatida yuklab olishingiz mumkin.'
                : 'MY LIFE OS is offline-first. You can export all local records as JSON anytime.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {[
                [uz ? 'Vazifalar' : 'Tasks', localSummary.tasksCount],
                [uz ? 'Odatlar' : 'Habits', localSummary.habitsCount],
                [uz ? 'Kundalik' : 'Journal', localSummary.journalCount],
                [uz ? 'Moliya' : 'Transactions', localSummary.transactionsCount],
                [uz ? 'Eslatmalar' : 'Notes', localSummary.notesCount],
                [uz ? 'Mashgʻulot' : 'Fitness', localSummary.workoutsCount],
                [uz ? 'Taʼlim' : 'Learning', localSummary.learningRecordsCount],
                [uz ? 'Kitoblar' : 'Books', localSummary.booksCount],
              ].map(([label, val]) => (
                <div key={String(label)} className="p-3 rounded-2xl glass-surface-subtle">
                  <p className="text-[var(--lg-text-secondary)]">{label}</p>
                  <p className="text-base font-semibold tabular-nums text-[var(--lg-text)] mt-0.5">{val}</p>
                </div>
              ))}
            </div>
            <GlassButton variant="secondary" onClick={handleExportJson}>
              <Download className="w-4 h-4" />
              {uz ? 'Barcha maʼlumotlarni JSON yuklash' : 'Export all data (JSON)'}
            </GlassButton>
          </GlassCard>

          <GlassCard variant="subtle" className="p-5 space-y-2.5 text-xs text-[var(--lg-text-secondary)]">
            <h3 className="text-sm font-semibold text-[var(--lg-text)]">
              {uz ? 'Firebase loyiha maʼlumotlari va kvotalar' : 'Firebase project & free quotas'}
            </h3>
            <p>
              Project: <span className="font-mono text-[var(--lg-text)]">{FIREBASE_PROJECT_ID}</span> · Database:{' '}
              <span className="font-mono text-[var(--lg-text)]">{FIREBASE_DATABASE_ID}</span>
            </p>
            <p>
              {uz
                ? 'Enterprise bepul kunlik limit: 50k oʻqish birligi, 40k yozish birligi, 50k real-time yangilanish birligi.'
                : 'Enterprise free daily caps: 50k read units, 40k write units, 50k real-time update units.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={FIREBASE_CONSOLE_DATA_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[var(--lg-accent)] hover:underline font-medium"
              >
                {uz ? 'Firestore konsoli' : 'Firestore console'}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={FIREBASE_CONSOLE_AUTH_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[var(--lg-accent)] hover:underline font-medium"
              >
                {uz ? 'Authentication sozlamalari' : 'Auth providers'}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </GlassCard>

          <GlassCard className="p-5 border-red-500/30 space-y-3">
            <h3 className="text-sm font-semibold text-red-500 flex items-center gap-2">
              <Trash2 className="w-4 h-4" />
              {uz ? 'Hisobni oʻchirish' : 'Delete account'}
            </h3>
            <p className="text-xs text-[var(--lg-text-secondary)] leading-relaxed">
              {uz
                ? 'Bu amal barcha bulutdagi maʼlumotlaringizni, foydalanuvchi nomingizni va Firebase hisobingizni butunlay oʻchiradi. Qayta tasdiqlash talab qilinadi.'
                : 'This permanently deletes your cloud data, username claim, and Firebase account after re-authentication.'}
            </p>
            <GlassButton variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="w-4 h-4" />
              {uz ? 'Hisob va bulut maʼlumotlarini oʻchirish' : 'Delete account & cloud data'}
            </GlassButton>
          </GlassCard>
        </div>
      )}

      {/* MIGRATION & 3-WAY RECONCILIATION BOTTOM SHEET */}
      <GlassBottomSheet
        open={migrationOpen}
        title={uz ? 'Maʼlumotlarni sinxronlash va koʻchirish' : 'Local-to-Cloud Migration'}
        onClose={() => {
          if (migrationProgress.status !== 'running' && migrationProgress.status !== 'verifying') {
            setMigrationOpen(false);
          }
        }}
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--lg-text-secondary)] leading-relaxed">
            {uz
              ? `Qurilmadagi ${localSummary.totalRecords} ta yozuv aniqlandi. Qurilmadagi nusxa migratsiya tasdiqlanmaguncha oʻchirilmaydi.`
              : `${localSummary.totalRecords} local records detected. Local data is never deleted until migration completes and is verified.`}
          </p>

          {migrationProgress.status !== 'idle' && (
            <div className="p-3.5 rounded-2xl glass-surface-subtle space-y-2">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-medium text-[var(--lg-text)]">
                  {migrationProgress.stepLabel ||
                    (migrationProgress.status === 'interrupted'
                      ? uz
                        ? 'Oldingi migratsiya toʻxtab qolgan — davom ettirishingiz mumkin.'
                        : 'Previous migration was interrupted — ready to resume.'
                      : migrationProgress.status === 'partial'
                      ? uz
                        ? 'Migratsiya qisman yakunlandi.'
                        : 'Migration partially completed.'
                      : migrationProgress.status === 'blocked_by_conflicts'
                      ? uz
                        ? 'Ziddiyatlar hal qilinmaguncha migratsiya yakunlanmaydi.'
                        : 'Migration blocked by unresolved conflicts.'
                      : '')}
                </span>
                <span className="tabular-nums text-[var(--lg-accent)] shrink-0">
                  {migrationProgress.completedUnits}/{migrationProgress.totalUnits}
                </span>
              </div>
              <GlassProgressBar value={migrationProgress.completedUnits} max={migrationProgress.totalUnits} />
              {migrationProgress.skippedModules && migrationProgress.skippedModules.length > 0 && (
                <p className="text-xs text-amber-500">
                  {uz
                    ? `Oʻtkazib yuborilgan katta modullar: ${migrationProgress.skippedModules.join(', ')}`
                    : `Skipped oversized modules: ${migrationProgress.skippedModules.join(', ')}`}
                </p>
              )}
            </div>
          )}

          {migrationProgress.error && (
            <p className="text-xs text-red-500">{sanitizeErrorForDisplay(migrationProgress.error, lang)}</p>
          )}

          <div className="space-y-2.5">
            <GlassButton
              variant="primary"
              className="w-full justify-start text-left"
              loading={migrationProgress.status === 'running' || migrationProgress.status === 'verifying'}
              onClick={async () => {
                await onStartMigration('merge_both');
                setMigrationOpen(false);
              }}
            >
              {uz ? '1. Ikkalasini xavfsiz birlashtirish (tavsiya)' : '1. Merge local & cloud safely (recommended)'}
            </GlassButton>
            <GlassButton
              variant="secondary"
              className="w-full justify-start text-left"
              disabled={migrationProgress.status === 'running' || migrationProgress.status === 'verifying'}
              onClick={async () => {
                await onStartMigration('upload_local');
                setMigrationOpen(false);
              }}
            >
              {uz ? '2. Qurilmadagi maʼlumotlarni bulutga yuklash' : '2. Upload local data to cloud'}
            </GlassButton>
            {hasCloudData && (
              <GlassButton
                variant="ghost"
                className="w-full justify-start text-left"
                disabled={migrationProgress.status === 'running' || migrationProgress.status === 'verifying'}
                onClick={async () => {
                  await onStartMigration('use_cloud');
                  setMigrationOpen(false);
                }}
              >
                {uz ? '3. Bulutdagi maʼlumotlarni yuklab olish' : '3. Restore from cloud'}
              </GlassButton>
            )}
          </div>
        </div>
      </GlassBottomSheet>

      {/* LINK EMAIL/PASSWORD SHEET */}
      <GlassBottomSheet
        open={linkEmailOpen}
        title={uz ? 'Email va parolni ulash' : 'Link Email & Password'}
        onClose={() => setLinkEmailOpen(false)}
      >
        <form onSubmit={handleLinkEmail} className="space-y-3.5">
          <GlassInput
            id="link-email"
            type="email"
            required
            label="Email"
            value={linkEmailVal}
            onChange={(e) => setLinkEmailVal(e.target.value)}
          />
          <GlassInput
            id="link-pass"
            type="password"
            required
            minLength={6}
            label={uz ? 'Yangi parol' : 'New password'}
            value={linkPassVal}
            onChange={(e) => setLinkPassVal(e.target.value)}
          />
          <GlassButton type="submit" variant="primary" className="w-full" loading={secBusy}>
            {uz ? 'Hisobga ulash' : 'Link provider'}
          </GlassButton>
        </form>
      </GlassBottomSheet>

      {/* CHANGE EMAIL SHEET */}
      <GlassBottomSheet
        open={changeEmailOpen}
        title={uz ? 'Email manzilini oʻzgartirish' : 'Change email address'}
        onClose={() => setChangeEmailOpen(false)}
      >
        <form onSubmit={handleChangeEmail} className="space-y-3.5">
          <GlassInput
            id="chg-email"
            type="email"
            required
            label={uz ? 'Yangi email' : 'New email'}
            value={newEmailVal}
            onChange={(e) => setNewEmailVal(e.target.value)}
          />
          <GlassButton type="submit" variant="primary" className="w-full" loading={secBusy}>
            {uz ? 'Tasdiqlash havolasini yuborish' : 'Send verification link'}
          </GlassButton>
        </form>
      </GlassBottomSheet>

      {/* CHANGE PASSWORD SHEET */}
      <GlassBottomSheet
        open={changePassOpen}
        title={uz ? 'Parolni oʻzgartirish' : 'Change password'}
        onClose={() => setChangePassOpen(false)}
      >
        <form onSubmit={handleChangePassword} className="space-y-3.5">
          <GlassInput
            id="chg-pass"
            type="password"
            required
            minLength={6}
            label={uz ? 'Yangi parol (kamida 6 ta belgi)' : 'New password (min 6 chars)'}
            value={newPassVal}
            onChange={(e) => setNewPassVal(e.target.value)}
          />
          <GlassButton type="submit" variant="primary" className="w-full" loading={secBusy}>
            {uz ? 'Parolni yangilash' : 'Update password'}
          </GlassButton>
        </form>
      </GlassBottomSheet>

      {/* DELETE ACCOUNT DIALOG */}
      <GlassDialog
        open={deleteOpen}
        destructive
        title={uz ? 'Hisobni butunlay oʻchirish' : 'Delete account permanently'}
        description={
          uz
            ? 'Barcha bulutdagi maʼlumotlaringiz va foydalanuvchi nomingiz oʻchiriladi. Davom etish uchun DELETE soʻzini kiriting.'
            : 'All cloud documents and your username claim will be permanently removed. Type DELETE to confirm.'
        }
        cancelLabel={uz ? 'Bekor qilish' : 'Cancel'}
        confirmLabel={deleteBusy ? (uz ? 'Oʻchirilmoqda...' : 'Deleting...') : uz ? 'Oʻchirish' : 'Delete'}
        onCancel={() => {
          setDeleteOpen(false);
          setDeleteError(null);
        }}
        onConfirm={handleDeleteAccount}
      >
        <div className="space-y-3">
          {hasPassword && (
            <GlassInput
              id="reauth-pass"
              type="password"
              label={uz ? 'Joriy parol (qayta tasdiqlash uchun)' : 'Current password (for re-authentication)'}
              value={reauthPassword}
              onChange={(e) => setReauthPassword(e.target.value)}
            />
          )}
          <GlassInput
            id="del-confirm"
            label={uz ? 'Tasdiqlash uchun DELETE yozing' : 'Type DELETE to confirm'}
            placeholder="DELETE"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
          />
          {deleteError && (
            <p className="text-xs text-red-500">{sanitizeErrorForDisplay(deleteError, lang)}</p>
          )}
        </div>
      </GlassDialog>
    </div>
  );
};
