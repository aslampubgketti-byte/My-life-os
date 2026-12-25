// Verified 114-surah index sourced from api.alquran.cloud/v1/surah (original Arabic names unmodified).
export interface SurahMeta {
  number: number;
  nameAr: string;
  nameEn: string;
  translationEn: string;
  revelationType: 'Meccan' | 'Medinan';
  ayahCount: number;
}

export const SURAH_INDEX: SurahMeta[] = [
  {
    "number": 1,
    "nameAr": "سُورَةُ ٱلْفَاتِحَةِ",
    "nameEn": "Al-Faatiha",
    "translationEn": "The Opening",
    "revelationType": "Meccan",
    "ayahCount": 7
  },
  {
    "number": 2,
    "nameAr": "سُورَةُ البَقَرَةِ",
    "nameEn": "Al-Baqara",
    "translationEn": "The Cow",
    "revelationType": "Medinan",
    "ayahCount": 286
  },
  {
    "number": 3,
    "nameAr": "سُورَةُ آلِ عِمۡرَانَ",
    "nameEn": "Aal-i-Imraan",
    "translationEn": "The Family of Imraan",
    "revelationType": "Medinan",
    "ayahCount": 200
  },
  {
    "number": 4,
    "nameAr": "سُورَةُ النِّسَاءِ",
    "nameEn": "An-Nisaa",
    "translationEn": "The Women",
    "revelationType": "Medinan",
    "ayahCount": 176
  },
  {
    "number": 5,
    "nameAr": "سُورَةُ المَائـِدَةِ",
    "nameEn": "Al-Maaida",
    "translationEn": "The Table",
    "revelationType": "Medinan",
    "ayahCount": 120
  },
  {
    "number": 6,
    "nameAr": "سُورَةُ الأَنۡعَامِ",
    "nameEn": "Al-An'aam",
    "translationEn": "The Cattle",
    "revelationType": "Meccan",
    "ayahCount": 165
  },
  {
    "number": 7,
    "nameAr": "سُورَةُ الأَعۡرَافِ",
    "nameEn": "Al-A'raaf",
    "translationEn": "The Heights",
    "revelationType": "Meccan",
    "ayahCount": 206
  },
  {
    "number": 8,
    "nameAr": "سُورَةُ الأَنفَالِ",
    "nameEn": "Al-Anfaal",
    "translationEn": "The Spoils of War",
    "revelationType": "Medinan",
    "ayahCount": 75
  },
  {
    "number": 9,
    "nameAr": "سُورَةُ التَّوۡبَةِ",
    "nameEn": "At-Tawba",
    "translationEn": "The Repentance",
    "revelationType": "Medinan",
    "ayahCount": 129
  },
  {
    "number": 10,
    "nameAr": "سُورَةُ يُونُسَ",
    "nameEn": "Yunus",
    "translationEn": "Jonas",
    "revelationType": "Meccan",
    "ayahCount": 109
  },
  {
    "number": 11,
    "nameAr": "سُورَةُ هُودٍ",
    "nameEn": "Hud",
    "translationEn": "Hud",
    "revelationType": "Meccan",
    "ayahCount": 123
  },
  {
    "number": 12,
    "nameAr": "سُورَةُ يُوسُفَ",
    "nameEn": "Yusuf",
    "translationEn": "Joseph",
    "revelationType": "Meccan",
    "ayahCount": 111
  },
  {
    "number": 13,
    "nameAr": "سُورَةُ الرَّعۡدِ",
    "nameEn": "Ar-Ra'd",
    "translationEn": "The Thunder",
    "revelationType": "Medinan",
    "ayahCount": 43
  },
  {
    "number": 14,
    "nameAr": "سُورَةُ إِبۡرَاهِيمَ",
    "nameEn": "Ibrahim",
    "translationEn": "Abraham",
    "revelationType": "Meccan",
    "ayahCount": 52
  },
  {
    "number": 15,
    "nameAr": "سُورَةُ الحِجۡرِ",
    "nameEn": "Al-Hijr",
    "translationEn": "The Rock",
    "revelationType": "Meccan",
    "ayahCount": 99
  },
  {
    "number": 16,
    "nameAr": "سُورَةُ النَّحۡلِ",
    "nameEn": "An-Nahl",
    "translationEn": "The Bee",
    "revelationType": "Meccan",
    "ayahCount": 128
  },
  {
    "number": 17,
    "nameAr": "سُورَةُ الإِسۡرَاءِ",
    "nameEn": "Al-Israa",
    "translationEn": "The Night Journey",
    "revelationType": "Meccan",
    "ayahCount": 111
  },
  {
    "number": 18,
    "nameAr": "سُورَةُ الكَهۡفِ",
    "nameEn": "Al-Kahf",
    "translationEn": "The Cave",
    "revelationType": "Meccan",
    "ayahCount": 110
  },
  {
    "number": 19,
    "nameAr": "سُورَةُ مَرۡيَمَ",
    "nameEn": "Maryam",
    "translationEn": "Mary",
    "revelationType": "Meccan",
    "ayahCount": 98
  },
  {
    "number": 20,
    "nameAr": "سُورَةُ طه",
    "nameEn": "Taa-Haa",
    "translationEn": "Taa-Haa",
    "revelationType": "Meccan",
    "ayahCount": 135
  },
  {
    "number": 21,
    "nameAr": "سُورَةُ الأَنبِيَاءِ",
    "nameEn": "Al-Anbiyaa",
    "translationEn": "The Prophets",
    "revelationType": "Meccan",
    "ayahCount": 112
  },
  {
    "number": 22,
    "nameAr": "سُورَةُ الحَجِّ",
    "nameEn": "Al-Hajj",
    "translationEn": "The Pilgrimage",
    "revelationType": "Medinan",
    "ayahCount": 78
  },
  {
    "number": 23,
    "nameAr": "سُورَةُ المُؤۡمِنُونَ",
    "nameEn": "Al-Muminoon",
    "translationEn": "The Believers",
    "revelationType": "Meccan",
    "ayahCount": 118
  },
  {
    "number": 24,
    "nameAr": "سُورَةُ النُّورِ",
    "nameEn": "An-Noor",
    "translationEn": "The Light",
    "revelationType": "Medinan",
    "ayahCount": 64
  },
  {
    "number": 25,
    "nameAr": "سُورَةُ الفُرۡقَانِ",
    "nameEn": "Al-Furqaan",
    "translationEn": "The Criterion",
    "revelationType": "Meccan",
    "ayahCount": 77
  },
  {
    "number": 26,
    "nameAr": "سُورَةُ الشُّعَرَاءِ",
    "nameEn": "Ash-Shu'araa",
    "translationEn": "The Poets",
    "revelationType": "Meccan",
    "ayahCount": 227
  },
  {
    "number": 27,
    "nameAr": "سُورَةُ النَّمۡلِ",
    "nameEn": "An-Naml",
    "translationEn": "The Ant",
    "revelationType": "Meccan",
    "ayahCount": 93
  },
  {
    "number": 28,
    "nameAr": "سُورَةُ القَصَصِ",
    "nameEn": "Al-Qasas",
    "translationEn": "The Stories",
    "revelationType": "Meccan",
    "ayahCount": 88
  },
  {
    "number": 29,
    "nameAr": "سُورَةُ العَنكَبُوتِ",
    "nameEn": "Al-Ankaboot",
    "translationEn": "The Spider",
    "revelationType": "Meccan",
    "ayahCount": 69
  },
  {
    "number": 30,
    "nameAr": "سُورَةُ الرُّومِ",
    "nameEn": "Ar-Room",
    "translationEn": "The Romans",
    "revelationType": "Meccan",
    "ayahCount": 60
  },
  {
    "number": 31,
    "nameAr": "سُورَةُ لُقۡمَانَ",
    "nameEn": "Luqman",
    "translationEn": "Luqman",
    "revelationType": "Meccan",
    "ayahCount": 34
  },
  {
    "number": 32,
    "nameAr": "سُورَةُ السَّجۡدَةِ",
    "nameEn": "As-Sajda",
    "translationEn": "The Prostration",
    "revelationType": "Meccan",
    "ayahCount": 30
  },
  {
    "number": 33,
    "nameAr": "سُورَةُ الأَحۡزَابِ",
    "nameEn": "Al-Ahzaab",
    "translationEn": "The Clans",
    "revelationType": "Medinan",
    "ayahCount": 73
  },
  {
    "number": 34,
    "nameAr": "سُورَةُ سَبَإٍ",
    "nameEn": "Saba",
    "translationEn": "Sheba",
    "revelationType": "Meccan",
    "ayahCount": 54
  },
  {
    "number": 35,
    "nameAr": "سُورَةُ فَاطِرٍ",
    "nameEn": "Faatir",
    "translationEn": "The Originator",
    "revelationType": "Meccan",
    "ayahCount": 45
  },
  {
    "number": 36,
    "nameAr": "سُورَةُ يسٓ",
    "nameEn": "Yaseen",
    "translationEn": "Yaseen",
    "revelationType": "Meccan",
    "ayahCount": 83
  },
  {
    "number": 37,
    "nameAr": "سُورَةُ الصَّافَّاتِ",
    "nameEn": "As-Saaffaat",
    "translationEn": "Those drawn up in Ranks",
    "revelationType": "Meccan",
    "ayahCount": 182
  },
  {
    "number": 38,
    "nameAr": "سُورَةُ صٓ",
    "nameEn": "Saad",
    "translationEn": "The letter Saad",
    "revelationType": "Meccan",
    "ayahCount": 88
  },
  {
    "number": 39,
    "nameAr": "سُورَةُ الزُّمَرِ",
    "nameEn": "Az-Zumar",
    "translationEn": "The Groups",
    "revelationType": "Meccan",
    "ayahCount": 75
  },
  {
    "number": 40,
    "nameAr": "سُورَةُ غَافِرٍ",
    "nameEn": "Ghafir",
    "translationEn": "The Forgiver",
    "revelationType": "Meccan",
    "ayahCount": 85
  },
  {
    "number": 41,
    "nameAr": "سُورَةُ فُصِّلَتۡ",
    "nameEn": "Fussilat",
    "translationEn": "Explained in detail",
    "revelationType": "Meccan",
    "ayahCount": 54
  },
  {
    "number": 42,
    "nameAr": "سُورَةُ الشُّورَىٰ",
    "nameEn": "Ash-Shura",
    "translationEn": "Consultation",
    "revelationType": "Meccan",
    "ayahCount": 53
  },
  {
    "number": 43,
    "nameAr": "سُورَةُ الزُّخۡرُفِ",
    "nameEn": "Az-Zukhruf",
    "translationEn": "Ornaments of gold",
    "revelationType": "Meccan",
    "ayahCount": 89
  },
  {
    "number": 44,
    "nameAr": "سُورَةُ الدُّخَانِ",
    "nameEn": "Ad-Dukhaan",
    "translationEn": "The Smoke",
    "revelationType": "Meccan",
    "ayahCount": 59
  },
  {
    "number": 45,
    "nameAr": "سُورَةُ الجَاثِيَةِ",
    "nameEn": "Al-Jaathiya",
    "translationEn": "Crouching",
    "revelationType": "Meccan",
    "ayahCount": 37
  },
  {
    "number": 46,
    "nameAr": "سُورَةُ الأَحۡقَافِ",
    "nameEn": "Al-Ahqaf",
    "translationEn": "The Dunes",
    "revelationType": "Meccan",
    "ayahCount": 35
  },
  {
    "number": 47,
    "nameAr": "سُورَةُ مُحَمَّدٍ",
    "nameEn": "Muhammad",
    "translationEn": "Muhammad",
    "revelationType": "Medinan",
    "ayahCount": 38
  },
  {
    "number": 48,
    "nameAr": "سُورَةُ الفَتۡحِ",
    "nameEn": "Al-Fath",
    "translationEn": "The Victory",
    "revelationType": "Medinan",
    "ayahCount": 29
  },
  {
    "number": 49,
    "nameAr": "سُورَةُ الحُجُرَاتِ",
    "nameEn": "Al-Hujuraat",
    "translationEn": "The Inner Apartments",
    "revelationType": "Medinan",
    "ayahCount": 18
  },
  {
    "number": 50,
    "nameAr": "سُورَةُ قٓ",
    "nameEn": "Qaaf",
    "translationEn": "The letter Qaaf",
    "revelationType": "Meccan",
    "ayahCount": 45
  },
  {
    "number": 51,
    "nameAr": "سُورَةُ الذَّارِيَاتِ",
    "nameEn": "Adh-Dhaariyat",
    "translationEn": "The Winnowing Winds",
    "revelationType": "Meccan",
    "ayahCount": 60
  },
  {
    "number": 52,
    "nameAr": "سُورَةُ الطُّورِ",
    "nameEn": "At-Tur",
    "translationEn": "The Mount",
    "revelationType": "Meccan",
    "ayahCount": 49
  },
  {
    "number": 53,
    "nameAr": "سُورَةُ النَّجۡمِ",
    "nameEn": "An-Najm",
    "translationEn": "The Star",
    "revelationType": "Meccan",
    "ayahCount": 62
  },
  {
    "number": 54,
    "nameAr": "سُورَةُ القَمَرِ",
    "nameEn": "Al-Qamar",
    "translationEn": "The Moon",
    "revelationType": "Meccan",
    "ayahCount": 55
  },
  {
    "number": 55,
    "nameAr": "سُورَةُ الرَّحۡمَٰن",
    "nameEn": "Ar-Rahmaan",
    "translationEn": "The Beneficent",
    "revelationType": "Medinan",
    "ayahCount": 78
  },
  {
    "number": 56,
    "nameAr": "سُورَةُ الوَاقِعَةِ",
    "nameEn": "Al-Waaqia",
    "translationEn": "The Inevitable",
    "revelationType": "Meccan",
    "ayahCount": 96
  },
  {
    "number": 57,
    "nameAr": "سُورَةُ الحَدِيدِ",
    "nameEn": "Al-Hadid",
    "translationEn": "The Iron",
    "revelationType": "Medinan",
    "ayahCount": 29
  },
  {
    "number": 58,
    "nameAr": "سُورَةُ المُجَادلَةِ",
    "nameEn": "Al-Mujaadila",
    "translationEn": "The Pleading Woman",
    "revelationType": "Medinan",
    "ayahCount": 22
  },
  {
    "number": 59,
    "nameAr": "سُورَةُ الحَشۡرِ",
    "nameEn": "Al-Hashr",
    "translationEn": "The Exile",
    "revelationType": "Medinan",
    "ayahCount": 24
  },
  {
    "number": 60,
    "nameAr": "سُورَةُ المُمۡتَحنَةِ",
    "nameEn": "Al-Mumtahana",
    "translationEn": "She that is to be examined",
    "revelationType": "Medinan",
    "ayahCount": 13
  },
  {
    "number": 61,
    "nameAr": "سُورَةُ الصَّفِّ",
    "nameEn": "As-Saff",
    "translationEn": "The Ranks",
    "revelationType": "Medinan",
    "ayahCount": 14
  },
  {
    "number": 62,
    "nameAr": "سُورَةُ الجُمُعَةِ",
    "nameEn": "Al-Jumu'a",
    "translationEn": "Friday",
    "revelationType": "Medinan",
    "ayahCount": 11
  },
  {
    "number": 63,
    "nameAr": "سُورَةُ المُنَافِقُونَ",
    "nameEn": "Al-Munaafiqoon",
    "translationEn": "The Hypocrites",
    "revelationType": "Medinan",
    "ayahCount": 11
  },
  {
    "number": 64,
    "nameAr": "سُورَةُ التَّغَابُنِ",
    "nameEn": "At-Taghaabun",
    "translationEn": "Mutual Disillusion",
    "revelationType": "Medinan",
    "ayahCount": 18
  },
  {
    "number": 65,
    "nameAr": "سُورَةُ الطَّلَاقِ",
    "nameEn": "At-Talaaq",
    "translationEn": "Divorce",
    "revelationType": "Medinan",
    "ayahCount": 12
  },
  {
    "number": 66,
    "nameAr": "سُورَةُ التَّحۡرِيمِ",
    "nameEn": "At-Tahrim",
    "translationEn": "The Prohibition",
    "revelationType": "Medinan",
    "ayahCount": 12
  },
  {
    "number": 67,
    "nameAr": "سُورَةُ المُلۡكِ",
    "nameEn": "Al-Mulk",
    "translationEn": "The Sovereignty",
    "revelationType": "Meccan",
    "ayahCount": 30
  },
  {
    "number": 68,
    "nameAr": "سُورَةُ القَلَمِ",
    "nameEn": "Al-Qalam",
    "translationEn": "The Pen",
    "revelationType": "Meccan",
    "ayahCount": 52
  },
  {
    "number": 69,
    "nameAr": "سُورَةُ الحَاقَّةِ",
    "nameEn": "Al-Haaqqa",
    "translationEn": "The Reality",
    "revelationType": "Meccan",
    "ayahCount": 52
  },
  {
    "number": 70,
    "nameAr": "سُورَةُ المَعَارِجِ",
    "nameEn": "Al-Ma'aarij",
    "translationEn": "The Ascending Stairways",
    "revelationType": "Meccan",
    "ayahCount": 44
  },
  {
    "number": 71,
    "nameAr": "سُورَةُ نُوحٍ",
    "nameEn": "Nooh",
    "translationEn": "Noah",
    "revelationType": "Meccan",
    "ayahCount": 28
  },
  {
    "number": 72,
    "nameAr": "سُورَةُ الجِنِّ",
    "nameEn": "Al-Jinn",
    "translationEn": "The Jinn",
    "revelationType": "Meccan",
    "ayahCount": 28
  },
  {
    "number": 73,
    "nameAr": "سُورَةُ المُزَّمِّلِ",
    "nameEn": "Al-Muzzammil",
    "translationEn": "The Enshrouded One",
    "revelationType": "Meccan",
    "ayahCount": 20
  },
  {
    "number": 74,
    "nameAr": "سُورَةُ المُدَّثِّرِ",
    "nameEn": "Al-Muddaththir",
    "translationEn": "The Cloaked One",
    "revelationType": "Meccan",
    "ayahCount": 56
  },
  {
    "number": 75,
    "nameAr": "سُورَةُ القِيَامَةِ",
    "nameEn": "Al-Qiyaama",
    "translationEn": "The Resurrection",
    "revelationType": "Meccan",
    "ayahCount": 40
  },
  {
    "number": 76,
    "nameAr": "سُورَةُ الإِنسَانِ",
    "nameEn": "Al-Insaan",
    "translationEn": "Man",
    "revelationType": "Medinan",
    "ayahCount": 31
  },
  {
    "number": 77,
    "nameAr": "سُورَةُ المُرۡسَلَاتِ",
    "nameEn": "Al-Mursalaat",
    "translationEn": "The Emissaries",
    "revelationType": "Meccan",
    "ayahCount": 50
  },
  {
    "number": 78,
    "nameAr": "سُورَةُ النَّبَإِ",
    "nameEn": "An-Naba",
    "translationEn": "The Announcement",
    "revelationType": "Meccan",
    "ayahCount": 40
  },
  {
    "number": 79,
    "nameAr": "سُورَةُ النَّازِعَاتِ",
    "nameEn": "An-Naazi'aat",
    "translationEn": "Those who drag forth",
    "revelationType": "Meccan",
    "ayahCount": 46
  },
  {
    "number": 80,
    "nameAr": "سُورَةُ عَبَسَ",
    "nameEn": "Abasa",
    "translationEn": "He frowned",
    "revelationType": "Meccan",
    "ayahCount": 42
  },
  {
    "number": 81,
    "nameAr": "سُورَةُ التَّكۡوِيرِ",
    "nameEn": "At-Takwir",
    "translationEn": "The Overthrowing",
    "revelationType": "Meccan",
    "ayahCount": 29
  },
  {
    "number": 82,
    "nameAr": "سُورَةُ الانفِطَارِ",
    "nameEn": "Al-Infitaar",
    "translationEn": "The Cleaving",
    "revelationType": "Meccan",
    "ayahCount": 19
  },
  {
    "number": 83,
    "nameAr": "سُورَةُ المُطَفِّفِينَ",
    "nameEn": "Al-Mutaffifin",
    "translationEn": "Defrauding",
    "revelationType": "Meccan",
    "ayahCount": 36
  },
  {
    "number": 84,
    "nameAr": "سُورَةُ الانشِقَاقِ",
    "nameEn": "Al-Inshiqaaq",
    "translationEn": "The Splitting Open",
    "revelationType": "Meccan",
    "ayahCount": 25
  },
  {
    "number": 85,
    "nameAr": "سُورَةُ البُرُوجِ",
    "nameEn": "Al-Burooj",
    "translationEn": "The Constellations",
    "revelationType": "Meccan",
    "ayahCount": 22
  },
  {
    "number": 86,
    "nameAr": "سُورَةُ الطَّارِقِ",
    "nameEn": "At-Taariq",
    "translationEn": "The Morning Star",
    "revelationType": "Meccan",
    "ayahCount": 17
  },
  {
    "number": 87,
    "nameAr": "سُورَةُ الأَعۡلَىٰ",
    "nameEn": "Al-A'laa",
    "translationEn": "The Most High",
    "revelationType": "Meccan",
    "ayahCount": 19
  },
  {
    "number": 88,
    "nameAr": "سُورَةُ الغَاشِيَةِ",
    "nameEn": "Al-Ghaashiya",
    "translationEn": "The Overwhelming",
    "revelationType": "Meccan",
    "ayahCount": 26
  },
  {
    "number": 89,
    "nameAr": "سُورَةُ الفَجۡرِ",
    "nameEn": "Al-Fajr",
    "translationEn": "The Dawn",
    "revelationType": "Meccan",
    "ayahCount": 30
  },
  {
    "number": 90,
    "nameAr": "سُورَةُ البَلَدِ",
    "nameEn": "Al-Balad",
    "translationEn": "The City",
    "revelationType": "Meccan",
    "ayahCount": 20
  },
  {
    "number": 91,
    "nameAr": "سُورَةُ الشَّمۡسِ",
    "nameEn": "Ash-Shams",
    "translationEn": "The Sun",
    "revelationType": "Meccan",
    "ayahCount": 15
  },
  {
    "number": 92,
    "nameAr": "سُورَةُ اللَّيۡلِ",
    "nameEn": "Al-Lail",
    "translationEn": "The Night",
    "revelationType": "Meccan",
    "ayahCount": 21
  },
  {
    "number": 93,
    "nameAr": "سُورَةُ الضُّحَىٰ",
    "nameEn": "Ad-Dhuhaa",
    "translationEn": "The Morning Hours",
    "revelationType": "Meccan",
    "ayahCount": 11
  },
  {
    "number": 94,
    "nameAr": "سُورَةُ الشَّرۡحِ",
    "nameEn": "Ash-Sharh",
    "translationEn": "The Consolation",
    "revelationType": "Meccan",
    "ayahCount": 8
  },
  {
    "number": 95,
    "nameAr": "سُورَةُ التِّينِ",
    "nameEn": "At-Tin",
    "translationEn": "The Fig",
    "revelationType": "Meccan",
    "ayahCount": 8
  },
  {
    "number": 96,
    "nameAr": "سُورَةُ العَلَقِ",
    "nameEn": "Al-Alaq",
    "translationEn": "The Clot",
    "revelationType": "Meccan",
    "ayahCount": 19
  },
  {
    "number": 97,
    "nameAr": "سُورَةُ القَدۡرِ",
    "nameEn": "Al-Qadr",
    "translationEn": "The Power, Fate",
    "revelationType": "Meccan",
    "ayahCount": 5
  },
  {
    "number": 98,
    "nameAr": "سُورَةُ البَيِّنَةِ",
    "nameEn": "Al-Bayyina",
    "translationEn": "The Evidence",
    "revelationType": "Medinan",
    "ayahCount": 8
  },
  {
    "number": 99,
    "nameAr": "سُورَةُ الزَّلۡزَلَةِ",
    "nameEn": "Az-Zalzala",
    "translationEn": "The Earthquake",
    "revelationType": "Medinan",
    "ayahCount": 8
  },
  {
    "number": 100,
    "nameAr": "سُورَةُ العَادِيَاتِ",
    "nameEn": "Al-Aadiyaat",
    "translationEn": "The Chargers",
    "revelationType": "Meccan",
    "ayahCount": 11
  },
  {
    "number": 101,
    "nameAr": "سُورَةُ القَارِعَةِ",
    "nameEn": "Al-Qaari'a",
    "translationEn": "The Calamity",
    "revelationType": "Meccan",
    "ayahCount": 11
  },
  {
    "number": 102,
    "nameAr": "سُورَةُ التَّكَاثُرِ",
    "nameEn": "At-Takaathur",
    "translationEn": "Competition",
    "revelationType": "Meccan",
    "ayahCount": 8
  },
  {
    "number": 103,
    "nameAr": "سُورَةُ العَصۡرِ",
    "nameEn": "Al-Asr",
    "translationEn": "The Declining Day, Epoch",
    "revelationType": "Meccan",
    "ayahCount": 3
  },
  {
    "number": 104,
    "nameAr": "سُورَةُ الهُمَزَةِ",
    "nameEn": "Al-Humaza",
    "translationEn": "The Traducer",
    "revelationType": "Meccan",
    "ayahCount": 9
  },
  {
    "number": 105,
    "nameAr": "سُورَةُ الفِيلِ",
    "nameEn": "Al-Fil",
    "translationEn": "The Elephant",
    "revelationType": "Meccan",
    "ayahCount": 5
  },
  {
    "number": 106,
    "nameAr": "سُورَةُ قُرَيۡشٍ",
    "nameEn": "Quraish",
    "translationEn": "Quraysh",
    "revelationType": "Meccan",
    "ayahCount": 4
  },
  {
    "number": 107,
    "nameAr": "سُورَةُ المَاعُونِ",
    "nameEn": "Al-Maa'un",
    "translationEn": "Almsgiving",
    "revelationType": "Meccan",
    "ayahCount": 7
  },
  {
    "number": 108,
    "nameAr": "سُورَةُ الكَوۡثَرِ",
    "nameEn": "Al-Kawthar",
    "translationEn": "Abundance",
    "revelationType": "Meccan",
    "ayahCount": 3
  },
  {
    "number": 109,
    "nameAr": "سُورَةُ الكَافِرُونَ",
    "nameEn": "Al-Kaafiroon",
    "translationEn": "The Disbelievers",
    "revelationType": "Meccan",
    "ayahCount": 6
  },
  {
    "number": 110,
    "nameAr": "سُورَةُ النَّصۡرِ",
    "nameEn": "An-Nasr",
    "translationEn": "Divine Support",
    "revelationType": "Medinan",
    "ayahCount": 3
  },
  {
    "number": 111,
    "nameAr": "سُورَةُ المَسَدِ",
    "nameEn": "Al-Masad",
    "translationEn": "The Palm Fibre",
    "revelationType": "Meccan",
    "ayahCount": 5
  },
  {
    "number": 112,
    "nameAr": "سُورَةُ الإِخۡلَاصِ",
    "nameEn": "Al-Ikhlaas",
    "translationEn": "Sincerity",
    "revelationType": "Meccan",
    "ayahCount": 4
  },
  {
    "number": 113,
    "nameAr": "سُورَةُ الفَلَقِ",
    "nameEn": "Al-Falaq",
    "translationEn": "The Dawn",
    "revelationType": "Meccan",
    "ayahCount": 5
  },
  {
    "number": 114,
    "nameAr": "سُورَةُ النَّاسِ",
    "nameEn": "An-Naas",
    "translationEn": "Mankind",
    "revelationType": "Meccan",
    "ayahCount": 6
  }
];
