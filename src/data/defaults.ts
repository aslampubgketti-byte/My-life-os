import {ExerciseItem} from '../types';

export interface ArabicLetter {
  id: string;
  name: string;
  nameUz: string;
  isolated: string;
  initial: string;
  medial: string;
  final: string;
  translit: string;
  tipUz: string;
  tipEn: string;
  nonConnector?: boolean;
}

export const DEFAULT_EXERCISES: ExerciseItem[] = [
  // Chest
  {id: 'ex-pushup', name: 'Otjimaniya (Push-ups)', category: 'chest', defaultSets: 3, defaultReps: '12-15', defaultRestSec: 60},
  {id: 'ex-bench-press', name: 'Gantel / Shtanga jim (Chest Press)', category: 'chest', defaultSets: 3, defaultReps: '10-12', defaultRestSec: 90},
  {id: 'ex-incline-pushup', name: 'Nishab otjimaniya (Incline Push-ups)', category: 'chest', defaultSets: 3, defaultReps: '12', defaultRestSec: 60},
  // Back
  {id: 'ex-pullup', name: 'Turnikda tortilish (Pull-ups)', category: 'back', defaultSets: 3, defaultReps: '6-10', defaultRestSec: 90},
  {id: 'ex-row', name: 'Gantel tortish (One-Arm Row)', category: 'back', defaultSets: 3, defaultReps: '10-12', defaultRestSec: 75},
  {id: 'ex-aus-pullup', name: 'Past turnikda tortilish (Inverted Row)', category: 'back', defaultSets: 3, defaultReps: '10-12', defaultRestSec: 60},
  // Shoulders
  {id: 'ex-ohp', name: 'Yelkaga koʻtarish (Overhead Press)', category: 'shoulders', defaultSets: 3, defaultReps: '10', defaultRestSec: 75},
  {id: 'ex-lateral-raise', name: 'Yon tomonga koʻtarish (Lateral Raise)', category: 'shoulders', defaultSets: 3, defaultReps: '12-15', defaultRestSec: 60},
  {id: 'ex-pike-pushup', name: 'Pike otjimaniya (Pike Push-up)', category: 'shoulders', defaultSets: 3, defaultReps: '8-10', defaultRestSec: 75},
  // Arms
  {id: 'ex-bicep-curl', name: 'Bitseps mashqi (Bicep Curl)', category: 'arms', defaultSets: 3, defaultReps: '12', defaultRestSec: 60},
  {id: 'ex-dips', name: 'Brusda otjimaniya (Parallel Bar Dips)', category: 'arms', defaultSets: 3, defaultReps: '8-12', defaultRestSec: 90},
  {id: 'ex-tricep-ext', name: 'Tritseps yozish (Tricep Extension)', category: 'arms', defaultSets: 3, defaultReps: '12', defaultRestSec: 60},
  // Legs
  {id: 'ex-squat', name: 'Oʻtirib turish (Squat)', category: 'legs', defaultSets: 3, defaultReps: '15', defaultRestSec: 75},
  {id: 'ex-lunge', name: 'Oldinga qadam (Lunges)', category: 'legs', defaultSets: 3, defaultReps: '10 har oyoq', defaultRestSec: 60},
  {id: 'ex-calf-raise', name: 'Oyoq uchida koʻtarilish (Calf Raise)', category: 'legs', defaultSets: 3, defaultReps: '20', defaultRestSec: 45},
  // Core
  {id: 'ex-plank', name: 'Planka (Plank, soniya)', category: 'core', defaultSets: 3, defaultReps: '45s', defaultRestSec: 45},
  {id: 'ex-leg-raise', name: 'Oyoq koʻtarish (Leg Raise)', category: 'core', defaultSets: 3, defaultReps: '12', defaultRestSec: 60},
  {id: 'ex-dead-bug', name: 'Dead Bug (Barqarorlik)', category: 'core', defaultSets: 3, defaultReps: '10 har tomon', defaultRestSec: 45},
  // Neck
  {id: 'ex-neck-isometric', name: 'Boʻyin izometrik mashqi (yengil bosim)', category: 'neck', defaultSets: 2, defaultReps: '15s', defaultRestSec: 45, notes: 'Ogʻriqsiz va sekin bajaring.'},
  {id: 'ex-neck-tilt', name: 'Boʻyin egish va choʻzish (Mobility)', category: 'neck', defaultSets: 2, defaultReps: '10 sekin', defaultRestSec: 30, notes: 'Keskin harakat qilmang.'},
  // Calisthenics
  {id: 'ex-hanging', name: 'Turnikda osilish (Dead Hang)', category: 'calisthenics', defaultSets: 3, defaultReps: '30-45s', defaultRestSec: 60},
  {id: 'ex-burpee', name: 'Burpi (Burpees)', category: 'calisthenics', defaultSets: 3, defaultReps: '10', defaultRestSec: 75},
  // Cardio
  {id: 'ex-brisk-walk', name: 'Tez yurish (Brisk Walk, daqiqa)', category: 'cardio', defaultSets: 1, defaultReps: '30 daq', defaultRestSec: 0},
  {id: 'ex-jogging', name: 'Yengil yugurish (Jogging, daqiqa)', category: 'cardio', defaultSets: 1, defaultReps: '20 daq', defaultRestSec: 0},
  {id: 'ex-jump-rope', name: 'Arqon sakrash (Jump Rope)', category: 'cardio', defaultSets: 3, defaultReps: '2 daq', defaultRestSec: 60},
];

export const ARABIC_ALPHABET: ArabicLetter[] = [
  {id: 'ar-1', name: 'Alif', nameUz: 'Alif', isolated: 'ا', initial: 'ا', medial: 'ـا', final: 'ـا', translit: 'ā / a', tipUz: 'Keyingi harfga ulanmaydi.', tipEn: 'Does not connect to the following letter.', nonConnector: true},
  {id: 'ar-2', name: 'Ba', nameUz: 'Ba', isolated: 'ب', initial: 'بـ', medial: 'ـبـ', final: 'ـب', translit: 'b', tipUz: 'Ostida bitta nuqta bor.', tipEn: 'One dot below.'},
  {id: 'ar-3', name: 'Ta', nameUz: 'Ta', isolated: 'ت', initial: 'تـ', medial: 'ـتـ', final: 'ـت', translit: 't', tipUz: 'Ustida ikkita nuqta bor.', tipEn: 'Two dots above.'},
  {id: 'ar-4', name: 'Tha', nameUz: 'Sa (yumshoq)', isolated: 'ث', initial: 'ثـ', medial: 'ـثـ', final: 'ـث', translit: 'th', tipUz: 'Til uchini tishlar orasiga yengil tekkizib aytiladi.', tipEn: 'Soft interdental sound, like "think".'},
  {id: 'ar-5', name: 'Jim', nameUz: 'Jim', isolated: 'ج', initial: 'جـ', medial: 'ـجـ', final: 'ـج', translit: 'j', tipUz: 'Ichida/ostida bitta nuqta bor.', tipEn: 'One dot inside/below.'},
  {id: 'ar-6', name: 'Ha', nameUz: 'Ha (qattiq/chuqur)', isolated: 'ح', initial: 'حـ', medial: 'ـحـ', final: 'ـح', translit: 'ḥ', tipUz: 'Nuqtasiz. Tomoq oʻrtasidan chiqadi.', tipEn: 'No dots. Produced from middle throat.'},
  {id: 'ar-7', name: 'Kha', nameUz: 'Xo', isolated: 'خ', initial: 'خـ', medial: 'ـخـ', final: 'ـخ', translit: 'kh', tipUz: 'Ustida bitta nuqta bor.', tipEn: 'One dot above. Like Uzbek "x".'},
  {id: 'ar-8', name: 'Dal', nameUz: 'Dal', isolated: 'د', initial: 'د', medial: 'ـد', final: 'ـد', translit: 'd', tipUz: 'Keyingi harfga ulanmaydi.', tipEn: 'Does not connect to the next letter.', nonConnector: true},
  {id: 'ar-9', name: 'Dhal', nameUz: 'Zal (yumshoq)', isolated: 'ذ', initial: 'ذ', medial: 'ـذ', final: 'ـذ', translit: 'dh', tipUz: 'Til uchi tishlar orasida. Ulanmaydi.', tipEn: 'Soft "th" like "this". Non-connector.', nonConnector: true},
  {id: 'ar-10', name: 'Ra', nameUz: 'Ro', isolated: 'ر', initial: 'ر', medial: 'ـر', final: 'ـر', translit: 'r', tipUz: 'Keyingi harfga ulanmaydi.', tipEn: 'Does not connect to the next letter.', nonConnector: true},
  {id: 'ar-11', name: 'Zay', nameUz: 'Zay', isolated: 'ز', initial: 'ز', medial: 'ـز', final: 'ـز', translit: 'z', tipUz: 'Ustida bitta nuqta. Ulanmaydi.', tipEn: 'One dot above. Non-connector.', nonConnector: true},
  {id: 'ar-12', name: 'Sin', nameUz: 'Sin', isolated: 'س', initial: 'سـ', medial: 'ـسـ', final: 'ـس', translit: 's', tipUz: 'Nuqtasiz, uchta tishcha.', tipEn: 'No dots, three teeth.'},
  {id: 'ar-13', name: 'Shin', nameUz: 'Shin', isolated: 'ش', initial: 'شـ', medial: 'ـشـ', final: 'ـش', translit: 'sh', tipUz: 'Ustida uchta nuqta bor.', tipEn: 'Three dots above.'},
  {id: 'ar-14', name: 'Sad', nameUz: 'Sod', isolated: 'ص', initial: 'صـ', medial: 'ـصـ', final: 'ـص', translit: 'ṣ', tipUz: 'Yoʻgʻon (mufaxxam) "s" tovushi.', tipEn: 'Emphatic heavy "s" sound.'},
  {id: 'ar-15', name: 'Dad', nameUz: 'Zod / Dod', isolated: 'ض', initial: 'ضـ', medial: 'ـضـ', final: 'ـض', translit: 'ḍ', tipUz: 'Yoʻgʻon tovush, ustida bitta nuqta.', tipEn: 'Emphatic "d", one dot above.'},
  {id: 'ar-16', name: 'Ta (emph)', nameUz: 'To', isolated: 'ط', initial: 'طـ', medial: 'ـطـ', final: 'ـط', translit: 'ṭ', tipUz: 'Yoʻgʻon "t" tovushi.', tipEn: 'Emphatic heavy "t" sound.'},
  {id: 'ar-17', name: 'Za (emph)', nameUz: 'Zo', isolated: 'ظ', initial: 'ظـ', medial: 'ـظـ', final: 'ـظ', translit: 'ẓ', tipUz: 'Yoʻgʻon va til uchida talaffuz qilinadi.', tipEn: 'Emphatic interdental "z".'},
  {id: 'ar-18', name: 'Ayn', nameUz: 'Ayn', isolated: 'ع', initial: 'عـ', medial: 'ـعـ', final: 'ـع', translit: 'ʿ', tipUz: 'Tomoq oʻrtasidan chiqadi.', tipEn: 'Voiced pharyngeal consonant.'},
  {id: 'ar-19', name: 'Ghayn', nameUz: 'Gʻayn', isolated: 'غ', initial: 'غـ', medial: 'ـغـ', final: 'ـغ', translit: 'gh', tipUz: 'Oʻzbekcha "gʻ" tovushiga yaqin.', tipEn: 'Similar to Uzbek "gʻ".'},
  {id: 'ar-20', name: 'Fa', nameUz: 'Fa', isolated: 'ف', initial: 'فـ', medial: 'ـفـ', final: 'ـف', translit: 'f', tipUz: 'Ustida bitta nuqta bor.', tipEn: 'One dot above.'},
  {id: 'ar-21', name: 'Qaf', nameUz: 'Qof', isolated: 'ق', initial: 'قـ', medial: 'ـقـ', final: 'ـق', translit: 'q', tipUz: 'Ustida ikkita nuqta, yoʻgʻon "q".', tipEn: 'Two dots above, deep "q".'},
  {id: 'ar-22', name: 'Kaf', nameUz: 'Kaf', isolated: 'ك', initial: 'كـ', medial: 'ـكـ', final: 'ـك', translit: 'k', tipUz: 'Oddiy "k" tovushi.', tipEn: 'Standard "k" sound.'},
  {id: 'ar-23', name: 'Lam', nameUz: 'Lam', isolated: 'ل', initial: 'لـ', medial: 'ـلـ', final: 'ـل', translit: 'l', tipUz: 'Uzun chiziq bilan yoziladi.', tipEn: 'Tall vertical stem.'},
  {id: 'ar-24', name: 'Mim', nameUz: 'Mim', isolated: 'م', initial: 'مـ', medial: 'ـمـ', final: 'ـم', translit: 'm', tipUz: 'Oddiy "m" tovushi.', tipEn: 'Standard "m" sound.'},
  {id: 'ar-25', name: 'Nun', nameUz: 'Nun', isolated: 'ن', initial: 'نـ', medial: 'ـنـ', final: 'ـن', translit: 'n', tipUz: 'Ustida bitta nuqta.', tipEn: 'One dot above.'},
  {id: 'ar-26', name: 'Ha', nameUz: 'Ha (yumshoq)', isolated: 'ه', initial: 'هـ', medial: 'ـهـ', final: 'ـه', translit: 'h', tipUz: 'Oʻzbekcha yumshoq "h".', tipEn: 'Soft "h" sound.'},
  {id: 'ar-27', name: 'Waw', nameUz: 'Vov', isolated: 'و', initial: 'و', medial: 'ـو', final: 'ـو', translit: 'w / ū', tipUz: 'Keyingi harfga ulanmaydi.', tipEn: 'Does not connect to next letter.', nonConnector: true},
  {id: 'ar-28', name: 'Ya', nameUz: 'Ya', isolated: 'ي', initial: 'يـ', medial: 'ـيـ', final: 'ـي', translit: 'y / ī', tipUz: 'Ostida ikkita nuqta bor.', tipEn: 'Two dots below.'},
];

export const DEFAULT_WORSHIP_ITEMS = [
  {id: 'w-fajr', label: 'Bomdod namozi', labelEn: 'Fajr prayer', completedDates: []},
  {id: 'w-dhuhr', label: 'Peshin namozi', labelEn: 'Dhuhr prayer', completedDates: []},
  {id: 'w-asr', label: 'Asr namozi', labelEn: 'Asr prayer', completedDates: []},
  {id: 'w-maghrib', label: 'Shom namozi', labelEn: 'Maghrib prayer', completedDates: []},
  {id: 'w-isha', label: 'Xufton namozi', labelEn: 'Isha prayer', completedDates: []},
  {id: 'w-quran', label: 'Qurʼon tilovati', labelEn: "Qur'an recitation", completedDates: []},
  {id: 'w-dhikr', label: 'Zikr va duo', labelEn: 'Dhikr & supplication', completedDates: []},
  {id: 'w-charity', label: 'Yaxshilik / sadaqa', labelEn: 'Good deed / charity', completedDates: []},
];
