import React, {useMemo, useState} from 'react';
import {Bell, Check, Moon, Pencil, Plus, Sparkles, Trash2, Volume2, VolumeX, X} from 'lucide-react';
import {
  AppDataState,
  NotificationCategoryKey,
  ReminderCategory,
  ReminderItem,
  ReminderPriority,
  ReminderRepeat,
} from '../types';
import {ALL_NOTIFICATION_CATEGORIES} from '../lib/db';
import {computeQazaSummary} from '../lib/safeModeEngine';
import {formatTimeDisplay, genId, todayISO} from '../lib/utils';
import {copy, weekdayShort} from '../lib/i18n';
import {Card, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const CAT_META: Record<NotificationCategoryKey, {uz: string; en: string}> = {
  prayer: {uz: 'Namoz vaqtlari', en: 'Prayer'},
  qaza: {uz: 'Qazo namozlar', en: 'Qaza prayers'},
  task: {uz: 'Vazifalar', en: 'Tasks'},
  habit: {uz: 'Odatlar', en: 'Habits'},
  english: {uz: 'Ingliz tili', en: 'English'},
  arabic: {uz: 'Arab tili', en: 'Arabic'},
  workout: {uz: 'Mashgʻulot', en: 'Workout'},
  reading: {uz: 'Mutolaa', en: 'Reading'},
  focus: {uz: 'Chuqur diqqat', en: 'Focus'},
  dailyPlan: {uz: 'Kunlik reja', en: 'Daily Plan'},
  weeklyReview: {uz: 'Haftalik tahlil', en: 'Weekly Review'},
  goals: {uz: 'Maqsadlar', en: 'Goals'},
  wellbeing: {uz: 'Raqamli farovonlik', en: 'Digital Wellbeing'},
  safeMode: {uz: 'Xavfsiz rejim', en: 'Safe Mode'},
};

const ALL_FORM_CATS: {id: ReminderCategory; uz: string; en: string}[] = [
  ...ALL_NOTIFICATION_CATEGORIES.map((id) => ({id, uz: CAT_META[id].uz, en: CAT_META[id].en})),
  {id: 'study', uz: 'Oʻqish (eski)', en: 'Study (legacy)'},
  {id: 'goal', uz: 'Maqsad (eski)', en: 'Goal (legacy)'},
  {id: 'journal', uz: 'Kundalik (eski)', en: 'Journal (legacy)'},
  {id: 'custom', uz: 'Boshqa', en: 'Custom'},
];

type CenterTab = 'upcoming' | 'categories' | 'history' | 'settings';

export const RemindersView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const nc = state.notificationCenter;
  const today = todayISO();

  const [tab, setTab] = useState<CenterTab>('upcoming');
  const [permState, setPermState] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<ReminderItem | null>(null);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<ReminderCategory>('task');
  const [time, setTime] = useState('08:00');
  const [date, setDate] = useState(today);
  const [repeat, setRepeat] = useState<ReminderRepeat>('daily');
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [priority, setPriority] = useState<ReminderPriority>('normal');
  const [sound, setSound] = useState(true);

  const requestPermission = async () => {
    if (typeof Notification === 'undefined') {
      setPermState('unsupported');
      return;
    }
    const res = await Notification.requestPermission();
    setPermState(res);
    onUpdate((prev) => ({
      ...prev,
      settings: {...prev.settings, notificationsEnabled: res === 'granted'},
    }));
  };

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setMessage('');
    setCategory('task');
    setTime('08:00');
    setDate(today);
    setRepeat('daily');
    setWeekdays([1, 2, 3, 4, 5]);
    setPriority('normal');
    setSound(true);
    setSheetOpen(true);
  };

  const openEdit = (r: ReminderItem) => {
    setEditing(r);
    setTitle(r.title);
    setMessage(r.message);
    setCategory(r.category);
    setTime(r.time);
    setDate(r.date ?? today);
    setRepeat(r.repeat);
    setWeekdays(r.weekdays.length ? r.weekdays : [1, 2, 3, 4, 5]);
    setPriority(r.priority ?? 'normal');
    setSound(r.sound ?? true);
    setSheetOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onUpdate((prev) => {
      if (editing) {
        return {
          ...prev,
          reminders: prev.reminders.map((r) =>
            r.id === editing.id
              ? {
                  ...r,
                  title: title.trim(),
                  message: message.trim() || title.trim(),
                  category,
                  time,
                  date: repeat === 'once' ? date : undefined,
                  repeat,
                  weekdays: repeat === 'weekdays' ? weekdays : [],
                  priority,
                  sound,
                }
              : r,
          ),
        };
      }
      const next: ReminderItem = {
        id: genId('rem'),
        title: title.trim(),
        message: message.trim() || title.trim(),
        category,
        time,
        date: repeat === 'once' ? date : undefined,
        repeat,
        weekdays: repeat === 'weekdays' ? weekdays : [],
        priority,
        sound,
        enabled: true,
        createdAt: new Date().toISOString(),
      };
      return {...prev, reminders: [next, ...prev.reminders]};
    });
    setSheetOpen(false);
  };

  const catLabel = (id: ReminderCategory) => {
    const f = ALL_FORM_CATS.find((c) => c.id === id);
    return f ? (lang === 'uz' ? f.uz : f.en) : id;
  };

  const activeCategoryCount = useMemo(
    () => ALL_NOTIFICATION_CATEGORIES.filter((c) => nc.categorySettings[c]?.enabled).length,
    [nc.categorySettings],
  );

  // Smart suggestions derived strictly from real saved data (deduplicated)
  const suggestions = useMemo(() => {
    const out: {
      key: string;
      category: ReminderCategory;
      title: string;
      message: string;
      time: string;
      repeat: ReminderRepeat;
      weekdays: number[];
    }[] = [];

    const hasCat = (cat: ReminderCategory) => state.reminders.some((r) => r.category === cat);
    const openTasksToday = state.tasks.filter((tk) => tk.date === today && !tk.completed).length;
    if (openTasksToday > 0 && !hasCat('dailyPlan')) {
      out.push({
        key: 'sug_daily_plan',
        category: 'dailyPlan',
        title: lang === 'uz' ? 'Kunlik reja tekshiruvi' : 'Daily Plan Check-in',
        message:
          lang === 'uz'
            ? `Bugungi tugallanmagan vazifalar: ${openTasksToday}`
            : `Unfinished tasks today: ${openTasksToday}`,
        time: '08:30',
        repeat: 'daily',
        weekdays: [],
      });
    }

    const qazaSum = computeQazaSummary(state.qaza);
    if (qazaSum.totalRemaining > 0 && !hasCat('qaza') && !state.qaza.goals.remindersPaused) {
      out.push({
        key: 'sug_qaza',
        category: 'qaza',
        title: lang === 'uz' ? 'Qazo namozini ado etish' : 'Qaza Prayer Reminder',
        message:
          lang === 'uz'
            ? `Qolgan shaxsiy hisob: ${qazaSum.totalRemaining}`
            : `Remaining personal log: ${qazaSum.totalRemaining}`,
        time: '20:30',
        repeat: 'daily',
        weekdays: [],
      });
    }

    const englishToday = state.englishPractice
      .filter((p) => p.date === today)
      .reduce((s, p) => s + p.minutes, 0);
    if (englishToday < state.settings.dailyEnglishGoalMin && !hasCat('english')) {
      out.push({
        key: 'sug_english',
        category: 'english',
        title: lang === 'uz' ? 'Ingliz tili mashqi' : 'English Practice',
        message:
          lang === 'uz'
            ? `Kunlik maqsad: ${state.settings.dailyEnglishGoalMin} daq`
            : `Daily goal: ${state.settings.dailyEnglishGoalMin} min`,
        time: '19:00',
        repeat: 'daily',
        weekdays: [],
      });
    }

    if (!hasCat('weeklyReview')) {
      out.push({
        key: 'sug_weekly_review',
        category: 'weeklyReview',
        title: lang === 'uz' ? 'Yakshanba haftalik tahlili' : 'Sunday Weekly Review',
        message: lang === 'uz' ? 'Haftalik natijalarni koʻrib chiqing' : 'Review your actual weekly progress',
        time: '18:00',
        repeat: 'weekdays',
        weekdays: [0],
      });
    }

    return out;
  }, [state, today, lang]);

  const addSuggestion = (sug: (typeof suggestions)[number]) => {
    onUpdate((prev) => {
      if (prev.reminders.some((r) => r.category === sug.category && r.time === sug.time)) return prev;
      return {
        ...prev,
        reminders: [
          {
            id: genId('rem'),
            title: sug.title,
            message: sug.message,
            category: sug.category,
            time: sug.time,
            repeat: sug.repeat,
            weekdays: sug.weekdays,
            priority: 'normal',
            sound: true,
            enabled: true,
            createdAt: new Date().toISOString(),
          },
          ...prev.reminders,
        ],
      };
    });
  };

  const updateLogStatus = (id: string, status: 'completed' | 'dismissed') => {
    onUpdate((prev) => ({
      ...prev,
      notificationCenter: {
        ...prev.notificationCenter,
        logs: prev.notificationCenter.logs.map((l) => (l.id === id ? {...l, status} : l)),
      },
    }));
  };

  const sortedReminders = useMemo(
    () => [...state.reminders].sort((a, b) => a.time.localeCompare(b.time)),
    [state.reminders],
  );
  const recentLogs = useMemo(() => nc.logs.slice(0, 60), [nc.logs]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? `${activeCategoryCount}/14 toifa faol · Dublikatsiz bildirishnomalar`
              : `${activeCategoryCount}/14 categories active · Duplicate-safe`}
          </p>
          <h1 className="os-page-title mt-0.5">
            {lang === 'uz' ? 'Bildirishnomalar markazi' : 'Notification Center'}
          </h1>
        </div>
        <button type="button" onClick={openNew} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Eslatma qoʻshish' : 'Add reminder'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['upcoming', lang === 'uz' ? 'Rejadagilar' : 'Upcoming'],
            ['categories', lang === 'uz' ? 'Toifalar (14)' : 'Categories (14)'],
            ['history', lang === 'uz' ? 'Oxirgi / Oʻtkazilgan' : 'Recent / Missed'],
            ['settings', lang === 'uz' ? 'Sokin soatlar' : 'Quiet Hours'],
          ] as [CenterTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              tab === id
                ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                : 'glass-card text-slate-600 dark:text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Permission & HyperOS 3 Honesty Card */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Bell className="w-4 h-4 text-[var(--lg-accent)]" />
            {lang === 'uz' ? `Ruxsat holati (POST_NOTIFICATIONS): ${permState}` : `Notification permission: ${permState}`}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {lang === 'uz'
              ? 'PWA/veb rejimida eslatmalar ilova ochiq yoki fonda faol turganida ishlaydi. Poco X6 Pro (Android 16 / HyperOS 3) batareya tejash rejimi yopiq ilova bildirishnomalarini cheklashi mumkin; aniq tizim signallari uchun android-integration/NotificationScheduler.kt (AlarmManager/WorkManager) talab qilinadi.'
              : 'In PWA mode, reminders fire while the app is open/active. HyperOS 3 battery optimization may delay closed-app alerts; exact native scheduling uses AlarmManager/WorkManager (see android-integration/NotificationScheduler.kt).'}
          </p>
        </div>
        {permState !== 'granted' && permState !== 'unsupported' && (
          <button type="button" onClick={() => void requestPermission()} className={`${secondaryBtnCls} shrink-0`}>
            {lang === 'uz' ? 'Ruxsat berish' : 'Allow'}
          </button>
        )}
      </Card>

      {/* TAB: UPCOMING */}
      {tab === 'upcoming' && (
        <div className="space-y-4">
          {suggestions.length > 0 && (
            <Card className="p-4 space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--lg-accent)]" />
                {lang === 'uz' ? 'Haqiqiy maʼlumotlarga asoslangan takliflar' : 'Smart suggestions from your data'}
              </h2>
              <div className="space-y-2">
                {suggestions.map((sug) => (
                  <div key={sug.key} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{sug.title}</p>
                      <p className="text-xs text-slate-500 tabular-nums truncate">
                        {formatTimeDisplay(sug.time, state.settings.timeFormat)} · {sug.message}
                      </p>
                    </div>
                    <button type="button" onClick={() => addSuggestion(sug)} className="min-h-[34px] px-3 rounded-lg bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] text-xs font-medium shrink-0 cursor-pointer">
                      {t.add}
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {sortedReminders.length === 0 ? (
            <Card>
              <EmptyState
                title={t.noData}
                description={lang === 'uz' ? 'Oʻqish, namoz, qazo, mashgʻulot yoki kechki tahlil uchun eslatma qoʻshing.' : 'Create quiet reminders for prayers, study, workouts, or daily review.'}
              />
            </Card>
          ) : (
            <Card className="divide-y divide-slate-100 dark:divide-white/[0.08]">
              {sortedReminders.map((r) => (
                <div key={r.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold ${r.enabled ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'}`}>
                      {r.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {formatTimeDisplay(r.time, state.settings.timeFormat)} · {catLabel(r.category)} ·{' '}
                      {r.repeat === 'daily'
                        ? lang === 'uz' ? 'Har kuni' : 'Daily'
                        : r.repeat === 'once'
                        ? r.date
                        : r.weekdays.map((d) => weekdayShort[lang][d]).join(', ')}
                      {r.priority === 'high' ? ` · ${lang === 'uz' ? 'Yuqori' : 'High'}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={r.enabled}
                      aria-label={r.title}
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          reminders: prev.reminders.map((x) => (x.id === r.id ? {...x, enabled: !x.enabled} : x)),
                        }))
                      }
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                        r.enabled ? 'bg-[var(--lg-accent)]' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${r.enabled ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                    <button type="button" onClick={() => openEdit(r)} aria-label={t.edit} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                    <button
                      type="button"
                      onClick={() => onUpdate((prev) => ({...prev, reminders: prev.reminders.filter((x) => x.id !== r.id)}))}
                      aria-label={t.delete}
                      className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      {/* TAB: 14 CATEGORIES */}
      {tab === 'categories' && (
        <Card className="divide-y divide-slate-100 dark:divide-white/[0.08]">
          {ALL_NOTIFICATION_CATEGORIES.map((cat) => {
            const setting = nc.categorySettings[cat] ?? {enabled: true, sound: true, priority: 'normal' as ReminderPriority};
            return (
              <div key={cat} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {lang === 'uz' ? CAT_META[cat].uz : CAT_META[cat].en}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === 'uz' ? 'Ustuvorlik:' : 'Priority:'} {setting.priority}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    className="h-8 px-2 rounded-lg text-xs border border-slate-200 dark:border-white/[0.09] bg-transparent"
                    value={setting.priority}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        notificationCenter: {
                          ...prev.notificationCenter,
                          categorySettings: {
                            ...prev.notificationCenter.categorySettings,
                            [cat]: {...setting, priority: e.target.value as ReminderPriority},
                          },
                        },
                      }))
                    }
                  >
                    <option value="low">{lang === 'uz' ? 'Past' : 'Low'}</option>
                    <option value="normal">{lang === 'uz' ? 'Oddiy' : 'Normal'}</option>
                    <option value="high">{lang === 'uz' ? 'Yuqori' : 'High'}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        notificationCenter: {
                          ...prev.notificationCenter,
                          categorySettings: {
                            ...prev.notificationCenter.categorySettings,
                            [cat]: {...setting, sound: !setting.sound},
                          },
                        },
                      }))
                    }
                    aria-label="Toggle sound"
                    className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                  >
                    {setting.sound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={setting.enabled}
                    aria-label={lang === 'uz' ? CAT_META[cat].uz : CAT_META[cat].en}
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        notificationCenter: {
                          ...prev.notificationCenter,
                          categorySettings: {
                            ...prev.notificationCenter.categorySettings,
                            [cat]: {...setting, enabled: !setting.enabled},
                          },
                        },
                      }))
                    }
                    className={`w-10 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                      setting.enabled ? 'bg-[var(--lg-accent)]' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${setting.enabled ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* TAB: RECENT / MISSED */}
      {tab === 'history' && (
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-white/[0.09] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Yuborilgan va oʻtkazib yuborilgan' : 'Recent & missed alerts'}
            </h2>
            {recentLogs.length > 0 && (
              <button
                type="button"
                onClick={() => onUpdate((prev) => ({...prev, notificationCenter: {...prev.notificationCenter, logs: []}}))}
                className="text-xs text-slate-500 hover:underline cursor-pointer"
              >
                {lang === 'uz' ? 'Tozalash' : 'Clear'}
              </button>
            )}
          </div>
          {recentLogs.length === 0 ? (
            <EmptyState title={t.noData} />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
              {recentLogs.map((item) => (
                <li key={item.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`text-sm font-medium ${item.status === 'completed' || item.status === 'dismissed' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5 truncate">
                      {item.scheduledDate} {item.scheduledTime} · {catLabel(item.category)} · {item.status}
                    </p>
                  </div>
                  {(item.status === 'fired' || item.status === 'missed') && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateLogStatus(item.id, 'completed')}
                        aria-label="Mark completed"
                        className="p-2 text-[var(--lg-accent)] hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-lg cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateLogStatus(item.id, 'dismissed')}
                        aria-label="Dismiss"
                        className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* TAB: QUIET HOURS */}
      {tab === 'settings' && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Moon className="w-4 h-4 text-[var(--lg-accent)]" />
                {lang === 'uz' ? 'Sokin soatlar (Quiet Hours)' : 'Quiet Hours'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'uz'
                  ? 'Shu vaqt oraligʻida ovozli bildirishnomalar toʻxtatiladi (yuqori ustuvorlikdagi xavfsiz rejim bundan mustasno).'
                  : 'Mutes regular alerts during this window (except high-priority Safe Mode alerts).'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={nc.quietHoursEnabled}
              aria-label={lang === 'uz' ? 'Sokin soatlar' : 'Quiet Hours'}
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  notificationCenter: {...prev.notificationCenter, quietHoursEnabled: !prev.notificationCenter.quietHoursEnabled},
                }))
              }
              className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                nc.quietHoursEnabled ? 'bg-[var(--lg-accent)]' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${nc.quietHoursEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Boshlanish' : 'Start'}</label>
              <input
                type="time"
                className={inputCls}
                value={nc.quietStart}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    notificationCenter: {...prev.notificationCenter, quietStart: e.target.value},
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Tugash' : 'End'}</label>
              <input
                type="time"
                className={inputCls}
                value={nc.quietEnd}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    notificationCenter: {...prev.notificationCenter, quietEnd: e.target.value},
                  }))
                }
              />
            </div>
          </div>
        </Card>
      )}

      {/* Add/Edit Reminder Sheet */}
      <Sheet open={sheetOpen} title={editing ? t.edit : lang === 'uz' ? 'Yangi eslatma' : 'New Reminder'} onClose={() => setSheetOpen(false)}>
        <form onSubmit={save} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Sarlavha' : 'Title'} *</label>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
              <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as ReminderCategory)}>
                {ALL_FORM_CATS.map((c) => (
                  <option key={c.id} value={c.id}>{lang === 'uz' ? c.uz : c.en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Vaqt' : 'Time'}</label>
              <input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Ustuvorlik' : 'Priority'}</label>
              <select className={inputCls} value={priority} onChange={(e) => setPriority(e.target.value as ReminderPriority)}>
                <option value="low">{lang === 'uz' ? 'Past' : 'Low'}</option>
                <option value="normal">{lang === 'uz' ? 'Oddiy' : 'Normal'}</option>
                <option value="high">{lang === 'uz' ? 'Yuqori' : 'High'}</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} className="w-4 h-4 accent-[var(--lg-accent)]" />
                {lang === 'uz' ? 'Tovush bilan' : 'Play sound'}
              </label>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {id: 'once', uz: 'Bir marta', en: 'Once'},
                {id: 'daily', uz: 'Har kuni', en: 'Daily'},
                {id: 'weekdays', uz: 'Kunlar', en: 'Weekdays'},
              ] as {id: ReminderRepeat; uz: string; en: string}[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRepeat(opt.id)}
                className={`min-h-[38px] rounded-xl text-xs font-medium border cursor-pointer ${
                  repeat === opt.id ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-200 dark:border-white/[0.09]'
                }`}
              >
                {lang === 'uz' ? opt.uz : opt.en}
              </button>
            ))}
          </div>
          {repeat === 'once' && (
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></div>
          )}
          {repeat === 'weekdays' && (
            <div className="grid grid-cols-7 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 0].map((dow) => (
                <button
                  key={dow}
                  type="button"
                  onClick={() => setWeekdays((p) => (p.includes(dow) ? p.filter((d) => d !== dow) : [...p, dow]))}
                  className={`min-h-[38px] rounded-lg text-xs font-medium border cursor-pointer ${
                    weekdays.includes(dow) ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-200 dark:border-white/[0.09]'
                  }`}
                >
                  {weekdayShort[lang][dow]}
                </button>
              ))}
            </div>
          )}
          <div><label className={labelCls}>{lang === 'uz' ? 'Xabar matni' : 'Message'}</label><input className={inputCls} value={message} onChange={(e) => setMessage(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>
    </div>
  );
};
