import React, {useState} from 'react';
import {User} from 'firebase/auth';
import {Sparkles, CheckCircle2} from 'lucide-react';
import {Language, ThemeMode, UserProfileDoc} from '../types';
import {GlassCard, GlassButton, GlassInput, GlassDropdown} from './glass';
import {checkUsernameAvailability, saveUserProfileWithUsername} from '../lib/authService';

const TIME_ZONES = [
  'Asia/Tashkent',
  'Asia/Samarkand',
  'Europe/Istanbul',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'UTC',
];

interface OnboardingWelcomeModalProps {
  user: User;
  profile: UserProfileDoc | null;
  lang: Language;
  isOnline: boolean;
  onProfileSaved: (updated: UserProfileDoc) => void;
  onLanguageChange: (lang: Language) => void;
  onThemeChange: (theme: ThemeMode) => void;
  onNotify: (msg: string, tone?: 'accent' | 'danger' | 'neutral') => void;
}

export function OnboardingWelcomeModal({
  user,
  profile,
  lang,
  isOnline,
  onProfileSaved,
  onLanguageChange,
  onThemeChange,
  onNotify,
}: OnboardingWelcomeModalProps) {
  const uz = lang === 'uz';
  const [name, setName] = useState(
    profile?.displayName || user.displayName || user.email?.split('@')[0] || ''
  );
  const [username, setUsername] = useState(profile?.username || '');
  const [photoUrl, setPhotoUrl] = useState(profile?.photoUrl || user.photoURL || '');
  const [selectedLang, setSelectedLang] = useState<Language>(
    profile?.preferredLanguage || lang
  );
  const [selectedTheme, setSelectedTheme] = useState<ThemeMode>(
    profile?.themePreference || 'light'
  );
  const [selectedTz, setSelectedTz] = useState(
    profile?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tashkent'
  );
  const [usernameStatus, setUsernameStatus] = useState<{
    checking?: boolean;
    available?: boolean;
    message?: string;
  }>({});
  const [saving, setSaving] = useState(false);

  const handleCheckUsername = async () => {
    if (!username.trim() || !isOnline) return;
    setUsernameStatus({checking: true});
    try {
      const res = await checkUsernameAvailability(username, user.uid, selectedLang);
      setUsernameStatus({
        checking: false,
        available: res.available,
        message: res.error || (uz ? 'Bu foydalanuvchi nomi boʻsh va mavjud!' : 'Username is available!'),
      });
    } catch {
      setUsernameStatus({
        checking: false,
        available: false,
        message: uz ? 'Tekshirib boʻlmadi.' : 'Could not verify availability.',
      });
    }
  };

  const handleComplete = async (skipOptional = false) => {
    if (!name.trim()) {
      onNotify(uz ? 'Iltimos, ismingizni kiriting.' : 'Please enter your name.', 'danger');
      return;
    }
    setSaving(true);
    try {
      const updated = await saveUserProfileWithUsername(
        user,
        {
          displayName: name.trim(),
          username: skipOptional ? undefined : username.trim() || undefined,
          photoUrl: skipOptional ? undefined : photoUrl.trim() || undefined,
          preferredLanguage: selectedLang,
          themePreference: selectedTheme,
          timeZone: selectedTz,
          onboardingCompleted: true,
        },
        profile?.username
      );
      onLanguageChange(selectedLang);
      onThemeChange(selectedTheme);
      onProfileSaved(updated);
      onNotify(
        uz
          ? 'Xush kelibsiz! Profilingiz muvaffaqiyatli sozlandi.'
          : 'Welcome! Your profile has been successfully set up.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <GlassCard variant="elevated" className="p-6 md:p-8 space-y-6 shadow-2xl border border-[var(--lg-border)]">
          <div className="text-center space-y-2">
            <div className="inline-flex p-3 rounded-2xl bg-[var(--lg-accent)]/10 text-[var(--lg-accent)] mb-1">
              <Sparkles className="w-8 h-8 animate-pulse" />
            </div>
            <h1 className="text-2xl font-bold text-[var(--lg-text)]">
              {uz ? 'MY LIFE OS ga xush kelibsiz!' : 'Welcome to MY LIFE OS!'}
            </h1>
            <p className="text-sm text-[var(--lg-text-secondary)]">
              {uz
                ? 'Ilovani toʻliq ishga tushirishdan oldin ismingiz va shaxsiy sozlamalaringizni kiriting.'
                : 'Please set up your name and preferences before getting started.'}
            </p>
          </div>

          <div className="space-y-4">
            <GlassInput
              id="welcome-name"
              label={uz ? 'Ism / Familiya (Majburiy)' : 'Full Name (Required)'}
              placeholder={uz ? 'Masalan: Alisher Navoiy' : 'e.g. John Doe'}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
            />

            <div className="space-y-1.5">
              <div className="flex items-end gap-2">
                <GlassInput
                  id="welcome-username"
                  label={uz ? 'Foydalanuvchi nomi (ixtiyoriy)' : 'Username (optional)'}
                  placeholder="alisher_dev"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value.toLowerCase());
                    setUsernameStatus({checking: false});
                  }}
                  maxLength={30}
                />
                <GlassButton
                  variant="secondary"
                  loading={usernameStatus.checking}
                  onClick={handleCheckUsername}
                  disabled={!isOnline || !username.trim()}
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
              id="welcome-photo"
              type="url"
              label={uz ? 'Profil rasmi havolasi (https://, ixtiyoriy)' : 'Profile Photo URL (https://, optional)'}
              placeholder="https://..."
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              maxLength={500}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <GlassDropdown
                label={uz ? 'Asosiy til' : 'Preferred Language'}
                value={selectedLang}
                onChange={(v) => setSelectedLang(v === 'en' ? 'en' : 'uz')}
                options={[
                  {value: 'uz', label: 'Oʻzbekcha'},
                  {value: 'en', label: 'English'},
                ]}
              />
              <GlassDropdown
                label={uz ? 'Mavzu rejimi' : 'Theme Mode'}
                value={selectedTheme}
                onChange={(v) => setSelectedTheme(v as ThemeMode)}
                options={[
                  {value: 'light', label: uz ? 'Yorugʻ (Light)' : 'Light'},
                  {value: 'dark', label: uz ? 'Qorongʻu (Dark)' : 'Dark'},
                  {value: 'system', label: uz ? 'Tizim (System)' : 'System'},
                ]}
              />
            </div>

            <GlassDropdown
              label={uz ? 'Vaqt mintaqasi' : 'Time Zone'}
              value={TIME_ZONES.includes(selectedTz) ? selectedTz : 'Asia/Tashkent'}
              onChange={setSelectedTz}
              options={TIME_ZONES.map((tz) => ({value: tz, label: tz}))}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <GlassButton
              variant="primary"
              className="flex-1 py-3 text-base font-semibold"
              loading={saving}
              onClick={() => handleComplete(false)}
            >
              <CheckCircle2 className="w-5 h-5 mr-2" />
              {uz ? 'Saqlash va Boshlash' : 'Save & Get Started'}
            </GlassButton>
            <GlassButton
              variant="ghost"
              disabled={saving}
              onClick={() => handleComplete(true)}
            >
              {uz ? 'Oʻtkazib yuborish' : 'Skip Optional'}
            </GlassButton>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
