import {dateOffsetISO, todayISO} from './utils';

export interface ParsedVoiceTask {
  raw: string;
  title: string;
  date: string;
  time?: string;
  estimatedMin?: number;
}

/**
 * Parses Uzbek Latin and English spoken commands such as:
 * "Tomorrow at 7 AM, study English for 45 minutes"
 * "Ertaga soat 07:00 da ingliz tili o'qish 45 daqiqa"
 */
export function parseVoiceTask(rawText: string): ParsedVoiceTask {
  const raw = rawText.trim();
  const lower = raw.toLowerCase();
  let date = todayISO();
  let time: string | undefined;
  let estimatedMin: number | undefined;
  let cleaned = raw;

  // Date detection
  if (/\b(ertaga|tomorrow)\b/i.test(lower)) {
    date = dateOffsetISO(1);
    cleaned = cleaned.replace(/\b(ertaga|tomorrow)\b/gi, '');
  } else if (/\b(indinga|after tomorrow)\b/i.test(lower)) {
    date = dateOffsetISO(2);
    cleaned = cleaned.replace(/\b(indinga|day after tomorrow|after tomorrow)\b/gi, '');
  } else if (/\b(bugun|today)\b/i.test(lower)) {
    date = todayISO();
    cleaned = cleaned.replace(/\b(bugun|today)\b/gi, '');
  }

  // Duration detection (e.g. "45 minutes", "45 daqiqa", "1 soat", "1 hour")
  const minMatch = cleaned.match(/(\d{1,3})\s*(?:minutes?|mins?|min|daqiqa|daq)\b/i);
  const hrMatch = cleaned.match(/(\d{1,2})\s*(?:hours?|hrs?|soat)\b/i);
  if (minMatch) {
    estimatedMin = Math.min(480, Math.max(5, Number(minMatch[1])));
    cleaned = cleaned.replace(minMatch[0], '');
  } else if (hrMatch) {
    estimatedMin = Math.min(480, Math.max(15, Number(hrMatch[1]) * 60));
    cleaned = cleaned.replace(hrMatch[0], '');
  }

  // Time detection: "7 AM", "7:30 PM", "soat 19:00", "at 07:00"
  const ampmMatch = cleaned.match(/\b(?:at|soat)?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  const colonMatch = cleaned.match(/\b(?:at|soat)?\s*(\d{1,2}):(\d{2})\s*(?:da)?\b/i);
  const uzSoatMatch = cleaned.match(/\bsoat\s+(\d{1,2})(?:\s*da)?\b/i);

  if (ampmMatch) {
    let h = Number(ampmMatch[1]);
    const m = Number(ampmMatch[2] || 0);
    const meridiem = ampmMatch[3].toLowerCase();
    if (meridiem === 'pm' && h < 12) h += 12;
    if (meridiem === 'am' && h === 12) h = 0;
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      cleaned = cleaned.replace(ampmMatch[0], '');
    }
  } else if (colonMatch) {
    const h = Number(colonMatch[1]);
    const m = Number(colonMatch[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      cleaned = cleaned.replace(colonMatch[0], '');
    }
  } else if (uzSoatMatch) {
    const h = Number(uzSoatMatch[1]);
    if (h >= 0 && h <= 23) {
      time = `${String(h).padStart(2, '0')}:00`;
      cleaned = cleaned.replace(uzSoatMatch[0], '');
    }
  }

  // Clean filler punctuation/prepositions
  const title = cleaned
    .replace(/\b(for|at|on|da|ga|uchun|davomida)\b/gi, ' ')
    .replace(/[,.;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    raw,
    title: title ? title.charAt(0).toUpperCase() + title.slice(1) : raw,
    date,
    time,
    estimatedMin,
  };
}
