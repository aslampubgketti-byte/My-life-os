import {AppDataState, HabitItem, TaskItem, TaskTier} from '../types';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dateOffsetISO(daysOffset: number, baseDate?: string): string {
  const d = baseDate ? new Date(`${baseDate}T12:00:00`) : new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getWeekDates(baseDate?: string, weekStartDay: 'mon' | 'sun' = 'mon'): string[] {
  const d = baseDate ? new Date(`${baseDate}T12:00:00`) : new Date();
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = weekStartDay === 'sun' ? -day : day === 0 ? -6 : 1 - day;
  const start = new Date(d);
  start.setDate(d.getDate() + diff);
  return Array.from({length: 7}, (_, i) => {
    const x = new Date(start);
    x.setDate(start.getDate() + i);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  });
}

export function getMonthDates(year: number, monthIndex: number): (string | null)[] {
  const first = new Date(year, monthIndex, 1);
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const startDow = first.getDay();
  const offset = startDow === 0 ? 6 : startDow - 1;
  const cells: (string | null)[] = Array(offset).fill(null);
  for (let d = 1; d <= lastDay; d++) {
    cells.push(`${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  return cells;
}

export function getISOWeekKey(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  const dayNum = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - dayNum);
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function genId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatUZS(amount: number): string {
  const formatted = Math.round(amount).toLocaleString('uz-UZ').replace(/,/g, ' ');
  return `${formatted} soʻm`;
}

export function formatTimeDisplay(time: string | undefined, format: '24h' | '12h' = '24h'): string {
  if (!time) return '';
  if (format === '24h') return time;
  const [hhStr, mmStr] = time.split(':');
  const hh = Number(hhStr);
  const mm = Number(mmStr || 0);
  if (Number.isNaN(hh)) return time;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${suffix}`;
}

export function formatDateReadable(iso: string, lang: 'uz' | 'en'): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  if (lang === 'en') {
    return d.toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'});
  }
  const weekdays = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
  const months = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
  return `${weekdays[d.getDay()]}, ${d.getDate()}-${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function shortDayLabel(iso: string, lang: 'uz' | 'en'): string {
  const d = new Date(`${iso}T12:00:00`);
  const uz = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
  const en = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  return lang === 'en' ? en[d.getDay()] : uz[d.getDay()];
}

export function getTaskTier(task: TaskItem): TaskTier {
  if (task.tier) return task.tier;
  const today = todayISO();
  if (task.priority === 'high' && task.deadline && task.deadline <= today) return 'critical';
  if (task.priority === 'high') return 'important';
  if (task.priority === 'medium') return 'normal';
  return 'optional';
}

export function smartPrioritizeTasks(tasks: TaskItem[], today = todayISO()): TaskItem[] {
  const tierWeight: Record<TaskTier, number> = {critical: 0, important: 1, normal: 2, optional: 3};
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const ta = getTaskTier(a);
    const tb = getTaskTier(b);
    if (tierWeight[ta] !== tierWeight[tb]) return tierWeight[ta] - tierWeight[tb];
    const da = a.deadline || '9999-99-99';
    const db = b.deadline || '9999-99-99';
    const overdueA = da < today ? 0 : 1;
    const overdueB = db < today ? 0 : 1;
    if (overdueA !== overdueB) return overdueA - overdueB;
    if (da !== db) return da.localeCompare(db);
    return (a.time || '99:99').localeCompare(b.time || '99:99');
  });
}

/**
 * Smart Daily Reset:
 * - Preserves ALL historical tasks & completion logs.
 * - Never deletes unfinished one-time tasks.
 * - Generates today's copy for recurring daily tasks (strictly deduplicated).
 * - Uses device local date safely even if the app stayed closed overnight.
 */
export function applySmartDailyReset(state: AppDataState): {next: AppDataState; didReset: boolean} {
  const today = todayISO();
  if (state.lastResetDate === today) {
    return {next: state, didReset: false};
  }

  const todayExistingTitles = new Set(
    state.tasks.filter((t) => t.date === today).map((t) => t.title.trim().toLowerCase()),
  );

  const recurringTemplates = new Map<string, TaskItem>();
  for (const task of state.tasks) {
    if (task.isRecurringDaily && task.date < today) {
      const key = task.title.trim().toLowerCase();
      const prev = recurringTemplates.get(key);
      if (!prev || task.date > prev.date) {
        recurringTemplates.set(key, task);
      }
    }
  }

  const generated: TaskItem[] = [];
  for (const [key, tpl] of recurringTemplates.entries()) {
    if (todayExistingTitles.has(key)) continue;
    generated.push({
      id: genId('task'),
      title: tpl.title,
      date: today,
      time: tpl.time,
      estimatedMin: tpl.estimatedMin,
      priority: tpl.priority,
      tier: tpl.tier,
      category: tpl.category,
      notes: tpl.notes,
      isRecurringDaily: true,
      completed: false,
      createdAt: new Date().toISOString(),
    });
  }

  return {
    didReset: true,
    next: {
      ...state,
      lastResetDate: today,
      tasks: generated.length > 0 ? [...generated, ...state.tasks] : state.tasks,
    },
  };
}

export function isHabitScheduledOnDate(habit: HabitItem, iso: string): boolean {
  if (habit.scheduleType === 'daily' || habit.scheduleType === 'weekly') return true;
  const d = new Date(`${iso}T12:00:00`);
  return habit.selectedDays.includes(d.getDay());
}

export function computeHabitStreak(habit: HabitItem): number {
  const completed = new Set(habit.completedDates);
  const today = todayISO();
  let streak = 0;

  if (habit.scheduleType === 'weekly') {
    const target = Math.max(1, habit.weeklyTarget || 3);
    for (let w = 0; w < 52; w++) {
      const ref = dateOffsetISO(-w * 7, today);
      const week = getWeekDates(ref);
      const hits = week.filter((d) => completed.has(d)).length;
      if (hits >= target) streak++;
      else if (w === 0) continue;
      else break;
    }
    return streak;
  }

  for (let i = 0; i < 365; i++) {
    const iso = dateOffsetISO(-i, today);
    if (!isHabitScheduledOnDate(habit, iso)) continue;
    if (completed.has(iso)) streak++;
    else if (i === 0) continue;
    else break;
  }
  return streak;
}

export function computeHabitMissedLast30(habit: HabitItem): number {
  const completed = new Set(habit.completedDates);
  const today = todayISO();
  const created = habit.createdAt.slice(0, 10);
  let missed = 0;
  for (let i = 1; i <= 30; i++) {
    const iso = dateOffsetISO(-i, today);
    if (iso < created) break;
    if (habit.scheduleType === 'selected_days' && !isHabitScheduledOnDate(habit, iso)) continue;
    if (habit.scheduleType === 'weekly') continue;
    if (!completed.has(iso)) missed++;
  }
  return missed;
}

export function computeHabitRate30(habit: HabitItem): number {
  const completed = new Set(habit.completedDates);
  const today = todayISO();
  const created = habit.createdAt.slice(0, 10);
  let scheduled = 0;
  let done = 0;
  for (let i = 0; i < 30; i++) {
    const iso = dateOffsetISO(-i, today);
    if (iso < created) break;
    if (habit.scheduleType === 'selected_days' && !isHabitScheduledOnDate(habit, iso)) continue;
    scheduled++;
    if (completed.has(iso)) done++;
  }
  if (scheduled === 0) return completed.has(today) ? 100 : 0;
  if (habit.scheduleType === 'weekly') {
    const expected = Math.max(1, Math.round((habit.weeklyTarget / 7) * scheduled));
    return Math.min(100, Math.round((done / expected) * 100));
  }
  return Math.round((done / scheduled) * 100);
}

export function computeDailyProgress(state: AppDataState, iso: string): {
  tasksDone: number;
  tasksTotal: number;
  habitsDone: number;
  habitsTotal: number;
  workoutDone: boolean;
  learningMin: number;
  focusMin: number;
  percent: number;
} {
  const dayTasks = state.tasks.filter((t) => t.date === iso);
  const tasksDone = dayTasks.filter((t) => t.completed).length;
  const tasksTotal = dayTasks.length;

  const schedHabits = state.habits.filter((h) => isHabitScheduledOnDate(h, iso));
  const habitsDone = schedHabits.filter((h) => h.completedDates.includes(iso)).length;
  const habitsTotal = schedHabits.length;

  const workoutDone = state.workoutLogs.some((w) => w.date === iso && w.completed);

  const engMin = state.englishPractice.filter((l) => l.date === iso).reduce((s, l) => s + l.minutes, 0);
  const arMin = state.arabicLogs.filter((l) => l.date === iso).reduce((s, l) => s + l.minutes, 0);
  const studyMin = state.studySessions.filter((l) => l.date === iso).reduce((s, l) => s + l.minutes, 0);
  const learningMin = engMin + arMin + studyMin;
  const focusMin = state.focusSessions.filter((f) => f.date === iso && f.completed).reduce((s, f) => s + f.completedMin, 0);

  const totalItems = tasksTotal + habitsTotal;
  const doneItems = tasksDone + habitsDone;
  const percent = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

  return {tasksDone, tasksTotal, habitsDone, habitsTotal, workoutDone, learningMin, focusMin, percent};
}

export function computeOverallStreak(state: AppDataState): number {
  const today = todayISO();
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const iso = dateOffsetISO(-i, today);
    const hasTask = state.tasks.some((t) => t.date === iso && t.completed);
    const hasHabit = state.habits.some((h) => h.completedDates.includes(iso));
    const hasWorkout = state.workoutLogs.some((w) => w.date === iso && w.completed);
    const hasFocus = state.focusSessions.some((f) => f.date === iso && f.completed);
    const hasStudy =
      state.englishPractice.some((l) => l.date === iso) ||
      state.arabicLogs.some((l) => l.date === iso) ||
      state.studySessions.some((l) => l.date === iso);
    if (hasTask || hasHabit || hasWorkout || hasFocus || hasStudy) {
      streak++;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function buildAISummaryText(state: AppDataState): string {
  const today = todayISO();
  const week = getWeekDates(today, state.settings.weekStartDay);
  const todayStats = computeDailyProgress(state, today);
  const openTasks = state.tasks.filter((t) => t.date === today && !t.completed);
  const weekTasksDone = state.tasks.filter((t) => week.includes(t.date) && t.completed).length;
  const weekTasksTotal = state.tasks.filter((t) => week.includes(t.date)).length;
  const weekWorkouts = state.workoutLogs.filter((w) => week.includes(w.date) && w.completed).length;
  const weekFocus = state.focusSessions.filter((f) => week.includes(f.date) && f.completed).reduce((s, f) => s + f.completedMin, 0);
  const weekLearningMin =
    state.englishPractice.filter((l) => week.includes(l.date)).reduce((s, l) => s + l.minutes, 0) +
    state.arabicLogs.filter((l) => week.includes(l.date)).reduce((s, l) => s + l.minutes, 0) +
    state.studySessions.filter((l) => week.includes(l.date)).reduce((s, l) => s + l.minutes, 0);

  const monthPrefix = today.slice(0, 7);
  const income = state.transactions.filter((t) => t.date.startsWith(monthPrefix) && t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = state.transactions.filter((t) => t.date.startsWith(monthPrefix) && t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const saving = state.transactions.filter((t) => t.date.startsWith(monthPrefix) && t.type === 'saving').reduce((s, t) => s + t.amount, 0);

  const waterToday = state.waterLogs.find((w) => w.date === today)?.ml ?? 0;
  const dueVocab = state.englishVocab.filter((v) => !v.mastered && v.nextReviewDate <= today).length;
  const activeGoals = state.goals.map((g) => {
    const done = g.milestones.filter((m) => m.completed).length;
    return `${g.title} (${done}/${g.milestones.length} milestones)`;
  });

  return [
    `Date: ${today}`,
    state.settings.userAge ? `User age: ${state.settings.userAge}` : 'User age: not specified',
    `Today's progress: ${todayStats.percent}%`,
    `Today's tasks: ${todayStats.tasksDone}/${todayStats.tasksTotal} done`,
    openTasks.length > 0 ? `Incomplete tasks today: ${openTasks.map((t) => t.title).join(', ')}` : 'Incomplete tasks today: none',
    `Today's habits: ${todayStats.habitsDone}/${todayStats.habitsTotal} done`,
    `Today's focus minutes: ${todayStats.focusMin}`,
    `This week focus minutes: ${weekFocus}`,
    `Active habits count: ${state.habits.length}`,
    `Today's workout completed: ${todayStats.workoutDone ? 'yes' : 'no'}`,
    `Today's water intake: ${waterToday} / ${state.settings.dailyWaterGoalMl} ml`,
    `Today's learning minutes: ${todayStats.learningMin}`,
    `This week tasks: ${weekTasksDone}/${weekTasksTotal}`,
    `This week workouts completed: ${weekWorkouts}`,
    `This week learning minutes: ${weekLearningMin}`,
    `Overall active streak: ${computeOverallStreak(state)} days`,
    `English vocab saved: ${state.englishVocab.length} (${dueVocab} due for review)`,
    `Arabic letters marked learned: ${state.arabicLearnedLetters.length}/28`,
    `Journal entries total: ${state.journalEntries.length}`,
    `Monthly finance (${monthPrefix}): income=${income} UZS, expense=${expense} UZS, saving=${saving} UZS`,
    `Goals: ${activeGoals.length > 0 ? activeGoals.join('; ') : 'none yet'}`,
  ].join('\n');
}

export function generateLocalCoachAnalysis(state: AppDataState, lang: 'uz' | 'en'): string {
  const today = todayISO();
  const week = getWeekDates(today, state.settings.weekStartDay);
  const stats = computeDailyProgress(state, today);
  const openTasks = state.tasks.filter((t) => t.date === today && !t.completed);
  const weekWorkouts = state.workoutLogs.filter((w) => week.includes(w.date) && w.completed).length;
  const weekFocus = state.focusSessions.filter((f) => week.includes(f.date) && f.completed).reduce((s, f) => s + f.completedMin, 0);
  const weekLearn =
    state.englishPractice.filter((l) => week.includes(l.date)).reduce((s, l) => s + l.minutes, 0) +
    state.arabicLogs.filter((l) => week.includes(l.date)).reduce((s, l) => s + l.minutes, 0) +
    state.studySessions.filter((l) => week.includes(l.date)).reduce((s, l) => s + l.minutes, 0);
  const water = state.waterLogs.find((w) => w.date === today)?.ml ?? 0;
  const streak = computeOverallStreak(state);
  const dueVocab = state.englishVocab.filter((v) => !v.mastered && v.nextReviewDate <= today).length;
  const journalToday = state.journalEntries.some((j) => j.date === today);

  if (lang === 'en') {
    const lines: string[] = [
      `Local progress review (${today}):`,
      `• Tasks today: ${stats.tasksDone}/${stats.tasksTotal} completed.`,
      `• Habits today: ${stats.habitsDone}/${stats.habitsTotal} completed.`,
      `• Focus today / week: ${stats.focusMin} min / ${weekFocus} min.`,
      `• Active streak: ${streak} day(s).`,
      `• This week: ${weekWorkouts} workout(s), ${weekLearn} learning minute(s).`,
      `• Water today: ${water} ml / ${state.settings.dailyWaterGoalMl} ml.`,
      '',
      'Direct observations:',
    ];
    if (stats.tasksTotal === 0) lines.push('- No tasks added for today yet. Add 1–3 concrete, small actions right now.');
    else if (openTasks.length > 0) lines.push(`- Still open: ${openTasks.slice(0, 4).map((t) => t.title).join(', ')}. Finish the smallest one first.`);
    if (state.habits.length === 0) lines.push('- No habits created yet. Start with 1 daily habit you can do in under 5 minutes.');
    if (weekWorkouts === 0) lines.push('- Zero completed workouts this week. Schedule a realistic 20–30 minute session.');
    if (dueVocab > 0) lines.push(`- You have ${dueVocab} English word(s) due for review today.`);
    if (!journalToday) lines.push('- Daily review is not filled out yet. Take 3 minutes tonight to answer the 4 questions.');
    if (water < state.settings.dailyWaterGoalMl * 0.5) lines.push('- Water intake is below half your goal. Drink a glass now.');
    return lines.join('\n');
  }

  const lines: string[] = [
    `Mahalliy tahlil (${today}):`,
    `• Bugungi vazifalar: ${stats.tasksDone}/${stats.tasksTotal} bajarilgan.`,
    `• Bugungi odatlar: ${stats.habitsDone}/${stats.habitsTotal} bajarilgan.`,
    `• Diqqat (Focus) bugun / hafta: ${stats.focusMin} / ${weekFocus} daq.`,
    `• Joriy seriya (streak): ${streak} kun.`,
    `• Shu hafta: ${weekWorkouts} ta mashgʻulot, ${weekLearn} daqiqa oʻqish.`,
    `• Bugungi suv: ${water} ml / ${state.settings.dailyWaterGoalMl} ml.`,
    '',
    'Aniq xulosa va keyingi qadamlar:',
  ];
  if (stats.tasksTotal === 0) lines.push('- Bugunga hali vazifa kiritilmagan. Hozir 1–3 ta aniq va kichik vazifa qoʻshing.');
  else if (openTasks.length > 0) lines.push(`- Bajarilmagan: ${openTasks.slice(0, 4).map((t) => t.title).join(', ')}. Eng kichigidan boshlang.`);
  if (state.habits.length === 0) lines.push('- Hali odat qoʻshilmagan. Kuniga 5 daqiqa oladigan 1 ta odatdan boshlang.');
  if (weekWorkouts === 0) lines.push('- Shu hafta mashgʻulot belgilanmagan. 20–30 daqiqalik yengil mashgʻulot rejalang.');
  if (dueVocab > 0) lines.push(`- Ingliz tilidan bugun takrorlanishi kerak boʻlgan ${dueVocab} ta soʻz bor.`);
  if (!journalToday) lines.push('- Bugungi kundalik tahlili toʻldirilmagan. Kechqurun 4 ta savolga 3 daqiqa ajrating.');
  if (water < state.settings.dailyWaterGoalMl * 0.5) lines.push('- Suv ichish maqsadning yarmidan kam. Hozir bir stakan suv iching.');
  if (lines.length === 9) lines.push('- Bugungi koʻrsatkichlar barqaror. Shu tartibni ertaga ham saqlang.');
  return lines.join('\n');
}
