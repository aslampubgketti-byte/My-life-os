import {Language, TaskCategory, HabitCategory, ExerciseCategory, TaskTier} from '../types';

export const navLabels: Record<
  Language,
  {
    dashboard: string;
    tasks: string;
    habits: string;
    fitness: string;
    nutrition: string;
    bodyShort: string;
    learning: string;
    brain: string;
    reading: string;
    media: string;
    skills: string;
    projects: string;
    decisions: string;
    timeAudit: string;
    archive: string;
    timeline: string;
    antiProcrastination: string;
    focus: string;
    review: string;
    reminders: string;
    journal: string;
    finance: string;
    goals: string;
    stats: string;
    coach: string;
    englishAcademy: string;
    arabicAcademy: string;
    ilmAcademy: string;
    safeMode: string;
    wellbeing: string;
    qaza: string;
    settings: string;
    account: string;
    more: string;
  }
> = {
  uz: {
    dashboard: 'Bosh sahifa',
    tasks: 'Vazifalar',
    habits: 'Odatlar',
    fitness: 'Mashgʻulot',
    nutrition: 'Ovqatlanish',
    bodyShort: 'Jismoniy',
    learning: 'Ilm',
    brain: 'Ikkinchi miya',
    reading: 'Kitoblar',
    media: 'Media markazi',
    skills: 'Koʻnikmalar',
    projects: 'Loyihalar',
    decisions: 'Qarorlar',
    timeAudit: 'Vaqt auditi',
    archive: 'Shaxsiy arxiv',
    timeline: 'Hayot xronologiyasi',
    antiProcrastination: 'Boshlash rejimi',
    focus: 'Chuqur diqqat',
    review: 'Haftalik tahlil',
    reminders: 'Eslatmalar',
    journal: 'Kundalik',
    finance: 'Moliya va aktivlar',
    goals: 'Maqsadlar',
    stats: 'Statistika',
    coach: 'Gemini AI',
    englishAcademy: 'Ingliz akademiyasi',
    arabicAcademy: 'Arab akademiyasi',
    ilmAcademy: 'Ilm akademiyasi',
    safeMode: 'Xavfsiz rejim',
    wellbeing: 'Raqamli farovonlik',
    qaza: 'Qazo namozlar',
    settings: 'Sozlamalar',
    account: 'Hisob va bulut',
    more: 'Koʻproq',
  },
  en: {
    dashboard: 'Home',
    tasks: 'Tasks',
    habits: 'Habits',
    fitness: 'Fitness',
    nutrition: 'Nutrition',
    bodyShort: 'Body',
    learning: 'Learning',
    brain: 'Second Brain',
    reading: 'Reading',
    media: 'Media Center',
    skills: 'Skill Tree',
    projects: 'Projects',
    decisions: 'Decisions',
    timeAudit: 'Time Audit',
    archive: 'Archive',
    timeline: 'Life Timeline',
    antiProcrastination: 'Start Mode',
    focus: 'Deep Focus',
    review: 'Review',
    reminders: 'Reminders',
    journal: 'Journal',
    finance: 'Finance & Assets',
    goals: 'Goals',
    stats: 'Analytics',
    coach: 'Gemini AI',
    englishAcademy: 'English Academy',
    arabicAcademy: 'Arabic Academy',
    ilmAcademy: 'ILM Academy',
    safeMode: 'Safe Mode',
    wellbeing: 'Digital Wellbeing',
    qaza: 'Qaza Tracker',
    settings: 'Settings',
    account: 'Account & Cloud',
    more: 'More',
  },
};

export const taskCategoryLabels: Record<Language, Record<TaskCategory, string>> = {
  uz: {
    education: 'Taʼlim',
    fitness: 'Sport',
    finance: 'Moliya',
    discipline: 'Intizom',
    worship: 'Ibodat',
    personal: 'Shaxsiy',
  },
  en: {
    education: 'Education',
    fitness: 'Fitness',
    finance: 'Finance',
    discipline: 'Discipline',
    worship: 'Worship',
    personal: 'Personal',
  },
};

export const taskTierLabels: Record<Language, Record<TaskTier, string>> = {
  uz: {
    critical: 'Oʻta muhim',
    important: 'Muhim',
    normal: 'Oddiy',
    optional: 'Ixtiyoriy',
  },
  en: {
    critical: 'Critical',
    important: 'Important',
    normal: 'Normal',
    optional: 'Optional',
  },
};

export const habitCategoryLabels: Record<Language, Record<HabitCategory, string>> = {
  uz: {
    worship: 'Ibodat va maʼnaviyat',
    education: 'Taʼlim',
    fitness: 'Jismoniy rivojlanish',
    discipline: 'Intizom',
    personal: 'Shaxsiy masʼuliyat',
  },
  en: {
    worship: 'Worship & spirituality',
    education: 'Education',
    fitness: 'Fitness',
    discipline: 'Discipline',
    personal: 'Personal responsibility',
  },
};

export const exerciseCategoryLabels: Record<Language, Record<ExerciseCategory, string>> = {
  uz: {
    chest: 'Koʻkrak',
    back: 'Orqa',
    shoulders: 'Yelka',
    arms: 'Qoʻllar',
    legs: 'Oyoqlar',
    core: 'Pres / Kor',
    full_body: 'Butun tana',
    mobility: 'Mobillik',
    neck: 'Boʻyin',
    calisthenics: 'Kalistenika',
    bodyweight: 'Oʻz vazni',
    cardio: 'Kardio',
  },
  en: {
    chest: 'Chest',
    back: 'Back',
    shoulders: 'Shoulders',
    arms: 'Arms',
    legs: 'Legs',
    core: 'Core',
    full_body: 'Full body',
    mobility: 'Mobility',
    neck: 'Neck',
    calisthenics: 'Calisthenics',
    bodyweight: 'Bodyweight',
    cardio: 'Cardio',
  },
};

export const priorityLabels: Record<Language, {low: string; medium: string; high: string}> = {
  uz: {low: 'Past', medium: 'Oʻrta', high: 'Yuqori'},
  en: {low: 'Low', medium: 'Medium', high: 'High'},
};

export const weekdayShort: Record<Language, string[]> = {
  uz: ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'],
  en: ['Sun', 'Mon', 'Tu', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export const copy = {
  uz: {
    save: 'Saqlash',
    cancel: 'Bekor qilish',
    delete: 'Oʻchirish',
    edit: 'Tahrirlash',
    add: 'Qoʻshish',
    close: 'Yopish',
    search: 'Qidirish...',
    clearSearch: 'Qidiruvni tozalash',
    primaryNav: 'Asosiy navigatsiya',
    mobileNav: 'Mobil navigatsiya',
    notes: 'Izohlar',
    noData: 'Hozircha maʼlumot yoʻq',
    confirmDelete: 'Haqiqatan ham oʻchirilsinmi?',
    offlineBanner: 'Oflayn rejim — maʼlumotlar qurilmada saqlanmoqda.',
    installApp: 'Ilovani oʻrnatish',
    minutesShort: 'daq',
    hoursShort: 'soat',
  },
  en: {
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    add: 'Add',
    close: 'Close',
    search: 'Search...',
    clearSearch: 'Clear search',
    primaryNav: 'Primary navigation',
    mobileNav: 'Mobile navigation',
    notes: 'Notes',
    noData: 'No records yet',
    confirmDelete: 'Are you sure you want to delete this?',
    offlineBanner: 'Offline mode — data is saved locally on your device.',
    installApp: 'Install app',
    minutesShort: 'min',
    hoursShort: 'h',
  },
};
