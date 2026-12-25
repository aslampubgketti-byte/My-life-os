import {ArabicLevel, ArabicSkill} from '../types';
import {ARABIC_ALPHABET, ArabicLetter} from './defaults';

export const ARABIC_LEVELS: ArabicLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const ARABIC_LEVEL_META: Record<
  ArabicLevel,
  {labelUz: string; labelEn: string; focusUz: string; focusEn: string; approxHours: string}
> = {
  A1: {
    labelUz: 'Boshlangʻich (A1)',
    labelEn: 'Beginner (A1)',
    focusUz: 'Alifbo, harakatlar, oddiy jumlalar, kundalik soʻzlar (الفصحى).',
    focusEn: 'Alphabet, harakat, basic MSA sentences, everyday vocabulary.',
    approxHours: '90–120 soat',
  },
  A2: {
    labelUz: 'Asosiy (A2)',
    labelEn: 'Elementary (A2)',
    focusUz: 'Oʻtgan/hozirgi zamon, idofa, oddiy dialoglar va qisqa matnlar.',
    focusEn: 'Past/present verbs, idafa, everyday dialogues, short texts.',
    approxHours: '120–160 soat',
  },
  B1: {
    labelUz: 'Oʻrta (B1)',
    labelEn: 'Intermediate (B1)',
    focusUz: 'Asosiy eʼrob, olingan boblar (الأوزان), hikoya va yangilik matnlari.',
    focusEn: 'Core i’rab, derived verb forms, stories, and news summaries.',
    approxHours: '180–240 soat',
  },
  B2: {
    labelUz: 'Yuqori oʻrta (B2)',
    labelEn: 'Upper-Intermediate (B2)',
    focusUz: 'Shart gaplar, masdar, sifatdoshlar, tahliliy maqolalar va bahs.',
    focusEn: 'Conditionals, masdar, participles, analytical articles, debate.',
    approxHours: '220–300 soat',
  },
  C1: {
    labelUz: 'Ilgʻor (C1)',
    labelEn: 'Advanced (C1)',
    focusUz: 'Murakkab nahv, rasmiy uslub, adabiy-ilmiy matnlar va erkin ifoda.',
    focusEn: 'Complex syntax, formal registers, academic/literary texts.',
    approxHours: '300+ soat',
  },
  C2: {
    labelUz: 'Mukammal (C2)',
    labelEn: 'Mastery (C2)',
    focusUz: 'Nozik uslub, balogʻat asoslari, tanqidiy tahlil va sof Fusha yozuvi.',
    focusEn: 'Nuanced rhetoric, critical analysis, near-native MSA writing.',
    approxHours: '400+ soat (uzluksiz amaliyot)',
  },
};

export interface EnrichedArabicLetter extends ArabicLetter {
  makhrajUz: string;
  makhrajEn: string;
  exampleWord: string;
  exampleTranslit: string;
  exampleMeaningUz: string;
  exampleMeaningEn: string;
  group: 'connector' | 'non_connector';
}

const LETTER_EXAMPLES: Record<
  string,
  {w: string; tr: string; uz: string; en: string; mUz: string; mEn: string}
> = {
  'ar-1': {w: 'أَسَدٌ', tr: 'asadun', uz: 'Sher', en: 'Lion', mUz: 'Boʻshliqdan chiqadigan choʻziq unli / hamza tayanchi', mEn: 'Elongated vowel / hamza seat'},
  'ar-2': {w: 'بَيْتٌ', tr: 'baytun', uz: 'Uy', en: 'House', mUz: 'Ikki lab orasidan', mEn: 'Bilabial (both lips)'},
  'ar-3': {w: 'تُفَّاحٌ', tr: 'tuffāḥun', uz: 'Olma', en: 'Apple', mUz: 'Til uchi va yuqori tishlar ildizi', mEn: 'Tip of tongue + upper teeth root'},
  'ar-4': {w: 'ثَوْبٌ', tr: 'thawbun', uz: 'Kiyim', en: 'Garment', mUz: 'Til uchi yuqori tishlar chetida', mEn: 'Interdental (soft th)'},
  'ar-5': {w: 'جَبَلٌ', tr: 'jabalun', uz: 'Togʻ', en: 'Mountain', mUz: 'Til oʻrtasi va qattiq tanglay', mEn: 'Middle tongue + hard palate'},
  'ar-6': {w: 'حَلِيبٌ', tr: 'ḥalībun', uz: 'Sut', en: 'Milk', mUz: 'Tomoq oʻrtasidan (chuqur h)', mEn: 'Middle throat (voiceless pharyngeal)'},
  'ar-7': {w: 'خُبْزٌ', tr: 'khubzun', uz: 'Non', en: 'Bread', mUz: 'Tomoqning yuqori qismidan', mEn: 'Upper throat / uvular fricative'},
  'ar-8': {w: 'دَفْتَرٌ', tr: 'daftarun', uz: 'Daftar', en: 'Notebook', mUz: 'Til uchi va yuqori tish ildizi', mEn: 'Tip of tongue + alveolar ridge'},
  'ar-9': {w: 'ذَهَبٌ', tr: 'dhahabun', uz: 'Oltin', en: 'Gold', mUz: 'Til uchi tishlar orasida (jarangli)', mEn: 'Interdental voiced (like "this")'},
  'ar-10': {w: 'رَجُلٌ', tr: 'rajulun', uz: 'Kishi', en: 'Man', mUz: 'Til uchi tanglayga yaqin', mEn: 'Alveolar trill'},
  'ar-11': {w: 'زَهْرَةٌ', tr: 'zahratun', uz: 'Gul', en: 'Flower', mUz: 'Til uchi va pastki tishlar orqasi', mEn: 'Alveolar voiced sibilant'},
  'ar-12': {w: 'سَمَاءٌ', tr: 'samāʾun', uz: 'Osmon', en: 'Sky', mUz: 'Til uchi va pastki tishlar orqasi', mEn: 'Alveolar voiceless sibilant'},
  'ar-13': {w: 'شَمْسٌ', tr: 'shamsun', uz: 'Quyosh', en: 'Sun', mUz: 'Til oʻrtasi va yuqori tanglay', mEn: 'Post-alveolar fricative'},
  'ar-14': {w: 'صَبَاحٌ', tr: 'ṣabāḥun', uz: 'Tong', en: 'Morning', mUz: 'Yoʻgʻon (mufaxxam) s tovushi', mEn: 'Emphatic pharyngealized s'},
  'ar-15': {w: 'ضَوْءٌ', tr: 'ḍawʾun', uz: 'Yorugʻlik', en: 'Light', mUz: 'Til yoni va yuqori oziq tishlar', mEn: 'Emphatic lateralized d'},
  'ar-16': {w: 'طَالِبٌ', tr: 'ṭālibun', uz: 'Talaba', en: 'Student', mUz: 'Yoʻgʻon t tovushi', mEn: 'Emphatic pharyngealized t'},
  'ar-17': {w: 'ظَرْفٌ', tr: 'ẓarfun', uz: 'Konvert / Zarf', en: 'Envelope', mUz: 'Til uchi tish orasida, yoʻgʻon', mEn: 'Emphatic interdental z'},
  'ar-18': {w: 'عَيْنٌ', tr: 'ʿaynun', uz: 'Koʻz / Buloq', en: 'Eye / Spring', mUz: 'Tomoq oʻrtasidan (jarangli)', mEn: 'Voiced pharyngeal consonant'},
  'ar-19': {w: 'غُرْفَةٌ', tr: 'ghurfatun', uz: 'Xona', en: 'Room', mUz: 'Tomoq yuqori qismi (jarangli)', mEn: 'Voiced uvular fricative'},
  'ar-20': {w: 'فَمٌ', tr: 'famun', uz: 'Ogʻiz', en: 'Mouth', mUz: 'Yuqori tish va pastki lab', mEn: 'Labiodental fricative'},
  'ar-21': {w: 'قَلَمٌ', tr: 'qalamun', uz: 'Qalam', en: 'Pen', mUz: 'Til tubi va yumshoq tanglay', mEn: 'Uvular stop (deep q)'},
  'ar-22': {w: 'كِتَابٌ', tr: 'kitābun', uz: 'Kitob', en: 'Book', mUz: 'Til orqasi va tanglay', mEn: 'Velar stop k'},
  'ar-23': {w: 'لَيْلٌ', tr: 'laylun', uz: 'Tun', en: 'Night', mUz: 'Til cheti va yuqori milk', mEn: 'Alveolar lateral l'},
  'ar-24': {w: 'مَاءٌ', tr: 'māʾun', uz: 'Suv', en: 'Water', mUz: 'Ikki lab orasidan (burun bilan)', mEn: 'Bilabial nasal m'},
  'ar-25': {w: 'نَهْرٌ', tr: 'nahrun', uz: 'Daryo', en: 'River', mUz: 'Til uchi va yuqori milk (burun)', mEn: 'Alveolar nasal n'},
  'ar-26': {w: 'هِلَالٌ', tr: 'hilālun', uz: 'Yangi oy', en: 'Crescent', mUz: 'Tomoq tubidan yumshoq h', mEn: 'Glottal fricative h'},
  'ar-27': {w: 'وَرْدٌ', tr: 'wardun', uz: 'Atirgul', en: 'Rose', mUz: 'Lablarni choʻchaytirib (va choʻziq ū)', mEn: 'Labio-velar approximant w / long ū'},
  'ar-28': {w: 'يَدٌ', tr: 'yadun', uz: 'Qoʻl', en: 'Hand', mUz: 'Til oʻrtasi va tanglay (va choʻziq ī)', mEn: 'Palatal approximant y / long ī'},
};

export const ENRICHED_ARABIC_ALPHABET: EnrichedArabicLetter[] = ARABIC_ALPHABET.map((l) => {
  const ex = LETTER_EXAMPLES[l.id] || {
    w: l.isolated,
    tr: l.translit,
    uz: l.nameUz,
    en: l.name,
    mUz: l.tipUz,
    mEn: l.tipEn,
  };
  return {
    ...l,
    makhrajUz: ex.mUz,
    makhrajEn: ex.mEn,
    exampleWord: ex.w,
    exampleTranslit: ex.tr,
    exampleMeaningUz: ex.uz,
    exampleMeaningEn: ex.en,
    group: l.nonConnector ? 'non_connector' : 'connector',
  };
});

export interface ReadingRuleLesson {
  id: string;
  titleUz: string;
  titleEn: string;
  symbol: string;
  explanationUz: string;
  explanationEn: string;
  examples: {ar: string; translit: string; uz: string}[];
  checkQuestion: {
    promptUz: string;
    promptEn: string;
    options: string[];
    correctIdx: number;
    explanationUz: string;
  };
}

export const READING_RULE_LESSONS: ReadingRuleLesson[] = [
  {
    id: 'rule-fatha',
    titleUz: 'Fatha (الْفَتْحَةُ)',
    titleEn: 'Fatha (Short a)',
    symbol: 'بَ',
    explanationUz: 'Harf ustiga qoʻyiladigan qiya chiziqcha qisqa "a" (yoʻgʻon harflarda chuqurroq "o"ga yaqin) tovushini beradi.',
    explanationEn: 'A short diagonal stroke above a letter produces the short "a" vowel.',
    examples: [
      {ar: 'كَتَبَ', translit: 'kataba', uz: 'u yozdi'},
      {ar: 'ذَهَبَ', translit: 'dhahaba', uz: 'u bordi'},
    ],
    checkQuestion: {
      promptUz: '«بَ» harfi qanday oʻqiladi?',
      promptEn: 'How is "بَ" pronounced?',
      options: ['ba', 'bi', 'bu', 'bā'],
      correctIdx: 0,
      explanationUz: 'Fatha (ustidagi chiziqcha) qisqa "a" tovushini beradi: ba.',
    },
  },
  {
    id: 'rule-kasra',
    titleUz: 'Kasra (الْكَسْرَةُ)',
    titleEn: 'Kasra (Short i)',
    symbol: 'بِ',
    explanationUz: 'Harf ostiga qoʻyiladigan qiya chiziqcha qisqa "i" tovushini bildiradi.',
    explanationEn: 'A short stroke below a letter produces the short "i" vowel.',
    examples: [
      {ar: 'عِلْمٌ', translit: 'ʿilmun', uz: 'ilm'},
      {ar: 'مِنْ', translit: 'min', uz: 'dan'},
    ],
    checkQuestion: {
      promptUz: 'Kasra belgisi harfning qayeriga yoziladi?',
      promptEn: 'Where is a kasra written?',
      options: ['Ustiga', 'Ostiga', 'Chap yoniga', 'Oʻng yoniga'],
      correctIdx: 1,
      explanationUz: 'Kasra doimo harfning ostiga yoziladi va qisqa "i" tovushini beradi.',
    },
  },
  {
    id: 'rule-damma',
    titleUz: 'Damma (الضَّمَّةُ)',
    titleEn: 'Damma (Short u)',
    symbol: 'بُ',
    explanationUz: 'Harf ustiga qoʻyiladigan kichik "و" shaklidagi belgi qisqa "u" tovushini beradi.',
    explanationEn: 'A small waw-shaped curl above a letter produces the short "u" vowel.',
    examples: [
      {ar: 'كُتُبٌ', translit: 'kutubun', uz: 'kitoblar'},
      {ar: 'هُوَ', translit: 'huwa', uz: 'u (erkak)'},
    ],
    checkQuestion: {
      promptUz: '«كُتُبٌ» soʻzidagi birinchi unli qaysi?',
      promptEn: 'Which short vowel opens "كُتُبٌ"?',
      options: ['Fatha (a)', 'Kasra (i)', 'Damma (u)', 'Sukun'],
      correctIdx: 2,
      explanationUz: 'كُ ustida damma bor, shuning uchun "ku" deb oʻqiladi.',
    },
  },
  {
    id: 'rule-long',
    titleUz: 'Choʻziq unlilar (حُرُوفُ الْمَدِّ)',
    titleEn: 'Long Vowels (Madd)',
    symbol: 'بَا بِي بُو',
    explanationUz: 'Fathadan keyin ا (ā), kasradan keyin ي (ī), dammadan keyin و (ū) kelsa tovush taxminan ikki barobar choʻziladi.',
    explanationEn: 'Alif after fatha (ā), ya after kasra (ī), and waw after damma (ū) double the vowel length.',
    examples: [
      {ar: 'بَابٌ', translit: 'bābun', uz: 'eshik'},
      {ar: 'كَبِيرٌ', translit: 'kabīrun', uz: 'katta'},
      {ar: 'نُورٌ', translit: 'nūrun', uz: 'nur'},
    ],
    checkQuestion: {
      promptUz: '«بَابٌ» soʻzida qaysi choʻziq unli bor?',
      promptEn: 'Which long vowel appears in "بَابٌ"?',
      options: ['ā (alif)', 'ī (ya)', 'ū (waw)', 'Yoʻq'],
      correctIdx: 0,
      explanationUz: 'Fathadan keyin sukunli alif kelgani uchun ā choʻziladi: bābun.',
    },
  },
  {
    id: 'rule-sukun',
    titleUz: 'Sukun (السُّكُونُ)',
    titleEn: 'Sukūn (No vowel)',
    symbol: 'بْ',
    explanationUz: 'Harf ustidagi kichik doira unli tovush yoʻqligini bildiradi — harf undosh holda yopiq boʻgʻin yasaydi.',
    explanationEn: 'A small circle above a letter marks the absence of a vowel.',
    examples: [
      {ar: 'مَدْرَسَةٌ', translit: 'madrasatun', uz: 'maktab'},
      {ar: 'شَمْسٌ', translit: 'shamsun', uz: 'quyosh'},
    ],
    checkQuestion: {
      promptUz: 'Sukun nimani bildiradi?',
      promptEn: 'What does sukūn indicate?',
      options: ['Tovushni ikkilantirish', 'Unli yoʻqligini', 'Choʻziq unlini', 'Oxirgi -n tovushini'],
      correctIdx: 1,
      explanationUz: 'Sukun harfda qisqa unli yoʻqligini koʻrsatadi.',
    },
  },
  {
    id: 'rule-shaddah',
    titleUz: 'Shaddah / Tashdid (الشَّدَّةُ)',
    titleEn: 'Shaddah (Doubling)',
    symbol: 'بّ',
    explanationUz: 'Harf ustidagi kichik "w" shaklidagi belgi oʻsha undoshning ikki marta (birinchisi sukunli, ikkinchisi unli bilan) aytilishini bildiradi.',
    explanationEn: 'Shaddah doubles (geminates) the consonant.',
    examples: [
      {ar: 'مُعَلِّمٌ', translit: 'muʿallimun', uz: 'oʻqituvchi'},
      {ar: 'سَيَّارَةٌ', translit: 'sayyāratun', uz: 'avtomobil'},
    ],
    checkQuestion: {
      promptUz: '«مُعَلِّمٌ» soʻzida qaysi harf ikkilanadi?',
      promptEn: 'Which consonant is doubled in "مُعَلِّمٌ"?',
      options: ['م', 'ع', 'ل', 'ي'],
      correctIdx: 2,
      explanationUz: 'ل harfi ustida shaddah va kasra bor: mu-ʿal-li-mun.',
    },
  },
  {
    id: 'rule-tanwin',
    titleUz: 'Tanvin (التَّنْوِينُ)',
    titleEn: 'Tanwīn (-an, -in, -un)',
    symbol: 'بً بٍ بٌ',
    explanationUz: 'Noaniq otlarning oxirida ikki fatha (ـً = -an), ikki kasra (ـٍ = -in) yoki ikki damma (ـٌ = -un) "n" tovushini qoʻshadi.',
    explanationEn: 'Doubled short vowels at the end of indefinite nouns add "-n" (-an, -in, -un).',
    examples: [
      {ar: 'كِتَابٌ', translit: 'kitābun', uz: 'bir kitob (bosh kelishik)'},
      {ar: 'شُكْرًا', translit: 'shukran', uz: 'rahmat'},
    ],
    checkQuestion: {
      promptUz: '«شُكْرًا» oxiridagi tanvin qanday oʻqiladi?',
      promptEn: 'How is the tanwīn at the end of "شُكْرًا" read?',
      options: ['-un', '-in', '-an', '-u'],
      correctIdx: 2,
      explanationUz: 'Ikki fatha (tanvin fath) "-an" deb oʻqiladi: shukran.',
    },
  },
  {
    id: 'rule-hamza',
    titleUz: 'Hamza (الْهَمْزَةُ)',
    titleEn: 'Hamza (Glottal Stop)',
    symbol: 'أ إ ؤ ئ ء',
    explanationUz: 'Hamza — tomoqdagi qisqa toʻxtash (glottal stop). Unlisiga qarab alif, vov, ya tayanchida yoki yolgʻiz yoziladi.',
    explanationEn: 'Hamza marks a crisp glottal stop and sits on alif, waw, ya, or alone depending on surrounding vowels.',
    examples: [
      {ar: 'أَبٌ', translit: 'abun', uz: 'ota'},
      {ar: 'إِسْلَامٌ', translit: 'islāmun', uz: 'Islom'},
      {ar: 'سُؤَالٌ', translit: 'suʾālun', uz: 'savol'},
      {ar: 'سَمَاءٌ', translit: 'samāʾun', uz: 'osmon'},
    ],
    checkQuestion: {
      promptUz: '«سُؤَالٌ» soʻzida hamza nima ustida turibdi?',
      promptEn: 'Which seat carries hamza in "سُؤَالٌ"?',
      options: ['Alif', 'Waw', 'Ya', 'Yolgʻiz'],
      correctIdx: 1,
      explanationUz: 'Oldingi harf dammali boʻlgani uchun hamza vov (ؤ) ustida yozilgan.',
    },
  },
  {
    id: 'rule-sun-moon',
    titleUz: 'Shamsiyya va Qamariyya (ال)',
    titleEn: 'Sun & Moon Letters (الـ)',
    symbol: 'الشَّمْس / الْقَمَر',
    explanationUz: '«ال» artiklidan keyin quyosh harflari (ت ث د ذ ر ز س ش ص ض ط ظ ل ن) kelsa "ل" talaffuz qilinmaydi va harf shaddalanadi; oy harflarida "ل" aniq oʻqiladi.',
    explanationEn: 'With sun letters the "l" of al- assimilates; with moon letters it stays clearly pronounced.',
    examples: [
      {ar: 'الشَّمْسُ', translit: 'ash-shamsu', uz: 'quyosh (shamsiyya)'},
      {ar: 'الْقَمَرُ', translit: 'al-qamaru', uz: 'oy (qamariyya)'},
    ],
    checkQuestion: {
      promptUz: '«الشَّمْسُ» qanday talaffuz qilinadi?',
      promptEn: 'How is "الشَّمْسُ" pronounced?',
      options: ['al-shamsu', 'ash-shamsu', 'as-shamsu', 'a-shamsu'],
      correctIdx: 1,
      explanationUz: 'ش shamsiyya harfi boʻlgani uchun "ل" tushib, "ش" ikkilanadi: ash-shamsu.',
    },
  },
  {
    id: 'rule-taa-marbuta',
    titleUz: 'Ta marbuta va Alif maqsura',
    titleEn: 'Tāʾ Marbūṭa & Alif Maqṣūra',
    symbol: 'ـة / ـى',
    explanationUz: 'ـة (ta marbuta) koʻpincha muannas (ayol jinsi) otlar oxirida keladi; toʻxtaganda "-a", davomida "-t" oʻqiladi. ـى nuqtasiz boʻlib, oxirida choʻziq "ā" beradi.',
    explanationEn: 'Tāʾ marbūṭa marks many feminine nouns (-a at pause, -t in flow). Alif maqṣūra (dotless) sounds like long ā.',
    examples: [
      {ar: 'مَدِينَةٌ', translit: 'madīnatun / madīna', uz: 'shahar'},
      {ar: 'مُسْتَشْفَى', translit: 'mustashfā', uz: 'shifoxona'},
    ],
    checkQuestion: {
      promptUz: '«مَدِينَة» soʻzida toʻxtab oʻqilganda oxiri qanday eshitiladi?',
      promptEn: 'How does "مَدِينَة" sound when paused?',
      options: ['-a / -ah', '-i', '-u', '-k'],
      correctIdx: 0,
      explanationUz: 'Ta marbuta pauzada yumshoq "-a / -ah" boʻlib oʻqiladi.',
    },
  },
];

export interface ArabicVocabBankItem {
  id: string;
  arabic: string;
  transliteration: string;
  uz: string;
  en: string;
  level: ArabicLevel;
  topic: string;
  exampleAr: string;
  exampleTranslit: string;
  exampleUz: string;
  synonyms?: string;
  antonyms?: string;
  registerNote?: string;
}

export const ARABIC_VOCAB_BANK: ArabicVocabBankItem[] = [
  // A1 — Everyday MSA Foundations
  {id: 'av-a1-1', arabic: 'السَّلَامُ عَلَيْكُمْ', transliteration: 'as-salāmu ʿalaykum', uz: 'Assalomu alaykum', en: 'Peace be upon you', level: 'A1', topic: 'Salomlashish', exampleAr: 'السَّلَامُ عَلَيْكُمْ يَا صَدِيقِي.', exampleTranslit: 'As-salāmu ʿalaykum yā ṣadīqī.', exampleUz: 'Assalomu alaykum, doʻstim.', registerNote: 'Fusha / umumiy'},
  {id: 'av-a1-2', arabic: 'صَبَاحُ الْخَيْرِ', transliteration: 'ṣabāḥu l-khayri', uz: 'Xayrli tong', en: 'Good morning', level: 'A1', topic: 'Salomlashish', exampleAr: 'صَبَاحُ الْخَيْرِ، كَيْفَ حَالُكَ؟', exampleTranslit: 'Ṣabāḥu l-khayri, kayfa ḥāluka?', exampleUz: 'Xayrli tong, ahvolingiz qanday?'},
  {id: 'av-a1-3', arabic: 'شُكْرًا', transliteration: 'shukran', uz: 'Rahmat', en: 'Thank you', level: 'A1', topic: 'Salomlashish', exampleAr: 'شُكْرًا جَزِيلًا عَلَى الْمُسَاعَدَةِ.', exampleTranslit: 'Shukran jazīlan ʿalā l-musāʿada.', exampleUz: 'Yordam uchun katta rahmat.'},
  {id: 'av-a1-4', arabic: 'كِتَابٌ', transliteration: 'kitābun', uz: 'Kitob', en: 'Book', level: 'A1', topic: 'Taʼlim', exampleAr: 'هٰذَا كِتَابٌ مُفِيدٌ.', exampleTranslit: 'Hādhā kitābun mufīdun.', exampleUz: 'Bu foydali kitob.', synonyms: 'مُؤَلَّفٌ (asar)'},
  {id: 'av-a1-5', arabic: 'مَدْرَسَةٌ', transliteration: 'madrasatun', uz: 'Maktab', en: 'School', level: 'A1', topic: 'Taʼlim', exampleAr: 'أَذْهَبُ إِلَى الْمَدْرَسَةِ كُلَّ يَوْمٍ.', exampleTranslit: 'Adhhabu ilā l-madrasati kulla yawm.', exampleUz: 'Men har kuni maktabga boraman.'},
  {id: 'av-a1-6', arabic: 'مُعَلِّمٌ', transliteration: 'muʿallimun', uz: 'Oʻqituvchi', en: 'Teacher', level: 'A1', topic: 'Taʼlim', exampleAr: 'الْمُعَلِّمُ يَشْرَحُ الدَّرْسَ.', exampleTranslit: 'Al-muʿallimu yashraḥu d-dars.', exampleUz: 'Oʻqituvchi darsni tushuntirmoqda.', synonyms: 'أُسْتَاذٌ'},
  {id: 'av-a1-7', arabic: 'بَيْتٌ', transliteration: 'baytun', uz: 'Uy', en: 'House / Home', level: 'A1', topic: 'Oila va uy', exampleAr: 'بَيْتُنَا قَرِيبٌ مِنَ الْمَسْجِدِ.', exampleTranslit: 'Baytunā qarībun mina l-masjid.', exampleUz: 'Uyimiz masjidga yaqin.', synonyms: 'مَنْزِلٌ، دَارٌ'},
  {id: 'av-a1-8', arabic: 'أُسْرَةٌ', transliteration: 'usratun', uz: 'Oila', en: 'Family', level: 'A1', topic: 'Oila va uy', exampleAr: 'أُحِبُّ أُسْرَتِي كَثِيرًا.', exampleTranslit: 'Uḥibbu usratī kathīran.', exampleUz: 'Men oilamni juda yaxshi koʻraman.', synonyms: 'عَائِلَةٌ'},
  {id: 'av-a1-9', arabic: 'مَاءٌ', transliteration: 'māʾun', uz: 'Suv', en: 'Water', level: 'A1', topic: 'Oziq-ovqat', exampleAr: 'أُرِيدُ كُوبًا مِنَ الْمَاءِ الْبَارِدِ.', exampleTranslit: 'Urīdu kūban mina l-māʾi l-bārid.', exampleUz: 'Bir stakan sovuq suv istayman.'},
  {id: 'av-a1-10', arabic: 'خُبْزٌ', transliteration: 'khubzun', uz: 'Non', en: 'Bread', level: 'A1', topic: 'Oziq-ovqat', exampleAr: 'هٰذَا الْخُبْزُ طَازَجٌ.', exampleTranslit: 'Hādhā l-khubzu ṭāzajun.', exampleUz: 'Bu non yangi pishgan.'},
  {id: 'av-a1-11', arabic: 'كَبِيرٌ', transliteration: 'kabīrun', uz: 'Katta', en: 'Big / Large', level: 'A1', topic: 'Sifatlar', exampleAr: 'طَشْقَنْدُ مَدِينَةٌ كَبِيرَةٌ.', exampleTranslit: 'Ṭashqandu madīnatun kabīratun.', exampleUz: 'Toshkent katta shahar.', antonyms: 'صَغِيرٌ (kichik)'},
  {id: 'av-a1-12', arabic: 'جَمِيلٌ', transliteration: 'jamīlun', uz: 'Chiroyli / Goʻzal', en: 'Beautiful', level: 'A1', topic: 'Sifatlar', exampleAr: 'الْجَوُّ جَمِيلٌ الْيَوْمَ.', exampleTranslit: 'Al-jawwu jamīlun al-yawm.', exampleUz: 'Bugun havo chiroyli.', antonyms: 'قَبِيحٌ'},

  // A2 — Daily Life & Travel
  {id: 'av-a2-1', arabic: 'مَوْعِدٌ', transliteration: 'mawʿidun', uz: 'Uchrashuv vaqti / Tayinlangan vaqt', en: 'Appointment / Schedule', level: 'A2', topic: 'Vaqt va kundalik', exampleAr: 'عِنْدِي مَوْعِدٌ فِي السَّاعَةِ الثَّالِثَةِ.', exampleTranslit: 'ʿIndī mawʿidun fī s-sāʿati th-thālitha.', exampleUz: 'Soat uchda uchrashuvim bor.'},
  {id: 'av-a2-2', arabic: 'سَفَرٌ', transliteration: 'safarun', uz: 'Safar / Sayohat', en: 'Travel / Journey', level: 'A2', topic: 'Sayohat', exampleAr: 'السَّفَرُ يُعَلِّمُ الْإِنْسَانَ الصَّبْرَ.', exampleTranslit: 'As-safaru yuʿallimu l-insāna ṣ-ṣabr.', exampleUz: 'Safar insonga sabrni oʻrgatadi.', synonyms: 'رِحْلَةٌ'},
  {id: 'av-a2-3', arabic: 'مَطَارٌ', transliteration: 'maṭārun', uz: 'Aeroport', en: 'Airport', level: 'A2', topic: 'Sayohat', exampleAr: 'وَصَلْنَا إِلَى الْمَطَارِ مُبَكِّرًا.', exampleTranslit: 'Waṣalnā ilā l-maṭāri mubakkiran.', exampleUz: 'Biz aeroportga erta yetib keldik.'},
  {id: 'av-a2-4', arabic: 'سُوقٌ', transliteration: 'sūqun', uz: 'Bozor', en: 'Market', level: 'A2', topic: 'Xarid va shahar', exampleAr: 'اِشْتَرَيْتُ فَوَاكِهَ مِنَ السُّوقِ.', exampleTranslit: 'Ishtaraytu fawākiha mina s-sūq.', exampleUz: 'Bozordan mevalar sotib oldim.'},
  {id: 'av-a2-5', arabic: 'مُبَكِّرًا', transliteration: 'mubakkiran', uz: 'Erta', en: 'Early', level: 'A2', topic: 'Vaqt va kundalik', exampleAr: 'أَسْتَيْقِظُ مُبَكِّرًا كُلَّ صَبَاحٍ.', exampleTranslit: 'Astayqiẓu mubakkiran kulla ṣabāḥ.', exampleUz: 'Men har tong erta uygʻonaman.', antonyms: 'مُتَأَخِّرًا (kech)'},
  {id: 'av-a2-6', arabic: 'مُسْتَشْفَى', transliteration: 'mustashfan', uz: 'Shifoxona', en: 'Hospital', level: 'A2', topic: 'Sogʻliq', exampleAr: 'يَعْمَلُ أَخِي فِي الْمُسْتَشْفَى.', exampleTranslit: 'Yaʿmalu akhī fī l-mustashfā.', exampleUz: 'Akam shifoxonada ishlaydi.'},
  {id: 'av-a2-7', arabic: 'سَهِلٌ', transliteration: 'sahlun', uz: 'Oson', en: 'Easy', level: 'A2', topic: 'Sifatlar', exampleAr: 'هٰذَا التَّمْرِينُ سَهْلٌ جِدًّا.', exampleTranslit: 'Hādhā t-tamrīnu sahlun jiddan.', exampleUz: 'Bu mashq juda oson.', antonyms: 'صَعْبٌ (qiyin)'},
  {id: 'av-a2-8', arabic: 'قَرِيبٌ', transliteration: 'qarībun', uz: 'Yaqin', en: 'Near / Close', level: 'A2', topic: 'Joy va yoʻnalish', exampleAr: 'الْمَكْتَبَةُ قَرِيبَةٌ مِنَ الْجَامِعَةِ.', exampleTranslit: 'Al-maktabatu qarībatun mina l-jāmiʿa.', exampleUz: 'Kutubxona universitetga yaqin.', antonyms: 'بَعِيدٌ (uzoq)'},

  // B1 — Work, Study & Media
  {id: 'av-b1-1', arabic: 'تَطَوُّرٌ', transliteration: 'taṭawwurun', uz: 'Rivojlanish / Taraqqiyot', en: 'Development / Progress', level: 'B1', topic: 'Jamiyat', exampleAr: 'نُشَاهِدُ تَطَوُّرًا كَبِيرًا فِي التِّقْنِيَّةِ.', exampleTranslit: 'Nushāhidu taṭawwuran kabīran fī t-tiqniyya.', exampleUz: 'Texnologiyada katta rivojlanishni koʻryapmiz.', synonyms: 'تَقَدُّمٌ'},
  {id: 'av-b1-2', arabic: 'مَسْؤُولِيَّةٌ', transliteration: 'masʾūliyyatun', uz: 'Masʼuliyat', en: 'Responsibility', level: 'B1', topic: 'Ish va faoliyat', exampleAr: 'إِدَارَةُ الْوَقْتِ مَسْؤُولِيَّةٌ شَخْصِيَّةٌ.', exampleTranslit: 'Idāratu l-waqti masʾūliyyatun shakhṣiyya.', exampleUz: 'Vaqtni boshqarish shaxsiy masʼuliyatdir.'},
  {id: 'av-b1-3', arabic: 'بَحْثٌ', transliteration: 'baḥthun', uz: 'Tadqiqot / Izlanish', en: 'Research / Study', level: 'B1', topic: 'Taʼlim', exampleAr: 'كُتِبَ هٰذَا الْبَحْثُ بِاللُّغَةِ الْفُصْحَى.', exampleTranslit: 'Kutiba hādhā l-baḥthu bi-l-lughati l-fuṣḥā.', exampleUz: 'Bu tadqiqot Fusha tilida yozilgan.', synonyms: 'دِرَاسَةٌ'},
  {id: 'av-b1-4', arabic: 'مَعْلُومَاتٌ', transliteration: 'maʿlūmātun', uz: 'Maʼlumotlar', en: 'Information', level: 'B1', topic: 'Texnologiya', exampleAr: 'اِجْمَعِ الْمَعْلُومَاتِ مِنْ مَصَادِرَ مَوْثُوقَةٍ.', exampleTranslit: 'Ijmaʿi l-maʿlūmāti min maṣādira mawthūqa.', exampleUz: 'Maʼlumotlarni ishonchli manbalardan toʻplang.'},
  {id: 'av-b1-5', arabic: 'بَيَانٌ', transliteration: 'bayānun', uz: 'Bayonot / Tushuntirish', en: 'Statement / Clarification', level: 'B1', topic: 'OAV', exampleAr: 'أَصْدَرَتِ الْجَامِعَةُ بَيَانًا رَسْمِيًّا.', exampleTranslit: 'Aṣdarati l-jāmiʿatu bayānan rasmiyyan.', exampleUz: 'Universitet rasmiy bayonot berdi.'},
  {id: 'av-b1-6', arabic: 'مُحَاوَلَةٌ', transliteration: 'muḥāwalatun', uz: 'Urinish', en: 'Attempt / Effort', level: 'B1', topic: 'Ish va faoliyat', exampleAr: 'كُلُّ مُحَاوَلَةٍ جَادَّةٍ تُقَرِّبُكَ مِنَ النَّجَاحِ.', exampleTranslit: 'Kullu muḥāwalatin jāddatin tuqarribuka mina n-najāḥ.', exampleUz: 'Har bir jiddiy urinish seni muvaffaqiyatga yaqinlashtiradi.'},
  {id: 'av-b1-7', arabic: 'اِنْتِبَاهٌ', transliteration: 'intibāhun', uz: 'Diqqat / Eʼtibor', en: 'Attention / Focus', level: 'B1', topic: 'Taʼlim', exampleAr: 'يَحْتَاجُ تَعَلُّمُ النَّحْوِ إِلَى انْتِبَاهٍ.', exampleTranslit: 'Yaḥtāju taʿallumu n-naḥwi ilā ntibāh.', exampleUz: 'Nahvni oʻrganish diqqat talab etadi.', synonyms: 'تَرْكِيزٌ'},

  // B2 — Analytical & Academic MSA
  {id: 'av-b2-1', arabic: 'مَنْهَجِيَّةٌ', transliteration: 'manhajiyyatun', uz: 'Metodologiya / Yondashuv', en: 'Methodology', level: 'B2', topic: 'Akademik', exampleAr: 'يَعْتَمِدُ الْعَمَلُ الْعِلْمِيُّ عَلَى مَنْهَجِيَّةٍ وَاضِحَةٍ.', exampleTranslit: 'Yaʿtamidu l-ʿamalu l-ʿilmiyyu ʿalā manhajiyyatin wāḍiḥa.', exampleUz: 'Ilmiy ish aniq metodologiyaga tayanadi.'},
  {id: 'av-b2-2', arabic: 'تَأْثِيرٌ', transliteration: 'taʾthīrun', uz: 'Taʼsir', en: 'Impact / Influence', level: 'B2', topic: 'Jamiyat', exampleAr: 'لِلْقِرَاءَةِ تَأْثِيرٌ إِيجَابِيٌّ عَلَى الْأُسْلُوبِ.', exampleTranslit: 'Li-l-qirāʾati taʾthīrun ījābiyyun ʿalā l-uslūb.', exampleUz: 'Mutolaaning uslubga ijobiy taʼsiri bor.', synonyms: 'أَثَرٌ'},
  {id: 'av-b2-3', arabic: 'تَنَاقُضٌ', transliteration: 'tanāquḍun', uz: 'Ziddiyat / Qarama-qarshilik', en: 'Contradiction', level: 'B2', topic: 'Tahlil', exampleAr: 'ظَهَرَ تَنَاقُضٌ بَيْنَ النَّتَائِجِ وَالْفَرَضِيَّةِ.', exampleTranslit: 'Ẓahara tanāquḍun bayna n-natāʾiji wa-l-faraḍiyya.', exampleUz: 'Natijalar va faraz oʻrtasida ziddiyat koʻrindi.', antonyms: 'اِنْسِجَامٌ (uygʻunlik)'},
  {id: 'av-b2-4', arabic: 'حِوَارٌ', transliteration: 'ḥiwārun', uz: 'Muloqot / Dialog', en: 'Dialogue', level: 'B2', topic: 'OAV', exampleAr: 'يُسْهِمُ الْحِوَارُ الْهَادِئُ فِي حَلِّ الْخِلَافَاتِ.', exampleTranslit: 'Yushimu l-ḥiwāru l-hādiʾu fī ḥalli l-khilāfāt.', exampleUz: 'Tinch muloqot kelishmovchiliklarni hal qilishga yordam beradi.'},
  {id: 'av-b2-5', arabic: 'مُبَادَرَةٌ', transliteration: 'mubādaratun', uz: 'Tashabbus', en: 'Initiative', level: 'B2', topic: 'Jamiyat', exampleAr: 'أَطْلَقَ الشَّبَابُ مُبَادَرَةً لِتَعْلِيمِ اللُّغَةِ.', exampleTranslit: 'Aṭlaqa sh-shabābu mubādaratan li-taʿlīmi l-lugha.', exampleUz: 'Yoshlar til oʻrgatish tashabbusini boshladilar.'},
  {id: 'av-b2-6', arabic: 'اِسْتِدَامَةٌ', transliteration: 'istidāmatun', uz: 'Barqarorlik', en: 'Sustainability', level: 'B2', topic: 'Tahlil', exampleAr: 'نَسْعَى إِلَى اسْتِدَامَةِ التَّعَلُّمِ الْيَوْمِيِّ.', exampleTranslit: 'Nasʿā ilā stidāmati t-taʿallumi l-yawmiyy.', exampleUz: 'Biz kundalik oʻrganishning barqarorligiga intilamiz.'},

  // C1 — Formal & Intellectual MSA
  {id: 'av-c1-1', arabic: 'اِسْتِدْلَالٌ', transliteration: 'istidlālun', uz: 'Dalillash / Mantiqiy xulosa chiqarish', en: 'Reasoning / Inference', level: 'C1', topic: 'Akademik', exampleAr: 'قَدَّمَ الْبَاحِثُ اسْتِدْلَالًا دَقِيقًا فِي مَقَالَتِهِ.', exampleTranslit: 'Qaddama l-bāḥithu stidlālan daqīqan fī maqālatihi.', exampleUz: 'Tadqiqotchi maqolasida aniq dalillash keltirdi.'},
  {id: 'av-c1-2', arabic: 'مُفَارَقَةٌ', transliteration: 'mufāraqatun', uz: 'Paradoks / Kutilmagan qarama-qarshilik', en: 'Paradox / Irony', level: 'C1', topic: 'Tahlil', exampleAr: 'تَشْهَدُ السَّاحَةُ الثَّقَافِيَّةُ مُفَارَقَةً لَافِتَةً.', exampleTranslit: 'Tashhadu s-sāḥatu th-thaqāfiyyatu mufāraqatan lāfita.', exampleUz: 'Madaniy maydonda eʼtiborli paradoks kuzatilmoqda.'},
  {id: 'av-c1-3', arabic: 'سِيَاقٌ', transliteration: 'siyāqun', uz: 'Kontekst', en: 'Context', level: 'C1', topic: 'Til va uslub', exampleAr: 'يَتَحَدَّدُ مَعْنَى الْكَلِمَةِ وَفْقَ السِّيَاقِ.', exampleTranslit: 'Yataḥaddadu maʿnā l-kalimati wafqa s-siyāq.', exampleUz: 'Soʻzning maʼnosi kontekstga qarab belgilanadi.'},
  {id: 'av-c1-4', arabic: 'إِشْكَالِيَّةٌ', transliteration: 'ishkāliyyatun', uz: 'Muammoli masala / Kompleks savol', en: 'Problematic / Complex issue', level: 'C1', topic: 'Akademik', exampleAr: 'تَنَاوَلَ الْمُؤْتَمَرُ إِشْكَالِيَّةَ التَّرْجَمَةِ الْأَدَبِيَّةِ.', exampleTranslit: 'Tanāwala l-muʾtamaru ishkāliyyata t-tarjamati l-adabiyya.', exampleUz: 'Anjuman adabiy tarjima muammosini muhokama qildi.'},
  {id: 'av-c1-5', arabic: 'تَرْصِينٌ', transliteration: 'tarṣīnun', uz: 'Mustahkamlash / Puxtallashtirish', en: 'Consolidation / Strengthening', level: 'C1', topic: 'Til va uslub', exampleAr: 'يُهِمُّ تَرْصِينُ الْأُسْلُوبِ فِي الْكِتَابَةِ الرَّسْمِيَّةِ.', exampleTranslit: 'Yuhimmu tarṣīnu l-uslūbi fī l-kitābati r-rasmiyya.', exampleUz: 'Rasmiy yozuvda uslubni puxta qilish muhim.'},

  // C2 — Rhetoric, Literary & Classical-Formal Register
  {id: 'av-c2-1', arabic: 'بَلَاغَةٌ', transliteration: 'balāghatun', uz: 'Balogʻat / Fikrni yetuk va taʼsirli ifodalash', en: 'Eloquence / Rhetoric', level: 'C2', topic: 'Til va uslub', exampleAr: 'مِنْ جَمَالِيَّاتِ الْعَرَبِيَّةِ دِقَّةُ الْبَلَاغَةِ.', exampleTranslit: 'Min jamāliyyāti l-ʿarabiyyati diqqatu l-balāgha.', exampleUz: 'Arab tilining goʻzalliklaridan biri balogʻatning aniqligidir.'},
  {id: 'av-c2-2', arabic: 'دَلَالَةٌ', transliteration: 'dalālatun', uz: 'Semantik maʼno / Dalolat', en: 'Signification / Nuance', level: 'C2', topic: 'Til va uslub', exampleAr: 'تَخْتَلِفُ الدَّلَالَةُ بَيْنَ التَّرْكِيبِ الْفِعْلِيِّ وَالِاسْمِيِّ.', exampleTranslit: 'Takhtalifu d-dalālatu bayna t-tarkībi l-fiʿliyyi wa-l-ismiyy.', exampleUz: 'Feʼliy va ismiy birikmalar oʻrtasidagi maʼno nozikligi farq qiladi.'},
  {id: 'av-c2-3', arabic: 'إِسْهَابٌ', transliteration: 'ishābun', uz: 'Kengaytirilgan bayon (ortiqcha choʻzish)', en: 'Prolixity / Elaboration', level: 'C2', topic: 'Til va uslub', exampleAr: 'يُفَضَّلُ الْإِيجَازُ عَلَى الْإِسْهَابِ غَيْرِ الْمُجْدِي.', exampleTranslit: 'Yufaḍḍalu l-ījāzu ʿalā l-ishābi ghayri l-mujdī.', exampleUz: 'Foydasiz choʻzishdan koʻra qisqa bayon afzal koʻriladi.', antonyms: 'إِيجَازٌ (loʻndalik)'},
  {id: 'av-c2-4', arabic: 'مُقَارَبَةٌ نَقْدِيَّةٌ', transliteration: 'muqārabatun naqdiyyatun', uz: 'Tanqidiy yondashuv', en: 'Critical approach', level: 'C2', topic: 'Akademik', exampleAr: 'يَعْرِضُ النَّصُّ مُقَارَبَةً نَقْدِيَّةً لِتَارِيخِ اللُّغَةِ.', exampleTranslit: 'Yaʿriḍu n-naṣṣu muqārabatan naqdiyyatan li-tārīkhi l-lugha.', exampleUz: 'Matn til tarixiga tanqidiy yondashuvni taqdim etadi.'},
];

export interface ArabicGrammarLesson {
  id: string;
  branch: 'nahw' | 'sarf';
  level: ArabicLevel;
  titleUz: string;
  titleAr: string;
  summaryUz: string;
  explanationUz: string;
  examples: {ar: string; translit: string; uz: string}[];
  exercise: {
    questionUz: string;
    options: string[];
    correctIdx: number;
    explanationUz: string;
  };
  reviewQuestionUz: string;
}

export const ARABIC_GRAMMAR_LESSONS: ArabicGrammarLesson[] = [
  // NAHW
  {
    id: 'gr-n-parts',
    branch: 'nahw',
    level: 'A1',
    titleUz: 'Soʻz turkumlari: Ism, Feʼl, Harf',
    titleAr: 'الِاسْمُ وَالْفِعْلُ وَالْحَرْفُ',
    summaryUz: 'Arab tilida barcha soʻzlar uch katta guruhga boʻlinadi.',
    explanationUz: '1) Ism (الاسم) — shaxs, narsa, sifat yoki maʼno nomi, zamonga bogʻlanmaydi. 2) Feʼl (الفعل) — zamon bilan bogʻlangan ish-harakat. 3) Harf (الحرف) — mustaqil maʼno bermay, gapda bogʻlovchi/koʻmakchi vazifasini bajaradi (مِنْ، إِلَى، فِي، وَ).',
    examples: [
      {ar: 'كِتَابٌ (اِسْمٌ) · كَتَبَ (فِعْلٌ) · فِي (حَرْفٌ)', translit: 'kitābun · kataba · fī', uz: 'kitob (ism) · yozdi (feʼl) · ichida (harf)'},
    ],
    exercise: {
      questionUz: '«مَدْرَسَةٌ» qaysi soʻz turkumiga kiradi?',
      options: ['Ism (الاسم)', 'Feʼl (الفعل)', 'Harf (الحرف)'],
      correctIdx: 0,
      explanationUz: '«مَدْرَسَةٌ» (maktab) joy nomi boʻlib, zamonni bildirmaydi — u ismdir.',
    },
    reviewQuestionUz: 'Ismni tanib olishning 2 ta asosiy belgisini (tanvin, ال artikli) sanab bering.',
  },
  {
    id: 'gr-n-nominal',
    branch: 'nahw',
    level: 'A1',
    titleUz: 'Ismiy gap: Mubtado va Xabar',
    titleAr: 'الْجُمْلَةُ الِاسْمِيَّةُ: الْمُبْتَدَأُ وَالْخَبَرُ',
    summaryUz: 'Ism bilan boshlanadigan gapda ega (mubtado) va kesim (xabar) bosh kelishikda (marfuʼ) boʻladi.',
    explanationUz: 'Mubtado odatda aniq (الـ bilan yoki atoqli ot), xabar esa koʻpincha noaniq (tanvinli) keladi. Arab tilida hozirgi zamondagi "dir / boʻladi" bogʻlamasi yozilmaydi: «الْبَيْتُ كَبِيرٌ» — Uy (dir) katta.',
    examples: [
      {ar: 'الْكِتَابُ مُفِيدٌ.', translit: 'Al-kitābu mufīdun.', uz: 'Kitob foydalidir.'},
      {ar: 'الطَّالِبُ مُجْتَهِدٌ.', translit: 'Aṭ-ṭālibu mujtahidun.', uz: 'Talaba tirishqoqdir.'},
    ],
    exercise: {
      questionUz: '«الْجَوُّ ...» gapiga qaysi xabar toʻgʻri mos keladi?',
      options: ['جَمِيلٌ', 'جَمِيلَ', 'جَمِيلٍ'],
      correctIdx: 0,
      explanationUz: 'Xabar marfuʼ (dammali) holatda keladi: جَمِيلٌ.',
    },
    reviewQuestionUz: 'Nima uchun mubtado va xabar koʻpincha ikkisi ham dammali keladi?',
  },
  {
    id: 'gr-n-pronouns',
    branch: 'nahw',
    level: 'A1',
    titleUz: 'Kishilik olmoshlari (Alohida)',
    titleAr: 'الضَّمَائِرُ الْمُنْفَصِلَةُ',
    summaryUz: 'أَنَا، أَنْتَ، أَنْتِ، هُوَ، هِيَ، نَحْنُ، هُمْ va boshqa asosiy olmoshlar.',
    explanationUz: 'Arab tilida birlik, ikkilik (مُثَنَّى) va koʻplik (جَمْعٌ), hamda erkak (مذكر) va ayol (مؤنث) jins farqlanadi. Boshlangʻich bosqichda eng muhim 6 ta olmosh: أَنَا (men), نَحْنُ (biz), أَنْتَ (sen-e), أَنْتِ (sen-a), هُوَ (u-e), هِيَ (u-a).',
    examples: [
      {ar: 'أَنَا طَالِبٌ، وَهِيَ مُعَلِّمَةٌ.', translit: 'Anā ṭālibun, wa-hiya muʿallimatun.', uz: 'Men talabaman, u esa oʻqituvchi (ayol).'},
    ],
    exercise: {
      questionUz: '«Biz oʻquvchilarmiz» jumlasi qaysi olmosh bilan boshlanadi?',
      options: ['أَنَا', 'نَحْنُ', 'هُمْ'],
      correctIdx: 1,
      explanationUz: '«نَحْنُ» — "biz" maʼnosidagi koʻplik olmoshi.',
    },
    reviewQuestionUz: 'أَنْتَ va أَنْتِ oʻrtasidagi farq nimada?',
  },
  {
    id: 'gr-n-idafa',
    branch: 'nahw',
    level: 'A2',
    titleUz: 'Idofa birikmasi (Qaratqichli birikma)',
    titleAr: 'الْإِضَافَةُ',
    summaryUz: 'Ikki otning "ning" maʼnosida bogʻlanishi: «كِتَابُ الطَّالِبِ» (talabaning kitobi).',
    explanationUz: 'Birinchi ot (مضاف) ga الـ artikli ham, tanvin ham qoʻyilmaydi. Ikkinchi ot (مضاف إليه) doimo majrur (kasrali) boʻladi.',
    examples: [
      {ar: 'بَابُ الْمَدْرَسَةِ', translit: 'bābu l-madrasati', uz: 'maktabning eshigi'},
      {ar: 'مُدِيرُ الشَّرِكَةِ', translit: 'mudīru sh-sharikati', uz: 'kompaniya direktori'},
    ],
    exercise: {
      questionUz: '«Talabaning qalami» birikmasining toʻgʻri shakli qaysi?',
      options: ['الْقَلَمُ الطَّالِبُ', 'قَلَمُ الطَّالِبِ', 'قَلَمٌ الطَّالِبَ'],
      correctIdx: 1,
      explanationUz: 'Mudof (قَلَمُ) artiklsiz va tanvinsiz, mudof ilayh (الطَّالِبِ) esa kasrali keladi.',
    },
    reviewQuestionUz: 'Idofadagi birinchi otga nega tanvin qoʻyilmaydi?',
  },
  {
    id: 'gr-n-verbal',
    branch: 'nahw',
    level: 'A2',
    titleUz: 'Feʼliy gap: Feʼl, Fāʻil va Mafʻūl bih',
    titleAr: 'الْجُمْلَةُ الْفِعْلِيَّةُ: الْفَاعِلُ وَالْمَفْعُولُ بِهِ',
    summaryUz: 'Feʼl bilan boshlanadigan gap tartibi va bajaruvchi/obyekt kelishiklari.',
    explanationUz: 'Standart tartib: Feʼl + Fāʻil (bajaruvchi, marfuʼ — u) + Mafʻūl bih (toʻldiruvchi, mansub — a).',
    examples: [
      {ar: 'قَرَأَ الطَّالِبُ الْكِتَابَ.', translit: 'Qaraʾa ṭ-ṭālibu l-kitāba.', uz: 'Talaba kitobni oʻqidi.'},
    ],
    exercise: {
      questionUz: '«كَتَبَ أَحْمَدُ الدَّرْسَ» gapida «الدَّرْسَ» nimani bildiradi?',
      options: ['Fāʻil (bajaruvchi)', 'Mafʻūl bih (obyekt)', 'Xabar'],
      correctIdx: 1,
      explanationUz: '«الدَّرْسَ» fatha bilan kelgan va harakat qabul qilgan obyekt — mafʻūl bihdir.',
    },
    reviewQuestionUz: 'Fāʻil va mafʻūl bih oxirgi harakatlari bilan qanday farqlanadi?',
  },
  {
    id: 'gr-n-adj',
    branch: 'nahw',
    level: 'A2',
    titleUz: 'Sifat (Naʼt) moslashuvi',
    titleAr: 'النَّعْتُ وَالْمَنْعُوتُ',
    summaryUz: 'Arab tilida sifat otdan keyin keladi va 4 jihatdan moslashadi.',
    explanationUz: 'Sifat aniqlik/noaniqlik, jins, son va kelishik (iʼrob) boʻyicha oʻzi aniqlayotgan otga (manʼūt) toʻliq mos keladi.',
    examples: [
      {ar: 'مَدِينَةٌ كَبِيرَةٌ', translit: 'madīnatun kabīratun', uz: 'katta shahar (noaniq, muannas)'},
      {ar: 'الْكِتَابُ الْجَدِيدُ', translit: 'al-kitābu l-jadīdu', uz: 'yangi kitob (aniq, muzakkar)'},
    ],
    exercise: {
      questionUz: '«Yangi maktab» (noaniq) qanday yoziladi?',
      options: ['مَدْرَسَةٌ جَدِيدٌ', 'مَدْرَسَةٌ جَدِيدَةٌ', 'الْمَدْرَسَةُ جَدِيدَةٌ'],
      correctIdx: 1,
      explanationUz: 'مَدْرَسَةٌ muannas va noaniq boʻlgani uchun sifat ham muannas va noaniq boʻladi: جَدِيدَةٌ.',
    },
    reviewQuestionUz: 'Sifat va xabar oʻrtasidagi maʼno farqini «الْكِتَابُ الْجَدِيدُ» va «الْكِتَابُ جَدِيدٌ» misolida tushuntiring.',
  },
  {
    id: 'gr-n-irab',
    branch: 'nahw',
    level: 'B1',
    titleUz: 'Eʼrob asoslari: Marfuʼ, Mansub, Majrur',
    titleAr: 'الْإِعْرَابُ: الرَّفْعُ وَالنَّصْبُ وَالْجَرُّ',
    summaryUz: 'Soʻz oxirining gapdagi vazifaga qarab oʻzgarish tizimi.',
    explanationUz: 'Marfuʼ (الرفع — asosiy belgi damma): mubtado, xabar, fāʻil. Mansub (النصب — asosiy belgi fatha): mafʻūl bih, إِنَّ ismi. Majrur (الجر — asosiy belgi kasra): harfu jar (فِي، عَلَى، مِنْ) dan keyingi ot va mudof ilayh.',
    examples: [
      {ar: 'فِي الْبَيْتِ (مَجْرُورٌ) · زُرْتُ الْبَيْتَ (مَنْصُوبٌ) · الْبَيْتُ نَظِيفٌ (مَرْفُوعٌ)', translit: 'fī l-bayti · zurtu l-bayta · al-baytu naẓīfun', uz: 'uyda · uyni ziyorat qildim · uy toza'},
    ],
    exercise: {
      questionUz: '«عَلَى الْمَكْتَبِ» birikmasida «الْمَكْتَبِ» qaysi holatda?',
      options: ['Marfuʼ', 'Mansub', 'Majrur'],
      correctIdx: 2,
      explanationUz: 'عَلَى — harfu jar boʻlgani uchun undan keyingi ot majrur (kasrali) boʻladi.',
    },
    reviewQuestionUz: 'Qaysi 3 vaziyatda ot majrur holatga tushadi?',
  },
  {
    id: 'gr-n-cond',
    branch: 'nahw',
    level: 'B2',
    titleUz: 'Shart gaplar (أسلوب الشرط)',
    titleAr: 'أُسْلُوبُ الشَّرْطِ',
    summaryUz: 'إِنْ، إِذَا، لَوْ yordamida shart va javob gaplarini tuzish.',
    explanationUz: 'إِنْ (real/ehtimoliy shart, jazm qiladi), إِذَا (aniqroq/takroriy shart), لَوْ (oʻtgan zamondagi amalga oshmagan shart, koʻpincha javobida لَ keladi).',
    examples: [
      {ar: 'إِنْ تَجْتَهِدْ تَنْجَحْ.', translit: 'In tajtahid tanjaḥ.', uz: 'Agar tirishsang, muvaffaqiyatga erishasan.'},
      {ar: 'إِذَا قَرَأْتَ كَثِيرًا زَادَتْ مَعْرِفَتُكَ.', translit: 'Idhā qaraʾta kathīran zādat maʿrifatuka.', uz: 'Koʻp oʻqisang, biliming oshadi.'},
    ],
    exercise: {
      questionUz: '«Agar... boʻlganida edi» (amalga oshmagan shart) uchun odatda qaysi yuklama ishlatiladi?',
      options: ['لَوْ', 'إِذَا', 'هَلْ'],
      correctIdx: 0,
      explanationUz: 'لَوْ — noreal/amalga oshmagan shartni ifodalaydi.',
    },
    reviewQuestionUz: 'إِنْ va إِذَا oʻrtasidagi uslubiy farq qanday?',
  },
  {
    id: 'gr-n-advanced',
    branch: 'nahw',
    level: 'C1',
    titleUz: 'Murakkab tuzilmalar: Hāl, Tamyīz va Inna',
    titleAr: 'الْحَالُ وَالتَّمْيِيزُ وَإِنَّ وَأَخَوَاتُهَا',
    summaryUz: 'Rasmiy va ilmiy Fusha yozuvida aniqlik va nozik maʼno beruvchi vositalar.',
    explanationUz: 'Hāl — ish-harakat paytidagi holat (mansub, noaniq: «جَاءَ مُبْتَسِمًا» — tabassum qilgan holda keldi). Tamyīz — noaniq tushunchani aniqlashtiruvchi mansub ot («زَادَ عِلْمًا»). Inna va uning opa-singillari (إِنَّ، أَنَّ، لٰكِنَّ) ismiy gapning mubtadosini mansub, xabarini marfuʼ qiladi.',
    examples: [
      {ar: 'إِنَّ اللُّغَةَ الْعَرَبِيَّةَ غَنِيَّةٌ.', translit: 'Inna l-lughata l-ʿarabiyyata ghaniyyatun.', uz: 'Albatta, arab tili boydir.'},
    ],
    exercise: {
      questionUz: '«جَاءَ الطَّالِبُ مُسْرِعًا» gapida «مُسْرِعًا» qanday vazifada?',
      options: ['Hāl (holat)', 'Mubtado', 'Mudof ilayh'],
      correctIdx: 0,
      explanationUz: 'Talabaning kelish paytidagi holatini (shoshilgan holda) bildirgani uchun u hāldir.',
    },
    reviewQuestionUz: 'إِنَّ kirganda ismiy gapning ikki boʻlagiga qanday taʼsir koʻrsatadi?',
  },
  {
    id: 'gr-n-c2-style',
    branch: 'nahw',
    level: 'C2',
    titleUz: 'Uslub va Balogʻat: Taqdim-taʼxir va Qasr',
    titleAr: 'التَّقْدِيمُ وَالتَّأْخِيرُ وَأُسْلُوبُ الْقَصْرِ',
    summaryUz: 'Gap boʻlaklari tartibini oʻzgartirish orqali urgʻu va maʼno nozikligini boshqarish.',
    explanationUz: 'Fusha balogʻatida odatiy tartibdan chekinib, biror boʻlakni oldinga chiqarish (تقديم) urgʻu va cheklov (قصر) maʼnosini yaratadi. Masalan, «إِيَّاكَ نَعْبُدُ» ("Faqat Sengagina ibodat qilamiz").',
    examples: [
      {ar: 'مَا النَّجَاحُ إِلَّا ثَمَرَةُ الصَّبْرِ.', translit: 'Mā n-najāḥu illā thamaratu ṣ-ṣabr.', uz: 'Muvaffaqiyat faqat sabr mevasidir.'},
    ],
    exercise: {
      questionUz: '«مَا ... إِلَّا ...» tuzilmasi qanday balogʻat uslubi hisoblanadi?',
      options: ['Qasr (cheklov / urgʻu)', 'Idofa', 'Sukun'],
      correctIdx: 0,
      explanationUz: 'Inkor va istisno (مَا ... إِلَّا) kuchli cheklov — qasr uslubini hosil qiladi.',
    },
    reviewQuestionUz: 'Ismiy va feʼliy gapni tanlash maʼno barqarorligiga qanday taʼsir qiladi?',
  },

  // SARF
  {
    id: 'gr-s-past',
    branch: 'sarf',
    level: 'A1',
    titleUz: 'Oʻtgan zamon feʼli (Al-Māḍī)',
    titleAr: 'الْفِعْلُ الْمَاضِي',
    summaryUz: 'Asosiy 3-harfli oʻzakdan oʻtgan zamon tuslanishi.',
    explanationUz: 'Oʻtgan zamon feʼlida shaxs-son qoʻshimchalari feʼlning oxiriga qoʻshiladi: كَتَبَ (u-e yozdi), كَتَبَتْ (u-a yozdi), كَتَبْتَ (sen-e yozding), كَتَبْتِ (sen-a yozding), كَتَبْتُ (men yozdim), كَتَبْنَا (biz yozdik).',
    examples: [
      {ar: 'كَتَبْتُ الرِّسَالَةَ أَمْسِ.', translit: 'Katabtu r-risālata amsi.', uz: 'Kecha xat yozdim.'},
    ],
    exercise: {
      questionUz: '«Men oʻqidim» (قَرَأَ oʻzagidan) qanday boʻladi?',
      options: ['قَرَأْتُ', 'أَقْرَأُ', 'قَرَأْنَا'],
      correctIdx: 0,
      explanationUz: 'Oʻtgan zamonda "men" uchun oxiriga ـتُ qoʻshiladi: قَرَأْتُ.',
    },
    reviewQuestionUz: 'كَتَبْتَ va كَتَبْتُ talaffuzi va maʼnosidagi farq nima?',
  },
  {
    id: 'gr-s-present',
    branch: 'sarf',
    level: 'A2',
    titleUz: 'Hozirgi-kelasi zamon (Al-Muḍāriʻ)',
    titleAr: 'الْفِعْلُ الْمُضَارِعُ',
    summaryUz: 'أ ن ي ت harflari yordamida hozirgi-kelasi zamon yasash.',
    explanationUz: 'Muzoriʼ prefikslari: أَ (men: أَكْتُبُ), نَ (biz: نَكْتُبُ), تَ (sen/u-a: تَكْتُبُ), يَ (u-e: يَكْتُبُ).',
    examples: [
      {ar: 'أَدْرُسُ اللُّغَةَ الْعَرَبِيَّةَ كُلَّ يَوْمٍ.', translit: 'Adrusu l-lughata l-ʿarabiyyata kulla yawm.', uz: 'Men har kuni arab tilini oʻrganaman.'},
    ],
    exercise: {
      questionUz: '«Biz yozamiz» qanday ifodalanadi?',
      options: ['أَكْتُبُ', 'نَكْتُبُ', 'يَكْتُبُ'],
      correctIdx: 1,
      explanationUz: '«نَ» prefiksi "biz" shaxsini bildiradi: نَكْتُبُ.',
    },
    reviewQuestionUz: 'أَ، نَ، يَ، تَ prefikslarini «دَرَسَ» feʼli bilan aytib bering.',
  },
  {
    id: 'gr-s-imp',
    branch: 'sarf',
    level: 'A2',
    titleUz: 'Buyruq feʼli (Al-Amr)',
    titleAr: 'فِعْلُ الْأَمْرِ',
    summaryUz: 'Muzoriʼ feʼlidan buyruq maylini yasash.',
    explanationUz: 'Muzoriʼ prefiksi olinadi; agar keyingi harf sukunli boʻlsa boshiga hamzatu-l-vasl (اُ / اِ) qoʻyiladi: تَكْتُبُ → اُكْتُبْ (yoz!), تَجْلِسُ → اِجْلِسْ (oʻtir!).',
    examples: [
      {ar: 'اِقْرَأْ هٰذَا النَّصَّ جَيِّدًا!', translit: 'Iqraʾ hādhā n-naṣṣa jayyidan!', uz: 'Bu matnni yaxshilab oʻqing!'},
    ],
    exercise: {
      questionUz: '«Oʻtir!» (جَلَسَ / يَجْلِسُ dan) buyruq shakli qaysi?',
      options: ['اِجْلِسْ', 'يَجْلِسْ', 'جَالِسْ'],
      correctIdx: 0,
      explanationUz: 'يَجْلِسُ oʻrta harfi kasrali boʻlgani uchun buyruq «اِجْلِسْ» boʻladi.',
    },
    reviewQuestionUz: 'Qachon buyruq feʼli boshidagi alif «u» va qachon «i» oʻqiladi?',
  },
  {
    id: 'gr-s-roots',
    branch: 'sarf',
    level: 'B1',
    titleUz: 'Uch harfli oʻzak tizimi (Al-Jadhr)',
    titleAr: 'الْجَذْرُ الثُّلَاثِيُّ',
    summaryUz: 'Bitta oʻzakdan oʻnlab bogʻliq soʻzlar yasash siri.',
    explanationUz: 'Masalan, ك-ت-ب oʻzagi "yozish" maʼnosini tashiydi: كَتَبَ (yozdi), كِتَابٌ (kitob), كَاتِبٌ (yozuvchi), مَكْتَبٌ (stol/ofis), مَكْتَبَةٌ (kutubxona), مَكْتُوبٌ (maktub).',
    examples: [
      {ar: 'ع-ل-م → عَلِمَ · عِلْمٌ · عَالِمٌ · مُعَلِّمٌ · تَعْلِيمٌ · مَعْلُومَاتٌ', translit: 'ʿ-l-m family', uz: 'bilmoq · ilm · olim · oʻqituvchi · taʼlim · maʼlumotlar'},
    ],
    exercise: {
      questionUz: '«مَكْتَبَةٌ» (kutubxona) qaysi oʻzakdan yasalgan?',
      options: ['ك-ت-ب', 'ق-ر-أ', 'ع-ل-م'],
      correctIdx: 0,
      explanationUz: 'Asosiy undoshlar ك - ت - ب ("yozish" oʻzagi).',
    },
    reviewQuestionUz: 'د-ر-س oʻzagidan kamida 3 ta soʻz eslab koʻring.',
  },
  {
    id: 'gr-s-forms',
    branch: 'sarf',
    level: 'B2',
    titleUz: 'Olingan feʼl boblari (Al-Awzān I–X)',
    titleAr: 'الْأَوْزَانُ الْمَزِيدَةُ',
    summaryUz: 'II, III, IV, V, VIII va X boblarning asosiy maʼno siljishlari.',
    explanationUz: 'II bob (فَعَّلَ — orttirish/oʻrgatish: عَلَّمَ), III bob (فَاعَلَ — oʻzaro: شَارَكَ), IV bob (أَفْعَلَ — sabab boʻlish: أَرْسَلَ), V bob (تَفَعَّلَ — oʻzlik/oʻrganish: تَعَلَّمَ), VIII bob (اِفْتَعَلَ — اِجْتَهَدَ), X bob (اِسْتَفْعَلَ — soʻrash/qidirish: اِسْتَغْفَرَ، اِسْتَفْهَمَ).',
    examples: [
      {ar: 'عَلِمَ (bildi) → عَلَّمَ (oʻrgatdi) → تَعَلَّمَ (oʻrgandi)', translit: 'ʿalima → ʿallama → taʿallama', uz: 'I bob → II bob → V bob'},
    ],
    exercise: {
      questionUz: 'X bob (اِسْتَفْعَلَ) koʻpincha qanday maʼno beradi?',
      options: ['Soʻrash / izlash / deb bilish', 'Ikkilanish', 'Faqat oʻtgan zamon'],
      correctIdx: 0,
      explanationUz: 'Masalan, اِسْتَفْهَمَ — tushunishni soʻradi, اِسْتَخْدَمَ — foydalandi.',
    },
    reviewQuestionUz: 'عَلَّمَ va تَعَلَّمَ maʼno farqini tushuntiring.',
  },
  {
    id: 'gr-s-participles',
    branch: 'sarf',
    level: 'B2',
    titleUz: 'Sifatdoshlar va Masdar (Ism al-Fāʻil, Mafʻūl, Maṣdar)',
    titleAr: 'اسْمُ الْفَاعِلِ وَاسْمُ الْمَفْعُولِ وَالْمَصْدَرُ',
    summaryUz: 'Bajaruvchi, bajarilgan narsa va harakat nomini (masdar) yasash.',
    explanationUz: 'I bobdan: فاعل (كَاتِبٌ — yozuvchi), مفعول (مَكْتُوبٌ — yozilgan). Masdar — harakat nomi: كِتَابَةٌ (yozish), قِرَاءَةٌ (oʻqish), تَعْلِيمٌ (oʻqitish), اِسْتِفَادَةٌ (foydalanish).',
    examples: [
      {ar: 'كَاتِبٌ (بajaruvchi) · مَكْتُوبٌ (bajarilgan) · كِتَابَةٌ (masdar)', translit: 'kātibun · maktūbun · kitābatun', uz: 'yozuvchi · yozilgan · yozish'},
    ],
    exercise: {
      questionUz: '«مَعْلُومٌ» (maʼlum / bilingan) qaysi turdagi soʻz?',
      options: ['Ism al-Fāʻil', 'Ism al-Mafʻūl', 'Amr'],
      correctIdx: 1,
      explanationUz: 'مَفْعُولٌ qolipida yasalgan majhul sifatdosh (bilingan).',
    },
    reviewQuestionUz: '«دَرَسَ» feʼlidan ism al-fāʻil (دَارِسٌ) va masdar (دِرَاسَةٌ) yasang.',
  },
  {
    id: 'gr-s-weak',
    branch: 'sarf',
    level: 'C1',
    titleUz: 'Muʼtall (zaif harfli) feʼllar',
    titleAr: 'الْأَفْعَالُ الْمُعْتَلَّةُ',
    summaryUz: 'Oʻzagida و، ي yoki ا qatnashgan feʼllarning (Mithāl, Ajwaf, Nāqiṣ) tuslanish qonuniyatlari.',
    explanationUz: 'Mithāl (boshi zaif: وَجَدَ → يَجِدُ), Ajwaf (oʻrtasi zaif: قَالَ → يَقُولُ / قُلْتُ), Nāqiṣ (oxiri zaif: دَعَا → يَدْعُو / رَمَى → يَرْمِي).',
    examples: [
      {ar: 'قَالَ (dedi) · يَقُولُ (deydi) · قُلْ (ayt!)', translit: 'qāla · yaqūlu · qul', uz: 'Ajwaf feʼl misoli'},
    ],
    exercise: {
      questionUz: '«وَجَدَ» (topdi) qaysi turdagi muʼtall feʼl?',
      options: ['Mithāl (boshi zaif)', 'Ajwaf (oʻrtasi zaif)', 'Nāqiṣ (oxiri zaif)'],
      correctIdx: 0,
      explanationUz: 'Birinchi oʻzak harfi و boʻlgani uchun u mithāl feʼlidir.',
    },
    reviewQuestionUz: 'Nima uchun «قُلْتُ» da oʻrtadagi alif/vov tushib qolgan?',
  },
];

export interface ArabicReadingPassage {
  id: string;
  level: ArabicLevel;
  genre: 'intro' | 'dialogue' | 'story' | 'news' | 'article' | 'literary';
  titleUz: string;
  titleAr: string;
  textAr: string;
  translationUz: string;
  glossary: {ar: string; translit: string; uz: string}[];
  questions: {
    promptUz: string;
    options: string[];
    correctIdx: number;
    explanationUz: string;
  }[];
  originalNote: string;
}

export const ARABIC_READING_PASSAGES: ArabicReadingPassage[] = [
  {
    id: 'rd-a1-intro',
    level: 'A1',
    genre: 'intro',
    titleUz: 'Mening kunim (Fusha)',
    titleAr: 'يَوْمِي',
    textAr: 'أَنَا اسْمِي سَالِمٌ. أَسْكُنُ فِي مَدِينَةٍ جَمِيلَةٍ. أَسْتَيْقِظُ مُبَكِّرًا فِي الصَّبَاحِ، وَأَتَنَاوَلُ الْفُطُورَ مَعَ أُسْرَتِي. ثُمَّ أَذْهَبُ إِلَى الْمَدْرَسَةِ وَأَقْرَأُ كِتَابًا مُفِيدًا.',
    translationUz: 'Mening ismim Salim. Men chiroyli shaharda yashayman. Ertalab erta uygʻonaman va oilam bilan nonushta qilaman. Soʻng maktabga boraman va foydali kitob oʻqiyman.',
    glossary: [
      {ar: 'أَسْكُنُ', translit: 'askunu', uz: 'yashayman'},
      {ar: 'أَسْتَيْقِظُ', translit: 'astayqiẓu', uz: 'uygʻonaman'},
      {ar: 'الْفُطُورَ', translit: 'al-fuṭūr', uz: 'nonushta'},
      {ar: 'أُسْرَتِي', translit: 'usratī', uz: 'oilam'},
      {ar: 'مُفِيدًا', translit: 'mufīdan', uz: 'foydali'},
    ],
    questions: [
      {
        promptUz: 'Salim nonushtani kim bilan qiladi?',
        options: ['Yolgʻiz', 'Oilasi bilan', 'Doʻsti bilan'],
        correctIdx: 1,
        explanationUz: 'Matnda «مَعَ أُسْرَتِي» (oilam bilan) deyilgan.',
      },
    ],
    originalNote: 'Original MSA educational text.',
  },
  {
    id: 'rd-a2-dialogue',
    level: 'A2',
    genre: 'dialogue',
    titleUz: 'Kutubxonada suhbat',
    titleAr: 'حِوَارٌ فِي الْمَكْتَبَةِ',
    textAr: 'عُمَرُ: السَّلَامُ عَلَيْكُمْ، هَلْ هٰذَا الْكِتَابُ عَنْ تَارِيخِ اللُّغَةِ الْعَرَبِيَّةِ؟\nأَمِينُ الْمَكْتَبَةِ: وَعَلَيْكُمُ السَّلَامُ، نَعَمْ، هُوَ كِتَابٌ مُبَسَّطٌ وَمُنَاسِبٌ لِلْمُبْتَدِئِينَ.\nعُمَرُ: شُكْرًا، هَلْ يُمْكِنُنِي اسْتِعَارَتُهُ لِمُدَّةِ أُسْبُوعٍ؟',
    translationUz: 'Umar: Assalomu alaykum, bu kitob arab tili tarixi haqidami?\nKutubxonachi: Va alaykum assalom, ha, u sodda va boshlovchilar uchun mos kitob.\nUmar: Rahmat, uni bir hafta muddatga olib tursam boʻladimi?',
    glossary: [
      {ar: 'تَارِيخِ', translit: 'tārīkh', uz: 'tarix'},
      {ar: 'مُبَسَّطٌ', translit: 'mubassaṭ', uz: 'soddalashtirilgan'},
      {ar: 'لِلْمُبْتَدِئِينَ', translit: 'li-l-mubtadiʾīn', uz: 'boshlovchilar uchun'},
      {ar: 'اسْتِعَارَتُهُ', translit: 'istiʿāratuhu', uz: 'uni qarzga/olib turish'},
    ],
    questions: [
      {
        promptUz: 'Umar kitobni qancha muddatga olishni soʻradi?',
        options: ['Bir kun', 'Bir hafta', 'Bir oy'],
        correctIdx: 1,
        explanationUz: 'Matnda «لِمُدَّةِ أُسْبُوعٍ» (bir hafta muddatga) deyilgan.',
      },
    ],
    originalNote: 'Original MSA educational dialogue.',
  },
  {
    id: 'rd-b1-story',
    level: 'B1',
    genre: 'story',
    titleUz: 'Kichik odatning kuchi',
    titleAr: 'قُوَّةُ الْعَادَةِ الصَّغِيرَةِ',
    textAr: 'كَانَ يُوسُفُ يَظُنُّ أَنَّ تَعَلُّمَ اللُّغَةِ يَحْتَاجُ إِلَى سَاعَاتٍ طَوِيلَةٍ كُلَّ يَوْمٍ، لٰكِنَّهُ بَعْدَ أَشْهُرٍ مِنَ التَّأَجُّلِ قَرَّرَ أَنْ يَبْدَأَ بِخَمْسَ عَشْرَةَ دَقِيقَةً فَقَطْ. وَبَعْدَ عَامٍ كَامِلٍ مِنَ الِاسْتِمْرَارِيَّةِ، أَصْبَحَ يَقْرَأُ الْأَخْبَارَ الْبَسِيطَةَ بِثِقَةٍ.',
    translationUz: 'Yusuf til oʻrganish har kuni uzoq soatlarni talab qiladi deb oʻylardi, lekin bir necha oylik kechiktirishdan soʻng faqat oʻn besh daqiqadan boshlashga qaror qildi. Bir yillik izchillikdan keyin esa sodda yangiliklarni ishonch bilan oʻqiydigan boʻldi.',
    glossary: [
      {ar: 'التَّأَجُّلِ', translit: 'at-taʾajjul', uz: 'kechiktirish'},
      {ar: 'الِاسْتِمْرَارِيَّةِ', translit: 'al-istimrāriyyah', uz: 'izchillik'},
      {ar: 'بِثِقَةٍ', translit: 'bi-thiqah', uz: 'ishonch bilan'},
    ],
    questions: [
      {
        promptUz: 'Yusuf kuniga necha daqiqadan boshlashga qaror qildi?',
        options: ['15 daqiqa', '45 daqiqa', '2 soat'],
        correctIdx: 0,
        explanationUz: '«بِخَمْسَ عَشْرَةَ دَقِيقَةً» — oʻn besh daqiqa.',
      },
    ],
    originalNote: 'Original MSA educational story.',
  },
  {
    id: 'rd-b2-news',
    level: 'B2',
    genre: 'news',
    titleUz: 'Yangilik uslubidagi qisqa xabar',
    titleAr: 'مُبَادَرَةٌ لِتَشْجِيعِ الْقِرَاءَةِ',
    textAr: 'أَطْلَقَتْ عِدَّةُ مَكْتَبَاتٍ عَامَّةٍ مُبَادَرَةً ثَقَافِيَّةً تَهْدِفُ إِلَى تَشْجِيعِ الشَّبَابِ عَلَى الْقِرَاءَةِ بِاللُّغَةِ الْعَرَبِيَّةِ الْفُصْحَى. وَتَتَضَمَّنُ الْمُبَادَرَةُ جَلَسَاتِ مُنَاقَشَةٍ أُسْبُوعِيَّةً وَوُرَشًا لِتَحْسِينِ مَهَارَاتِ الْكِتَابَةِ وَالتَّلْخِيصِ.',
    translationUz: 'Bir nechta jamoat kutubxonalari yoshlarni Fusha arab tilida mutolaaga ragʻbatlantirishga qaratilgan madaniy tashabbusni boshladi. Tashabbus haftalik muhokama uchrashuvlari hamda yozish va xulosalash koʻnikmalarini yaxshilash boʻyicha mashgʻulotlarni oʻz ichiga oladi.',
    glossary: [
      {ar: 'أَطْلَقَتْ', translit: 'aṭlaqat', uz: 'boshladi / ishga tushirdi'},
      {ar: 'تَشْجِيعِ', translit: 'tashjīʿ', uz: 'ragʻbatlantirish'},
      {ar: 'تَتَضَمَّنُ', translit: 'tataḍammanu', uz: 'oʻz ichiga oladi'},
      {ar: 'التَّلْخِيصِ', translit: 'at-talkhīṣ', uz: 'xulosalash'},
    ],
    questions: [
      {
        promptUz: 'Tashabbusning asosiy maqsadi nima?',
        options: [
          'Yoshlarni Fusha tilida oʻqishga ragʻbatlantirish',
          'Yangi aeroport qurish',
          'Shevalarni majburiy oʻrgatish',
        ],
        correctIdx: 0,
        explanationUz: '«تَشْجِيعِ الشَّبَابِ عَلَى الْقِرَاءَةِ بِاللُّغَةِ الْعَرَبِيَّةِ الْفُصْحَى».',
      },
    ],
    originalNote: 'Original MSA news-style practice item.',
  },
  {
    id: 'rd-c1-article',
    level: 'C1',
    genre: 'article',
    titleUz: 'Fusha va shevalar oʻrtasidagi muvozanat',
    titleAr: 'التَّوَازُنُ بَيْنَ الْفُصْحَى وَاللَّهَجَاتِ',
    textAr: 'يُعَدُّ فَهْمُ الْعَلَاقَةِ بَيْنَ الْعَرَبِيَّةِ الْفُصْحَى وَاللَّهَجَاتِ الْمَحَلِّيَّةِ شَرْطًا أَسَاسِيًّا لِمَنْ يَسْعَى إِلَى إِتْقَانِ هٰذِهِ اللُّغَةِ. فَبَيْنَمَا تُشَكِّلُ الْفُصْحَى جِسْرًا مُوَحَّدًا لِلْمَعْرِفَةِ وَالْإِعْلَامِ وَالْأَدَبِ، تُؤَدِّي اللَّهَجَاتُ دَوْرَ التَّوَاصُلِ الْيَوْمِيِّ فِي بِيئَتِهَا الْجُغْرَافِيَّةِ.',
    translationUz: 'Fusha arab tili va mahalliy shevalar oʻrtasidagi munosabatni tushunish ushbu tilni mukammal egallamoqchi boʻlgan kishi uchun asosiy shart hisoblanadi. Fusha bilim, OAV va adabiyot uchun yagona koʻprik vazifasini bajarsa, shevalar oʻz geografik muhitida kundalik muloqot vositasi boʻlib xizmat qiladi.',
    glossary: [
      {ar: 'إِتْقَانِ', translit: 'itqān', uz: 'mukammal egallash'},
      {ar: 'مُوَحَّدًا', translit: 'muwaḥḥadan', uz: 'yagona / birlashtiruvchi'},
      {ar: 'بِيئَتِهَا', translit: 'bīʾatihā', uz: 'oʻz muhiti'},
    ],
    questions: [
      {
        promptUz: 'Matnga koʻra Fusha qaysi sohalar uchun yagona koʻprikdir?',
        options: ['Bilim, OAV va adabiyot', 'Faqat sport', 'Faqat savdo bozori'],
        correctIdx: 0,
        explanationUz: '«جِسْرًا مُوَحَّدًا لِلْمَعْرِفَةِ وَالْإِعْلَامِ وَالْأَدَبِ».',
      },
    ],
    originalNote: 'Original analytical MSA essay excerpt.',
  },
  {
    id: 'rd-c2-literary',
    level: 'C2',
    genre: 'literary',
    titleUz: 'Uslub va maʼno aniqligi',
    titleAr: 'دِقَّةُ اللَّفْظِ وَسَعَةُ الدَّلَالَةِ',
    textAr: 'لَيْسَتْ جَوْدَةُ الْكِتَابَةِ الْعَرَبِيَّةِ فِي كَثْرَةِ الْمُتَرَادِفَاتِ وَالْمُحَسِّنَاتِ اللَّفْظِيَّةِ فَحَسْبُ، بَلْ فِي وَضْعِ كُلِّ لَفْظَةٍ فِي مَوْضِعِهَا الدَّقِيقِ بِحَيْثُ يَنْسَجِمُ الْمَبْنَى مَعَ الْمَعْنَى دُونَ تَكَلُّفٍ أَوْ إِسْهَابٍ يُضْعِفُ قُوَّةَ الْفِكْرَةِ.',
    translationUz: 'Arab yozuvining sifati faqat sinonim va lafziy bezaklarning koʻpligida emas, balki har bir soʻzni shunday aniq oʻrniga qoʻyishdaki, shakl va maʼno sunʼiylik va fikr kuchini susaytiruvchi ortiqcha choʻzishsiz uygʻunlashadi.',
    glossary: [
      {ar: 'الْمُتَرَادِفَاتِ', translit: 'al-mutarādifāt', uz: 'sinonimlar'},
      {ar: 'تَكَلُّفٍ', translit: 'takalluf', uz: 'sunʼiylik'},
      {ar: 'إِسْهَابٍ', translit: 'ishāb', uz: 'ortiqcha choʻzish'},
    ],
    questions: [
      {
        promptUz: 'Muallif fikricha yozuv sifati nimada?',
        options: [
          'Soʻz va maʼnoning sunʼiyliksiz aniq uygʻunligida',
          'Eng uzun gaplarni yozishda',
          'Barcha soʻzlarni takrorlashda',
        ],
        correctIdx: 0,
        explanationUz: '«وَضْعِ كُلِّ لَفْظَةٍ فِي مَوْضِعِهَا الدَّقِيقِ ... دُونَ تَكَلُّفٍ».',
      },
    ],
    originalNote: 'Original C2 MSA stylistic reflection.',
  },
];

export interface ArabicListeningScript {
  id: string;
  level: ArabicLevel;
  titleUz: string;
  titleAr: string;
  kind: 'dialogue' | 'conversation' | 'story' | 'news' | 'interview';
  sentences: {ar: string; translit: string; uz: string}[];
  extractedVocab: {ar: string; translit: string; uz: string}[];
  question: {
    promptUz: string;
    options: string[];
    correctIdx: number;
    explanationUz: string;
  };
}

export const ARABIC_LISTENING_SCRIPTS: ArabicListeningScript[] = [
  {
    id: 'ls-a1-greet',
    level: 'A1',
    titleUz: 'Oddiy tanishuv dialogi',
    titleAr: 'تَعَارُفٌ بَسِيطٌ',
    kind: 'dialogue',
    sentences: [
      {ar: 'السَّلَامُ عَلَيْكُمْ، أَنَا خَالِدٌ.', translit: 'As-salāmu ʿalaykum, anā Khālid.', uz: 'Assalomu alaykum, men Xolidman.'},
      {ar: 'وَعَلَيْكُمُ السَّلَامُ، أَنَا نُورُ، تَشَرَّفْتُ.', translit: 'Wa-ʿalaykumu s-salām, anā Nūr, tasharraftu.', uz: 'Va alaykum assalom, men Nurman, tanishganimdan xursandman.'},
      {ar: 'مِنْ أَيْنَ أَنْتَ يَا خَالِدُ؟', translit: 'Min ayna anta yā Khālid?', uz: 'Qayerdansan, Xolid?'},
      {ar: 'أَنَا مِنْ طَشْقَنْدَ، وَأَدْرُسُ اللُّغَةَ الْعَرَبِيَّةَ.', translit: 'Anā min Ṭashqanda, wa-adrusu l-lughata l-ʿarabiyya.', uz: 'Men Toshkentdanman va arab tilini oʻrganaman.'},
    ],
    extractedVocab: [
      {ar: 'تَشَرَّفْتُ', translit: 'tasharraftu', uz: 'tanishganimdan xursandman'},
      {ar: 'مِنْ أَيْنَ', translit: 'min ayna', uz: 'qayerdan'},
    ],
    question: {
      promptUz: 'Xolid qaysi shahardan?',
      options: ['Samarqand', 'Toshkent', 'Buxoro'],
      correctIdx: 1,
      explanationUz: '«أَنَا مِنْ طَشْقَنْدَ» — Toshkentdan.',
    },
  },
  {
    id: 'ls-a2-cafe',
    level: 'A2',
    titleUz: 'Kundalik suhbat: Vaqt va uchrashuv',
    titleAr: 'تَحْدِيدُ مَوْعِدٍ',
    kind: 'conversation',
    sentences: [
      {ar: 'مَتَى نَلْتَقِي غَدًا يَا أَخِي؟', translit: 'Matā naltaqī ghadan yā akhī?', uz: 'Ertaga qachon uchrashamiz, birodar?'},
      {ar: 'مَا رَأْيُكَ فِي السَّاعَةِ الرَّابِعَةِ عَصْرًا؟', translit: 'Mā raʾyuka fī s-sāʿati r-rābiʿati ʿaṣran?', uz: 'Soat toʻrtda (asr payti) nima deysiz?'},
      {ar: 'مُنَاسِبٌ جِدًّا، سَأَكُونُ فِي الْمَكْتَبَةِ قَبْلَ الْمَوْعِدِ.', translit: 'Munāsibun jiddan, sa-akūnu fī l-maktabati qabla l-mawʿid.', uz: 'Juda qulay, vaqtdan oldin kutubxonada boʻlaman.'},
    ],
    extractedVocab: [
      {ar: 'نَلْتَقِي', translit: 'naltaqī', uz: 'uchrashamiz'},
      {ar: 'مُنَاسِبٌ', translit: 'munāsibun', uz: 'qulay / mos'},
    ],
    question: {
      promptUz: 'Ular qayerda uchrashishadi?',
      options: ['Kutubxonada', 'Aeroportda', 'Bozorda'],
      correctIdx: 0,
      explanationUz: '«فِي الْمَكْتَبَةِ» — kutubxonada.',
    },
  },
  {
    id: 'ls-b1-news',
    level: 'B1',
    titleUz: 'Qisqa taʼlim xabari',
    titleAr: 'خَبَرٌ تَعْلِيمِيٌّ',
    kind: 'news',
    sentences: [
      {ar: 'أَعْلَنَتِ الْمُنَظَّمَةُ عَنْ بَرْنَامَجٍ مَجَّانِيٍّ لِتَعْلِيمِ اللُّغَةِ الْفُصْحَى.', translit: 'Aʿlanati l-munaẓẓamatu ʿan barnāmajin majjāniyyin li-taʿlīmi l-lughati l-fuṣḥā.', uz: 'Tashkilot Fusha tilini oʻrgatish boʻyicha bepul dastur eʼlon qildi.'},
      {ar: 'يَشْمَلُ الْبَرْنَامَجُ دُرُوسًا تَفَاعُلِيَّةً فِي الْقِرَاءَةِ وَالِاسْتِمَاعِ.', translit: 'Yashmalu l-barnāmaju durūsan tafāʿuliyyatan fī l-qirāʾati wa-l-istimāʿ.', uz: 'Dastur oʻqish va tinglash boʻyicha interaktiv darslarni oʻz ichiga oladi.'},
    ],
    extractedVocab: [
      {ar: 'بَرْنَامَجٌ', translit: 'barnāmajun', uz: 'dastur'},
      {ar: 'تَفَاعُلِيَّةً', translit: 'tafāʿuliyyatan', uz: 'interaktiv'},
    ],
    question: {
      promptUz: 'Dastur qaysi koʻnikmalarni qamrab oladi?',
      options: ['Faqat yozish', 'Oʻqish va tinglash', 'Faqat sport'],
      correctIdx: 1,
      explanationUz: '«فِي الْقِرَاءَةِ وَالِاسْتِمَاعِ».',
    },
  },
  {
    id: 'ls-b2-interview',
    level: 'B2',
    titleUz: 'Til oʻrganuvchi bilan qisqa intervyu',
    titleAr: 'مُقَابَلَةٌ مَعَ مُتَعَلِّمٍ',
    kind: 'interview',
    sentences: [
      {ar: 'كَيْفَ حَافَظْتَ عَلَى اسْتِمْرَارِيَّتِكَ طَوَالَ السَّنَةِ؟', translit: 'Kayfa ḥāfaẓta ʿalā stimrāriyyatika ṭawāla s-sana?', uz: 'Yil davomida izchilligingizni qanday saqlab qoldingiz?'},
      {ar: 'رَبَطْتُ التَّعَلُّمَ بِوَقْتٍ ثَابِتٍ كُلَّ صَبَاحٍ، وَلَوْ لِعَشْرِ دَقَائِقَ.', translit: 'Rabaṭtu t-taʿalluma bi-waqtin thābitin kulla ṣabāḥin, wa-law li-ʿashri daqāʾiq.', uz: 'Oʻrganishni har tong belgilangan vaqtga, hatto oʻn daqiqaga boʻlsa ham bogʻladim.'},
    ],
    extractedVocab: [
      {ar: 'حَافَظْتَ', translit: 'ḥāfaẓta', uz: 'saqlab qolding'},
      {ar: 'ثَابِتٍ', translit: 'thābitin', uz: 'doimiy / belgilangan'},
    ],
    question: {
      promptUz: 'Suhbatdosh izchillikni nima bilan saqlagan?',
      options: ['Har tong doimiy vaqt ajratish bilan', 'Faqat oy oxirida oʻqish bilan', 'Qiyin kitoblarni birdan yodlash bilan'],
      correctIdx: 0,
      explanationUz: '«بِوَقْتٍ ثَابِتٍ كُلَّ صَبَاحٍ».',
    },
  },
];

export interface ArabicSpeakingTask {
  id: string;
  level: ArabicLevel;
  mode: 'pronunciation' | 'dialogue' | 'roleplay' | 'discussion';
  titleUz: string;
  promptAr: string;
  translit: string;
  guideUz: string;
}

export const ARABIC_SPEAKING_TASKS: ArabicSpeakingTask[] = [
  {id: 'sp-a1-1', level: 'A1', mode: 'pronunciation', titleUz: 'Tomoq tovushlari: ح va ع', promptAr: 'صَبَاحُ الْخَيْرِ، أَنَا أَتَعَلَّمُ الْعَرَبِيَّةَ.', translit: 'Ṣabāḥu l-khayri, anā ataʿallamu l-ʿarabiyya.', guideUz: 'ح ni tomoq oʻrtasidan, ع ni chuqurroq jarangli talaffuz qilib takrorlang.'},
  {id: 'sp-a1-2', level: 'A1', mode: 'dialogue', titleUz: 'Oʻzingizni tanishtiring', promptAr: 'مَا اسْمُكَ؟ وَمِنْ أَيْنَ أَنْتَ؟', translit: 'Mā smuka? Wa-min ayna anta?', guideUz: 'Ismingiz, shahringiz va nimani oʻrganayotganingizni 2–3 gapda ayting.'},
  {id: 'sp-a2-1', level: 'A2', mode: 'roleplay', titleUz: 'Doʻkonda yoki kutubxonada', promptAr: 'أُرِيدُ كِتَابًا مُنَاسِبًا لِمُسْتَوَايَ، مِنْ فَضْلِكَ.', translit: 'Urīdu kitāban munāsiban li-mustawāya, min faḍlik.', guideUz: 'Sotuvchi yoki kutubxonachidan kitob/narx/muddat haqida soʻrang.'},
  {id: 'sp-b1-1', level: 'B1', mode: 'discussion', titleUz: 'Kunlik tartib va odatlar', promptAr: 'كَيْفَ تُنَظِّمُ وَقْتَكَ بَيْنَ الدِّرَاسَةِ وَالرَّاحَةِ؟', translit: 'Kayfa tunaẓẓimu waqtaka bayna d-dirāsati wa-r-rāḥa?', guideUz: 'Kamida 3 ta bogʻlovchi (لِأَنَّ، ثُمَّ، لٰكِنْ) ishlatib javob bering.'},
  {id: 'sp-b2-1', level: 'B2', mode: 'discussion', titleUz: 'Fusha va sheva mavzusi', promptAr: 'لِمَاذَا يُهِمُّ تَعَلُّمُ اللُّغَةِ الْفُصْحَى قَبْلَ اللَّهَجَاتِ؟', translit: 'Limādhā yuhimmu taʿallumu l-lughati l-fuṣḥā qabla l-lahajāt?', guideUz: 'Sabab, misol va xulosa bilan fikringizni bildiring.'},
  {id: 'sp-c1-1', level: 'C1', mode: 'discussion', titleUz: 'Akademik fikr almashish', promptAr: 'مَا دَوْرُ التِّقْنِيَّةِ الْحَدِيثَةِ فِي إِحْيَاءِ الْقِرَاءَةِ الْجَادَّةِ؟', translit: 'Mā dawru t-tiqniyyati l-ḥadīthati fī iḥyāʾi l-qirāʾati l-jādda?', guideUz: 'Ijobiy va salbiy jihatlarni solishtirib rasmiy Fushada bayon qiling.'},
];

export interface ArabicWritingTask {
  id: string;
  level: ArabicLevel;
  titleUz: string;
  promptUz: string;
  promptAr: string;
  targetWords: number;
  tipsUz: string;
}

export const ARABIC_WRITING_TASKS: ArabicWritingTask[] = [
  {id: 'wr-a1-1', level: 'A1', titleUz: 'Harflarni ulab soʻz tuzish', promptUz: 'ب-ي-ت، ك-ت-ا-ب، م-د-ر-س-ة soʻzlarini ulab, harakat bilan yozing va har biridan bitta oddiy gap tuzing.', promptAr: 'اُكْتُبِ الْكَلِمَاتِ وَثَلَاثَ جُمَلٍ بَسِيطَةٍ.', targetWords: 12, tipsUz: 'ا، د، ذ، ر، ز، و harflari oʻzidan keyingi harfga ulanmasligini eslang.'},
  {id: 'wr-a2-1', level: 'A2', titleUz: 'Mening oilam va kunim', promptUz: 'Oilangiz yoki oddiy bir kuningiz haqida 4–6 gapli qisqa matn yozing.', promptAr: 'اُكْتُبْ فَقْرَةً قَصِيرَةً عَنْ يَوْمِكَ.', targetWords: 35, tipsUz: 'Ismiy va feʼliy gaplarni navbatma-navbat ishlating.'},
  {id: 'wr-b1-1', level: 'B1', titleUz: 'Doʻstga xabar / xat', promptUz: 'Arab tilini oʻrganayotgan doʻstingizga tajribangiz va tavsiyangiz haqida xat yozing.', promptAr: 'اُكْتُبْ رِسَالَةً إِلَى صَدِيقِكَ.', targetWords: 60, tipsUz: 'Salomlashish, asosiy fikr va xayrlashish qismlarini ajrating.'},
  {id: 'wr-b2-1', level: 'B2', titleUz: 'Mavzu tavsifi va fikr (Insho)', promptUz: '«Vaqtni boshqarishning taʼlimga taʼsiri» mavzusida qisqa insho yozing.', promptAr: 'أَثَرُ تَنْظِيمِ الْوَقْتِ فِي التَّعَلُّمِ.', targetWords: 100, tipsUz: 'Masdar va bogʻlovchilardan (عِلَاوَةً عَلَى ذٰلِكَ، مِنْ جِهَةٍ أُخْرَى) foydalaning.'},
  {id: 'wr-c1-1', level: 'C1', titleUz: 'Rasmiy bayonot / murojaat', promptUz: 'Universitet kutubxonasida Fusha mutolaa klubini ochish haqida rasmiy xat yozing.', promptAr: 'رِسَالَةٌ رَسْمِيَّةٌ لِإِنْشَاءِ نَادِي الْقِرَاءَةِ.', targetWords: 140, tipsUz: 'Rasmiy murojaat, aniq asoslash va xulosa uslubini saqlang.'},
  {id: 'wr-c2-1', level: 'C2', titleUz: 'Bahsli (argumentativ) maqola', promptUz: 'Raqamli tarjima vositalari til oʻrganishni chuqurlashtiradimi yoki yuzakilashtiradimi? Dalillar bilan yozing.', promptAr: 'مَقَالٌ حِجَاجِيٌّ حَوْلَ التَّرْجَمَةِ الرَّقْمِيَّةِ.', targetWords: 180, tipsUz: 'Qarama-qarshi dalilni ham keltirib, mantiqiy rad/muvozanat bering.'},
];

export interface ArabicExerciseItem {
  id: string;
  type: 'mcq' | 'fill_blank' | 'matching' | 'ordering' | 'translation' | 'grammar_fix' | 'vocab_recall';
  level: ArabicLevel;
  skill: ArabicSkill;
  promptUz: string;
  promptAr?: string;
  options?: string[];
  correctAnswer: string;
  tokens?: string[]; // for sentence ordering
  pairs?: {ar: string; uz: string}[]; // for matching
  explanationUz: string;
}

export const ARABIC_EXERCISE_BANK: ArabicExerciseItem[] = [
  {
    id: 'ex-ar-1',
    type: 'mcq',
    level: 'A1',
    skill: 'vocabulary',
    promptUz: '«مَدْرَسَةٌ» soʻzining maʼnosi nima?',
    promptAr: 'مَدْرَسَةٌ',
    options: ['Uy', 'Maktab', 'Bozor', 'Kitob'],
    correctAnswer: 'Maktab',
    explanationUz: 'مَدْرَسَةٌ (madrasa) — "maktab".',
  },
  {
    id: 'ex-ar-2',
    type: 'fill_blank',
    level: 'A1',
    skill: 'grammar',
    promptUz: 'Boʻsh joyni toʻgʻri xabar bilan toʻldiring: «الْبَيْتُ ___» (Uy katta)',
    promptAr: 'الْبَيْتُ ___',
    options: ['كَبِيرٌ', 'كَبِيرَةٌ', 'كَبِيرٍ'],
    correctAnswer: 'كَبِيرٌ',
    explanationUz: 'الْبَيْتُ muzakkar (erkak jins), xabar esa marfuʼ: كَبِيرٌ.',
  },
  {
    id: 'ex-ar-3',
    type: 'matching',
    level: 'A1',
    skill: 'vocabulary',
    promptUz: 'Arabcha soʻzlarni oʻzbekcha maʼnosi bilan juftlang:',
    correctAnswer: 'matched',
    pairs: [
      {ar: 'مَاءٌ', uz: 'Suv'},
      {ar: 'خُبْزٌ', uz: 'Non'},
      {ar: 'قَلَمٌ', uz: 'Qalam'},
      {ar: 'بَيْتٌ', uz: 'Uy'},
    ],
    explanationUz: 'Har bir soʻz A1 asosiy kundalik lugʻatiga kiradi.',
  },
  {
    id: 'ex-ar-4',
    type: 'ordering',
    level: 'A2',
    skill: 'grammar',
    promptUz: 'Soʻzlarni toʻgʻri feʼliy gap tartibida tering (Talaba kitobni oʻqidi):',
    tokens: ['الْكِتَابَ', 'قَرَأَ', 'الطَّالِبُ'],
    correctAnswer: 'قَرَأَ الطَّالِبُ الْكِتَابَ',
    explanationUz: 'Feʼliy gap tartibi: Feʼl (قَرَأَ) + Fāʻil (الطَّالِبُ) + Mafʻūl bih (الْكِتَابَ).',
  },
  {
    id: 'ex-ar-5',
    type: 'translation',
    level: 'A2',
    skill: 'vocabulary',
    promptUz: 'Oʻzbekchadan arabchaga tarjima qiling: «Men har kuni arab tilini oʻrganaman» (kalit soʻzni tanlang):',
    options: [
      'أَدْرُسُ اللُّغَةَ الْعَرَبِيَّةَ كُلَّ يَوْمٍ',
      'دَرَسْتُ الْكِتَابَ أَمْسِ',
      'أَذْهَبُ إِلَى السُّوقِ غَدًا',
    ],
    correctAnswer: 'أَدْرُسُ اللُّغَةَ الْعَرَبِيَّةَ كُلَّ يَوْمٍ',
    explanationUz: 'أَدْرُسُ (oʻrganaman) + اللُّغَةَ الْعَرَبِيَّةَ (arab tilini) + كُلَّ يَوْمٍ (har kuni).',
  },
  {
    id: 'ex-ar-6',
    type: 'grammar_fix',
    level: 'B1',
    skill: 'grammar',
    promptUz: 'Xatoni tuzating: «بَابُ الْمَدْرَسَةُ» (Maktabning eshigi)',
    promptAr: 'بَابُ الْمَدْرَسَةُ',
    options: ['بَابُ الْمَدْرَسَةِ', 'الْبَابُ الْمَدْرَسَةُ', 'بَابٌ الْمَدْرَسَةَ'],
    correctAnswer: 'بَابُ الْمَدْرَسَةِ',
    explanationUz: 'Idofadagi ikkinchi ot (مضاف إليه) doimo majrur (kasrali) boʻladi.',
  },
  {
    id: 'ex-ar-7',
    type: 'vocab_recall',
    level: 'B1',
    skill: 'vocabulary',
    promptUz: '«Rivojlanish / taraqqiyot» soʻzining Fusha tarjimasini eslang:',
    options: ['تَطَوُّرٌ', 'مَطَارٌ', 'سُوقٌ', 'خُبْزٌ'],
    correctAnswer: 'تَطَوُّرٌ',
    explanationUz: 'تَطَوُّرٌ (taṭawwur) — rivojlanish, sinonimi: تَقَدُّمٌ.',
  },
  {
    id: 'ex-ar-8',
    type: 'mcq',
    level: 'B2',
    skill: 'grammar',
    promptUz: '«إِنَّ» kirganda «الطَّالِبُ مُجْتَهِدٌ» gapining toʻgʻri shakli qaysi?',
    options: ['إِنَّ الطَّالِبَ مُجْتَهِدٌ', 'إِنَّ الطَّالِبُ مُجْتَهِدًا', 'إِنَّ الطَّالِبِ مُجْتَهِدٍ'],
    correctAnswer: 'إِنَّ الطَّالِبَ مُجْتَهِدٌ',
    explanationUz: 'إِنَّ oʻz ismini mansub (fathali), xabarini esa marfuʼ (dammali) qiladi.',
  },
  {
    id: 'ex-ar-9',
    type: 'mcq',
    level: 'C1',
    skill: 'vocabulary',
    promptUz: '«سِيَاقٌ» soʻzi akademik Fushada nimani anglatadi?',
    options: ['Kontekst', 'Xona', 'Safar', 'Eshik'],
    correctAnswer: 'Kontekst',
    explanationUz: '«يَتَحَدَّدُ مَعْنَى الْكَلِمَةِ وَفْقَ السِّيَاقِ» — maʼno kontekstga qarab belgilanadi.',
  },
];

export interface ArabicPlacementQuestion {
  id: string;
  level: ArabicLevel;
  skill: ArabicSkill;
  promptUz: string;
  promptAr?: string;
  options: string[];
  correctIdx: number;
}

export const ARABIC_PLACEMENT_TEST: ArabicPlacementQuestion[] = [
  {id: 'pl-1', level: 'A1', skill: 'alphabet', promptUz: '«ب» harfining nomi nima?', promptAr: 'ب', options: ['Ta', 'Ba', 'Nun', 'Ya'], correctIdx: 1},
  {id: 'pl-2', level: 'A1', skill: 'alphabet', promptUz: 'Qaysi harf keyingi harfga ULAnmaydi?', options: ['ب', 'م', 'د', 'س'], correctIdx: 2},
  {id: 'pl-3', level: 'A1', skill: 'vocabulary', promptUz: '«كِتَابٌ» nimani bildiradi?', promptAr: 'كِتَابٌ', options: ['Qalam', 'Kitob', 'Daftar', 'Xona'], correctIdx: 1},
  {id: 'pl-4', level: 'A2', skill: 'grammar', promptUz: '«Talabaning kitobi» qaysi shaklda toʻgʻri?', options: ['الْكِتَابُ الطَّالِبُ', 'كِتَابُ الطَّالِبِ', 'كِتَابًا الطَّالِبَ'], correctIdx: 1},
  {id: 'pl-5', level: 'A2', skill: 'grammar', promptUz: '«Biz yozamiz» qaysi feʼl?', options: ['أَكْتُبُ', 'نَكْتُبُ', 'كَتَبْنَا'], correctIdx: 1},
  {id: 'pl-6', level: 'B1', skill: 'grammar', promptUz: '«عَلَى الْمَكْتَبِ» dagi «الْمَكْتَبِ» qaysi kelishikda?', options: ['Marfuʼ', 'Mansub', 'Majrur'], correctIdx: 2},
  {id: 'pl-7', level: 'B1', skill: 'vocabulary', promptUz: '«مَسْؤُولِيَّةٌ» soʻzining maʼnosi:', options: ['Masʼuliyat', 'Imtihon', 'Safar'], correctIdx: 0},
  {id: 'pl-8', level: 'B2', skill: 'grammar', promptUz: '«عَلَّمَ → تَعَلَّمَ» qaysi bobga oʻtgan?', options: ['II → V', 'I → II', 'IV → X'], correctIdx: 0},
  {id: 'pl-9', level: 'C1', skill: 'vocabulary', promptUz: '«اِسْتِدْلَالٌ» soʻzining maʼnosi:', options: ['Dalillash / xulosa chiqarish', 'Uchrashuv', 'Nonushta'], correctIdx: 0},
  {id: 'pl-10', level: 'C2', skill: 'grammar', promptUz: '«مَا النَّجَاحُ إِلَّا الصَّبْرُ» qanday uslub?', options: ['Qasr (cheklov/urgʻu)', 'Idofa', 'Naʼt'], correctIdx: 0},
];

export const ARABIC_ACHIEVEMENTS: {id: string; titleUz: string; titleEn: string; descUz: string}[] = [
  {id: 'ach-first-letter', titleUz: 'Ilk qadam', titleEn: 'First Step', descUz: 'Kamida 1 ta arab harfini oʻrgandingiz.'},
  {id: 'ach-alphabet-master', titleUz: 'Alifbo ustasi', titleEn: 'Alphabet Master', descUz: 'Barcha 28 arab harfini oʻzlashtirdingiz.'},
  {id: 'ach-rules-5', titleUz: 'Tajvid asoslari', titleEn: 'Reading Rules', descUz: '5 ta harakat va oʻqish qoidasini tugatdingiz.'},
  {id: 'ach-vocab-20', titleUz: 'Lugʻat boyligi', titleEn: 'Vocab Builder', descUz: '20 ta arabcha soʻz saqladingiz.'},
  {id: 'ach-grammar-5', titleUz: 'Nahv va Sarf', titleEn: 'Grammar Explorer', descUz: '5 ta grammatika mavzusini tugatdingiz.'},
  {id: 'ach-reader', titleUz: 'Fusha mutolaachi', titleEn: 'MSA Reader', descUz: 'Kamida 2 ta matnni oʻqib tugatdingiz.'},
  {id: 'ach-writer', titleUz: 'Yozuvchi', titleEn: 'Arabic Writer', descUz: 'Kamida 1 ta yozma mashq topshirdingiz.'},
];
