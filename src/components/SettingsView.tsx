import React, {useRef, useState} from 'react';
import {Cloud, Download, Lock, Smartphone, Trash2, Upload} from 'lucide-react';
import {AppDataState, Language, NavSection, ThemeMode} from '../types';
import {BackupPreview, clearAllAppData, mergeBackupStates, parseBackupWithPreview} from '../lib/db';
import {clearAllArchiveBlobs} from '../lib/archiveDb';
import {hashPin} from '../lib/crypto';
import {usePWAInstall} from '../hooks/usePWA';
import {copy} from '../lib/i18n';
import {Card, ConfirmDialog, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  activeUid?: string | null;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onReplaceAll: (next: AppDataState) => void;
  onNavigate?: (next: NavSection) => void;
}

export const SettingsView: React.FC<Props> = ({state, activeUid, onUpdate, onReplaceAll, onNavigate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const fileRef = useRef<HTMLInputElement>(null);
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();

  const [message, setMessage] = useState('');
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
  const [backupPreview, setBackupPreview] = useState<BackupPreview | null>(null);

  // PIN Lock setup
  const [pinSheet, setPinSheet] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');

  const exportJSON = () => {
    const nowIso = new Date().toISOString();
    const payload = {
      app: 'MY LIFE OS',
      version: state.version,
      exportedAt: nowIso,
      data: {...state, settings: {...state.settings, lastBackupDate: nowIso}},
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-life-os-backup-${nowIso.slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onUpdate((prev) => ({...prev, settings: {...prev.settings, lastBackupDate: nowIso}}));
    setMessage(lang === 'uz' ? 'Zaxira nusxa (JSON) saqlandi.' : 'Backup JSON file downloaded.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const preview = parseBackupWithPreview(parsed);
      if (!preview) {
        setMessage(lang === 'uz' ? 'Fayl tuzilmasi notoʻgʻri yoki buzilgan.' : 'Invalid or corrupted backup file.');
        return;
      }
      setBackupPreview(preview);
    } catch {
      setMessage(lang === 'uz' ? 'JSON faylini oʻqishda xatolik.' : 'Could not read JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  const applyMergeRestore = () => {
    if (!backupPreview) return;
    onUpdate((prev) => mergeBackupStates(prev, backupPreview.state));
    setBackupPreview(null);
    setMessage(lang === 'uz' ? 'Maʼlumotlar dublikatlarsiz birlashtirildi.' : 'Backup merged safely without duplicates.');
  };

  const applyOverwriteRestore = () => {
    if (!backupPreview) return;
    onReplaceAll(backupPreview.state);
    setBackupPreview(null);
    setMessage(lang === 'uz' ? 'Zaxira nusxa toʻliq tiklandi.' : 'Backup restored completely.');
  };

  const saveNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    if (newPin.length < 4) {
      setPinError(lang === 'uz' ? 'Kamida 4 ta raqam kiriting.' : 'Enter at least 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError(lang === 'uz' ? 'PIN kodlar mos kelmadi.' : 'PINs do not match.');
      return;
    }
    const hashed = await hashPin(newPin);
    onUpdate((prev) => ({
      ...prev,
      settings: {...prev.settings, lockEnabled: true, lockPinHash: hashed},
    }));
    setNewPin('');
    setConfirmPin('');
    setPinSheet(false);
    setMessage(lang === 'uz' ? 'Ilova qulfi (PIN) yoqildi.' : 'PIN lock enabled.');
  };

  const disablePin = () => {
    onUpdate((prev) => ({
      ...prev,
      settings: {...prev.settings, lockEnabled: false, lockPinHash: undefined},
    }));
    setMessage(lang === 'uz' ? 'Ilova qulfi oʻchirildi.' : 'App lock disabled.');
  };

  const toggleNotifs = async () => {
    if (state.settings.notificationsEnabled) {
      onUpdate((prev) => ({...prev, settings: {...prev.settings, notificationsEnabled: false}}));
      return;
    }
    if (typeof Notification === 'undefined') {
      setMessage(lang === 'uz' ? 'Brauzer bildirishnomalarni qoʻllab-quvvatlamaydi.' : 'Notifications unsupported in this browser.');
      return;
    }
    const res = await Notification.requestPermission();
    onUpdate((prev) => ({...prev, settings: {...prev.settings, notificationsEnabled: res === 'granted'}}));
    if (res !== 'granted') {
      setMessage(lang === 'uz' ? 'Bildirishnoma ruxsati berilmadi.' : 'Notification permission was denied.');
    }
  };

  const handleDeleteAll = async () => {
    await clearAllArchiveBlobs();
    const fresh = await clearAllAppData(activeUid ?? null);
    onReplaceAll(fresh);
    setConfirmStep(0);
    setMessage(lang === 'uz' ? 'Barcha maʼlumotlar va arxiv fayllari oʻchirildi.' : 'All local app data and archive files deleted.');
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {lang === 'uz' ? 'Til, koʻrinish, xavfsizlik, zaxira va shaxsiylashtirish' : 'Language, appearance, security, backup & preferences'}
        </p>
        <h1 className="os-page-title mt-0.5">
          {lang === 'uz' ? 'Sozlamalar va maxfiylik' : 'Settings & Privacy'}
        </h1>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-sm text-[var(--lg-accent)]">
          {message}
        </div>
      )}

      {onNavigate && (
        <Card className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5 text-[var(--lg-accent)]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'uz' ? 'Hisob va bulut sinxronizatsiyasi' : 'Account & Cloud Sync'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {lang === 'uz'
                  ? 'Google Sign-In, Email/Parol, zaxira nusxa va qurilmalararo sinxronlash'
                  : 'Google Sign-In, Email/Password, migration & multi-device sync'}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => onNavigate('account')} className={primaryBtnCls}>
            {lang === 'uz' ? 'Ochish' : 'Open'}
          </button>
        </Card>
      )}

      {/* Language & Theme */}
      <Card className="p-5 space-y-5">
        <div className="space-y-2">
          <label className={labelCls}>{lang === 'uz' ? 'Ilova tili' : 'Language'}</label>
          <div className="grid grid-cols-2 gap-2">
            {([['uz', 'Oʻzbekcha (Lotin)'], ['en', 'English']] as [Language, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onUpdate((prev) => ({...prev, settings: {...prev.settings, language: id}}))}
                className={`min-h-[44px] rounded-xl text-sm font-medium border cursor-pointer ${
                  state.settings.language === id
                    ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                    : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className={labelCls}>{lang === 'uz' ? 'Mavzu' : 'Theme'}</label>
          <div className="grid grid-cols-3 gap-2">
            {([['light', 'Yorugʻ', 'Light'], ['dark', 'Tungi', 'Dark'], ['system', 'Tizim', 'System']] as [ThemeMode, string, string][]).map(([id, uz, en]) => (
              <button
                key={id}
                type="button"
                onClick={() => onUpdate((prev) => ({...prev, settings: {...prev.settings, theme: id}}))}
                className={`min-h-[44px] rounded-xl text-sm font-medium border cursor-pointer ${
                  state.settings.theme === id
                    ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                    : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
                }`}
              >
                {lang === 'uz' ? uz : en}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Vaqt formati' : 'Time format'}</label>
            <select
              className={inputCls}
              value={state.settings.timeFormat}
              onChange={(e) => onUpdate((prev) => ({...prev, settings: {...prev.settings, timeFormat: e.target.value as '24h' | '12h'}}))}
            >
              <option value="24h">24-soat (19:00)</option>
              <option value="12h">12-soat (7:00 PM)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Hafta boshi' : 'Week starts'}</label>
            <select
              className={inputCls}
              value={state.settings.weekStartDay}
              onChange={(e) => onUpdate((prev) => ({...prev, settings: {...prev.settings, weekStartDay: e.target.value as 'mon' | 'sun'}}))}
            >
              <option value="mon">{lang === 'uz' ? 'Dushanba' : 'Monday'}</option>
              <option value="sun">{lang === 'uz' ? 'Yakshanba' : 'Sunday'}</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Asosiy valyuta' : 'Currency'}</label>
            <input className={inputCls} value="UZS (soʻm)" readOnly />
          </div>
        </div>
      </Card>

      {/* Targets & Alerts */}
      <Card className="p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {lang === 'uz' ? 'Kunlik maqsadlar va signallar' : 'Daily Targets & Alerts'}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Suv (ml)' : 'Water (ml)'}</label>
            <input type="number" min={500} step={250} className={inputCls} value={state.settings.dailyWaterGoalMl} onChange={(e) => onUpdate((prev) => ({...prev, settings: {...prev.settings, dailyWaterGoalMl: Math.max(500, Number(e.target.value) || 2000)}}))} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'English (daq)' : 'English (min)'}</label>
            <input type="number" min={10} step={5} className={inputCls} value={state.settings.dailyEnglishGoalMin} onChange={(e) => onUpdate((prev) => ({...prev, settings: {...prev.settings, dailyEnglishGoalMin: Math.max(10, Number(e.target.value) || 30)}}))} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Boʻsh vaqt (daq)' : 'Daily budget (min)'}</label>
            <input type="number" min={60} step={30} className={inputCls} value={state.settings.dailyAvailableMinutes} onChange={(e) => onUpdate((prev) => ({...prev, settings: {...prev.settings, dailyAvailableMinutes: Math.max(60, Number(e.target.value) || 360)}}))} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Yoshingiz' : 'Age'}</label>
            <input type="number" min={10} max={100} className={inputCls} value={state.settings.userAge ?? ''} onChange={(e) => onUpdate((prev) => ({...prev, settings: {...prev.settings, userAge: e.target.value ? Number(e.target.value) : undefined}}))} placeholder="—" />
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-white/[0.08] text-sm">
          {[
            {label: lang === 'uz' ? 'Bildirishnomalar' : 'Notifications', val: state.settings.notificationsEnabled, onToggle: () => void toggleNotifs()},
            {label: lang === 'uz' ? 'Tovush (Focus taymer)' : 'Sound alerts', val: state.settings.soundEnabled, onToggle: () => onUpdate((p) => ({...p, settings: {...p.settings, soundEnabled: !p.settings.soundEnabled}}))},
            {label: lang === 'uz' ? 'Tebranish (Vibration)' : 'Vibration', val: state.settings.vibrationEnabled, onToggle: () => onUpdate((p) => ({...p, settings: {...p.settings, vibrationEnabled: !p.settings.vibrationEnabled}}))},
          ].map((row) => (
            <div key={row.label} className="py-3 flex items-center justify-between">
              <span className="text-slate-800 dark:text-slate-200">{row.label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={row.val}
                aria-label={row.label}
                onClick={row.onToggle}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${row.val ? 'bg-[var(--lg-accent)]' : 'bg-slate-300 dark:bg-slate-700'}`}
              >
                <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${row.val ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
          ))}
        </div>
      </Card>

      {/* Application Lock & Security */}
      <Card className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Lock className="w-4 h-4 text-[var(--lg-accent)]" />
              {lang === 'uz' ? 'Ilova qulfi (PIN)' : 'Application Lock (PIN)'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'uz'
                ? 'PIN kod ochiq matn sifatida emas, SHA-256 xesh koʻrinishida saqlanadi. Barmoq izi qulfi uchun mahalliy Android BiometricPrompt kerak.'
                : 'PIN is stored strictly as a salted SHA-256 hash. Biometric unlock requires native Android BiometricPrompt.'}
            </p>
          </div>
          {state.settings.lockEnabled ? (
            <button type="button" onClick={disablePin} className={secondaryBtnCls}>
              {lang === 'uz' ? 'Oʻchirish' : 'Disable'}
            </button>
          ) : (
            <button type="button" onClick={() => setPinSheet(true)} className={primaryBtnCls}>
              {lang === 'uz' ? 'PIN oʻrnatish' : 'Set PIN'}
            </button>
          )}
        </div>
        {state.settings.lockEnabled && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button type="button" onClick={() => setPinSheet(true)} className="text-xs font-medium text-[var(--lg-accent)] underline cursor-pointer">
              {lang === 'uz' ? 'PIN kodni oʻzgartirish' : 'Change PIN'}
            </button>
            <select
              className={`${inputCls} w-auto min-h-[38px] py-1 text-xs`}
              value={state.settings.lockTimeoutMin}
              onChange={(e) => onUpdate((prev) => ({...prev, settings: {...prev.settings, lockTimeoutMin: Number(e.target.value)}}))}
            >
              <option value={1}>{lang === 'uz' ? '1 daqiqadan keyin' : 'Lock after 1m'}</option>
              <option value={5}>{lang === 'uz' ? '5 daqiqadan keyin' : 'Lock after 5m'}</option>
              <option value={15}>{lang === 'uz' ? '15 daqiqadan keyin' : 'Lock after 15m'}</option>
              <option value={30}>{lang === 'uz' ? '30 daqiqadan keyin' : 'Lock after 30m'}</option>
            </select>
          </div>
        )}
      </Card>

      {/* Backup & Restore with Preview */}
      <Card className="p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Zaxira nusxa va tiklash' : 'Backup & Restore'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {state.settings.lastBackupDate
              ? `${lang === 'uz' ? 'Oxirgi zaxira:' : 'Last backup:'} ${state.settings.lastBackupDate.slice(0, 16).replace('T', ' ')}`
              : lang === 'uz'
              ? 'Hali zaxira nusxa olinmagan.'
              : 'No backup exported yet.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportJSON} className={secondaryBtnCls}>
            <Download className="w-4 h-4" />
            {lang === 'uz' ? 'JSON zaxira yuklab olish' : 'Export JSON backup'}
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className={secondaryBtnCls}>
            <Upload className="w-4 h-4" />
            {lang === 'uz' ? 'Zaxiradan tiklash' : 'Import backup'}
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={handleImport} />
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-white/[0.09]">
          <button
            type="button"
            onClick={() => setConfirmStep(1)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            {lang === 'uz' ? 'Barcha maʼlumotlarni oʻchirish' : 'Delete all app data'}
          </button>
        </div>
      </Card>

      {/* Install & Honest Native Android Info */}
      <Card className="p-5 space-y-3">
        <div className="flex items-start gap-3">
          <Smartphone className="w-5 h-5 text-[var(--lg-accent)] mt-0.5 shrink-0" />
          <div className="space-y-1.5 flex-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'MY LIFE OS haqida (Poco X6 Pro / Android)' : 'About MY LIFE OS'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {isInstalled
                ? lang === 'uz'
                  ? 'Ilova oʻrnatilgan rejimda ishlayapti va oflayn saqlash faol.'
                  : 'Running in installed standalone mode with offline persistence.'
                : lang === 'uz'
                ? 'Brauzer versiyasi (PWA v2.0). Mahalliy Android .apk fayli, bosh ekran vidjeti (AppWidget), boshqa ilovalarni bloklash, tizim darajasidagi AlarmManager va barmoq izi qulfi uchun alohida Kotlin/Android Studio loyihasi kerak boʻladi.'
                : 'Offline-first PWA v2.0. Native APK compilation, Android home-screen widgets, app blocking, AlarmManager alarms, and BiometricPrompt require a native Kotlin Android build.'}
            </p>
            {isIOS && <p className="text-xs text-slate-500">iOS Safari: Share → Add to Home Screen.</p>}
            {!isInstalled && isInstallable && (
              <button type="button" onClick={() => void install()} className={`${primaryBtnCls} mt-2`}>
                <Download className="w-4 h-4" />
                {t.installApp}
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Backup Preview Sheet */}
      <Sheet open={Boolean(backupPreview)} title={lang === 'uz' ? 'Zaxira faylini tekshirish' : 'Preview Backup Before Restore'} onClose={() => setBackupPreview(null)}>
        {backupPreview && (
          <div className="space-y-4 text-sm">
            <p className="text-xs text-slate-500 tabular-nums">
              {backupPreview.exportedAt ? `${lang === 'uz' ? 'Sana:' : 'Exported:'} ${backupPreview.exportedAt.slice(0, 16).replace('T', ' ')}` : 'MY LIFE OS JSON Backup'}
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Vazifalar:' : 'Tasks:'} <strong>{backupPreview.counts.tasks}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Odatlar:' : 'Habits:'} <strong>{backupPreview.counts.habits}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Mashgʻulot:' : 'Workouts:'} <strong>{backupPreview.counts.workouts}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Qayd / Kundalik:' : 'Notes/Journal:'} <strong>{backupPreview.counts.notesAndJournal}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Ilm:' : 'Learning:'} <strong>{backupPreview.counts.learningItems}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Moliya:' : 'Finance:'} <strong>{backupPreview.counts.transactions}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Maqsadlar:' : 'Goals:'} <strong>{backupPreview.counts.goals}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Fokus / Eslatma:' : 'Focus/Reminders:'} <strong>{backupPreview.counts.focusSessions + backupPreview.counts.reminders}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Ikkinchi miya:' : 'Second Brain:'} <strong>{backupPreview.counts.brainNotes}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Loyihalar:' : 'Projects:'} <strong>{backupPreview.counts.projects}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Koʻnikmalar:' : 'Skills:'} <strong>{backupPreview.counts.skills}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Qarorlar:' : 'Decisions:'} <strong>{backupPreview.counts.decisions}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Vaqt auditi:' : 'Time Records:'} <strong>{backupPreview.counts.timeRecords}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Aktiv / Arxiv / Tarix:' : 'Assets/Archive/Timeline:'} <strong>{backupPreview.counts.assets}/{backupPreview.counts.archiveFiles}/{backupPreview.counts.timelineEntries}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Xavfsiz rejim (qoida/hodisa):' : 'Safe Mode (rules/events):'} <strong>{backupPreview.counts.safeKeywords}/{backupPreview.counts.safeEvents}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle">{lang === 'uz' ? 'Telefon ilova / Qazo qayd:' : 'Apps / Qaza logs:'} <strong>{backupPreview.counts.wellbeingApps}/{backupPreview.counts.qazaLogs}</strong></div>
              <div className="p-2.5 rounded-xl glass-surface-subtle col-span-2">{lang === 'uz' ? 'Ingliz akademiyasi qoralamalari:' : 'English Academy drafts:'} <strong>{backupPreview.counts.academyDrafts}</strong></div>
            </div>
            <p className="text-xs text-slate-500">
              {lang === 'uz'
                ? '“Birlashtirish” mavjud maʼlumotlarni oʻchirmasdan yangilarini dublikatsiz qoʻshadi.'
                : 'Merge keeps existing data and adds missing records without duplicates.'}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-end">
              <button type="button" onClick={() => setBackupPreview(null)} className={secondaryBtnCls}>{t.cancel}</button>
              <button type="button" onClick={applyOverwriteRestore} className="min-h-[44px] px-4 rounded-xl border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 text-sm font-medium cursor-pointer">
                {lang === 'uz' ? 'Ustiga yozish' : 'Overwrite'}
              </button>
              <button type="button" onClick={applyMergeRestore} className={primaryBtnCls}>
                {lang === 'uz' ? 'Birlashtirish' : 'Merge safely'}
              </button>
            </div>
          </div>
        )}
      </Sheet>

      {/* PIN Setup Sheet */}
      <Sheet open={pinSheet} title={lang === 'uz' ? 'PIN kodni oʻrnatish' : 'Set App Lock PIN'} onClose={() => setPinSheet(false)}>
        <form onSubmit={(e) => void saveNewPin(e)} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Yangi PIN (4–8 raqam)' : 'New PIN (4–8 digits)'}</label>
            <input type="password" inputMode="numeric" maxLength={8} className={`${inputCls} tracking-widest`} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))} required />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'PIN kodni takrorlang' : 'Confirm PIN'}</label>
            <input type="password" inputMode="numeric" maxLength={8} className={`${inputCls} tracking-widest`} value={confirmPin} onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))} required />
          </div>
          {pinError && <p className="text-xs text-red-700 dark:text-red-400">{pinError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPinSheet(false)} className={secondaryBtnCls}>{t.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.save}</button>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={confirmStep === 1}
        title={lang === 'uz' ? 'Ishonchingiz komilmi?' : 'Are you sure?'}
        description={lang === 'uz' ? 'Barcha shaxsiy maʼlumotlar oʻchiriladi. Avval JSON zaxira oling.' : 'All local records will be erased. Export a backup first.'}
        confirmLabel={lang === 'uz' ? 'Davom etish' : 'Continue'}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => setConfirmStep(2)}
        onCancel={() => setConfirmStep(0)}
      />
      <ConfirmDialog
        open={confirmStep === 2}
        title={lang === 'uz' ? 'Yakuniy tasdiqlash' : 'Final Confirmation'}
        description={lang === 'uz' ? 'Bu amalni ortga qaytarib boʻlmaydi.' : 'This cannot be undone.'}
        confirmLabel={lang === 'uz' ? 'Ha, barchasini oʻchirish' : 'Erase everything'}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => void handleDeleteAll()}
        onCancel={() => setConfirmStep(0)}
      />
    </div>
  );
};
