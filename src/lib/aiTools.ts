import {
  AIMemoryCategory,
  AIMemoryItem,
  AIToolActionProposal,
  AIToolName,
  AppDataState,
  BrainNote,
  HabitItem,
  LifeGoal,
  QazaPrayerKey,
  ReminderCategory,
  ReminderItem,
  TaskItem,
} from '../types';
import {
  computeDailyProgress,
  computeHabitStreak,
  computeOverallStreak,
  dateOffsetISO,
  formatUZS,
  genId,
  getWeekDates,
  todayISO,
} from './utils';

const ALLOWED_TOOLS = new Set<AIToolName>([
  'get_today_tasks',
  'get_habits_summary',
  'get_goals_summary',
  'get_weekly_progress',
  'get_learning_progress',
  'get_fitness_summary',
  'get_qaza_remaining',
  'get_books_summary',
  'get_projects_summary',
  'get_finance_summary',
  'get_journal_summary',
  'search_notes',
  'get_statistics',
  'create_task',
  'complete_task',
  'delete_task',
  'create_reminder',
  'create_habit',
  'create_goal',
  'add_note',
  'log_qaza',
  'save_memory',
]);

const ALWAYS_CONFIRM_TOOLS = new Set<AIToolName>([
  'delete_task',
  'log_qaza',
  'add_note',
  'save_memory',
  'create_reminder',
  'create_task',
  'complete_task',
  'create_habit',
  'create_goal',
]);

const QAZA_KEYS: QazaPrayerKey[] = ['bomdod', 'peshin', 'asr', 'shom', 'xufton'];
const REMINDER_CATS: ReminderCategory[] = [
  'prayer',
  'qaza',
  'task',
  'habit',
  'english',
  'arabic',
  'workout',
  'reading',
  'focus',
  'dailyPlan',
  'weeklyReview',
  'goals',
  'wellbeing',
  'safeMode',
  'study',
  'goal',
  'journal',
  'custom',
];

function normUz(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ʻ’'`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidISODate(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export function isValidTime(s: unknown): s is string {
  return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

function extractTimeFromText(text: string): string | null {
  const m1 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (m1) return `${m1[1].padStart(2, '0')}:${m1[2]}`;
  const m2 = text.match(/(?:soat|at)\s*([01]?\d|2[0-3])(?:da|ga)?\b/i);
  if (m2) return `${m2[1].padStart(2, '0')}:00`;
  return null;
}

function extractDateFromText(text: string, today: string): string {
  const n = normUz(text);
  if (n.includes('indin') || n.includes('day after tomorrow')) return dateOffsetISO(2, today);
  if (n.includes('ertaga') || n.includes('tomorrow')) return dateOffsetISO(1, today);
  const iso = n.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  return today;
}

function inferReminderCategory(text: string): ReminderCategory {
  const n = normUz(text);
  if (n.includes('ingliz') || n.includes('english') || n.includes('multilevel')) return 'english';
  if (n.includes('arab') || n.includes('arabic')) return 'arabic';
  if (n.includes('qazo') || n.includes('qaza')) return 'qaza';
  if (n.includes('namoz') || n.includes('prayer')) return 'prayer';
  if (n.includes('mashq') || n.includes('workout') || n.includes('sport') || n.includes('fitness')) return 'workout';
  if (n.includes('kitob') || n.includes('book') || n.includes('read')) return 'reading';
  if (n.includes('odat') || n.includes('habit')) return 'habit';
  if (n.includes("o'qish") || n.includes('dars') || n.includes('study') || n.includes('ilm')) return 'study';
  return 'custom';
}

function hasAreaAccess(state: AppDataState, area: keyof AppDataState['geminiAI']['approvedContextAreas']): boolean {
  return Boolean(state.geminiAI.contextSharing && state.geminiAI.approvedContextAreas[area]);
}

function qazaRemaining(state: AppDataState) {
  const rem: Record<QazaPrayerKey, number> = {bomdod: 0, peshin: 0, asr: 0, shom: 0, xufton: 0};
  let total = 0;
  for (const k of QAZA_KEYS) {
    const initial = state.qaza.initialEstimates[k] ?? 0;
    const logged = state.qaza.logs.filter((l) => l.prayer === k).reduce((s, l) => s + l.count, 0);
    rem[k] = Math.max(0, initial - logged);
    total += rem[k];
  }
  return {rem, total};
}

/**
 * Executes a validated read-only retrieval query against MY LIFE OS state.
 * Strictly respects user permissions and never fabricates data.
 */
export function runReadTool(
  state: AppDataState,
  tool: AIToolName,
  args: Record<string, unknown> = {},
): {ok: boolean; text: string; intentKind: 'retrieve'} {
  const lang = state.settings.language;
  const today = todayISO();

  switch (tool) {
    case 'get_today_tasks': {
      if (!hasAreaAccess(state, 'tasks')) {
        return {
          ok: false,
          intentKind: 'retrieve',
          text:
            lang === 'uz'
              ? 'Vazifalar maʼlumotiga ruxsat berilmagan. Maxfiylik boʻlimidan **Vazifalar** ruxsatini yoqing.'
              : 'Task data access is disabled. Enable **Tasks** in the Privacy tab.',
        };
      }
      const list = state.tasks.filter((t) => t.date === today);
      if (list.length === 0) {
        return {
          ok: true,
          intentKind: 'retrieve',
          text:
            lang === 'uz'
              ? `Bugun (${today}) uchun vazifa kiritilmagan.`
              : `No tasks scheduled for today (${today}).`,
        };
      }
      const done = list.filter((t) => t.completed).length;
      const lines = list.map(
        (t) => `- [${t.completed ? 'x' : ' '}] ${t.title}${t.time ? ` (${t.time})` : ''} · *${t.priority}*`,
      );
      return {
        ok: true,
        intentKind: 'retrieve',
        text:
          lang === 'uz'
            ? `### Bugungi vazifalar (${done}/${list.length})\n${lines.join('\n')}`
            : `### Today's tasks (${done}/${list.length})\n${lines.join('\n')}`,
      };
    }

    case 'get_habits_summary': {
      if (!hasAreaAccess(state, 'habits')) {
        return {
          ok: false,
          intentKind: 'retrieve',
          text:
            lang === 'uz'
              ? 'Odatlar boʻlimiga ruxsat oʻchirilgan. Maxfiylik boʻlimidan yoqishingiz mumkin.'
              : 'Habits access is disabled in Privacy settings.',
        };
      }
      if (state.habits.length === 0) {
        return {
          ok: true,
          intentKind: 'retrieve',
          text: lang === 'uz' ? 'Hozircha odatlar qoʻshilmagan.' : 'No habits created yet.',
        };
      }
      const lines = state.habits.slice(0, 12).map((h) => {
        const doneToday = h.completedDates.includes(today);
        const streak = computeHabitStreak(h);
        return `- [${doneToday ? 'x' : ' '}] **${h.title}** — ${streak} ${lang === 'uz' ? 'kunlik seriya' : 'd streak'}`;
      });
      return {
        ok: true,
        intentKind: 'retrieve',
        text: `${lang === 'uz' ? '### Odatlar holati' : '### Habits Summary'}\n${lines.join('\n')}`,
      };
    }

    case 'get_goals_summary': {
      if (!hasAreaAccess(state, 'goals')) {
        return {
          ok: false,
          intentKind: 'retrieve',
          text: lang === 'uz' ? 'Maqsadlar boʻlimiga ruxsat oʻchirilgan.' : 'Goals access is disabled in Privacy settings.',
        };
      }
      if (state.goals.length === 0) {
        return {
          ok: true,
          intentKind: 'retrieve',
          text: lang === 'uz' ? 'Hozircha faol maqsadlar yoʻq.' : 'No active goals yet.',
        };
      }
      const lines = state.goals.slice(0, 10).map((g) => {
        const done = g.milestones.filter((m) => m.completed).length;
        return `- **${g.title}** (${done}/${g.milestones.length} ${lang === 'uz' ? 'bosqich' : 'milestones'})`;
      });
      return {
        ok: true,
        intentKind: 'retrieve',
        text: `${lang === 'uz' ? '### Maqsadlar' : '### Goals'}\n${lines.join('\n')}`,
      };
    }

    case 'get_weekly_progress': {
      const week = getWeekDates(today, state.settings.weekStartDay);
      const tasksDone = hasAreaAccess(state, 'tasks')
        ? state.tasks.filter((t) => week.includes(t.date) && t.completed).length
        : null;
      const tasksTotal = hasAreaAccess(state, 'tasks')
        ? state.tasks.filter((t) => week.includes(t.date)).length
        : null;
      const workouts = hasAreaAccess(state, 'fitness')
        ? state.workoutLogs.filter((w) => week.includes(w.date) && w.completed).length
        : null;
      const learnMin =
        state.englishPractice.filter((l) => week.includes(l.date)).reduce((s, l) => s + l.minutes, 0) +
        state.arabicLogs.filter((l) => week.includes(l.date)).reduce((s, l) => s + l.minutes, 0) +
        state.studySessions.filter((l) => week.includes(l.date)).reduce((s, l) => s + l.minutes, 0);
      const focusMin = state.focusSessions
        .filter((f) => week.includes(f.date) && f.completed)
        .reduce((s, f) => s + f.completedMin, 0);
      const rows = [
        tasksTotal !== null
          ? `| ${lang === 'uz' ? 'Vazifalar' : 'Tasks'} | ${tasksDone}/${tasksTotal} |`
          : null,
        `| ${lang === 'uz' ? 'Oʻqish vaqti' : 'Study time'} | ${learnMin} ${lang === 'uz' ? 'daq' : 'min'} |`,
        `| Focus | ${focusMin} ${lang === 'uz' ? 'daq' : 'min'} |`,
        workouts !== null
          ? `| ${lang === 'uz' ? 'Mashgʻulotlar' : 'Workouts'} | ${workouts} |`
          : null,
        `| ${lang === 'uz' ? 'Umumiy seriya' : 'Streak'} | ${computeOverallStreak(state)} ${lang === 'uz' ? 'kun' : 'd'} |`,
      ].filter(Boolean);
      return {
        ok: true,
        intentKind: 'retrieve',
        text: `### ${lang === 'uz' ? 'Haftalik xulosa' : 'Weekly Progress'}\n\n| ${lang === 'uz' ? 'Koʻrsatkich' : 'Metric'} | ${lang === 'uz' ? 'Qiymat' : 'Value'} |\n|---|---|\n${rows.join('\n')}`,
      };
    }

    case 'get_learning_progress': {
      const ea = state.englishAcademy;
      const ar = state.arabicAcademy;
      const ilm = state.ilmAcademy;
      const rows: string[] = [];
      if (hasAreaAccess(state, 'learning')) {
        rows.push(`- **English Academy**: ${ea.currentLevel} → ${ea.targetLevel} · ${ea.xp} XP · ${ea.streakDays}d streak`);
      }
      if (hasAreaAccess(state, 'arabic')) {
        rows.push(`- **Arabic Academy (MSA)**: ${ar.currentLevel} · ${state.arabicLearnedLetters.length}/28 harf · ${ar.xp} XP`);
      }
      if (hasAreaAccess(state, 'ilm')) {
        rows.push(`- **ILM Academy**: ${ilm.completedLessonIds.length} tugagan dars · ${ilm.totalStudyMin} daq · ${ilm.xp} XP`);
      }
      if (hasAreaAccess(state, 'vocabulary')) {
        const due = state.englishVocab.filter((v) => !v.mastered && v.nextReviewDate <= today).length;
        rows.push(`- **Lugʻat**: ${state.englishVocab.length} inglizcha soʻz (${due} bugun takrorlash)`);
      }
      if (rows.length === 0) {
        return {
          ok: false,
          intentKind: 'retrieve',
          text: lang === 'uz' ? 'Taʼlim boʻlimlariga ruxsat oʻchirilgan.' : 'Learning data access is disabled.',
        };
      }
      return {
        ok: true,
        intentKind: 'retrieve',
        text: `### ${lang === 'uz' ? 'Taʼlim koʻrsatkichlari' : 'Learning Progress'}\n${rows.join('\n')}`,
      };
    }

    case 'get_fitness_summary': {
      if (!hasAreaAccess(state, 'fitness')) {
        return {
          ok: false,
          intentKind: 'retrieve',
          text: lang === 'uz' ? 'Fitness boʻlimiga ruxsat oʻchirilgan. Maxfiylik boʻlimidan yoqing.' : 'Fitness data access is disabled.',
        };
      }
      const completed = state.workoutLogs.filter((w) => w.completed);
      if (completed.length === 0) {
        return {
          ok: true,
          intentKind: 'retrieve',
          text: lang === 'uz' ? 'Hozircha tugallangan mashgʻulotlar qayd etilmagan.' : 'No completed workouts logged yet.',
        };
      }
      const recent = completed.slice(0, 5).map((w) => `- ${w.date}: **${w.title}** (${w.durationMin} daq)`);
      return {
        ok: true,
        intentKind: 'retrieve',
        text: `### ${lang === 'uz' ? `Mashgʻulotlar (jami: ${completed.length})` : `Completed Workouts (${completed.length})`}\n${recent.join('\n')}`,
      };
    }

    case 'get_qaza_remaining': {
      if (!hasAreaAccess(state, 'qaza')) {
        return {
          ok: false,
          intentKind: 'retrieve',
          text: lang === 'uz' ? 'Qazo namozlari maʼlumotiga ruxsat oʻchirilgan. Maxfiylik boʻlimidan yoqing.' : 'Qaza Tracker access is disabled in Privacy settings.',
        };
      }
      const {rem, total} = qazaRemaining(state);
      return {
        ok: true,
        intentKind: 'retrieve',
        text:
          `### ${lang === 'uz' ? 'Qolgan qazo namozlar' : 'Remaining Qaza Prayers'}\n\n` +
          `| Namoz | Qolgan |\n|---|---|\n` +
          `| Bomdod | ${rem.bomdod} |\n` +
          `| Peshin | ${rem.peshin} |\n` +
          `| Asr | ${rem.asr} |\n` +
          `| Shom | ${rem.shom} |\n` +
          `| Xufton | ${rem.xufton} |\n` +
          `| **Jami** | **${total}** |`,
      };
    }

    case 'get_books_summary': {
      if (!hasAreaAccess(state, 'books')) {
        return {ok: false, intentKind: 'retrieve', text: lang === 'uz' ? 'Kitoblar boʻlimiga ruxsat oʻchirilgan.' : 'Books access is disabled.'};
      }
      if (state.books.length === 0) {
        return {ok: true, intentKind: 'retrieve', text: lang === 'uz' ? 'Hozircha kitoblar qoʻshilmagan.' : 'No books added yet.'};
      }
      const lines = state.books.slice(0, 10).map((b) => {
        const pct = Math.min(100, Math.round((b.pagesRead / Math.max(1, b.totalPages)) * 100));
        return `- **${b.title}** — ${b.pagesRead}/${b.totalPages} bet (${pct}%)`;
      });
      return {ok: true, intentKind: 'retrieve', text: `### ${lang === 'uz' ? 'Kitoblar' : 'Books'}\n${lines.join('\n')}`};
    }

    case 'get_projects_summary': {
      if (!hasAreaAccess(state, 'projects')) {
        return {ok: false, intentKind: 'retrieve', text: lang === 'uz' ? 'Loyihalar boʻlimiga ruxsat oʻchirilgan.' : 'Projects access is disabled.'};
      }
      if (state.projects.length === 0) {
        return {ok: true, intentKind: 'retrieve', text: lang === 'uz' ? 'Hozircha loyihalar yoʻq.' : 'No projects created yet.'};
      }
      const lines = state.projects.slice(0, 10).map((p) => `- **${p.name}** · ${p.status}`);
      return {ok: true, intentKind: 'retrieve', text: `### ${lang === 'uz' ? 'Loyihalar' : 'Projects'}\n${lines.join('\n')}`};
    }

    case 'get_finance_summary': {
      if (!hasAreaAccess(state, 'finance')) {
        return {
          ok: false,
          intentKind: 'retrieve',
          text:
            lang === 'uz'
              ? 'Moliya maʼlumotlari maxfiy. Koʻrish uchun Maxfiylik boʻlimidan **Moliya** ruxsatini yoqing.'
              : 'Finance data is private. Enable **Finance** in Privacy settings first.',
        };
      }
      const month = today.slice(0, 7);
      const txs = state.transactions.filter((t) => t.date.startsWith(month));
      const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const saving = txs.filter((t) => t.type === 'saving').reduce((s, t) => s + t.amount, 0);
      return {
        ok: true,
        intentKind: 'retrieve',
        text:
          `### ${lang === 'uz' ? `Moliya (${month})` : `Finance (${month})`}\n` +
          `- ${lang === 'uz' ? 'Daromad' : 'Income'}: **${formatUZS(income)}**\n` +
          `- ${lang === 'uz' ? 'Xarajat' : 'Expense'}: **${formatUZS(expense)}**\n` +
          `- ${lang === 'uz' ? 'Jamgʻarma' : 'Saving'}: **${formatUZS(saving)}**\n` +
          `- ${lang === 'uz' ? 'Balans' : 'Net'}: **${formatUZS(income - expense - saving)}**`,
      };
    }

    case 'get_journal_summary': {
      if (!hasAreaAccess(state, 'journal')) {
        return {
          ok: false,
          intentKind: 'retrieve',
          text: lang === 'uz' ? 'Kundalik yozuvlari maxfiy. Maxfiylik boʻlimidan **Kundalik** ruxsatini yoqing.' : 'Journal entries are private. Enable **Journal** in Privacy settings.',
        };
      }
      const recent = state.journalEntries.slice(0, 5);
      if (recent.length === 0) {
        return {ok: true, intentKind: 'retrieve', text: lang === 'uz' ? 'Kundalikda hali yozuv yoʻq.' : 'No journal entries yet.'};
      }
      const lines = recent.map((j) => `- **${j.date}**: ${(j.accomplished || j.learned || '—').slice(0, 90)}`);
      return {ok: true, intentKind: 'retrieve', text: `### ${lang === 'uz' ? 'Soʻnggi kundalik yozuvlari' : 'Recent Journal Entries'}\n${lines.join('\n')}`};
    }

    case 'search_notes': {
      if (!hasAreaAccess(state, 'notes')) {
        return {
          ok: false,
          intentKind: 'retrieve',
          text: lang === 'uz' ? 'Shaxsiy yozuvlarga ruxsat oʻchirilgan. Maxfiylik boʻlimidan **Yozuvlar (Notes)** ruxsatini yoqing.' : 'Notes access is disabled. Enable **Notes** in Privacy settings.',
        };
      }
      const query = String(args.query ?? '').trim().toLowerCase();
      const matched = query
        ? state.brainNotes.filter(
            (n) =>
              n.title.toLowerCase().includes(query) ||
              n.content.toLowerCase().includes(query) ||
              n.tags.some((tg) => tg.toLowerCase().includes(query)),
          )
        : state.brainNotes;
      if (matched.length === 0) {
        return {
          ok: true,
          intentKind: 'retrieve',
          text: lang === 'uz' ? `“${query || '*'}” boʻyicha yozuv topilmadi.` : `No notes found for "${query || '*'}".`,
        };
      }
      const lines = matched.slice(0, 8).map((n) => `- **${n.title}**: ${n.content.slice(0, 100)}`);
      return {ok: true, intentKind: 'retrieve', text: `### ${lang === 'uz' ? 'Topilgan yozuvlar' : 'Matching Notes'}\n${lines.join('\n')}`};
    }

    case 'get_statistics': {
      const stats = computeDailyProgress(state, today);
      const streak = computeOverallStreak(state);
      return {
        ok: true,
        intentKind: 'retrieve',
        text:
          `### ${lang === 'uz' ? `Bugungi statistika (${today})` : `Today's Statistics (${today})`}\n` +
          `- Progress: **${stats.percent}%**\n` +
          `- ${lang === 'uz' ? 'Vazifalar' : 'Tasks'}: ${stats.tasksDone}/${stats.tasksTotal}\n` +
          `- ${lang === 'uz' ? 'Odatlar' : 'Habits'}: ${stats.habitsDone}/${stats.habitsTotal}\n` +
          `- Focus: ${stats.focusMin} daq\n` +
          `- ${lang === 'uz' ? 'Oʻqish' : 'Learning'}: ${stats.learningMin} daq\n` +
          `- ${lang === 'uz' ? 'Seriya' : 'Streak'}: ${streak} kun`,
      };
    }

    default:
      return {ok: false, intentKind: 'retrieve', text: lang === 'uz' ? 'Nomaʼlum soʻrov vositasi.' : 'Unknown tool.'};
  }
}

/**
 * Validates and executes a confirmed mutating tool action against AppDataState.
 * Returns exact success/failure status—never claims success if validation fails.
 */
export function executeActionTool(
  prev: AppDataState,
  proposal: AIToolActionProposal,
): {ok: boolean; nextState: AppDataState; message: string} {
  const args = proposal.args ?? {};
  const now = new Date().toISOString();
  const today = todayISO();

  switch (proposal.tool) {
    case 'create_task': {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 180) : '';
      if (!title) return {ok: false, nextState: prev, message: 'Vazifa nomi boʻsh boʻlishi mumkin emas.'};
      const date = isValidISODate(args.date) ? args.date : today;
      const time = isValidTime(args.time) ? args.time : undefined;
      const priority =
        args.priority === 'high' || args.priority === 'low' ? args.priority : 'medium';
      const validTaskCats: TaskItem['category'][] = ['education', 'fitness', 'finance', 'discipline', 'worship', 'personal'];
      const taskCat: TaskItem['category'] =
        typeof args.category === 'string' && validTaskCats.includes(args.category as TaskItem['category'])
          ? (args.category as TaskItem['category'])
          : 'personal';
      const task: TaskItem = {
        id: genId('task'),
        title,
        date,
        time,
        priority,
        category: taskCat,
        notes: typeof args.notes === 'string' ? args.notes.slice(0, 400) : '',
        isRecurringDaily: false,
        completed: false,
        createdAt: now,
      };
      return {
        ok: true,
        nextState: {...prev, tasks: [task, ...prev.tasks]},
        message: `Vazifa yaratildi: “${title}” (${date}${time ? ` ${time}` : ''}).`,
      };
    }

    case 'complete_task': {
      const match = typeof args.titleMatch === 'string' ? args.titleMatch.trim().toLowerCase() : '';
      if (!match) return {ok: false, nextState: prev, message: 'Qaysi vazifani belgilash kerakligi koʻrsatilmagan.'};
      const target = prev.tasks.find((t) => !t.completed && t.title.toLowerCase().includes(match));
      if (!target) {
        return {ok: false, nextState: prev, message: `“${match}” boʻyicha bajarilmagan vazifa topilmadi.`};
      }
      return {
        ok: true,
        nextState: {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === target.id ? {...t, completed: true} : t)),
        },
        message: `Bajarildi deb belgilandi: “${target.title}”.`,
      };
    }

    case 'delete_task': {
      const match = typeof args.titleMatch === 'string' ? args.titleMatch.trim().toLowerCase() : '';
      if (!match) return {ok: false, nextState: prev, message: 'Vazifa nomi koʻrsatilmagan.'};
      const target = prev.tasks.find((t) => t.title.toLowerCase().includes(match));
      if (!target) {
        return {ok: false, nextState: prev, message: `“${match}” boʻyicha vazifa topilmadi.`};
      }
      return {
        ok: true,
        nextState: {...prev, tasks: prev.tasks.filter((t) => t.id !== target.id)},
        message: `Vazifa oʻchirildi: “${target.title}”.`,
      };
    }

    case 'create_reminder': {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 120) : '';
      if (!title) return {ok: false, nextState: prev, message: 'Eslatma sarlavhasi kiritilmagan.'};
      const date = isValidISODate(args.date) ? args.date : today;
      const time = isValidTime(args.time) ? args.time : '09:00';
      const repeat =
        args.repeat === 'daily' || args.repeat === 'weekdays' ? args.repeat : 'once';
      const cat: ReminderCategory =
        typeof args.category === 'string' && REMINDER_CATS.includes(args.category as ReminderCategory)
          ? (args.category as ReminderCategory)
          : 'custom';
      const rem: ReminderItem = {
        id: genId('rem'),
        title,
        message: typeof args.message === 'string' && args.message.trim() ? args.message.trim().slice(0, 220) : title,
        category: cat,
        time,
        date: repeat === 'once' ? date : undefined,
        repeat,
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        priority: 'normal',
        sound: true,
        enabled: true,
        createdAt: now,
      };
      return {
        ok: true,
        nextState: {...prev, reminders: [rem, ...prev.reminders]},
        message: `Eslatma qoʻshildi: “${title}” (${repeat === 'once' ? date : repeat} · ${time}).`,
      };
    }

    case 'create_habit': {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 120) : '';
      if (!title) return {ok: false, nextState: prev, message: 'Odat nomi kiritilmagan.'};
      const scheduleType = args.scheduleType === 'weekly' ? 'weekly' : 'daily';
      const validHabitCats: HabitItem['category'][] = ['worship', 'education', 'fitness', 'discipline', 'personal'];
      const habitCat: HabitItem['category'] =
        typeof args.category === 'string' && validHabitCats.includes(args.category as HabitItem['category'])
          ? (args.category as HabitItem['category'])
          : 'personal';
      const habit: HabitItem = {
        id: genId('hab'),
        title,
        category: habitCat,
        scheduleType,
        selectedDays: [1, 2, 3, 4, 5, 6, 0],
        weeklyTarget: Math.min(7, Math.max(1, Number(args.weeklyTarget) || 5)),
        completedDates: [],
        createdAt: now,
      };
      return {
        ok: true,
        nextState: {...prev, habits: [habit, ...prev.habits]},
        message: `Odat yaratildi: “${title}”.`,
      };
    }

    case 'create_goal': {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 140) : '';
      if (!title) return {ok: false, nextState: prev, message: 'Maqsad nomi kiritilmagan.'};
      const validAreas: LifeGoal['area'][] = ['education', 'fitness', 'finance', 'discipline', 'personal'];
      const area: LifeGoal['area'] =
        typeof args.area === 'string' && validAreas.includes(args.area as LifeGoal['area'])
          ? (args.area as LifeGoal['area'])
          : 'personal';
      const goal: LifeGoal = {
        id: genId('goal'),
        title,
        area,
        notes: typeof args.description === 'string' ? args.description.slice(0, 400) : '',
        milestones: [],
        createdAt: now,
      };
      return {
        ok: true,
        nextState: {...prev, goals: [goal, ...prev.goals]},
        message: `Maqsad yaratildi: “${title}”.`,
      };
    }

    case 'add_note': {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 140) : '';
      const content = typeof args.content === 'string' ? args.content.trim().slice(0, 2000) : '';
      if (!title || !content) return {ok: false, nextState: prev, message: 'Yozuv sarlavhasi yoki matni boʻsh.'};
      const note: BrainNote = {
        id: genId('note'),
        title,
        content,
        type: 'general',
        category: 'General',
        tags: Array.isArray(args.tags) ? args.tags.filter((x): x is string => typeof x === 'string').slice(0, 6) : [],
        linkedNoteIds: [],
        needsReview: false,
        createdAt: now,
        updatedAt: now,
      };
      return {
        ok: true,
        nextState: {...prev, brainNotes: [note, ...prev.brainNotes]},
        message: `Yozuv saqlandi: “${title}”.`,
      };
    }

    case 'log_qaza': {
      const prayer = args.prayer as QazaPrayerKey;
      const count = Math.floor(Number(args.count));
      if (!QAZA_KEYS.includes(prayer) || !Number.isFinite(count) || count <= 0 || count > 500) {
        return {ok: false, nextState: prev, message: 'Qazo namoz turi yoki soni notoʻgʻri.'};
      }
      return {
        ok: true,
        nextState: {
          ...prev,
          qaza: {
            ...prev.qaza,
            logs: [
              {id: genId('qlog'), prayer, count, date: today, createdAt: now},
              ...prev.qaza.logs,
            ],
          },
        },
        message: `Qazo qayd etildi: ${prayer} (+${count}).`,
      };
    }

    case 'save_memory': {
      const content = typeof args.content === 'string' ? args.content.trim().slice(0, 300) : '';
      if (!content) return {ok: false, nextState: prev, message: 'Xotira matni boʻsh.'};
      const validCats: AIMemoryCategory[] = ['goal', 'preference', 'project', 'routine', 'progress', 'fact'];
      const category = validCats.includes(args.category as AIMemoryCategory)
        ? (args.category as AIMemoryCategory)
        : 'fact';
      const mem: AIMemoryItem = {
        id: genId('mem'),
        category,
        content,
        approved: true,
        source: 'assistant_proposed',
        createdAt: now,
        updatedAt: now,
      };
      return {
        ok: true,
        nextState: {
          ...prev,
          geminiAI: {
            ...prev.geminiAI,
            memories: [mem, ...prev.geminiAI.memories].slice(0, 200),
          },
        },
        message: `AI xotirasiga saqlandi: “${content}”.`,
      };
    }

    default:
      return {ok: false, nextState: prev, message: 'Bu amal qoʻllab-quvvatlanmaydi.'};
  }
}

/**
 * Detects clear, unambiguous Uzbek/English read or action intents locally
 * so routine MY LIFE OS requests work instantaneously and reliably (even offline).
 */
export function detectLocalIntent(
  text: string,
  state: AppDataState,
):
  | {kind: 'retrieve'; tool: AIToolName; args?: Record<string, unknown>}
  | {kind: 'propose'; proposal: AIToolActionProposal; replyText: string}
  | null {
  const n = normUz(text);
  const today = todayISO();

  // Direct reminder creation: "ertaga ingliz tilini o'rganishni eslat"
  if (/(eslat|eslatma qo'sh|eslatma yarat|remind me)/i.test(n) && n.length >= 10) {
    const date = extractDateFromText(n, today);
    const time = extractTimeFromText(n) || '09:00';
    const repeat = n.includes('har kuni') || n.includes('daily') ? 'daily' : 'once';
    const cleaned = text
      .replace(/\b(ertaga|indin|bugun|tomorrow|har kuni|daily|eslatib qo['ʻ’]?y|eslatma qo['ʻ’]?sh|eslatma yarat|eslat|remind me to|remind me|soat\s*\d{1,2}(:\d{2})?(da|ga)?|\d{1,2}:\d{2})\b/gi, '')
      .replace(/^[:,\-–\s]+|[:,\-–\s]+$/g, '')
      .trim();
    const title = cleaned
      ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
      : state.settings.language === 'uz'
      ? 'Eslatma'
      : 'Reminder';
    const category = inferReminderCategory(n);
    const proposal: AIToolActionProposal = {
      id: genId('prop'),
      tool: 'create_reminder',
      label: state.settings.language === 'uz' ? 'Eslatma yaratish' : 'Create Reminder',
      summary: `${title} — ${repeat === 'daily' ? 'har kuni' : date} · ${time}`,
      args: {title, message: title, date, time, repeat, category},
      requiresConfirmation: true,
      status: 'pending',
    };
    return {
      kind: 'propose',
      proposal,
      replyText:
        state.settings.language === 'uz'
          ? `Quyidagi eslatmani yaratishimni tasdiqlaysizmi?`
          : `Confirm creating this reminder?`,
    };
  }

  // Direct task creation: "yangi vazifa: ..." or "vazifa qo'sh: ..."
  const taskMatch = text.match(/^(?:yangi vazifa|vazifa qo['ʻ’]?sh|add task|create task)\s*[:\-–]\s*(.+)$/i);
  if (taskMatch && taskMatch[1].trim()) {
    const raw = taskMatch[1].trim();
    const date = extractDateFromText(raw, today);
    const time = extractTimeFromText(raw) || undefined;
    const title = raw.replace(/\b(ertaga|indin|bugun|\d{1,2}:\d{2})\b/gi, '').trim() || raw;
    const proposal: AIToolActionProposal = {
      id: genId('prop'),
      tool: 'create_task',
      label: state.settings.language === 'uz' ? 'Vazifa qoʻshish' : 'Create Task',
      summary: `${title} (${date}${time ? ` ${time}` : ''})`,
      args: {title, date, time, priority: 'medium', category: 'personal', notes: ''},
      requiresConfirmation: true,
      status: 'pending',
    };
    return {
      kind: 'propose',
      proposal,
      replyText:
        state.settings.language === 'uz'
          ? 'Vazifani roʻyxatingizga qoʻshishimni tasdiqlaysizmi?'
          : 'Confirm adding this task?',
    };
  }

  // Retrieval intents
  if (/(bugungi vazifa|vazifalarimni ko'rsat|vazifalarim|qaysi vazifa|today'?s tasks|show my tasks)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_today_tasks'};
  }
  if (/(qazo|qaza).*(qancha|qoldi|necha|ko'rsat|jami|remaining)/i.test(n) || /(qancha|qoldi).*(qazo|qaza)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_qaza_remaining'};
  }
  if (/(haftalik natija|haftalik xulosa|weekly progress|weekly summary)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_weekly_progress'};
  }
  if (/(odatlarim|habits summary|show habits)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_habits_summary'};
  }
  if (/(maqsadlarim|show goals|my goals)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_goals_summary'};
  }
  if (/(o'qish progress|ta'lim progress|learning progress|akademiya holat)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_learning_progress'};
  }
  if (/(mashg'ulotlarim|completed workouts|workout summary|fitness natija)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_fitness_summary'};
  }
  if (/(kitoblarim|my books|books summary)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_books_summary'};
  }
  if (/(loyihalarim|my projects)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_projects_summary'};
  }
  if (/(moliya|xarajat|daromad|balans|finance summary)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_finance_summary'};
  }
  const noteSearch = n.match(/(?:notlardan|yozuvlardan|notesdan|search notes)\s+(.+?)(?:\s+qidir|\s+top)?$/i);
  if (noteSearch && noteSearch[1].trim()) {
    return {kind: 'retrieve', tool: 'search_notes', args: {query: noteSearch[1].trim()}};
  }
  if (/(bugungi statistika|statistikam|today'?s stats)/i.test(n)) {
    return {kind: 'retrieve', tool: 'get_statistics'};
  }

  return null;
}

/**
 * Extracts and validates any <tool_proposal>...</tool_proposal> emitted by Gemini.
 * Strips raw XML tags from visible text.
 */
export function extractToolProposals(rawText: string): {
  cleanText: string;
  proposal: AIToolActionProposal | null;
} {
  const regex = /<tool_proposal>\s*([\s\S]*?)\s*<\/tool_proposal>/i;
  const match = rawText.match(regex);
  if (!match) return {cleanText: rawText, proposal: null};

  const cleanText = rawText.replace(regex, '').trim();
  try {
    const parsed = JSON.parse(match[1]) as Record<string, unknown>;
    const tool = parsed.tool as AIToolName;
    if (!ALLOWED_TOOLS.has(tool)) return {cleanText, proposal: null};
    const args =
      parsed.args && typeof parsed.args === 'object' && !Array.isArray(parsed.args)
        ? (parsed.args as Record<string, unknown>)
        : {};
    return {
      cleanText,
      proposal: {
        id: genId('prop'),
        tool,
        label: typeof parsed.label === 'string' && parsed.label.trim() ? parsed.label.slice(0, 80) : tool,
        summary: typeof parsed.summary === 'string' ? parsed.summary.slice(0, 200) : '',
        args,
        requiresConfirmation: ALWAYS_CONFIRM_TOOLS.has(tool),
        status: 'pending',
      },
    };
  } catch {
    return {cleanText, proposal: null};
  }
}
