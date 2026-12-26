import React, {useState} from 'react';
import {Bell, CheckCircle2, RefreshCw} from 'lucide-react';
import {AppDataState, NavSection, ReminderItem} from '../../types';
import {Card, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigateApp: (section: NavSection) => void;
}

const WEEKDAYS = [
  {id: 1, uz: 'Du', en: 'Mon'},
  {id: 2, uz: 'Se', en: 'Tue'},
  {id: 3, uz: 'Ch', en: 'Wed'},
  {id: 4, uz: 'Pa', en: 'Thu'},
  {id: 5, uz: 'Ju', en: 'Fri'},
  {id: 6, uz: 'Sh', en: 'Sat'},
  {id: 0, uz: 'Ya', en: 'Sun'},
];

export const IlmReminders: React.FC<Props> = ({state, onUpdate, onNavigateApp}) => {
  const lang = state.settings.language;
  const r = state.ilmAcademy.reminders;
  const [syncedMsg, setSyncedMsg] = useState('');

  const updateCfg = (patch: Partial<typeof r>) => {
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        reminders: {...prev.ilmAcademy.reminders, ...patch},
      },
    }));
    setSyncedMsg('');
  };

  const syncIntoReminders = () => {
    const now = new Date().toISOString();
    const managedIds = [
      'ilm-rem-daily',
      'ilm-rem-unfinished',
      'ilm-rem-revision',
      'ilm-rem-assessment',
      'ilm-rem-weekly',
    ];
    const created: ReminderItem[] = [];

    if (r.dailyLearningEnabled) {
      created.push({
        id: 'ilm-rem-daily',
        title: lang === 'uz' ? 'ILM: Kunlik oʻqish' : 'ILM: Daily Learning',
        message:
          lang === 'uz'
            ? `Kunlik maqsadingiz (${state.ilmAcademy.gamification.dailyGoalMin} daq) uchun vaqt ajrating.`
            : `Take time for your daily goal (${state.ilmAcademy.gamification.dailyGoalMin} min).`,
        category: 'study',
        time: r.dailyLearningTime || '19:00',
        repeat: 'daily',
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        priority: 'normal',
        sound: true,
        enabled: true,
        createdAt: now,
      });
    }

    if (r.unfinishedLessonEnabled) {
      created.push({
        id: 'ilm-rem-unfinished',
        title: lang === 'uz' ? 'ILM: Tugallanmagan dars' : 'ILM: Unfinished Lesson',
        message:
          lang === 'uz'
            ? 'Oxirgi boshlangan darsingizni davom ettiring.'
            : 'Resume your last started lesson.',
        category: 'study',
        time: '20:30',
        repeat: 'daily',
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        priority: 'low',
        sound: true,
        enabled: true,
        createdAt: now,
      });
    }

    if (r.revisionEnabled) {
      created.push({
        id: 'ilm-rem-revision',
        title: lang === 'uz' ? 'ILM: Rejalashtirilgan takrorlash' : 'ILM: Scheduled Revision',
        message:
          lang === 'uz'
            ? 'Xotira kartalarini (SRS) koʻrib chiqish vaqti keldi.'
            : 'Time to review your due spaced-repetition cards.',
        category: 'study',
        time: r.revisionTime || '21:00',
        repeat: 'daily',
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        priority: 'normal',
        sound: true,
        enabled: true,
        createdAt: now,
      });
    }

    if (r.assessmentEnabled) {
      created.push({
        id: 'ilm-rem-assessment',
        title: lang === 'uz' ? 'ILM: Haftalik bilim sinovi' : 'ILM: Assessment Check-in',
        message:
          lang === 'uz'
            ? 'Oʻz bilimingizni qisqa test orqali tekshiring.'
            : 'Check your mastery with a quick practice assessment.',
        category: 'study',
        time: '18:00',
        repeat: 'weekdays',
        weekdays: [6],
        priority: 'normal',
        sound: true,
        enabled: true,
        createdAt: now,
      });
    }

    if (r.weeklyReviewEnabled) {
      created.push({
        id: 'ilm-rem-weekly',
        title: lang === 'uz' ? 'ILM: Haftalik tahlil' : 'ILM: Weekly Learning Review',
        message:
          lang === 'uz'
            ? 'Haftalik oʻqish natijalaringiz va keyingi hafta rejasini koʻrib chiqing.'
            : 'Review your weekly progress and plan the upcoming week.',
        category: 'weeklyReview',
        time: '19:30',
        repeat: 'weekdays',
        weekdays: [r.weeklyReviewDay ?? 0],
        priority: 'normal',
        sound: true,
        enabled: true,
        createdAt: now,
      });
    }

    onUpdate((prev) => ({
      ...prev,
      reminders: [
        ...prev.reminders.filter((x) => !managedIds.includes(x.id)),
        ...created,
      ],
    }));

    setSyncedMsg(
      lang === 'uz'
        ? `${created.length} ta eslatma MY LIFE OS bildirishnomalariga sinxronlandi.`
        : `Synced ${created.length} reminder(s) into MY LIFE OS Notification Center.`,
    );
  };

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              {lang === 'uz' ? 'Taʼlim eslatmalari' : 'Learning Notifications'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Tinch soatlar (Quiet Hours) va MY LIFE OS bildirishnoma markazi bilan toʻliq mos ishlaydi.'
                : 'Fully integrated with MY LIFE OS Quiet Hours and Notification Center.'}
            </p>
          </div>
          <button type="button" onClick={() => onNavigateApp('reminders')} className={secondaryBtnCls}>
            {lang === 'uz' ? 'Barcha eslatmalar' : 'Open Reminders'}
          </button>
        </div>

        <div className="space-y-3">
          {/* Daily learning */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09] flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={r.dailyLearningEnabled}
                onChange={(e) => updateCfg({dailyLearningEnabled: e.target.checked})}
              />
              <span>{lang === 'uz' ? 'Kunlik oʻqish eslatmasi' : 'Daily learning reminder'}</span>
            </label>
            <input
              type="time"
              className={`${inputCls} w-32`}
              value={r.dailyLearningTime}
              onChange={(e) => updateCfg({dailyLearningTime: e.target.value})}
            />
          </div>

          {/* Unfinished lessons */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09]">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={r.unfinishedLessonEnabled}
                onChange={(e) => updateCfg({unfinishedLessonEnabled: e.target.checked})}
              />
              <span>{lang === 'uz' ? 'Tugallanmagan darslarni eslatish (20:30)' : 'Unfinished lessons reminder (20:30)'}</span>
            </label>
          </div>

          {/* Revision */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09] flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={r.revisionEnabled}
                onChange={(e) => updateCfg({revisionEnabled: e.target.checked})}
              />
              <span>{lang === 'uz' ? 'Rejalashtirilgan takrorlash (SRS)' : 'Scheduled SRS revision'}</span>
            </label>
            <input
              type="time"
              className={`${inputCls} w-32`}
              value={r.revisionTime}
              onChange={(e) => updateCfg({revisionTime: e.target.value})}
            />
          </div>

          {/* Upcoming assessments */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09]">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={r.assessmentEnabled}
                onChange={(e) => updateCfg({assessmentEnabled: e.target.checked})}
              />
              <span>{lang === 'uz' ? 'Sinov va testlar eslatmasi (Shanba 18:00)' : 'Upcoming assessments (Sat 18:00)'}</span>
            </label>
          </div>

          {/* Weekly review */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09] flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={r.weeklyReviewEnabled}
                onChange={(e) => updateCfg({weeklyReviewEnabled: e.target.checked})}
              />
              <span>{lang === 'uz' ? 'Haftalik oʻqish tahlili (19:30)' : 'Weekly learning review (19:30)'}</span>
            </label>
            <div className="flex items-center gap-2">
              <label className={`${labelCls} mb-0 text-xs`}>{lang === 'uz' ? 'Kun:' : 'Day:'}</label>
              <select
                className={`${inputCls} w-auto`}
                value={r.weeklyReviewDay}
                onChange={(e) => updateCfg({weeklyReviewDay: Number(e.target.value)})}
              >
                {WEEKDAYS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'uz' ? d.uz : d.en}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button type="button" onClick={syncIntoReminders} className={primaryBtnCls}>
            <RefreshCw className="w-4 h-4" />
            {lang === 'uz' ? 'Bildirishnomalarga sinxronlash' : 'Sync to Reminders'}
          </button>
          {syncedMsg && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {syncedMsg}
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {lang === 'uz'
            ? 'Eslatmalar ilova ochiq paytida (foreground) va brauzer ruxsati berilganda ishlaydi.'
            : 'Reminders trigger reliably while the app is open and browser notifications are permitted.'}
        </p>
      </Card>
    </div>
  );
};
