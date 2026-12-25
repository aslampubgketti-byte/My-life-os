import React, {useState} from 'react';
import {Bell, Plus, Settings2, ShieldCheck, Trash2} from 'lucide-react';
import {AppDataState, ReminderCategory, ReminderItem} from '../../types';
import {genId} from '../../lib/utils';
import {inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

type FitnessReminderPresetKey =
  | 'workoutRemindersEnabled'
  | 'restRemindersEnabled'
  | 'hydrationRemindersEnabled'
  | 'reviewRemindersEnabled'
  | 'activityRemindersEnabled';

const REMINDER_PRESETS: {
  key: FitnessReminderPresetKey;
  titleUz: string;
  titleEn: string;
  msgUz: string;
  msgEn: string;
  time: string;
  category: ReminderCategory;
}[] = [
  {
    key: 'workoutRemindersEnabled',
    titleUz: 'Rejalashtirilgan mashgʻulot',
    titleEn: 'Scheduled workout',
    msgUz: 'Bugungi mashgʻulot rejangizni koʻrib chiqish vaqti.',
    msgEn: 'Time to check today’s scheduled workout.',
    time: '18:00',
    category: 'workout',
  },
  {
    key: 'restRemindersEnabled',
    titleUz: 'Dam olish va tiklanish',
    titleEn: 'Rest day & recovery',
    msgUz: 'Bugun yengil choʻzilish va tiklanishga eʼtibor bering.',
    msgEn: 'Take a moment for rest, sleep, and gentle recovery.',
    time: '20:00',
    category: 'wellbeing',
  },
  {
    key: 'hydrationRemindersEnabled',
    titleUz: 'Suv ichish eslatmasi',
    titleEn: 'Hydration reminder',
    msgUz: 'Chanqaganingizni tekshiring va bir stakan suv iching.',
    msgEn: 'Check in with your thirst and drink some water.',
    time: '14:00',
    category: 'custom',
  },
  {
    key: 'reviewRemindersEnabled',
    titleUz: 'Mashgʻulot natijasini koʻrib chiqish',
    titleEn: 'Workout review reminder',
    msgUz: 'Haftalik progres va izohlaringizni qayd eting.',
    msgEn: 'Review your weekly progress and session notes.',
    time: '21:00',
    category: 'weeklyReview',
  },
  {
    key: 'activityRemindersEnabled',
    titleUz: 'Umumiy faollik',
    titleEn: 'General activity break',
    msgUz: 'Qisqa yurish yoki yengil harakat qiling.',
    msgEn: 'Take a short walk or stretch break.',
    time: '11:30',
    category: 'custom',
  },
];

export const FitnessSettings: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const fs = state.fitness.settings;

  const [newPresetMl, setNewPresetMl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customTime, setCustomTime] = useState('17:30');
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );

  const updateSettings = (patch: Partial<typeof fs>) => {
    onUpdate((prev) => ({
      ...prev,
      fitness: {
        ...prev.fitness,
        settings: {
          ...prev.fitness.settings,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      },
    }));
  };

  const addWaterPreset = () => {
    const val = Math.round(Number(newPresetMl));
    if (!Number.isFinite(val) || val < 20 || val > 3000) return;
    if (fs.waterServingPresetsMl.includes(val)) {
      setNewPresetMl('');
      return;
    }
    updateSettings({
      waterServingPresetsMl: [...fs.waterServingPresetsMl, val].sort((a, b) => a - b),
    });
    setNewPresetMl('');
  };

  const removeWaterPreset = (ml: number) => {
    if (fs.waterServingPresetsMl.length <= 1) return;
    updateSettings({
      waterServingPresetsMl: fs.waterServingPresetsMl.filter((v) => v !== ml),
    });
  };

  const togglePresetReminder = (preset: (typeof REMINDER_PRESETS)[number]) => {
    const nextVal = !fs[preset.key];
    const presetId = `fit-rem-${preset.key}`;
    onUpdate((prev) => {
      const exists = prev.reminders.some((r) => r.id === presetId);
      let nextReminders = prev.reminders;
      if (nextVal) {
        if (exists) {
          nextReminders = prev.reminders.map((r) =>
            r.id === presetId ? {...r, enabled: true} : r,
          );
        } else {
          const item: ReminderItem = {
            id: presetId,
            title: lang === 'uz' ? preset.titleUz : preset.titleEn,
            message: lang === 'uz' ? preset.msgUz : preset.msgEn,
            category: preset.category,
            time: preset.time,
            repeat: 'daily',
            weekdays: [0, 1, 2, 3, 4, 5, 6],
            priority: 'normal',
            sound: prev.settings.soundEnabled,
            enabled: true,
            createdAt: new Date().toISOString(),
          };
          nextReminders = [item, ...prev.reminders];
        }
      } else {
        nextReminders = prev.reminders.map((r) =>
          r.id === presetId ? {...r, enabled: false} : r,
        );
      }
      return {
        ...prev,
        reminders: nextReminders,
        fitness: {
          ...prev.fitness,
          settings: {
            ...prev.fitness.settings,
            [preset.key]: nextVal,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const addCustomFitnessReminder = () => {
    const title = customTitle.trim();
    if (!title) return;
    const item: ReminderItem = {
      id: genId('fitrem'),
      title,
      message: lang === 'uz' ? 'Fitness eslatmasi' : 'Fitness reminder',
      category: 'workout',
      time: customTime || '17:30',
      repeat: 'daily',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      priority: 'normal',
      sound: state.settings.soundEnabled,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      reminders: [item, ...prev.reminders],
    }));
    setCustomTitle('');
  };

  const requestNotifPermission = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const res = await Notification.requestPermission();
      setNotifPermission(res);
      if (res === 'granted') {
        onUpdate((prev) => ({
          ...prev,
          settings: {...prev.settings, notificationsEnabled: true},
        }));
      }
    } catch {
      // Ignore if blocked in sandboxed iframe
    }
  };

  const fitnessReminders = state.reminders.filter(
    (r) => r.id.startsWith('fit-rem-') || r.id.startsWith('fitrem') || r.category === 'workout',
  );

  return (
    <div className="space-y-4">
      {/* Units & Defaults */}
      <div className="glass-surface rounded-3xl p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
          <Settings2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          {lang === 'uz' ? 'Asosiy sozlamalar' : 'Preferences'}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>
              {lang === 'uz' ? 'Ogʻirlik birligi' : 'Weight unit'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['kg', 'lb'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => updateSettings({unit: u})}
                  className={`min-h-[44px] rounded-xl text-sm font-semibold border cursor-pointer ${
                    fs.unit === u
                      ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] dark:border-emerald-400/50'
                      : 'bg-slate-50 dark:bg-white/[0.04] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {u.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={labelCls}>
              {lang === 'uz' ? 'Standart dam olish taymeri (soniya)' : 'Default rest timer (sec)'}
            </label>
            <input
              type="number"
              min={15}
              max={300}
              step={15}
              value={fs.defaultRestSec}
              onChange={(e) =>
                updateSettings({
                  defaultRestSec: Math.max(15, Math.min(300, Number(e.target.value) || 60)),
                })
              }
              className={inputCls}
            />
          </div>
        </div>

        {/* Custom Water Presets */}
        <div className="space-y-2">
          <label className={labelCls}>
            {lang === 'uz' ? 'Tezkor suv porsiyalari (ml)' : 'Quick-add water presets (ml)'}
          </label>
          <div className="flex flex-wrap gap-2">
            {fs.waterServingPresetsMl.map((ml) => (
              <span
                key={ml}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/10 text-sky-900 dark:text-sky-200 text-xs font-medium tabular-nums"
              >
                {ml} ml
                <button
                  type="button"
                  disabled={fs.waterServingPresetsMl.length <= 1}
                  onClick={() => removeWaterPreset(ml)}
                  aria-label="Remove preset"
                  className="hover:text-red-500 disabled:opacity-30 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2 max-w-xs">
            <input
              type="number"
              min={20}
              max={3000}
              value={newPresetMl}
              onChange={(e) => setNewPresetMl(e.target.value)}
              placeholder="350"
              className={inputCls}
            />
            <button type="button" onClick={addWaterPreset} className={secondaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Qoʻshish' : 'Add'}
            </button>
          </div>
        </div>

        {/* Privacy & Estimates Toggles */}
        <div className="space-y-2.5 pt-1">
          <label className="flex items-start gap-2.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={fs.showEstimatedNutrition}
              onChange={(e) => updateSettings({showEstimatedNutrition: e.target.checked})}
              className="w-4 h-4 mt-0.5 accent-[var(--lg-accent)]"
            />
            <span>
              {lang === 'uz'
                ? 'Ovqatlanishda taxminiy (Estimate) ozuqaviy qiymatlarni koʻrsatish'
                : 'Show optional estimated nutrition values in food journal'}
            </span>
          </label>
          <label className="flex items-start gap-2.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={fs.aiDataPermission}
              onChange={(e) => updateSettings({aiDataPermission: e.target.checked})}
              className="w-4 h-4 mt-0.5 accent-[var(--lg-accent)]"
            />
            <span>
              <ShieldCheck className="w-3.5 h-3.5 inline mr-1 text-emerald-700 dark:text-emerald-400" />
              {lang === 'uz'
                ? 'AI Murabbiyga saqlangan mashgʻulot va tiklanish yozuvlarimni oʻqishga ruxsat berish'
                : 'Allow AI Fitness Coach to read saved workout & recovery logs'}
            </span>
          </label>
        </div>
      </div>

      {/* Configurable Reminders (wired to existing state.reminders) */}
      <div className="glass-surface rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              {lang === 'uz' ? 'Eslatmalar' : 'Reminders'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'uz'
                ? 'Barcha eslatmalar ilova ichidagi Eslatmalar markazi bilan birlashgan.'
                : 'Synced with MY LIFE OS Reminders & quiet hours.'}
            </p>
          </div>
          {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
            <button type="button" onClick={requestNotifPermission} className={secondaryBtnCls}>
              {lang === 'uz' ? 'Ruxsat berish' : 'Enable alerts'}
            </button>
          )}
        </div>

        <div className="space-y-2">
          {REMINDER_PRESETS.map((preset) => (
            <label
              key={preset.key}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] p-3.5 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? preset.titleUz : preset.titleEn}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {preset.time} · {lang === 'uz' ? preset.msgUz : preset.msgEn}
                </p>
              </div>
              <input
                type="checkbox"
                checked={fs[preset.key]}
                onChange={() => togglePresetReminder(preset)}
                className="w-4 h-4 accent-[var(--lg-accent)] shrink-0"
              />
            </label>
          ))}
        </div>

        {/* Add Custom Reminder */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_7rem_auto] gap-2 pt-2">
          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder={lang === 'uz' ? 'Yangi fitness eslatmasi...' : 'Custom fitness reminder...'}
            className={inputCls}
          />
          <input
            type="time"
            value={customTime}
            onChange={(e) => setCustomTime(e.target.value)}
            className={inputCls}
          />
          <button type="button" onClick={addCustomFitnessReminder} className={primaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Qoʻshish' : 'Add'}
          </button>
        </div>

        {fitnessReminders.length > 0 && (
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
            {fitnessReminders.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {r.title}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 tabular-nums">
                    {r.time} · {r.enabled ? (lang === 'uz' ? 'Faol' : 'On') : lang === 'uz' ? 'Oʻchiq' : 'Off'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="time"
                    value={r.time}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        reminders: prev.reminders.map((x) =>
                          x.id === r.id ? {...x, time: e.target.value} : x,
                        ),
                      }))
                    }
                    className="min-h-[34px] px-2 rounded-lg bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        reminders: prev.reminders.filter((x) => x.id !== r.id),
                      }))
                    }
                    aria-label="Delete reminder"
                    className="min-h-[34px] min-w-[34px] rounded-xl text-slate-400 hover:text-red-500 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {lang === 'uz'
            ? 'Eslatma: veb-ilova fonda yopilganda brauzer bildirishnomalari cheklanishi mumkin; Android APK da tizim bildirishnomalari ruxsati talab etiladi.'
            : 'Note: Browser notifications only fire reliably while the app is open; background Android notifications require native APK notification permission.'}
        </p>
      </div>

      {/* Sync Readiness Notice */}
      <div className="glass-surface rounded-3xl p-4 sm:p-5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
        <p className="font-semibold text-slate-900 dark:text-white">
          {lang === 'uz' ? 'Maʼlumotlarni saqlash va sinxronizatsiya' : 'Storage & sync safety'}
        </p>
        <p>
          {lang === 'uz'
            ? 'Barcha mashgʻulot, suv, ovqatlanish va tiklanish yozuvlari qurilmangizda oflayn saqlanadi hamda zaxira nusxa tiklanganda ID boʻyicha takrorlanishsiz birlashtiriladi.'
            : 'All workouts, hydration, nutrition, and recovery entries persist offline locally and merge by unique ID during backup imports to avoid duplicates.'}
        </p>
      </div>
    </div>
  );
};
