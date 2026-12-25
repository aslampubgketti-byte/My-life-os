import React, {useMemo, useState} from 'react';
import {AlertTriangle, Pause, Pencil, Play, Plus, Smartphone, Trash2} from 'lucide-react';
import {AppDailyUsageLog, AppDataState, TrackedAppUsage} from '../types';
import {getCrossedPhoneThresholds, getPhoneUsageForDate} from '../lib/safeModeEngine';
import {dateOffsetISO, genId, shortDayLabel, todayISO} from '../lib/utils';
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
} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

type SortKey = 'most_used' | 'least_used' | 'name';

function formatMin(min: number, lang: 'uz' | 'en'): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem} ${lang === 'uz' ? 'daq' : 'm'}`;
  if (rem === 0) return `${h} ${lang === 'uz' ? 's' : 'h'}`;
  return `${h}${lang === 'uz' ? 's' : 'h'} ${rem}${lang === 'uz' ? 'd' : 'm'}`;
}

export const DigitalWellbeingView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const dw = state.digitalWellbeing;
  const today = todayISO();
  const yesterday = dateOffsetISO(-1, today);
  const thisMonth = today.slice(0, 7);

  const [sortBy, setSortBy] = useState<SortKey>('most_used');
  const [appSheetOpen, setAppSheetOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<TrackedAppUsage | null>(null);
  const [appName, setAppName] = useState('');
  const [pkgName, setPkgName] = useState('');
  const [appCategory, setAppCategory] = useState('');
  const [appLimit, setAppLimit] = useState('');
  const [deleteAppId, setDeleteAppId] = useState<string | null>(null);

  const [logSheetOpen, setLogSheetOpen] = useState(false);
  const [logAppId, setLogAppId] = useState(dw.apps[0]?.id ?? '');
  const [logDate, setLogDate] = useState(today);
  const [logMinutes, setLogMinutes] = useState('');
  const [logLaunches, setLogLaunches] = useState('1');

  const todayTotal = useMemo(() => getPhoneUsageForDate(dw, today), [dw, today]);
  const yesterdayTotal = useMemo(() => getPhoneUsageForDate(dw, yesterday), [dw, yesterday]);

  const last7Days = useMemo(
    () =>
      Array.from({length: 7}, (_, i) => {
        const iso = dateOffsetISO(i - 6, today);
        return {iso, label: shortDayLabel(iso, lang), minutes: getPhoneUsageForDate(dw, iso)};
      }),
    [dw, today, lang],
  );
  const weekTotal = useMemo(() => last7Days.reduce((s, d) => s + d.minutes, 0), [last7Days]);
  const weekAvg = Math.round(weekTotal / 7);
  const maxDayMin = Math.max(dw.dailyPhoneLimitMin || 60, ...last7Days.map((d) => d.minutes));

  const monthTotal = useMemo(
    () => dw.logs.filter((l) => l.date.startsWith(thisMonth)).reduce((s, l) => s + l.minutes, 0),
    [dw.logs, thisMonth],
  );

  const selfAppMinutesToday = useMemo(
    () =>
      dw.logs
        .filter((l) => l.date === today && l.source === 'in_app_auto')
        .reduce((s, l) => s + l.minutes, 0),
    [dw.logs, today],
  );

  const overallPct = dw.dailyPhoneLimitMin > 0 ? Math.min(100, Math.round((todayTotal / dw.dailyPhoneLimitMin) * 100)) : 0;

  const appRows = useMemo(() => {
    const rows = dw.apps.map((app) => {
      const todayLogs = dw.logs.filter((l) => l.appId === app.id && l.date === today);
      const minutesToday = todayLogs.reduce((s, l) => s + l.minutes, 0);
      const launchesToday = todayLogs.reduce((s, l) => s + l.launches, 0);
      const minutesWeek = dw.logs
        .filter((l) => l.appId === app.id && last7Days.some((d) => d.iso === l.date))
        .reduce((s, l) => s + l.minutes, 0);
      const remaining = app.dailyLimitMin ? Math.max(0, app.dailyLimitMin - minutesToday) : undefined;
      const limitPct = app.dailyLimitMin && app.dailyLimitMin > 0 ? Math.min(100, Math.round((minutesToday / app.dailyLimitMin) * 100)) : 0;
      return {app, minutesToday, launchesToday, minutesWeek, remaining, limitPct};
    });
    if (sortBy === 'most_used') rows.sort((a, b) => b.minutesToday - a.minutesToday);
    else if (sortBy === 'least_used') rows.sort((a, b) => a.minutesToday - b.minutesToday);
    else rows.sort((a, b) => a.app.appName.localeCompare(b.app.appName));
    return rows;
  }, [dw.apps, dw.logs, today, last7Days, sortBy]);

  const diffYesterday = todayTotal - yesterdayTotal;

  const openNewApp = () => {
    setEditingApp(null);
    setAppName('');
    setPkgName('');
    setAppCategory('');
    setAppLimit('');
    setAppSheetOpen(true);
  };

  const openEditApp = (app: TrackedAppUsage) => {
    setEditingApp(app);
    setAppName(app.appName);
    setPkgName(app.packageName ?? '');
    setAppCategory(app.category ?? '');
    setAppLimit(app.dailyLimitMin ? String(app.dailyLimitMin) : '');
    setAppSheetOpen(true);
  };

  const saveApp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = appName.trim();
    if (!cleaned) return;
    const limitVal = Number(appLimit) > 0 ? Math.floor(Number(appLimit)) : undefined;
    onUpdate((prev) => {
      if (editingApp) {
        return {
          ...prev,
          digitalWellbeing: {
            ...prev.digitalWellbeing,
            apps: prev.digitalWellbeing.apps.map((a) =>
              a.id === editingApp.id
                ? {
                    ...a,
                    appName: cleaned,
                    packageName: pkgName.trim() || undefined,
                    category: appCategory.trim() || undefined,
                    dailyLimitMin: limitVal,
                  }
                : a,
            ),
          },
        };
      }
      const next: TrackedAppUsage = {
        id: genId('app'),
        appName: cleaned,
        packageName: pkgName.trim() || undefined,
        category: appCategory.trim() || undefined,
        dailyLimitMin: limitVal,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        digitalWellbeing: {...prev.digitalWellbeing, apps: [...prev.digitalWellbeing.apps, next]},
      };
    });
    setAppSheetOpen(false);
  };

  const openLogFor = (appId?: string) => {
    setLogAppId(appId || dw.apps[0]?.id || '');
    setLogDate(today);
    setLogMinutes('');
    setLogLaunches('1');
    setLogSheetOpen(true);
  };

  const saveUsageLog = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(0, Math.floor(Number(logMinutes) || 0));
    const launches = Math.max(0, Math.floor(Number(logLaunches) || 0));
    if (!logAppId || mins === 0) return;

    onUpdate((prev) => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const existingIdx = prev.digitalWellbeing.logs.findIndex(
        (l) => l.appId === logAppId && l.date === logDate && l.source === 'manual',
      );
      const logs = [...prev.digitalWellbeing.logs];
      if (existingIdx >= 0) {
        logs[existingIdx] = {
          ...logs[existingIdx],
          minutes: logs[existingIdx].minutes + mins,
          launches: logs[existingIdx].launches + launches,
          updatedAt: now.toISOString(),
        };
      } else {
        const entry: AppDailyUsageLog = {
          id: genId('ulog'),
          appId: logAppId,
          date: logDate,
          minutes: mins,
          launches,
          source: 'manual',
          updatedAt: now.toISOString(),
        };
        logs.push(entry);
      }

      // Check daily phone thresholds & app limit events if logging for today
      let limitEvents = [...prev.digitalWellbeing.limitEvents];
      let alertThresholdsFired = [...prev.digitalWellbeing.alertThresholdsFired];
      let lastAlertDate = prev.digitalWellbeing.lastAlertDate;
      let notifLogs = [...prev.notificationCenter.logs];

      if (logDate === today && prev.digitalWellbeing.alertsEnabled) {
        if (lastAlertDate !== today) {
          lastAlertDate = today;
          alertThresholdsFired = [];
        }
        const totalAfter = logs.filter((l) => l.date === today).reduce((s, l) => s + l.minutes, 0);
        const crossed = getCrossedPhoneThresholds(totalAfter, prev.digitalWellbeing.dailyPhoneLimitMin, alertThresholdsFired);
        for (const pct of crossed) {
          alertThresholdsFired.push(pct);
          limitEvents = [
            {
              id: genId('wle'),
              date: today,
              time: hhmm,
              appName: lang === 'uz' ? 'Umumiy telefon' : 'Total phone',
              thresholdPct: pct,
              minutesUsed: totalAfter,
              limitMin: prev.digitalWellbeing.dailyPhoneLimitMin,
              createdAt: now.toISOString(),
            },
            ...limitEvents,
          ].slice(0, 100);
          notifLogs = [
            {
              id: genId('nlog'),
              category: 'wellbeing' as const,
              title: lang === 'uz' ? `Telefon limiti: ${pct}%` : `Phone limit: ${pct}%`,
              message: `${formatMin(totalAfter, lang)} / ${formatMin(prev.digitalWellbeing.dailyPhoneLimitMin, lang)}`,
              scheduledDate: today,
              scheduledTime: hhmm,
              status: 'fired' as const,
              priority: (pct >= 100 ? 'high' : 'normal') as 'high' | 'normal',
              createdAt: now.toISOString(),
            },
            ...notifLogs,
          ].slice(0, 200);
        }

        const appObj = prev.digitalWellbeing.apps.find((a) => a.id === logAppId);
        if (appObj?.dailyLimitMin && !appObj.limitPaused) {
          const appTotal = logs.filter((l) => l.appId === logAppId && l.date === today).reduce((s, l) => s + l.minutes, 0);
          if (appTotal >= appObj.dailyLimitMin) {
            limitEvents = [
              {
                id: genId('wle'),
                date: today,
                time: hhmm,
                appId: appObj.id,
                appName: appObj.appName,
                thresholdPct: Math.round((appTotal / appObj.dailyLimitMin) * 100),
                minutesUsed: appTotal,
                limitMin: appObj.dailyLimitMin,
                createdAt: now.toISOString(),
              },
              ...limitEvents,
            ].slice(0, 100);
          }
        }
      }

      return {
        ...prev,
        digitalWellbeing: {
          ...prev.digitalWellbeing,
          logs,
          limitEvents,
          lastAlertDate,
          alertThresholdsFired,
        },
        notificationCenter: {...prev.notificationCenter, logs: notifLogs},
      };
    });
    setLogSheetOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Ekran vaqti va ilova limitlari nazorati' : 'Screen time & daily app limits'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Raqamli farovonlik' : 'Digital Wellbeing'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openNewApp} className={secondaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Ilova qoʻshish' : 'Add app'}
          </button>
          <button type="button" onClick={() => openLogFor()} className={primaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Vaqt kiritish' : 'Log usage'}
          </button>
        </div>
      </div>

      {/* Honest Limitation Banner */}
      <Card className="p-4 flex items-start gap-3">
        <Smartphone className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <p className="font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz'
              ? 'Maʼlumot manbai: faqat haqiqiy qaydlar'
              : 'Real recorded data only — zero fabricated stats'}
          </p>
          <p>
            {lang === 'uz'
              ? 'Brauzer/PWA ichida MY LIFE OS faqat oʻzining faol vaqtini avtomatik hisoblaydi. Boshqa ilovalar (YouTube, Instagram va h.k.) statistikasini avtomatik oʻqish va ularga tizim darajasida limit qoʻyish uchun Android UsageStatsManager (PACKAGE_USAGE_STATS) kerak. Hozircha boshqa ilovalar vaqtini qoʻlda kiritishingiz mumkin; limitlar eslatma sifatida ishlaydi.'
              : 'In PWA mode, MY LIFE OS automatically tracks only its own active time. Reading other apps or enforcing hard blocks requires native Android UsageStatsManager (PACKAGE_USAGE_STATS). You can log other apps manually here; limits operate as reminders.'}
          </p>
        </div>
      </Card>

      {/* Overall Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Bugun jami' : 'Today total'}</p>
          <p className="text-xl font-bold tabular-nums mt-0.5">{formatMin(todayTotal, lang)}</p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            {yesterdayTotal > 0
              ? `${diffYesterday >= 0 ? '+' : ''}${formatMin(Math.abs(diffYesterday), lang)} ${lang === 'uz' ? 'kechaga nisbatan' : 'vs yesterday'}`
              : lang === 'uz'
              ? 'Kecha: maʼlumot yoʻq'
              : 'Yesterday: no log'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? '7 kunlik oʻrtacha' : '7-day avg'}</p>
          <p className="text-xl font-bold tabular-nums mt-0.5">{formatMin(weekAvg, lang)}</p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            {lang === 'uz' ? 'Hafta:' : 'Week:'} {formatMin(weekTotal, lang)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Shu oy jami' : 'Month total'}</p>
          <p className="text-xl font-bold tabular-nums mt-0.5">{formatMin(monthTotal, lang)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'MY LIFE OS (avto)' : 'MY LIFE OS (auto)'}</p>
          <p className="text-xl font-bold tabular-nums text-[var(--lg-accent)] mt-0.5">
            {formatMin(selfAppMinutesToday, lang)}
          </p>
        </Card>
      </div>

      {/* Daily Phone Target + Thresholds */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Kunlik umumiy telefon maqsadi' : 'Daily overall phone target'}
            </h2>
            <p className="text-xs text-slate-500 tabular-nums mt-0.5">
              {formatMin(todayTotal, lang)} / {formatMin(dw.dailyPhoneLimitMin, lang)} ({overallPct}%)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={15}
              step={15}
              className={`${inputCls} w-28 min-h-[38px] py-1 text-xs tabular-nums`}
              value={dw.dailyPhoneLimitMin}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  digitalWellbeing: {
                    ...prev.digitalWellbeing,
                    dailyPhoneLimitMin: Math.max(15, Number(e.target.value) || 180),
                  },
                }))
              }
            />
            <span className="text-xs text-slate-500">{t.minutesShort}</span>
          </div>
        </div>
        <div className="relative h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              overallPct >= 100
                ? 'bg-red-600'
                : overallPct >= 90
                ? 'bg-amber-600'
                : overallPct >= 75
                ? 'bg-amber-500'
                : 'bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-500'
            }`}
            style={{width: `${overallPct}%`}}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
          <span>0%</span>
          <span className={overallPct >= 75 ? 'text-amber-600 font-semibold' : ''}>75%</span>
          <span className={overallPct >= 90 ? 'text-amber-600 font-semibold' : ''}>90%</span>
          <span className={overallPct >= 100 ? 'text-red-600 font-semibold' : ''}>100%</span>
        </div>
      </Card>

      {/* Weekly Usage Chart */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {lang === 'uz' ? 'Haftalik grafik (haqiqiy yozuvlar)' : 'Weekly chart (recorded logs)'}
        </h2>
        <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
          {last7Days.map((d) => {
            const pct = d.minutes === 0 ? 4 : Math.max(12, Math.round((d.minutes / maxDayMin) * 100));
            return (
              <div key={d.iso} className="flex flex-col items-center gap-1 h-full justify-end">
                <span className="text-[10px] text-slate-500 tabular-nums">{d.minutes > 0 ? `${d.minutes}m` : ''}</span>
                <div className="w-full max-w-[26px] h-16 bg-slate-100 dark:bg-white/5 rounded-md overflow-hidden flex items-end">
                  <div
                    className={`w-full rounded-md ${
                      d.minutes > dw.dailyPhoneLimitMin
                        ? 'bg-red-500'
                        : d.iso === today
                        ? 'bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-400'
                        : 'bg-slate-400/70 dark:bg-slate-500/70'
                    }`}
                    style={{height: `${pct}%`}}
                  />
                </div>
                <span className="text-[11px] text-slate-500">{d.label}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* App List & Limits */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Ilovalar va kunlik limitlar' : 'Apps & daily limits'}
          </h2>
          <div className="flex items-center gap-1.5">
            {(
              [
                ['most_used', lang === 'uz' ? 'Koʻp' : 'Most'],
                ['least_used', lang === 'uz' ? 'Kam' : 'Least'],
                ['name', lang === 'uz' ? 'Nomi' : 'Name'],
              ] as [SortKey, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSortBy(id)}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                  sortBy === id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {appRows.length === 0 ? (
          <EmptyState title={t.noData} />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {appRows.map(({app, minutesToday, launchesToday, minutesWeek, remaining, limitPct}) => (
              <li key={app.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <span className="truncate">{app.appName}</span>
                      {app.isSelfApp && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-[var(--lg-accent)]">
                          auto
                        </span>
                      )}
                      {app.limitPaused && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300">
                          {lang === 'uz' ? 'pauza' : 'paused'}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      {lang === 'uz' ? 'Bugun:' : 'Today:'} {formatMin(minutesToday, lang)} · {launchesToday}{' '}
                      {lang === 'uz' ? 'ochilish' : 'opens'} · {lang === 'uz' ? '7k:' : '7d:'} {formatMin(minutesWeek, lang)}
                      {app.dailyLimitMin ? ` · Limit: ${formatMin(app.dailyLimitMin, lang)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openLogFor(app.id)}
                      className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.09] text-xs font-medium cursor-pointer"
                    >
                      +
                    </button>
                    {app.dailyLimitMin && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            digitalWellbeing: {
                              ...prev.digitalWellbeing,
                              apps: prev.digitalWellbeing.apps.map((a) =>
                                a.id === app.id ? {...a, limitPaused: !a.limitPaused} : a,
                              ),
                            },
                          }))
                        }
                        aria-label="Pause limit"
                        className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {app.limitPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                      </button>
                    )}
                    <button type="button" onClick={() => openEditApp(app)} aria-label={t.edit} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
                      <Pencil className="w-4 h-4" />
                    </button>
                    {!app.isSelfApp && (
                      <button type="button" onClick={() => setDeleteAppId(app.id)} aria-label={t.delete} className="p-2 text-slate-400 hover:text-red-700 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                {app.dailyLimitMin && !app.limitPaused && (
                  <div className="space-y-1">
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${limitPct >= 100 ? 'bg-red-600' : limitPct >= 75 ? 'bg-amber-500' : 'bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-500'}`}
                        style={{width: `${limitPct}%`}}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {remaining === 0
                        ? lang === 'uz'
                          ? 'Limitga yetildi (eslatma)'
                          : 'Limit reached (reminder)'
                        : `${lang === 'uz' ? 'Qolgan:' : 'Remaining:'} ${formatMin(remaining ?? 0, lang)}`}
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Limit Alert Events History */}
      {dw.limitEvents.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-white/[0.09] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              {lang === 'uz' ? 'Limit ogohlantirishlari tarixi' : 'Limit alert history'}
            </h2>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {dw.limitEvents.slice(0, 20).map((ev) => (
              <li key={ev.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800 dark:text-slate-200">{ev.appName}</span>
                <span className="text-slate-500 tabular-nums">
                  {ev.date} {ev.time} · {ev.thresholdPct}% ({formatMin(ev.minutesUsed, lang)})
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Add/Edit App Sheet */}
      <Sheet open={appSheetOpen} title={editingApp ? t.edit : lang === 'uz' ? 'Ilova qoʻshish' : 'Add app'} onClose={() => setAppSheetOpen(false)}>
        <form onSubmit={saveApp} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Ilova nomi' : 'App name'} *</label>
            <input className={inputCls} value={appName} onChange={(e) => setAppName(e.target.value)} required autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kunlik limit (daq)' : 'Daily limit (min)'}</label>
              <input type="number" min={0} className={`${inputCls} tabular-nums`} value={appLimit} onChange={(e) => setAppLimit(e.target.value)} placeholder="30" />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Toifa' : 'Category'}</label>
              <input className={inputCls} value={appCategory} onChange={(e) => setAppCategory(e.target.value)} placeholder="Social / Study" />
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Android package (ixtiyoriy)' : 'Package name (optional)'}</label>
            <input className={inputCls} value={pkgName} onChange={(e) => setPkgName(e.target.value)} placeholder="com.example.app" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAppSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.save}</button>
          </div>
        </form>
      </Sheet>

      {/* Log Usage Sheet */}
      <Sheet open={logSheetOpen} title={lang === 'uz' ? 'Foydalanish vaqtini kiritish' : 'Log app usage'} onClose={() => setLogSheetOpen(false)}>
        <form onSubmit={saveUsageLog} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Ilova' : 'App'}</label>
            <select className={inputCls} value={logAppId} onChange={(e) => setLogAppId(e.target.value)} required>
              {dw.apps.map((a) => (
                <option key={a.id} value={a.id}>{a.appName}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Daqiqa' : 'Minutes'} *</label>
              <input type="number" min={1} className={`${inputCls} tabular-nums`} value={logMinutes} onChange={(e) => setLogMinutes(e.target.value)} required autoFocus />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Ochilish' : 'Opens'}</label>
              <input type="number" min={0} className={`${inputCls} tabular-nums`} value={logLaunches} onChange={(e) => setLogLaunches(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label>
              <input type="date" className={inputCls} value={logDate} onChange={(e) => setLogDate(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLogSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.save}</button>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteAppId)}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (deleteAppId) {
            onUpdate((prev) => ({
              ...prev,
              digitalWellbeing: {
                ...prev.digitalWellbeing,
                apps: prev.digitalWellbeing.apps.filter((a) => a.id !== deleteAppId),
                logs: prev.digitalWellbeing.logs.filter((l) => l.appId !== deleteAppId),
              },
            }));
            setDeleteAppId(null);
          }
        }}
        onCancel={() => setDeleteAppId(null)}
      />
    </div>
  );
};
