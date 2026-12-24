import {AcademyLevel, AcademySkill} from '../types';

export interface PlacementQuestion {
  id: string;
  level: AcademyLevel;
  skill: 'grammar' | 'vocabulary' | 'reading';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanationUz: string;
  explanationEn: string;
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'pl-1',
    level: 'A1',
    skill: 'grammar',
    prompt: 'She ___ to school by bus every morning.',
    options: ['go', 'goes', 'going', 'gone'],
    correctIndex: 1,
    explanationUz: 'Uchinchi shaxs birlik (She) uchun Present Simple zamonida feʼlga -es qoʻshiladi.',
    explanationEn: 'For third-person singular subjects in the present simple, add -es.',
  },
  {
    id: 'pl-2',
    level: 'A1',
    skill: 'vocabulary',
    prompt: 'Which word is the opposite of "expensive"?',
    options: ['cheap', 'heavy', 'crowded', 'bright'],
    correctIndex: 0,
    explanationUz: '"Expensive" (qimmat) soʻzining antonimi "cheap" (arzon).',
    explanationEn: '"Cheap" is the direct opposite of "expensive".',
  },
  {
    id: 'pl-3',
    level: 'A2',
    skill: 'grammar',
    prompt: 'We ___ our grandparents in Samarkand last weekend.',
    options: ['visit', 'visiting', 'visited', 'have visit'],
    correctIndex: 2,
    explanationUz: '"Last weekend" oʻtgan tugallangan vaqtni bildiradi, shuning uchun Past Simple ishlatiladi.',
    explanationEn: '"Last weekend" marks a finished past time, requiring past simple.',
  },
  {
    id: 'pl-4',
    level: 'A2',
    skill: 'reading',
    prompt: '"Library closes at 7:00 PM on weekdays and 5:00 PM on Saturdays." When does it close on Thursday?',
    options: ['5:00 PM', '6:00 PM', '7:00 PM', 'Closed all day'],
    correctIndex: 2,
    explanationUz: 'Payshanba ish kunlariga (weekdays) kiradi, shuning uchun 7:00 PM da yopiladi.',
    explanationEn: 'Thursday is a weekday, so the library closes at 7:00 PM.',
  },
  {
    id: 'pl-5',
    level: 'B1',
    skill: 'grammar',
    prompt: 'If I ___ more free time, I would learn a third language.',
    options: ['have', 'had', 'will have', 'would have'],
    correctIndex: 1,
    explanationUz: 'Ikkinchi tur shart ergash gap (Second Conditional): If + Past Simple, would + V1.',
    explanationEn: 'Second conditional uses past simple in the if-clause for unreal present situations.',
  },
  {
    id: 'pl-6',
    level: 'B1',
    skill: 'vocabulary',
    prompt: 'Regular practice helps learners ___ their confidence when speaking.',
    options: ['boost', 'borrow', 'cancel', 'divide'],
    correctIndex: 0,
    explanationUz: '"Boost confidence" — ishonchni oshirish degan tabiiy birikma.',
    explanationEn: '"Boost confidence" is a natural collocation meaning increase self-assurance.',
  },
  {
    id: 'pl-7',
    level: 'B2',
    skill: 'grammar',
    prompt: 'By the time the train arrived, we ___ on the platform for nearly an hour.',
    options: ['waited', 'have waited', 'had been waiting', 'are waiting'],
    correctIndex: 2,
    explanationUz: 'Oʻtgan bir voqeadan oldin davom etgan harakat uchun Past Perfect Continuous ishlatiladi.',
    explanationEn: 'Past perfect continuous shows an ongoing action before another past event.',
  },
  {
    id: 'pl-8',
    level: 'B2',
    skill: 'vocabulary',
    prompt: 'The new urban park was praised for its ___ approach to saving rainwater.',
    options: ['sustainable', 'temporary', 'hesitant', 'narrow'],
    correctIndex: 0,
    explanationUz: '"Sustainable" — ekologik jihatdan barqaror, uzoq muddatli.',
    explanationEn: '"Sustainable" refers to environmentally responsible long-term methods.',
  },
  {
    id: 'pl-9',
    level: 'B2',
    skill: 'reading',
    prompt: '"While automation eliminates certain repetitive tasks, it also creates demand for complex oversight." The author implies that automation:',
    options: [
      'removes all human jobs permanently',
      'shifts the nature of required skills',
      'makes factories less efficient',
      'should be completely banned',
    ],
    correctIndex: 1,
    explanationUz: 'Muallif avtomatlashtirish ishlarni yoʻq qilish bilan birga yangi koʻnikmalarga ehtiyoj tugʻdirishini taʼkidlaydi.',
    explanationEn: 'The sentence contrasts eliminated tasks with newly created demand for oversight skills.',
  },
  {
    id: 'pl-10',
    level: 'C1',
    skill: 'grammar',
    prompt: 'Not only ___ the deadline, but the team also exceeded every quality benchmark.',
    options: ['they met', 'did they meet', 'they did meet', 'met they'],
    correctIndex: 1,
    explanationUz: '"Not only" gap boshida kelsa, inversiya qoʻllanadi: Not only + yordamchi feʼl + ega + feʼl.',
    explanationEn: 'Negative adverbials like "Not only" at the start of a clause require subject-auxiliary inversion.',
  },
  {
    id: 'pl-11',
    level: 'C1',
    skill: 'vocabulary',
    prompt: 'Her argument was weakened by several ___ assumptions that lacked empirical evidence.',
    options: ['flawed', 'coherent', 'tangible', 'versatile'],
    correctIndex: 0,
    explanationUz: '"Flawed assumptions" — dalilga asoslanmagan, xato taxminlar.',
    explanationEn: '"Flawed" means containing errors or weaknesses.',
  },
  {
    id: 'pl-12',
    level: 'C1',
    skill: 'reading',
    prompt: '"The policyʼs ambiguity left local councils room to adapt, yet invited inconsistent enforcement." What is the core tension?',
    options: [
      'cost versus speed',
      'flexibility versus uniformity',
      'privacy versus publicity',
      'tradition versus tourism',
    ],
    correctIndex: 1,
    explanationUz: 'Moslashuvchanlik (flexibility) va yagona tartibda ijro etish (uniformity) oʻrtasidagi muvozanat tasvirlangan.',
    explanationEn: 'Local adaptability contrasts directly with inconsistent enforcement.',
  },
];

export interface SpeakingPrompt {
  id: string;
  level: AcademyLevel;
  mode: 'conversation' | 'picture' | 'opinion' | 'daily';
  title: string;
  titleUz: string;
  prompt: string;
  followUps: string[];
  targetVocab: string[];
  sceneKey?: 'library' | 'market' | 'park';
  sceneDesc?: string;
}

export const SPEAKING_PROMPTS: SpeakingPrompt[] = [
  {
    id: 'spk-1',
    level: 'A2',
    mode: 'daily',
    title: 'Morning Routine & Focus',
    titleUz: 'Ertalabki tartib va diqqat',
    prompt: 'Describe how you spend the first two hours of your day and one habit you want to improve.',
    followUps: [
      'Do you prefer waking up early or studying late at night? Why?',
      'How do you avoid phone distractions in the morning?',
    ],
    targetVocab: ['routine', 'energetic', 'distraction', 'consistent'],
  },
  {
    id: 'spk-2',
    level: 'B1',
    mode: 'conversation',
    title: 'Choosing a Weekend Study Plan',
    titleUz: 'Dam olish kuni oʻqish rejasini tuzish',
    prompt: 'You and a friend are preparing for an English exam this weekend. Discuss whether to study at a quiet library, at home, or in a cafe.',
    followUps: [
      'What makes a study environment productive for you?',
      'How long should a break be between study sessions?',
    ],
    targetVocab: ['concentrate', 'environment', 'balance', 'schedule'],
  },
  {
    id: 'spk-3',
    level: 'B1',
    mode: 'picture',
    title: 'City Library Study Corner',
    titleUz: 'Shahar kutubxonasidagi oʻquv burchagi',
    prompt: 'Describe the scene in detail: the setting, what people might be doing, the atmosphere, and how it compares to places where you study.',
    followUps: [
      'Why do many students still prefer printed books over screens?',
      'How could public libraries attract more young readers?',
    ],
    targetVocab: ['peaceful', 'bookshelf', 'focused', 'natural light'],
    sceneKey: 'library',
    sceneDesc: 'Two students studying under warm lamps beside tall wooden bookshelves and a wide arched window overlooking green trees.',
  },
  {
    id: 'spk-4',
    level: 'B2',
    mode: 'picture',
    title: 'Morning Courtyard Market',
    titleUz: 'Ertalabki mahalliy bozor',
    prompt: 'Talk about what you see in this bustling outdoor market scene, the cultural value of local markets, and how shopping habits are changing.',
    followUps: [
      'Do online delivery apps threaten traditional local markets?',
      'What kind of neighborhood spaces bring communities together?',
    ],
    targetVocab: ['vibrant', 'artisan', 'community', 'convenience'],
    sceneKey: 'market',
    sceneDesc: 'Bright canvas stalls arranged in a sunny courtyard with baskets of fresh fruit, ceramic teapots, and shoppers conversing.',
  },
  {
    id: 'spk-5',
    level: 'B2',
    mode: 'opinion',
    title: 'Should Schools Ban Smartphones?',
    titleUz: 'Maktablarda smartfonlarni taqiqlash kerakmi?',
    prompt: 'Give your opinion on whether secondary schools should ban smartphones during school hours. Present one strong advantage and one counterargument.',
    followUps: [
      'Could phones be used responsibly for language learning?',
      'Who bears more responsibility for digital discipline: parents, schools, or students?',
    ],
    targetVocab: ['drawback', 'self-discipline', 'academic performance', 'on balance'],
  },
  {
    id: 'spk-6',
    level: 'C1',
    mode: 'opinion',
    title: 'AI Tools & Critical Thinking',
    titleUz: 'Sunʼiy intellekt va tanqidiy fikrlash',
    prompt: 'Evaluate whether widespread use of AI assistants strengthens or weakens studentsʼ ability to think independently. Support your view with concrete examples.',
    followUps: [
      'How should exam systems evolve when instant answers are widely available?',
      'Where should we draw the ethical line between assistance and substitution?',
    ],
    targetVocab: ['cognitive', 'dependency', 'nuanced', 'scrutinize'],
  },
  {
    id: 'spk-7',
    level: 'B2',
    mode: 'daily',
    title: 'A Skill That Changed Your Perspective',
    titleUz: 'Dunyoqarashingizni oʻzgartirgan koʻnikma',
    prompt: 'Speak for 60–90 seconds about a practical skill you learned (such as cooking, coding, public speaking, or time management) and how it influenced your daily choices.',
    followUps: [
      'What was the hardest stage of learning that skill?',
      'What advice would you give to a beginner starting today?',
    ],
    targetVocab: ['perseverance', 'milestone', 'perspective', 'proficiency'],
  },
];

export interface ListeningQuestion {
  id: string;
  type: 'mcq' | 'gap';
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanationUz: string;
  explanationEn: string;
}

export interface ListeningMission {
  id: string;
  level: AcademyLevel;
  accent: 'en-GB' | 'en-US' | 'en-AU';
  accentLabel: string;
  genre: 'conversation' | 'interview' | 'lecture';
  title: string;
  titleUz: string;
  transcript: string;
  questions: ListeningQuestion[];
}

export const LISTENING_MISSIONS: ListeningMission[] = [
  {
    id: 'lis-1',
    level: 'A2',
    accent: 'en-GB',
    accentLabel: 'British English (en-GB)',
    genre: 'conversation',
    title: 'Booking a Study Room',
    titleUz: 'Kutubxonadan oʻquv xonasi band qilish',
    transcript:
      'Hello, I would like to reserve a quiet study room for Thursday afternoon. Certainly. Room B is available from two to four oʼclock, and Room C is free from three to five. We need room for four students and a whiteboard. Then Room B is the better choice because it has a large board and seats six people comfortably. Remember to bring your student card to collect the key at reception ten minutes early.',
    questions: [
      {
        id: 'lis-1-q1',
        type: 'mcq',
        prompt: 'Which day does the student want to reserve the room?',
        options: ['Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        correctAnswer: 'Thursday',
        explanationUz: 'Suhbatda "for Thursday afternoon" deb aniq aytilgan.',
        explanationEn: 'The caller specifically asks for Thursday afternoon.',
      },
      {
        id: 'lis-1-q2',
        type: 'mcq',
        prompt: 'Why does the receptionist recommend Room B?',
        options: ['It is cheaper', 'It has a whiteboard and seats six', 'It is open until midnight', 'It has four computers'],
        correctAnswer: 'It has a whiteboard and seats six',
        explanationUz: 'Xodim Room B da katta doska va olti oʻrin borligini aytadi.',
        explanationEn: 'Room B includes a large whiteboard and seating for six.',
      },
      {
        id: 'lis-1-q3',
        type: 'gap',
        prompt: 'Students must bring their student card ten minutes ___ to collect the key.',
        correctAnswer: 'early',
        explanationUz: 'Transkriptda: "ten minutes early".',
        explanationEn: 'The transcript states "collect the key at reception ten minutes early."',
      },
    ],
  },
  {
    id: 'lis-2',
    level: 'B1',
    accent: 'en-US',
    accentLabel: 'American English (en-US)',
    genre: 'interview',
    title: 'Interview: Building a Reading Habit',
    titleUz: 'Intervyu: Kitob oʻqish odatini shakllantirish',
    transcript:
      'Welcome back to the campus podcast. Today we are speaking with Layla, who read forty-two books last year while working part-time. What is your secret? Honestly, I stopped setting huge weekend goals. Instead, I read fifteen pages right after morning coffee and keep a paperback in my backpack. Whenever I wait for the bus, I read instead of scrolling. I also quit books I genuinely dislike after fifty pages so reading feels rewarding rather than like a chore.',
    questions: [
      {
        id: 'lis-2-q1',
        type: 'mcq',
        prompt: 'How many pages does Layla read each morning?',
        options: ['Five', 'Ten', 'Fifteen', 'Fifty'],
        correctAnswer: 'Fifteen',
        explanationUz: 'Layla har kuni ertalab "fifteen pages" oʻqishini aytadi.',
        explanationEn: 'She reads fifteen pages right after morning coffee.',
      },
      {
        id: 'lis-2-q2',
        type: 'mcq',
        prompt: 'What does she do if she dislikes a book after fifty pages?',
        options: ['Reads faster', 'Quits the book', 'Summarizes it', 'Gives a review online'],
        correctAnswer: 'Quits the book',
        explanationUz: 'U kitob yoqmasa 50 betdan keyin toʻxtatishini aytadi.',
        explanationEn: 'She stops reading books she genuinely dislikes after fifty pages.',
      },
      {
        id: 'lis-2-q3',
        type: 'gap',
        prompt: 'While waiting for the bus, she reads instead of ___.',
        correctAnswer: 'scrolling',
        explanationUz: 'Transkriptda: "instead of scrolling".',
        explanationEn: 'She replaces phone scrolling with reading during waits.',
      },
    ],
  },
  {
    id: 'lis-3',
    level: 'B2',
    accent: 'en-AU',
    accentLabel: 'Australian English (en-AU)',
    genre: 'lecture',
    title: 'Short Lecture: Green Corridors in Cities',
    titleUz: 'Qisqa maʼruza: Shaharlardagi yashil yoʻlaklar',
    transcript:
      'Urban planners are increasingly turning unused railway lines and narrow alleys into continuous green corridors. Unlike isolated city parks, these connected strips of trees and bike paths lower average street temperatures by up to three degrees during summer heatwaves. They also encourage active commuting, which cuts short car journeys significantly. The biggest obstacle is rarely public support; it is usually coordinating funding across separate municipal departments over several budget cycles.',
    questions: [
      {
        id: 'lis-3-q1',
        type: 'mcq',
        prompt: 'What is the main advantage of green corridors over isolated parks?',
        options: ['They require zero water', 'They connect paths and cool streets across districts', 'They replace public buses completely', 'They cost nothing to build'],
        correctAnswer: 'They connect paths and cool streets across districts',
        explanationUz: 'Uzluksiz yashil yoʻlaklar daraxtlar va veloyoʻllarni bogʻlab, haroratni pasaytiradi.',
        explanationEn: 'Connected green strips link bike paths and lower street temperatures.',
      },
      {
        id: 'lis-3-q2',
        type: 'mcq',
        prompt: 'What does the speaker say is the biggest obstacle?',
        options: ['Public opposition', 'Lack of trees', 'Coordinating funding across departments', 'Too many cyclists'],
        correctAnswer: 'Coordinating funding across departments',
        explanationUz: 'Asosiy toʻsiq — turli boʻlimlar oʻrtasida moliyalashtirishni muvofiqlashtirish.',
        explanationEn: 'Coordinating funding across separate municipal departments is the hardest challenge.',
      },
      {
        id: 'lis-3-q3',
        type: 'gap',
        prompt: 'Green corridors can lower average street temperatures by up to ___ degrees.',
        correctAnswer: 'three',
        explanationUz: 'Maʼruzada: "by up to three degrees".',
        explanationEn: 'The speaker cites a cooling effect of up to three degrees.',
      },
    ],
  },
  {
    id: 'lis-4',
    level: 'C1',
    accent: 'en-GB',
    accentLabel: 'British English (en-GB)',
    genre: 'lecture',
    title: 'Memory Consolidation & Sleep Architecture',
    titleUz: 'Xotirani mustahkamlash va uyqu tuzilmasi',
    transcript:
      'Many ambitious students treat sleep as a negotiable luxury, trimming two hours off the night before an assessment to review flashcards. Yet neuroscience consistently indicates that memory consolidation occurs predominantly during deep slow-wave sleep and rapid-eye-movement cycles. In effect, cutting sleep short may let you cram marginally more facts into short-term recall while sabotaging the very neural integration required for flexible problem solving under exam pressure.',
    questions: [
      {
        id: 'lis-4-q1',
        type: 'mcq',
        prompt: 'What is the lecturerʼs central warning about late-night cramming?',
        options: [
          'Flashcards never work for adults',
          'Sacrificing sleep undermines deep memory integration',
          'REM sleep erases newly learned vocabulary',
          'Exams should only be held in the afternoon',
        ],
        correctAnswer: 'Sacrificing sleep undermines deep memory integration',
        explanationUz: 'Uyquni qisqartirish uzoq muddatli xotira va muammoni hal qilish qobiliyatiga zarar yetkazadi.',
        explanationEn: 'Shortening sleep sabotages neural integration needed for problem solving.',
      },
      {
        id: 'lis-4-q2',
        type: 'gap',
        prompt: 'Many ambitious students mistakenly treat sleep as a negotiable ___.',
        correctAnswer: 'luxury',
        explanationUz: 'Transkriptda: "a negotiable luxury".',
        explanationEn: 'The lecture opens with "treat sleep as a negotiable luxury".',
      },
    ],
  },
];

export interface WritingTask {
  id: string;
  level: AcademyLevel;
  kind: 'essay' | 'letter' | 'report' | 'opinion';
  title: string;
  titleUz: string;
  prompt: string;
  minWords: number;
  maxWords: number;
  outlineTipsUz: string[];
  recommendedMin: number;
}

export const WRITING_TASKS: WritingTask[] = [
  {
    id: 'wri-1',
    level: 'A2',
    kind: 'letter',
    title: 'Informal Email: Weekend Plan',
    titleUz: 'Norasmiy xat: Dam olish kuni rejasi',
    prompt: 'Write a short email to your English-speaking friend inviting them to visit your hometown this weekend. Mention two places to visit and what food you can try.',
    minWords: 70,
    maxWords: 120,
    outlineTipsUz: ['Salomlashish va maqsad', 'Ikki qiziqarli joy', 'Milliy taom tavsiyasi', 'Xayrlashish iborasi'],
    recommendedMin: 15,
  },
  {
    id: 'wri-2',
    level: 'B1',
    kind: 'letter',
    title: 'Formal Email: Course Inquiry',
    titleUz: 'Rasmiy xat: Kurs haqida maʼlumot soʻrash',
    prompt: 'You saw an advertisement for an intensive summer English speaking course. Write a formal email asking about class schedule, group size, teacher qualifications, and registration deadline.',
    minWords: 110,
    maxWords: 170,
    outlineTipsUz: ['Dear Sir or Madam', 'Murojaat sababi', 'Aniq 3-4 savol', 'Yours faithfully'],
    recommendedMin: 20,
  },
  {
    id: 'wri-3',
    level: 'B2',
    kind: 'essay',
    title: 'Opinion Essay: Online vs Classroom Learning',
    titleUz: 'Insho: Onlayn va anʼanaviy taʼlim',
    prompt: 'Some students believe online learning is just as effective as face-to-face classes. To what extent do you agree or disagree? Give clear reasons and relevant examples.',
    minWords: 200,
    maxWords: 300,
    outlineTipsUz: ['Kirish: aniq pozitsiya (thesis)', '1-asosiy qism: asosiy dalil + misol', '2-asosiy qism: qarshi fikr + javob', 'Xulosa: fikrni umumlashtirish'],
    recommendedMin: 35,
  },
  {
    id: 'wri-4',
    level: 'B2',
    kind: 'report',
    title: 'Short Report: Youth Sports Club Survey',
    titleUz: 'Hisobot: Yoshlar sport klubi soʻrovnomasi',
    prompt: 'You conducted a survey among 60 students about the local sports club. Write a structured report summarizing main strengths, two common complaints, and practical recommendations.',
    minWords: 170,
    maxWords: 240,
    outlineTipsUz: ['Sarlavha va Introduction', 'Findings (boʻlim sarlavhalari bilan)', 'Recommendations (aniq takliflar)'],
    recommendedMin: 30,
  },
  {
    id: 'wri-5',
    level: 'C1',
    kind: 'opinion',
    title: 'Analytical Essay: Public Transport Investment',
    titleUz: 'Tahliliy insho: Jamoat transportiga investitsiya',
    prompt: 'Expanding public transport networks is often argued to be more effective than widening urban roads to relieve congestion. Discuss both perspectives and evaluate which priority best serves growing cities.',
    minWords: 260,
    maxWords: 380,
    outlineTipsUz: ['Kirish: muammo konteksti + nuance', 'Yoʻllarni kengaytirish dalillari va cheklovlari', 'Jamoat transporti uzoq muddatli afzalliklari', 'Asoslangan xulosa'],
    recommendedMin: 40,
  },
];

export interface ReadingQuestion {
  id: string;
  type: 'mcq' | 'tfng' | 'heading' | 'vocab';
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanationUz: string;
  explanationEn: string;
}

export interface ReadingPassage {
  id: string;
  level: AcademyLevel;
  genre: 'science' | 'culture' | 'productivity' | 'technology';
  title: string;
  titleUz: string;
  recommendedSec: number;
  paragraphs: {label: string; text: string}[];
  questions: ReadingQuestion[];
}

export const READING_PASSAGES: ReadingPassage[] = [
  {
    id: 'rdg-1',
    level: 'B1',
    genre: 'culture',
    title: 'Reviving Courtyard Architecture',
    titleUz: 'Hovli meʼmorchiligini qayta jonlantirish',
    recommendedSec: 420,
    paragraphs: [
      {
        label: 'A',
        text: 'For centuries, traditional homes across Central Asia were built around shaded central courtyards. Thick clay walls kept interiors cool during scorching summers, while fruit trees and small water basins added natural humidity and privacy for extended families.',
      },
      {
        label: 'B',
        text: 'During the late twentieth century, rapid urbanization pushed modern apartment blocks into the spotlight. Many older courtyard houses were demolished or divided, reducing shared outdoor space and increasing dependence on electric air conditioning.',
      },
      {
        label: 'C',
        text: 'Recently, young architects have begun blending old wisdom with modern comfort. By orienting windows away from harsh afternoon sun and preserving green inner yards, new residential designs cut summer energy use without sacrificing modern amenities.',
      },
    ],
    questions: [
      {
        id: 'rdg-1-q1',
        type: 'heading',
        prompt: 'Choose the best heading for Paragraph A:',
        options: [
          'Why air conditioning became mandatory',
          'Smart climate design in traditional homes',
          'The cost of renovating old apartments',
          'Tourism along historic streets',
        ],
        correctAnswer: 'Smart climate design in traditional homes',
        explanationUz: 'A xatboshida qalin devorlar, daraxtlar va hovlining sovutish vazifasi tasvirlangan.',
        explanationEn: 'Paragraph A explains how traditional courtyard features regulated heat and privacy.',
      },
      {
        id: 'rdg-1-q2',
        type: 'tfng',
        prompt: 'Traditional courtyard houses used electric cooling systems in summer.',
        options: ['True', 'False', 'Not Given'],
        correctAnswer: 'False',
        explanationUz: 'Matnda ular qalin loy devorlar, daraxtlar va suv havzalari orqali tabiiy salqinlik saqlagani aytilgan.',
        explanationEn: 'They stayed cool naturally using clay walls, trees, and water basins.',
      },
      {
        id: 'rdg-1-q3',
        type: 'tfng',
        prompt: 'Every major city in Uzbekistan has banned modern glass towers.',
        options: ['True', 'False', 'Not Given'],
        correctAnswer: 'Not Given',
        explanationUz: 'Matnda shisha binolarni taqiqlash haqida hech narsa deyilmagan.',
        explanationEn: 'The passage never mentions any ban on glass towers.',
      },
      {
        id: 'rdg-1-q4',
        type: 'vocab',
        prompt: 'In Paragraph C, the word "amenities" is closest in meaning to:',
        options: ['useful modern comforts', 'historic monuments', 'strict rules', 'traffic signs'],
        correctAnswer: 'useful modern comforts',
        explanationUz: '"Amenities" — qulayliklar, zamonaviy sharoitlar.',
        explanationEn: '"Amenities" means convenient facilities or features.',
      },
    ],
  },
  {
    id: 'rdg-2',
    level: 'B2',
    genre: 'productivity',
    title: 'The Quiet Cost of Multitasking',
    titleUz: 'Bir vaqtda koʻp ish qilishning yashirin narxi',
    recommendedSec: 480,
    paragraphs: [
      {
        label: 'A',
        text: 'Checking a notification takes only three seconds, yet laboratory studies show that returning to deep analytical work can require more than fifteen minutes. Cognitive scientists call this lingering drag "attention residue": a portion of working memory stays stuck on the previous task even after your eyes return to the page.',
      },
      {
        label: 'B',
        text: 'Interestingly, people who switch tasks frequently often feel busy and accomplished. Because answering short messages triggers quick bursts of novelty, the brain confuses rapid activity with meaningful progress. Over a week, however, major projects barely advance.',
      },
      {
        label: 'C',
        text: 'High performers counter this trap through deliberate batching. They silence alerts during ninety-minute focus blocks and respond to messages at scheduled windows. Paradoxically, slower responsiveness produces faster completion of difficult intellectual work.',
      },
    ],
    questions: [
      {
        id: 'rdg-2-q1',
        type: 'mcq',
        prompt: 'What does "attention residue" refer to?',
        options: [
          'Permanent damage to eyesight from screens',
          'Part of working memory remaining attached to an earlier task',
          'Forgetting passwords after a holiday',
          'Sleeping too little before an exam',
        ],
        correctAnswer: 'Part of working memory remaining attached to an earlier task',
        explanationUz: 'A xatboshida diqqatning bir qismi avvalgi topshiriqda qolib ketishi deb izohlangan.',
        explanationEn: 'Paragraph A defines attention residue as lingering memory stuck on the previous task.',
      },
      {
        id: 'rdg-2-q2',
        type: 'tfng',
        prompt: 'Frequent task switchers usually recognize that they are making slow progress.',
        options: ['True', 'False', 'Not Given'],
        correctAnswer: 'False',
        explanationUz: 'Aksincha, ular oʻzlarini band va unumli deb his qilishadi (confuses rapid activity with progress).',
        explanationEn: 'They often feel busy and accomplished, mistaking activity for progress.',
      },
      {
        id: 'rdg-2-q3',
        type: 'heading',
        prompt: 'Best heading for Paragraph C:',
        options: [
          'Eliminating all digital communication',
          'Structured focus blocks beat constant reactivity',
          'Why teams need longer meetings',
          'Choosing the right smartphone model',
        ],
        correctAnswer: 'Structured focus blocks beat constant reactivity',
        explanationUz: 'C xatboshi 90 daqiqalik diqqat bloklari va xabarlarga reja bilan javob berish haqida.',
        explanationEn: 'Paragraph C recommends deliberate batching and scheduled message windows.',
      },
      {
        id: 'rdg-2-q4',
        type: 'vocab',
        prompt: 'The word "counter" in Paragraph C means:',
        options: ['measure', 'oppose or offset', 'repeat', 'ignore'],
        correctAnswer: 'oppose or offset',
        explanationUz: 'Bu kontekstda "counter" — qarshi chora koʻrmoq, bartaraf etmoq.',
        explanationEn: '"Counter" here means act against or neutralize an unwanted effect.',
      },
    ],
  },
  {
    id: 'rdg-3',
    level: 'C1',
    genre: 'science',
    title: 'Spaced Retrieval vs Passive Re-reading',
    titleUz: 'Intervalli takrorlash va passiv qayta oʻqish',
    recommendedSec: 540,
    paragraphs: [
      {
        label: 'A',
        text: 'Highlighting paragraphs and re-reading lecture notes feel remarkably reassuring because familiarity masquerades as mastery. When text looks recognizable, learners mistakenly conclude that they can reconstruct the concept independently under exam pressure.',
      },
      {
        label: 'B',
        text: 'Controlled classroom trials reveal a sharper reality: active retrieval—closing the book and attempting to explain an idea from scratch—combined with expanding review intervals produces substantially stronger long-term retention, even when total study hours remain identical.',
      },
      {
        label: 'C',
        text: 'The catch is psychological. Retrieval feels effortful and occasionally discouraging whenever mistakes surface. Yet educational psychologists describe these moments as "desirable difficulties": the cognitive strain that forces memory pathways to reorganize and endure.',
      },
    ],
    questions: [
      {
        id: 'rdg-3-q1',
        type: 'mcq',
        prompt: 'Why does passive re-reading deceive learners?',
        options: [
          'It takes half as long as flashcards',
          'Recognition creates a false illusion of mastery',
          'It only works for mathematics',
          'Notes are always written inaccurately',
        ],
        correctAnswer: 'Recognition creates a false illusion of mastery',
        explanationUz: '"Familiarity masquerades as mastery" — tanishlik haqiqiy oʻzlashtirishdek tuyuladi.',
        explanationEn: 'Familiarity makes students assume they can recall the concept independently.',
      },
      {
        id: 'rdg-3-q2',
        type: 'tfng',
        prompt: 'Students using spaced retrieval needed twice as many study hours to outperform peers.',
        options: ['True', 'False', 'Not Given'],
        correctAnswer: 'False',
        explanationUz: 'B xatboshida "even when total study hours remain identical" deb yozilgan.',
        explanationEn: 'The study reports stronger retention with identical total study hours.',
      },
      {
        id: 'rdg-3-q3',
        type: 'vocab',
        prompt: 'In Paragraph C, "endure" is closest in meaning to:',
        options: ['last over time', 'disappear quickly', 'become simpler', 'require memorization'],
        correctAnswer: 'last over time',
        explanationUz: '"Endure" — uzoq vaqt saqlanib qolmoq.',
        explanationEn: '"Endure" means remain durable and last over time.',
      },
    ],
  },
];

export interface VocabPackItem {
  word: string;
  translation: string;
  definitionEn: string;
  synonyms: string;
  antonyms: string;
  collocations: string;
  wordFamily: string;
  example: string;
  level: AcademyLevel;
  topic: string;
}

export interface VocabPack {
  id: string;
  title: string;
  titleUz: string;
  level: AcademyLevel;
  topic: string;
  items: VocabPackItem[];
}

export const VOCAB_PACKS: VocabPack[] = [
  {
    id: 'vp-b1-edu',
    title: 'Education & Study Habits',
    titleUz: 'Taʼlim va oʻqish odatlari',
    level: 'B1',
    topic: 'Education',
    items: [
      {
        word: 'consistent',
        translation: 'izchil, barqaror',
        definitionEn: 'acting or happening in the same steady way over time',
        synonyms: 'steady, reliable, regular',
        antonyms: 'irregular, unpredictable',
        collocations: 'consistent effort, consistent progress',
        wordFamily: 'consistently (adv), consistency (n)',
        example: 'Consistent daily practice beats cramming before an exam.',
        level: 'B1',
        topic: 'Education',
      },
      {
        word: 'retain',
        translation: 'eslab qolmoq, saqlab qolmoq',
        definitionEn: 'to keep or continue to hold information in memory',
        synonyms: 'keep, preserve, hold',
        antonyms: 'forget, lose',
        collocations: 'retain vocabulary, retain knowledge',
        wordFamily: 'retention (n)',
        example: 'Reviewing words after three days helps you retain them longer.',
        level: 'B1',
        topic: 'Education',
      },
      {
        word: 'distraction',
        translation: 'chalgʻituvchi narsa',
        definitionEn: 'something that takes your attention away from what you are doing',
        synonyms: 'interruption, diversion',
        antonyms: 'focus, concentration',
        collocations: 'avoid distractions, constant distraction',
        wordFamily: 'distract (v), distracted (adj)',
        example: 'Turning off notifications removes a major distraction during study.',
        level: 'B1',
        topic: 'Education',
      },
      {
        word: 'comprehend',
        translation: 'chuqur tushunmoq',
        definitionEn: 'to understand something fully',
        synonyms: 'understand, grasp',
        antonyms: 'misunderstand, confuse',
        collocations: 'fully comprehend, comprehend an idea',
        wordFamily: 'comprehension (n), comprehensive (adj)',
        example: 'Read the paragraph twice to comprehend the authorʼs main claim.',
        level: 'B1',
        topic: 'Education',
      },
      {
        word: 'milestone',
        translation: 'muhim bosqich, marra',
        definitionEn: 'an important stage or achievement in a long process',
        synonyms: 'landmark, turning point',
        antonyms: 'setback',
        collocations: 'reach a milestone, key milestone',
        wordFamily: 'milestones (pl)',
        example: 'Completing ten writing drafts was a major milestone for her.',
        level: 'B1',
        topic: 'Education',
      },
    ],
  },
  {
    id: 'vp-b2-soc',
    title: 'Society, Cities & Environment',
    titleUz: 'Jamiyat, shaharlar va ekologiya',
    level: 'B2',
    topic: 'Environment',
    items: [
      {
        word: 'sustainable',
        translation: 'barqaror, ekologik xavfsiz',
        definitionEn: 'able to continue over time without harming the environment',
        synonyms: 'renewable, viable, eco-friendly',
        antonyms: 'unsustainable, wasteful',
        collocations: 'sustainable development, sustainable energy',
        wordFamily: 'sustain (v), sustainability (n)',
        example: 'Cities need sustainable transport systems to reduce air pollution.',
        level: 'B2',
        topic: 'Environment',
      },
      {
        word: 'congestion',
        translation: 'tirbandlik',
        definitionEn: 'the state of being overcrowded with traffic or people',
        synonyms: 'traffic jam, overcrowding',
        antonyms: 'smooth flow, clearance',
        collocations: 'ease congestion, severe traffic congestion',
        wordFamily: 'congested (adj)',
        example: 'Better metro lines helped reduce morning congestion downtown.',
        level: 'B2',
        topic: 'Environment',
      },
      {
        word: 'incentive',
        translation: 'ragʻbat, undovchi omil',
        definitionEn: 'something that encourages a person or group to act',
        synonyms: 'motivation, encouragement',
        antonyms: 'deterrent, discouragement',
        collocations: 'financial incentive, strong incentive',
        wordFamily: 'incentivize (v)',
        example: 'Lower fares give commuters a clear incentive to take the bus.',
        level: 'B2',
        topic: 'Environment',
      },
      {
        word: 'implement',
        translation: 'amalga oshirmoq, joriy etmoq',
        definitionEn: 'to put a plan, rule, or decision into practical action',
        synonyms: 'execute, apply, introduce',
        antonyms: 'abandon, neglect',
        collocations: 'implement a policy, implement changes',
        wordFamily: 'implementation (n)',
        example: 'The council plans to implement recycling bins across all parks.',
        level: 'B2',
        topic: 'Environment',
      },
      {
        word: 'drawback',
        translation: 'kamchilik, salbiy jihat',
        definitionEn: 'a disadvantage or problem connected with something',
        synonyms: 'disadvantage, downside',
        antonyms: 'advantage, benefit',
        collocations: 'major drawback, obvious drawback',
        wordFamily: 'drawbacks (pl)',
        example: 'One drawback of remote work is reduced face-to-face teamwork.',
        level: 'B2',
        topic: 'Environment',
      },
    ],
  },
  {
    id: 'vp-c1-arg',
    title: 'Academic Reasoning (C1)',
    titleUz: 'Akademik fikrlash va tahlil (C1)',
    level: 'C1',
    topic: 'Academic',
    items: [
      {
        word: 'nuanced',
        translation: 'nozik jihatlari inobatga olingan',
        definitionEn: 'showing subtle and careful distinctions rather than extremes',
        synonyms: 'subtle, balanced, refined',
        antonyms: 'simplistic, crude',
        collocations: 'nuanced view, nuanced argument',
        wordFamily: 'nuance (n)',
        example: 'Strong essays present a nuanced perspective rather than slogans.',
        level: 'C1',
        topic: 'Academic',
      },
      {
        word: 'scrutinize',
        translation: 'sinchiklab tekshirmoq',
        definitionEn: 'to examine something very carefully and critically',
        synonyms: 'inspect, examine, analyze',
        antonyms: 'glance over, overlook',
        collocations: 'scrutinize evidence, closely scrutinize',
        wordFamily: 'scrutiny (n)',
        example: 'Journalists should scrutinize statistics before publishing claims.',
        level: 'C1',
        topic: 'Academic',
      },
      {
        word: 'ambiguity',
        translation: 'noaniqlik, ikki maʼnolilik',
        definitionEn: 'the quality of being open to more than one interpretation',
        synonyms: 'uncertainty, vagueness',
        antonyms: 'clarity, precision',
        collocations: 'avoid ambiguity, legal ambiguity',
        wordFamily: 'ambiguous (adj)',
        example: 'Clear definitions reduce ambiguity in academic writing.',
        level: 'C1',
        topic: 'Academic',
      },
      {
        word: 'flawed',
        translation: 'xato, nuqsonli',
        definitionEn: 'containing weaknesses, errors, or imperfections',
        synonyms: 'defective, faulty',
        antonyms: 'sound, valid, spotless',
        collocations: 'flawed assumption, deeply flawed',
        wordFamily: 'flaw (n)',
        example: 'The conclusion rested on a flawed assumption about sample size.',
        level: 'C1',
        topic: 'Academic',
      },
      {
        word: 'coherent',
        translation: 'mantiqiy izchil, bogʻliq',
        definitionEn: 'logical, clear, and well connected as a whole',
        synonyms: 'logical, unified, clear',
        antonyms: 'incoherent, disjointed',
        collocations: 'coherent structure, coherent essay',
        wordFamily: 'coherence (n), coherently (adv)',
        example: 'Topic sentences make your argument coherent from start to finish.',
        level: 'C1',
        topic: 'Academic',
      },
    ],
  },
];

export interface ShadowingScript {
  id: string;
  level: AcademyLevel;
  accent: 'en-GB' | 'en-US' | 'en-AU';
  accentLabel: string;
  title: string;
  titleUz: string;
  focusTipUz: string;
  sentences: string[];
}

export const SHADOWING_SCRIPTS: ShadowingScript[] = [
  {
    id: 'shd-1',
    level: 'A2',
    accent: 'en-GB',
    accentLabel: 'British (en-GB)',
    title: 'Everyday Confidence',
    titleUz: 'Kundalik suhbatda ishonch',
    focusTipUz: 'Urgʻuli soʻzlarni (CLEAR, PRACTICE, EVERY day) biroz balandroq talaffuz qiling.',
    sentences: [
      'Good morning! Today I want to practice speaking clearly.',
      'Even ten minutes of reading aloud makes a real difference.',
      'When I listen carefully, I notice the rhythm of natural English.',
      'Step by step, my confidence grows every single day.',
    ],
  },
  {
    id: 'shd-2',
    level: 'B1',
    accent: 'en-US',
    accentLabel: 'American (en-US)',
    title: 'Talking About Goals',
    titleUz: 'Maqsadlar haqida ravon gapirish',
    focusTipUz: '"Iʼm working on" va "helps me stay" iboralarini toʻxtamasdan ulab ayting.',
    sentences: [
      'Right now, I am working on improving my fluency for the exam.',
      'Instead of memorizing random rules, I learn phrases in full sentences.',
      'Setting a small daily target helps me stay motivated even on busy days.',
      'If I make a mistake, I pause, breathe, and correct myself calmly.',
    ],
  },
  {
    id: 'shd-3',
    level: 'B2',
    accent: 'en-AU',
    accentLabel: 'Australian (en-AU)',
    title: 'Structuring an Opinion',
    titleUz: 'Fikrni tartibli asoslash',
    focusTipUz: 'Kirish soʻzlaridan keyin ("On the one hand,", "However,") qisqa pauza qiling.',
    sentences: [
      'On the one hand, digital tools make language resources available to everyone.',
      'However, access alone does not guarantee steady progress without discipline.',
      'From my perspective, consistent speaking practice matters far more than perfection.',
      'Ultimately, combining smart feedback with daily habits yields the strongest results.',
    ],
  },
  {
    id: 'shd-4',
    level: 'C1',
    accent: 'en-GB',
    accentLabel: 'British (en-GB)',
    title: 'Balanced Academic Delivery',
    titleUz: 'Akademik nutq va intonatsiya',
    focusTipUz: 'Intonatsiyani tushirish va koʻtarish orqali kontrastni aniq bildiring.',
    sentences: [
      'While public debate often polarizes complex issues, careful analysis looks for trade-offs.',
      'It is rarely sufficient to cite a single statistic without examining its broader context.',
      'By weighing competing priorities transparently, speakers earn lasting credibility.',
    ],
  },
];

export interface BadgeDef {
  id: string;
  titleUz: string;
  titleEn: string;
  descUz: string;
  descEn: string;
  color: string;
}

export const ACADEMY_BADGES: BadgeDef[] = [
  {
    id: 'first_step',
    titleUz: 'Birinchi qadam',
    titleEn: 'First Step',
    descUz: 'Ilk ingliz tili mashgʻulotini yakunlang.',
    descEn: 'Complete your first English Academy session.',
    color: 'emerald',
  },
  {
    id: 'placement_done',
    titleUz: 'Yoʻnalish aniq',
    titleEn: 'Level Mapped',
    descUz: 'Darajani aniqlash testini (Placement) topshiring.',
    descEn: 'Complete the CEFR placement assessment.',
    color: 'sky',
  },
  {
    id: 'streak_7',
    titleUz: '7 kunlik intizom',
    titleEn: '7-Day Streak',
    descUz: 'Ketma-ket 7 kun mashq qiling.',
    descEn: 'Practice 7 consecutive days.',
    color: 'amber',
  },
  {
    id: 'voice_builder',
    titleUz: 'Nutq ustasi',
    titleEn: 'Voice Builder',
    descUz: 'Kamida 3 ta Speaking yoki Shadowing yozuvini bajaring.',
    descEn: 'Complete 3 speaking or shadowing sessions.',
    color: 'indigo',
  },
  {
    id: 'writer_3',
    titleUz: 'Qalam kuchi',
    titleEn: 'Structured Writer',
    descUz: '3 ta yozma ish qoralamasi saqlang.',
    descEn: 'Save 3 writing drafts in Writing Studio.',
    color: 'violet',
  },
  {
    id: 'all_rounder',
    titleUz: '6 koʻnikma balansi',
    titleEn: 'Six-Skill Balance',
    descUz: 'Har bir 6 koʻnikmada kamida 1 ta mashgʻulot bajaring.',
    descEn: 'Practice all 6 core academy skills.',
    color: 'teal',
  },
  {
    id: 'xp_500',
    titleUz: '500 XP marrasi',
    titleEn: '500 XP Milestone',
    descUz: 'Akademiyada jami 500 XP toʻplang.',
    descEn: 'Earn 500 total XP in the academy.',
    color: 'rose',
  },
];

export const MULTILEVEL_EXAM_GUIDE = {
  disclaimerUz:
    'Muhim: AI baholari faqat oʻquv yoʻnalishi beruvchi taxminiy tahlildir. Rasmiy Multilevel / CEFR natijasini faqat vakolatli imtihon markazi beradi.',
  disclaimerEn:
    'Important: AI feedback is an educational estimate only, not an official exam score. Official Multilevel / CEFR certificates are issued exclusively by authorized testing centers.',
  sections: [
    {
      skill: 'Listening' as const,
      time: '~35 min',
      formatUz: 'Qisqa dialoglar, intervyular va maʼruzalar; koʻp tanlovli, moslashtirish va boʻshliq toʻldirish savollari.',
      formatEn: 'Conversations, interviews, and lectures; MCQ, matching, and gap-fill comprehension.',
    },
    {
      skill: 'Reading' as const,
      time: '~60 min',
      formatUz: 'Turli janrdagi matnlar; sarlavha moslashtirish, True/False/Not Given, koʻp tanlovli savollar.',
      formatEn: 'Varied text genres; matching headings, True/False/Not Given, and MCQ items.',
    },
    {
      skill: 'Writing' as const,
      time: '~60 min',
      formatUz: '1-vazifa: rasmiy yoki norasmiy xat/xabar. 2-vazifa: fikr bildirish yoki tahliliy insho.',
      formatEn: 'Task 1: formal or informal letter/email. Task 2: opinion or analytical essay.',
    },
    {
      skill: 'Speaking' as const,
      time: '~15 min',
      formatUz: 'Tanishuv savollari, rasm tasvirlash va taqqoslash, chuqur fikr bildirish va munozara.',
      formatEn: 'Personal questions, picture description/comparison, and extended opinion discussion.',
    },
  ],
  cefrScale: [
    {level: 'A1', labelUz: 'Boshlangʻich — kundalik oddiy iboralar'},
    {level: 'A2', labelUz: 'Asosiy — oddiy suhbat va qisqa xatlar'},
    {level: 'B1', labelUz: 'Oʻrta — mustaqil muloqot va asosiy grammatika'},
    {level: 'B2', labelUz: 'Yuqori oʻrta — ravon munozara va tuzilgan insho'},
    {level: 'C1', labelUz: 'Ilgʻor — akademik aniqlik va murakkab tahlil'},
  ],
};

export const SKILL_LABELS: Record<AcademySkill, {uz: string; en: string}> = {
  speaking: {uz: 'Speaking Arena', en: 'Speaking Arena'},
  listening: {uz: 'Listening Missions', en: 'Listening Missions'},
  writing: {uz: 'Writing Studio', en: 'Writing Studio'},
  reading: {uz: 'Reading Quest', en: 'Reading Quest'},
  vocabulary: {uz: 'Vocabulary Lab', en: 'Vocabulary Lab'},
  shadowing: {uz: 'Shadowing', en: 'Shadowing'},
};
