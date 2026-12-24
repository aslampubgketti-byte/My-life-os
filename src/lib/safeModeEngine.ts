import {
  DigitalWellbeingState,
  NotificationCenterState,
  QazaPrayerKey,
  QazaState,
  ReminderCategory,
  SafeKeyword,
  SafeModeState,
  SafeSensitivity,
} from '../types';

export interface SafeMatchResult {
  matched: boolean;
  keywordId?: string;
  matchedRuleLabel?: string; // configured keyword label ONLY, never raw user input
}

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '!': 'i',
  '|': 'i',
  '3': 'e',
  '4': 'a',
  '@': 'a',
  '5': 's',
  '$': 's',
  '7': 't',
  '8': 'b',
  '9': 'g',
};

function normalizeBasic(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizeLeetAndSeparators(input: string): string {
  const mapped = normalizeBasic(input)
    .split('')
    .map((ch) => LEET_MAP[ch] ?? ch)
    .join('');
  return mapped.replace(/[^a-z0-9\s]+/g, '');
}

function collapseRepeated(input: string): string {
  return input.replace(/(.)\1{2,}/g, '$1$1').replace(/(.)\1+/g, '$1');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isWholeWordMatch(haystack: string, needle: string): boolean {
  if (!needle) return false;
  const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(needle)}([^a-z0-9]|$)`, 'i');
  return re.test(haystack);
}

/**
 * Pure local Safe Mode matcher.
 * - Case-insensitive
 * - Supports basic obfuscations (repeated letters, leetspeak, separators) based on sensitivity
 * - Respects excluded keywords & excluded apps
 * - Returns ONLY the configured rule label, NEVER the scanned private text
 */
export function detectSafeModeMatch(
  text: string,
  safeMode: SafeModeState,
  appNameOrPackage?: string,
): SafeMatchResult {
  if (!safeMode.enabled || !text || !text.trim()) {
    return {matched: false};
  }

  // Check excluded apps
  if (appNameOrPackage && safeMode.excludedApps.length > 0) {
    const normalizedApp = appNameOrPackage.trim().toLowerCase();
    if (safeMode.excludedApps.some((a) => a.trim().toLowerCase() === normalizedApp)) {
      return {matched: false};
    }
  }

  const sensitivity: SafeSensitivity = safeMode.sensitivity ?? 'medium';
  const rawLower = normalizeBasic(text);
  const leetClean = normalizeLeetAndSeparators(text);
  const compactNoSpaces = leetClean.replace(/\s+/g, '');
  const collapsed = collapseRepeated(leetClean);
  const collapsedNoSpaces = collapseRepeated(compactNoSpaces);

  // Strip excluded keywords first so allowed phrases do not trigger false positives
  let maskedRaw = rawLower;
  let maskedLeet = leetClean;
  let maskedCompact = compactNoSpaces;
  let maskedCollapsed = collapsed;
  let maskedCollapsedCompact = collapsedNoSpaces;

  for (const ex of safeMode.excludedKeywords) {
    const cleanEx = normalizeBasic(ex).trim();
    if (!cleanEx) continue;
    const exRe = new RegExp(escapeRegExp(cleanEx), 'gi');
    maskedRaw = maskedRaw.replace(exRe, ' ');
    const exLeet = normalizeLeetAndSeparators(cleanEx);
    if (exLeet) {
      maskedLeet = maskedLeet.replace(new RegExp(escapeRegExp(exLeet), 'gi'), ' ');
      maskedCompact = maskedCompact.replace(new RegExp(escapeRegExp(exLeet.replace(/\s+/g, '')), 'gi'), ' ');
      maskedCollapsed = maskedCollapsed.replace(new RegExp(escapeRegExp(collapseRepeated(exLeet)), 'gi'), ' ');
      maskedCollapsedCompact = maskedCollapsedCompact.replace(
        new RegExp(escapeRegExp(collapseRepeated(exLeet.replace(/\s+/g, ''))), 'gi'),
        ' ',
      );
    }
  }

  const activeKeywords: SafeKeyword[] = safeMode.keywords.filter((k) => k.enabled && k.term.trim().length > 0);

  for (const kw of activeKeywords) {
    const rawTerm = normalizeBasic(kw.term).trim();
    const leetTerm = normalizeLeetAndSeparators(rawTerm);
    const compactTerm = leetTerm.replace(/\s+/g, '');
    const collapsedTerm = collapseRepeated(compactTerm);

    if (sensitivity === 'low') {
      // Exact whole-word case-insensitive match only
      if (isWholeWordMatch(maskedRaw, rawTerm)) {
        return {matched: true, keywordId: kw.id, matchedRuleLabel: kw.term};
      }
    } else if (sensitivity === 'medium') {
      // Case-insensitive, basic leetspeak, and repeated characters on word boundaries
      if (
        isWholeWordMatch(maskedRaw, rawTerm) ||
        isWholeWordMatch(maskedLeet, leetTerm) ||
        (collapsedTerm.length >= 3 && isWholeWordMatch(maskedCollapsed, collapsedTerm))
      ) {
        return {matched: true, keywordId: kw.id, matchedRuleLabel: kw.term};
      }
    } else {
      // High sensitivity: catches separated letters (e.g. "p.o.r.n", "p o r n"), leetspeak, and substrings >= 4 chars
      const hasDirect =
        isWholeWordMatch(maskedRaw, rawTerm) ||
        isWholeWordMatch(maskedLeet, leetTerm) ||
        (compactTerm.length >= 3 && maskedCompact.includes(compactTerm)) ||
        (collapsedTerm.length >= 3 && maskedCollapsedCompact.includes(collapsedTerm));
      if (hasDirect) {
        return {matched: true, keywordId: kw.id, matchedRuleLabel: kw.term};
      }
    }
  }

  return {matched: false};
}

// =========================================================================
// QAZA PRAYER PURE HELPERS
// =========================================================================
export const QAZA_PRAYERS: {key: QazaPrayerKey; uz: string; en: string}[] = [
  {key: 'bomdod', uz: 'Bomdod', en: 'Fajr'},
  {key: 'peshin', uz: 'Peshin', en: 'Dhuhr'},
  {key: 'asr', uz: 'Asr', en: 'Asr'},
  {key: 'shom', uz: 'Shom', en: 'Maghrib'},
  {key: 'xufton', uz: 'Xufton', en: 'Isha'},
];

export interface QazaPrayerSummary {
  key: QazaPrayerKey;
  initial: number;
  completed: number;
  remaining: number;
  percent: number;
}

export function computeQazaSummary(qaza: QazaState): {
  perPrayer: QazaPrayerSummary[];
  totalInitial: number;
  totalCompleted: number;
  totalRemaining: number;
  overallPercent: number;
} {
  const completedByPrayer: Record<QazaPrayerKey, number> = {
    bomdod: 0,
    peshin: 0,
    asr: 0,
    shom: 0,
    xufton: 0,
  };
  for (const log of qaza.logs) {
    if (log.prayer in completedByPrayer && Number.isFinite(log.count) && log.count > 0) {
      completedByPrayer[log.prayer] += Math.floor(log.count);
    }
  }

  const perPrayer: QazaPrayerSummary[] = QAZA_PRAYERS.map(({key}) => {
    const initial = Math.max(0, Math.floor(qaza.initialEstimates[key] ?? 0));
    const completed = completedByPrayer[key];
    const remaining = Math.max(0, initial - completed);
    const percent = initial > 0 ? Math.min(100, Math.round((completed / initial) * 100)) : completed > 0 ? 100 : 0;
    return {key, initial, completed, remaining, percent};
  });

  const totalInitial = perPrayer.reduce((s, p) => s + p.initial, 0);
  const totalCompleted = perPrayer.reduce((s, p) => s + p.completed, 0);
  const totalRemaining = perPrayer.reduce((s, p) => s + p.remaining, 0);
  const overallPercent =
    totalInitial > 0 ? Math.min(100, Math.round((totalCompleted / totalInitial) * 100)) : 0;

  return {perPrayer, totalInitial, totalCompleted, totalRemaining, overallPercent};
}

// =========================================================================
// DIGITAL WELLBEING PURE HELPERS
// =========================================================================
export function getPhoneUsageForDate(wellbeing: DigitalWellbeingState, dateISO: string): number {
  return wellbeing.logs
    .filter((l) => l.date === dateISO)
    .reduce((sum, l) => sum + Math.max(0, l.minutes), 0);
}

export function getCrossedPhoneThresholds(
  usedMinutes: number,
  dailyLimitMin: number,
  alreadyFiredToday: number[],
): number[] {
  if (dailyLimitMin <= 0) return [];
  const pct = (usedMinutes / dailyLimitMin) * 100;
  const targets = [75, 90, 100];
  return targets.filter((t) => pct >= t && !alreadyFiredToday.includes(t));
}

export function resetWellbeingAlertsIfNewDay(
  wellbeing: DigitalWellbeingState,
  today: string,
): DigitalWellbeingState {
  if (wellbeing.lastAlertDate === today) return wellbeing;
  return {
    ...wellbeing,
    lastAlertDate: today,
    alertThresholdsFired: [],
  };
}

// =========================================================================
// QUIET HOURS & CATEGORY MAPPING HELPERS
// =========================================================================
export function isWithinQuietHours(hhmm: string, nc: NotificationCenterState): boolean {
  if (!nc.quietHoursEnabled) return false;
  const toMin = (t: string) => {
    const [h, m] = t.split(':').map((n) => Number(n) || 0);
    return h * 60 + m;
  };
  const now = toMin(hhmm);
  const start = toMin(nc.quietStart);
  const end = toMin(nc.quietEnd);
  if (start === end) return false;
  if (start < end) {
    return now >= start && now < end;
  }
  // Overnight quiet window (e.g. 22:30 -> 05:30)
  return now >= start || now < end;
}

export function normalizeReminderCategoryKey(cat: ReminderCategory) {
  if (cat === 'study') return 'english' as const;
  if (cat === 'goal') return 'goals' as const;
  if (cat === 'journal' || cat === 'custom') return 'dailyPlan' as const;
  return cat;
}
