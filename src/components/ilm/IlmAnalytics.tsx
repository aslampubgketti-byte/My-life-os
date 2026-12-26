import React, {useMemo, useState} from 'react';
import {BarChart3} from 'lucide-react';
import {AppDataState, IlmCategory} from '../../types';
import {
  computeCourseProgress,
  getCategoryLabel,
  getIlmWeakTopics,
} from '../../lib/ilmUtils';
import {dateOffsetISO, getWeekDates, shortDayLabel, todayISO} from '../../lib/utils';
import {Card, EmptyState} from '../ui';

interface Props {
  state: AppDataState;
}

export const IlmAnalytics: React.FC<Props> = ({state}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;
  const today = todayISO();
  const [range, setRange] = useState<'week' | 'month'>('week');

  const dates = useMemo(() => {
    if (range === 'week') return getWeekDates(today);
    return Array.from({length: 30}, (_, i) => dateOffsetISO(-(29 - i), today));
  }, [range, today]);

  const bars = useMemo(
    () =>
      dates.map((iso) => ({
        iso,
        label: range === 'week' ? shortDayLabel(iso, lang) : iso.slice(8),
        minutes: ilm.dailyActivity[iso]?.minutes ?? 0,
      })),
    [dates, range, ilm.dailyActivity, lang],
  );
  const maxMin = Math.max(15, ...bars.map((b) => b.minutes));
  const rangeTotalMin = bars.reduce((s, b) => s + b.minutes, 0);
  const activeDays = bars.filter((b) => b.minutes > 0).length;

  const categoryTotals = useMemo(() => {
    const map = new Map<IlmCategory, number>();
    for (const d of dates) {
      const bc = ilm.dailyActivity[d]?.byCategory;
      if (!bc) continue;
      for (const [k, v] of Object.entries(bc)) {
        const cat = k as IlmCategory;
        map.set(cat, (map.get(cat) ?? 0) + (v ?? 0));
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [dates, ilm.dailyActivity]);

  const completedCoursesCount = ilm.courses.filter((c) => {
    if (c.linkedAcademy) return false;
    const p = computeCourseProgress(c, ilm.completedLessonIds);
    return p.total > 0 && p.pct === 100;
  }).length;

  const avgAssessmentPct = useMemo(() => {
    if (ilm.assessmentResults.length === 0) return null;
    const sum = ilm.assessmentResults.reduce((s, r) => s + r.pct, 0);
    return Math.round(sum / ilm.assessmentResults.length);
  }, [ilm.assessmentResults]);

  const topicStats = useMemo(
    () => getIlmWeakTopics(ilm.exerciseAttempts),
    [ilm.exerciseAttempts],
  );
  const strengths = [...topicStats].filter((t) => t.pct >= 75).sort((a, b) => b.pct - a.pct).slice(0, 4);
  const weaknesses = topicStats.filter((t) => t.pct < 75).slice(0, 4);

  const hasAnyData =
    ilm.totalStudyMin > 0 ||
    ilm.completedLessonIds.length > 0 ||
    ilm.exerciseAttempts.length > 0 ||
    ilm.assessmentResults.length > 0;

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {lang === 'uz' ? 'Taʼlim tahlili (real maʼlumotlar)' : 'Learning Analytics (Real Data)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Barcha grafiklar faqat sizning haqiqiy oʻqish faolligingizdan tuziladi.'
              : 'All charts are calculated strictly from your actual saved activity.'}
          </p>
        </div>
        <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5">
          {(['week', 'month'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                range === r
                  ? 'glass-surface text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              {r === 'week' ? (lang === 'uz' ? '7 kun' : '7 days') : lang === 'uz' ? '30 kun' : '30 days'}
            </button>
          ))}
        </div>
      </Card>

      {!hasAnyData ? (
        <Card>
          <EmptyState
            title={lang === 'uz' ? 'Tahlil uchun maʼlumot yetarli emas' : 'No learning data yet'}
            description={
              lang === 'uz'
                ? 'Darslarni yakunlang, mashqlar yoki testlar ishlang — statistika avtomatik toʻldiriladi.'
                : 'Complete lessons, practice exercises, or take assessments to populate your analytics.'
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="p-4">
              <p className="text-[11px] text-slate-500">{lang === 'uz' ? 'Davr vaqti' : 'Study time'}</p>
              <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {rangeTotalMin} {lang === 'uz' ? 'daq' : 'min'}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] text-slate-500">{lang === 'uz' ? 'Faol kunlar' : 'Consistency'}</p>
              <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {activeDays} / {dates.length}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] text-slate-500">{lang === 'uz' ? 'Tugagan dars / kurs' : 'Lessons / Courses'}</p>
              <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {ilm.completedLessonIds.length} / {completedCoursesCount}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] text-slate-500">{lang === 'uz' ? 'Oʻrtacha test %' : 'Avg test score'}</p>
              <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {avgAssessmentPct !== null ? `${avgAssessmentPct}%` : '—'}
              </p>
            </Card>
          </div>

          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {range === 'week'
                ? lang === 'uz'
                  ? 'Haftalik oʻqish vaqti (daqiqa)'
                  : 'Weekly study time (min)'
                : lang === 'uz'
                ? 'Oylik oʻqish vaqti (30 kun)'
                : 'Monthly study time (30 days)'}
            </h3>
            <div className="flex items-end gap-1 h-40 pt-2 overflow-x-auto">
              {bars.map((b) => {
                const h = b.minutes > 0 ? Math.max(8, Math.round((b.minutes / maxMin) * 100)) : 3;
                return (
                  <div
                    key={b.iso}
                    className={`flex flex-col items-center gap-1 h-full justify-end ${
                      range === 'week' ? 'flex-1' : 'min-w-[14px] flex-1'
                    }`}
                  >
                    <div className="w-full max-w-[28px] flex-1 flex items-end">
                      <div
                        title={`${b.iso}: ${b.minutes} min`}
                        className={`w-full rounded-t ${
                          b.minutes > 0 ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-slate-200/70 dark:bg-white/10'
                        }`}
                        style={{height: `${h}%`}}
                      />
                    </div>
                    {(range === 'week' || Number(b.label) % 5 === 1) && (
                      <span className="text-[10px] text-slate-500 tabular-nums">{b.label}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'uz' ? 'Yoʻnalishlar boʻyicha vaqt' : 'Time by Category'}
              </h3>
              {categoryTotals.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {lang === 'uz' ? 'Ushbu davrda kategoriyalangan vaqt yoʻq.' : 'No categorized study time in this period.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {categoryTotals.map(([cat, min]) => {
                    const pct = Math.round((min / Math.max(1, rangeTotalMin)) * 100);
                    return (
                      <div key={cat} className="space-y-1 text-xs">
                        <div className="flex justify-between tabular-nums">
                          <span className="text-slate-700 dark:text-slate-300">{getCategoryLabel(cat, lang)}</span>
                          <span className="font-semibold">
                            {min} {lang === 'uz' ? 'daq' : 'm'} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div className="h-full rounded-full bg-emerald-500" style={{width: `${pct}%`}} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'uz' ? 'Kuchli va kuchsiz mavzular' : 'Strengths & Weaknesses'}
              </h3>
              {topicStats.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {lang === 'uz' ? 'Mashq natijalari hali mavjud emas.' : 'No exercise attempts yet.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1.5">
                    <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {lang === 'uz' ? 'Kuchli (≥75%)' : 'Strengths (≥75%)'}
                    </p>
                    {strengths.length === 0 ? (
                      <p className="text-slate-500">—</p>
                    ) : (
                      strengths.map((s) => (
                        <p key={`${s.category}-${s.topic}`} className="flex justify-between gap-2 tabular-nums">
                          <span className="truncate">{s.topic}</span>
                          <span className="font-bold text-emerald-600">{s.pct}%</span>
                        </p>
                      ))
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <p className="font-semibold text-red-700 dark:text-red-400">
                      {lang === 'uz' ? 'Takrorlash kerak (<75%)' : 'Needs Review (<75%)'}
                    </p>
                    {weaknesses.length === 0 ? (
                      <p className="text-slate-500">—</p>
                    ) : (
                      weaknesses.map((w) => (
                        <p key={`${w.category}-${w.topic}`} className="flex justify-between gap-2 tabular-nums">
                          <span className="truncate">{w.topic}</span>
                          <span className="font-bold text-red-600">{w.pct}%</span>
                        </p>
                      ))
                    )}
                  </div>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
