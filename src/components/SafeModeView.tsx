import React, {useId, useMemo, useRef, useState} from 'react';
import {AlertTriangle, CheckCircle2, Pencil, Plus, Shield, ShieldAlert, Trash2, X} from 'lucide-react';
import {AppDataState, NavSection, SafeKeyword, SafeModeEvent, SafeSensitivity} from '../types';
import {detectSafeModeMatch} from '../lib/safeModeEngine';
import {dateOffsetISO, genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {
  Card,
  ConfirmDialog,
  EmptyState,
  Sheet,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
  useDialogA11y,
} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigate: (section: NavSection) => void;
}

const noop = () => {};

export const SafeModeView: React.FC<Props> = ({state, onUpdate, onNavigate}) => {
  const lang = state.settings.language;
  const warningRef = useRef<HTMLDivElement | null>(null);
  const warningTitleId = useId();
  const warningDescId = useId();
  const warningRuleId = useId();
  const t = copy[lang];
  const sm = state.safeMode;
  const today = todayISO();
  const weekCutoff = dateOffsetISO(-6, today);

  const [newKeyword, setNewKeyword] = useState('');
  const [editingKw, setEditingKw] = useState<SafeKeyword | null>(null);
  const [editKwTerm, setEditKwTerm] = useState('');
  const [deleteKwId, setDeleteKwId] = useState<string | null>(null);

  const [newExcludedKw, setNewExcludedKw] = useState('');
  const [newExcludedApp, setNewExcludedApp] = useState('');

  // Local text guard test input (never persisted!)
  const [checkText, setCheckText] = useState('');
  const [checkApp, setCheckApp] = useState('');
  const [checkStatus, setCheckStatus] = useState<string>('');
  const [warningEventId, setWarningEventId] = useState<string | null>(null);
  const [warningRuleLabel, setWarningRuleLabel] = useState<string>('');
  const [clearEventsOpen, setClearEventsOpen] = useState(false);

  useDialogA11y({
    open: Boolean(warningEventId),
    onClose: noop,
    allowEscape: false,
    containerRef: warningRef,
  });

  const todayCount = useMemo(() => sm.events.filter((e) => e.date === today && !e.falsePositive).length, [sm.events, today]);
  const weekCount = useMemo(() => sm.events.filter((e) => e.date >= weekCutoff && !e.falsePositive).length, [sm.events, weekCutoff]);
  const lastEvent = sm.events[0];
  const activeKeywordCount = sm.keywords.filter((k) => k.enabled).length;

  const addKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newKeyword.trim().toLowerCase();
    if (!cleaned) return;
    if (sm.keywords.some((k) => k.term.toLowerCase() === cleaned)) {
      setNewKeyword('');
      return;
    }
    const item: SafeKeyword = {
      id: genId('kw'),
      term: cleaned,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      safeMode: {...prev.safeMode, keywords: [item, ...prev.safeMode.keywords]},
    }));
    setNewKeyword('');
  };

  const saveEditKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKw) return;
    const cleaned = editKwTerm.trim().toLowerCase();
    if (!cleaned) return;
    onUpdate((prev) => ({
      ...prev,
      safeMode: {
        ...prev.safeMode,
        keywords: prev.safeMode.keywords.map((k) => (k.id === editingKw.id ? {...k, term: cleaned} : k)),
      },
    }));
    setEditingKw(null);
  };

  const addExcludedKw = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newExcludedKw.trim().toLowerCase();
    if (!cleaned || sm.excludedKeywords.includes(cleaned)) return;
    onUpdate((prev) => ({
      ...prev,
      safeMode: {...prev.safeMode, excludedKeywords: [...prev.safeMode.excludedKeywords, cleaned]},
    }));
    setNewExcludedKw('');
  };

  const addExcludedApp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newExcludedApp.trim();
    if (!cleaned || sm.excludedApps.includes(cleaned)) return;
    onUpdate((prev) => ({
      ...prev,
      safeMode: {...prev.safeMode, excludedApps: [...prev.safeMode.excludedApps, cleaned]},
    }));
    setNewExcludedApp('');
  };

  /**
   * Local Safe Mode guard check:
   * - Runs strictly in memory on the device
   * - If matched: immediately clears input and logs ONLY metadata (rule label + timestamp)
   * - NEVER stores private scanned text
   */
  const runLocalGuardCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkText.trim()) return;
    const res = detectSafeModeMatch(checkText, sm, checkApp || undefined);
    // Wipe sensitive draft text immediately from React state
    setCheckText('');

    if (res.matched && res.matchedRuleLabel) {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const evt: SafeModeEvent = {
        id: genId('sme'),
        date: todayISO(),
        time: hhmm,
        source: 'in_app_guard',
        matchedRuleLabel: res.matchedRuleLabel,
        sensitivity: sm.sensitivity,
        falsePositive: false,
        actionTaken: 'warning_shown',
        createdAt: now.toISOString(),
      };
      onUpdate((prev) => ({
        ...prev,
        safeMode: {...prev.safeMode, events: [evt, ...prev.safeMode.events].slice(0, 200)},
        notificationCenter: {
          ...prev.notificationCenter,
          logs: [
            {
              id: genId('nlog'),
              category: 'safeMode' as const,
              title: lang === 'uz' ? 'Xavfsiz rejim ogohlantirishi' : 'Safe Mode Alert',
              message: lang === 'uz' ? `Qoida ishga tushdi: ${res.matchedRuleLabel}` : `Rule triggered: ${res.matchedRuleLabel}`,
              scheduledDate: evt.date,
              scheduledTime: evt.time,
              status: 'fired' as const,
              priority: 'high' as const,
              createdAt: now.toISOString(),
            },
            ...prev.notificationCenter.logs,
          ].slice(0, 200),
        },
      }));
      setWarningEventId(evt.id);
      setWarningRuleLabel(res.matchedRuleLabel);
      setCheckStatus('');
    } else {
      setCheckStatus(
        sm.enabled
          ? lang === 'uz'
            ? 'Xavfsiz — hech qanday qoida mos kelmadi. Kiritilgan matn saqlanmadi.'
            : 'Clear — no rule matched. Scanned text was discarded immediately.'
          : lang === 'uz'
          ? 'Xavfsiz rejim oʻchirilgan.'
          : 'Safe Mode is currently disabled.',
      );
    }
  };

  const toggleFalsePositive = (eventId: string) => {
    onUpdate((prev) => ({
      ...prev,
      safeMode: {
        ...prev.safeMode,
        events: prev.safeMode.events.map((ev) => (ev.id === eventId ? {...ev, falsePositive: !ev.falsePositive} : ev)),
      },
    }));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Maxfiylikka asoslangan mahalliy himoya' : 'Privacy-first local content guard'}
          </p>
          <h1 className="os-page-title mt-0.5">
            {lang === 'uz' ? 'Xavfsiz rejim' : 'Safe Mode'}
          </h1>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={sm.enabled}
          onClick={() => onUpdate((prev) => ({...prev, safeMode: {...prev.safeMode, enabled: !prev.safeMode.enabled}}))}
          className={`min-h-[44px] px-4 rounded-xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
            sm.enabled
              ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
              : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Shield className="w-4 h-4" />
          {sm.enabled ? (lang === 'uz' ? 'Himoya faol' : 'Enabled') : (lang === 'uz' ? 'Oʻchirilgan' : 'Disabled')}
        </button>
      </div>

      {/* Status Dashboard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Bugun' : 'Today'}</p>
          <p className="text-2xl font-bold tabular-nums mt-0.5">{todayCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Bu hafta' : 'This week'}</p>
          <p className="text-2xl font-bold tabular-nums mt-0.5">{weekCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Faol kalit soʻz' : 'Active rules'}</p>
          <p className="text-2xl font-bold tabular-nums mt-0.5">{activeKeywordCount}/{sm.keywords.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Oxirgi hodisa' : 'Last event'}</p>
          <p className="text-sm font-semibold tabular-nums mt-1.5 truncate">
            {lastEvent ? `${lastEvent.date} ${lastEvent.time}` : '—'}
          </p>
        </Card>
      </div>

      {/* Android Accessibility Permission Honesty Card */}
      <Card className="p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <p className="font-semibold text-slate-900 dark:text-slate-100">
            {sm.accessibilityConnected
              ? lang === 'uz'
                ? 'Android Accessibility Service ulangan'
                : 'Android Accessibility Service connected'
              : lang === 'uz'
              ? 'Boshqa ilovalarni kuzatish: veb/PWA rejimida ulanmagan'
              : 'Cross-app monitoring: inactive in browser/PWA mode'}
          </p>
          <p>
            {lang === 'uz'
              ? 'Ushbu veb/PWA versiya boshqa ilovalar ekranini oʻqiy olmaydi. Boshqa ilovalardagi matnni qurilma ichida aniqlash uchun alohida Android APK va Accessibility Service ruxsati kerak (tayyor Kotlin namunasi loyihaning android-integration/ papkasida). Rasm, video, himoyalangan (FLAG_SECURE) oynalar va parol maydonlari tekshirilmaydi.'
              : 'This browser/PWA build cannot inspect text in other apps. Cross-app detection requires the native Android APK with AccessibilityService permission (Kotlin reference provided in android-integration/). Images, videos, FLAG_SECURE screens, and password fields are not scanned.'}
          </p>
          <p className="text-slate-500">
            {lang === 'uz'
              ? 'Maxfiylik kafolati: tekshirilgan matnlar, parollar yoki skrinshotlar hech qayerga yuborilmaydi va tarixda saqlanmaydi.'
              : 'Privacy guarantee: scanned text, passwords, and screenshots are never uploaded or stored in event history.'}
          </p>
        </div>
      </Card>

      {/* Sensitivity & Local In-App Guard Check */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Aniqlash sezgirligi' : 'Detection sensitivity'}
          </h2>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {id: 'low', uz: 'Past', en: 'Low', descUz: 'Aniq soʻz', descEn: 'Exact word'},
                {id: 'medium', uz: 'Oʻrta', en: 'Medium', descUz: 'Variatsiya', descEn: 'Variations'},
                {id: 'high', uz: 'Yuqori', en: 'High', descUz: 'Ajratilgan', descEn: 'Strict'},
              ] as {id: SafeSensitivity; uz: string; en: string; descUz: string; descEn: string}[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdate((prev) => ({...prev, safeMode: {...prev.safeMode, sensitivity: opt.id}}))}
                className={`min-h-[54px] p-2 rounded-xl border text-center cursor-pointer transition-colors ${
                  sm.sensitivity === opt.id
                    ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                    : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
                }`}
              >
                <p className="text-xs font-semibold">{lang === 'uz' ? opt.uz : opt.en}</p>
                <p className={`text-[11px] mt-0.5 ${sm.sensitivity === opt.id ? 'text-emerald-100' : 'text-slate-400'}`}>
                  {lang === 'uz' ? opt.descUz : opt.descEn}
                </p>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {lang === 'uz'
              ? 'Oʻrta/Yuqori daraja harf takrorlanishi va oddiy belgi almashtirishlarini (masalan: @→a, 0→o, p.o.r.n) qurilma ichida aniqlaydi.'
              : 'Medium/High detect repeated characters and basic substitutions (e.g. @→a, 0→o, separated letters) locally.'}
          </p>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Mahalliy matn tekshiruvi (sinov)' : 'Local text guard check'}
          </h2>
          <form onSubmit={runLocalGuardCheck} className="space-y-2.5">
            <input
              className={inputCls}
              value={checkApp}
              onChange={(e) => setCheckApp(e.target.value)}
              placeholder={lang === 'uz' ? 'Ilova nomi (ixtiyoriy, istisno tekshirish uchun)' : 'App name (optional exclusion check)'}
            />
            <div className="flex gap-2">
              <input
                className={inputCls}
                value={checkText}
                onChange={(e) => setCheckText(e.target.value)}
                placeholder={lang === 'uz' ? 'Matnni tekshirish (saqlanmaydi)...' : 'Test text (never saved)...'}
              />
              <button type="submit" className={`${primaryBtnCls} shrink-0`}>
                {lang === 'uz' ? 'Tekshir' : 'Check'}
              </button>
            </div>
          </form>
          {checkStatus && (
            <p className="text-xs text-[var(--lg-accent)] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {checkStatus}
            </p>
          )}
        </Card>
      </div>

      {/* Keyword Management */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Kalit soʻzlar roʻyxati' : 'Protected keywords'}
          </h2>
          <form onSubmit={addKeyword} className="flex gap-2">
            <input
              className={`${inputCls} min-h-[40px] py-1.5 w-48 sm:w-56`}
              value={newKeyword}
              onChange={(e) => setNewKeyword(e.target.value)}
              placeholder={lang === 'uz' ? 'Yangi soʻz...' : 'Add keyword...'}
            />
            <button
              type="submit"
              aria-label={lang === 'uz' ? 'Kalit soʻz qoʻshish' : 'Add keyword'}
              className={`${primaryBtnCls} min-h-[40px] px-3`}
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
        </div>

        <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
          {sm.keywords.map((kw) => (
            <li key={kw.id} className="py-2.5 flex items-center justify-between gap-3">
              <span className={`text-sm font-medium ${kw.enabled ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 line-through'}`}>
                {kw.term}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  role="switch"
                  aria-checked={kw.enabled}
                  aria-label={kw.term}
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      safeMode: {
                        ...prev.safeMode,
                        keywords: prev.safeMode.keywords.map((k) => (k.id === kw.id ? {...k, enabled: !k.enabled} : k)),
                      },
                    }))
                  }
                  className={`w-10 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    kw.enabled ? 'bg-[var(--lg-accent)]' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${kw.enabled ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingKw(kw);
                    setEditKwTerm(kw.term);
                  }}
                  aria-label={t.edit}
                  className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteKwId(kw.id)}
                  aria-label={t.delete}
                  className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {/* Exclusions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Istisno soʻzlar' : 'Excluded phrases'}
          </h2>
          <form onSubmit={addExcludedKw} className="flex gap-2">
            <input className={inputCls} value={newExcludedKw} onChange={(e) => setNewExcludedKw(e.target.value)} placeholder={lang === 'uz' ? 'Ruxsat etilgan ibora...' : 'Allowed phrase...'} />
            <button type="submit" className={secondaryBtnCls}>{t.add}</button>
          </form>
          <div className="flex flex-wrap gap-1.5">
            {sm.excludedKeywords.length === 0 ? (
              <span className="text-xs text-slate-400">—</span>
            ) : (
              sm.excludedKeywords.map((ex) => (
                <span key={ex} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-xs">
                  {ex}
                  <button
                    type="button"
                    aria-label={lang === 'uz' ? `${ex} istisnosini olib tashlash` : `Remove excluded keyword ${ex}`}
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        safeMode: {...prev.safeMode, excludedKeywords: prev.safeMode.excludedKeywords.filter((x) => x !== ex)},
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Istisno ilovalar' : 'Excluded apps'}
          </h2>
          <form onSubmit={addExcludedApp} className="flex gap-2">
            <input className={inputCls} value={newExcludedApp} onChange={(e) => setNewExcludedApp(e.target.value)} placeholder={lang === 'uz' ? 'Ilova nomi yoki package' : 'App name or package'} />
            <button type="submit" className={secondaryBtnCls}>{t.add}</button>
          </form>
          <div className="flex flex-wrap gap-1.5">
            {sm.excludedApps.length === 0 ? (
              <span className="text-xs text-slate-400">—</span>
            ) : (
              sm.excludedApps.map((app) => (
                <span key={app} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-xs">
                  {app}
                  <button
                    type="button"
                    aria-label={lang === 'uz' ? `${app} ilovasini istisnodan olib tashlash` : `Remove excluded app ${app}`}
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        safeMode: {...prev.safeMode, excludedApps: prev.safeMode.excludedApps.filter((x) => x !== app)},
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Event History (Metadata only) */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.09] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Hodisalar tarixi (faqat metamaʼlumot)' : 'Event history (metadata only)'}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {lang === 'uz' ? 'Shaxsiy matn saqlanmaydi — faqat vaqt va qoida nomi.' : 'Private text is never stored — only rule label and timestamp.'}
            </p>
          </div>
          {sm.events.length > 0 && (
            <button type="button" onClick={() => setClearEventsOpen(true)} className="text-xs font-medium text-red-700 dark:text-red-400 hover:underline cursor-pointer">
              {lang === 'uz' ? 'Tozalash' : 'Clear'}
            </button>
          )}
        </div>
        {sm.events.length === 0 ? (
          <EmptyState title={lang === 'uz' ? 'Hodisalar qayd etilmagan' : 'No events logged'} />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {sm.events.slice(0, 50).map((ev) => (
              <li key={ev.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className={`text-sm font-medium ${ev.falsePositive ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                    {lang === 'uz' ? 'Qoida:' : 'Rule:'} {ev.matchedRuleLabel}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                    {ev.date} {ev.time} · {ev.sensitivity} · {ev.source === 'in_app_guard' ? 'In-app' : 'Android'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFalsePositive(ev.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium border cursor-pointer shrink-0 ${
                    ev.falsePositive
                      ? 'border-emerald-300 text-emerald-700 dark:text-emerald-400'
                      : 'border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {ev.falsePositive ? (lang === 'uz' ? 'Notoʻgʻri belgi' : 'False positive') : (lang === 'uz' ? 'Xato?' : 'False?')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Dedicated Fullscreen Protection Warning Screen */}
      {warningEventId && (
        <div
          className="fixed inset-0 z-50 bg-[#080B0A]/95 text-[#F5F7F5] flex items-center justify-center p-6"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={warningTitleId}
          aria-describedby={`${warningDescId} ${warningRuleId}`}
        >
          <div
            ref={warningRef}
            tabIndex={-1}
            className="max-w-md w-full rounded-2xl bg-[var(--color-os-surface-dark)] border border-white/15 shadow-[0_24px_52px_-20px_rgba(0,0,0,0.88)] p-6 space-y-5 text-center"
          >
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 flex items-center justify-center">
              <ShieldAlert className="w-7 h-7 text-amber-400" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h2 id={warningTitleId} className="text-xl font-bold">
                {lang === 'uz' ? 'Diqqat — Xavfsiz rejim' : 'Protected — Safe Mode'}
              </h2>
              <p id={warningDescId} className="text-sm text-slate-300 leading-relaxed">
                {lang === 'uz'
                  ? 'Siz belgilagan cheklov qoidasiga mos kontent aniqlandi. Xotirjam nafas oling va maqsadlaringizga qayting.'
                  : 'Content matched one of your configured protection rules. Pause briefly and return to your goals.'}
              </p>
              <p id={warningRuleId} className="text-xs text-slate-400 tabular-nums">
                {lang === 'uz' ? `Faollashgan qoida: ${warningRuleLabel}` : `Matched rule: ${warningRuleLabel}`}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <button
                type="button"
                onClick={() => {
                  toggleFalsePositive(warningEventId);
                  setWarningEventId(null);
                }}
                className="min-h-[44px] px-4 rounded-xl border border-slate-600 text-slate-200 text-sm font-medium cursor-pointer"
              >
                {lang === 'uz' ? 'Notoʻgʻri ogohlantirish' : 'Mark false positive'}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setWarningEventId(null);
                  onNavigate('dashboard');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-medium cursor-pointer"
              >
                {lang === 'uz' ? 'Bosh sahifaga qaytish' : 'Return to dashboard'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Keyword Sheet */}
      <Sheet open={Boolean(editingKw)} title={t.edit} onClose={() => setEditingKw(null)}>
        <form onSubmit={saveEditKeyword} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Kalit soʻz' : 'Keyword'}</label>
            <input className={inputCls} value={editKwTerm} onChange={(e) => setEditKwTerm(e.target.value)} required autoFocus />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingKw(null)} className={secondaryBtnCls}>{t.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.save}</button>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteKwId)}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (deleteKwId) {
            onUpdate((prev) => ({
              ...prev,
              safeMode: {...prev.safeMode, keywords: prev.safeMode.keywords.filter((k) => k.id !== deleteKwId)},
            }));
            setDeleteKwId(null);
          }
        }}
        onCancel={() => setDeleteKwId(null)}
      />

      <ConfirmDialog
        open={clearEventsOpen}
        title={lang === 'uz' ? 'Tarixni tozalash' : 'Clear event history'}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          onUpdate((prev) => ({...prev, safeMode: {...prev.safeMode, events: []}}));
          setClearEventsOpen(false);
        }}
        onCancel={() => setClearEventsOpen(false)}
      />
    </div>
  );
};
