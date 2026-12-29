// ЄДИНЕ ДЖЕРЕЛО SEO-ДАНИХ СТОРІНОК.
// Звідси беруть назву, опис, canonical і структуровані дані:
//  1) сторінки в браузері (через usePageSEO);
//  2) збірка сайту (vite.config.ts): для кожної адреси вона створює окремий
//     HTML-файл із правильними тегами й коротким текстом сторінки, щоб Google,
//     ChatGPT, Perplexity, Claude та інші бачили зміст без запуску JavaScript;
//  3) llms.txt — короткий опис сайту для AI-помічників.
// Додаєш нову публічну сторінку — додай її сюди.
// Цей файл має працювати і в браузері, і в Node (під час збірки),
// тому тут не можна імпортувати React чи компоненти.

export const SITE_URL = 'https://myrhorodskyi.com';
export const SITE_NAME = 'Психолог Сергій Миргородський';

export interface PageSEO {
  /** Головний заголовок сторінки для статичної версії (для пошуковиків і AI). */
  h1: string;
  title: string;
  description: string;
  canonical: string;
  keywords?: string;
  ogType?: string;
  ogImage?: string;
  jsonLd?: Record<string, unknown>;
}

// Структуровані дані (schema.org Quiz) для психологічних тестів
export function createTestJsonLd(opts: {
  name: string;
  description: string;
  url: string;
  questionCount: number;
  duration?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Quiz",
    "name": opts.name,
    "description": opts.description,
    "url": opts.url,
    "educationalLevel": "beginner",
    "inLanguage": "uk",
    "numberOfQuestions": opts.questionCount,
    ...(opts.duration ? { "timeRequired": opts.duration } : {}),
    "isAccessibleForFree": true,
    "provider": {
      "@type": "Person",
      "name": "Сергій Миргородський",
      "jobTitle": "Психолог",
      "url": SITE_URL,
    },
    "about": {
      "@type": "Thing",
      "name": "Психологічне тестування",
    },
  };
}

export const seoPages: Record<string, PageSEO> = {
  '/': {
    h1: 'Психолог онлайн Сергій Миргородський',
    title: 'Психолог онлайн Сергій Миргородський | Консультація українською',
    description: 'Психолог онлайн. Працюю з тривогою, вигоранням, стосунками, кризами ідентичності. Інтегративний підхід: CBT, схема-терапія, IFS, юнгіанський аналіз. Консультації українською для клієнтів в Україні та за кордоном.',
    canonical: 'https://myrhorodskyi.com/',
    keywords: 'психолог онлайн, психолог українською, консультація психолога, тривога, вигорання, стосунки, схема-терапія, юнгіанський аналіз, IFS, психолог для українців, психолог за кордоном',
  },
  '/tests': {
    h1: 'Психологічні тести онлайн',
    title: 'Психологічні тести онлайн | Психолог Сергій Миргородський',
    description: 'Безкоштовні психологічні тести українською: Велика п’ятірка, тривога й депресія за шкалами Бека, стрес PSS-10, схеми Янга YSQ-S3, его-стани, IFS, темперамент Айзенка, 5 мов любові. Пройди тест і дізнайся більше про себе.',
    canonical: 'https://myrhorodskyi.com/tests',
    keywords: 'психологічні тести онлайн, велика п’ятірка тест, тест на тривогу, тест на депресію, тест на стрес, тест Янга, тест его-станів, IFS тест, психологічний тест українською',
  },
  '/tests/velyka-piatirka': {
    h1: 'Тест «Велика п’ятірка» (Big Five)',
    title: 'Тест «Велика п’ятірка» (Big Five) онлайн українською: 5 рис і 30 шкал',
    description: 'Повний тест особистості «Велика п’ятірка» (IPIP-NEO) онлайн безкоштовно українською: 120 або 300 тверджень, 5 рис і 30 граней, порівняння з людьми вашого віку й статі, докладний PDF-звіт.',
    canonical: 'https://myrhorodskyi.com/tests/velyka-piatirka',
    keywords: 'велика п’ятірка тест, big five тест українською, тест особистості онлайн, IPIP-NEO українською, п’ятифакторна модель особистості тест, екстраверсія нейротизм сумлінність доброзичливість відкритість, тест OCEAN, повний тест big five безкоштовно',
    jsonLd: createTestJsonLd({
      name: 'Тест «Велика п’ятірка» (IPIP-NEO)',
      description: 'Повний тест особистості за п’ятифакторною моделлю: 5 рис і 30 граней, 120 або 300 тверджень, порівняння з нормою за віком і статтю.',
      url: 'https://myrhorodskyi.com/tests/velyka-piatirka',
      questionCount: 300,
      duration: 'PT40M',
    }),
  },
  '/tests/opytuvalnyk-rannih-shem-ysq': {
    h1: 'Тест Янга YSQ-S3: опитувальник ранніх дезадаптивних схем',
    title: 'Тест Янга YSQ-S3 онлайн — опитувальник ранніх схем безкоштовно',
    description: 'Пройдіть тест YSQ-S3 (90 питань) онлайн безкоштовно українською. Визначте 18 ранніх дезадаптивних схем за методикою Джеффрі Янга. Діагностика глибинних переконань зі схема-терапії з миттєвим результатом.',
    canonical: 'https://myrhorodskyi.com/tests/opytuvalnyk-rannih-shem-ysq',
    keywords: 'YSQ-S3 тест онлайн, опитувальник Янга українською, ранні дезадаптивні схеми тест безкоштовно, схема-терапія тест онлайн, Young Schema Questionnaire українською, тест схем Янга, опитувальник ранніх схем, YSQ тест пройти, дезадаптивні схеми діагностика',
    ogImage: 'https://myrhorodskyi.com/og-image.jpg',
    jsonLd: createTestJsonLd({
      name: 'Тест YSQ-S3 — Опитувальник ранніх дезадаптивних схем Янга',
      description: 'Пройдіть тест YSQ-S3 (90 питань) онлайн безкоштовно українською. Визначте 18 ранніх дезадаптивних схем за методикою Джеффрі Янга зі схема-терапії.',
      url: 'https://myrhorodskyi.com/tests/opytuvalnyk-rannih-shem-ysq',
      questionCount: 90,
      duration: 'PT20M',
    }),
  },
  '/tests/rozshyrenyi-profil-ego-staniv': {
    h1: 'Розширений профіль Его-станів',
    title: 'Розширений профіль Его-станів — онлайн тест | myrhorodskyi.com',
    description: 'Пройдіть розширений тест Его-станів з 6 шкалами на основі транзакційного аналізу. 42 питання: Контролюючий Батько, Опікаючий Батько, Дорослий, Вільна Дитина, Слухняна Дитина, Бунтуюча Дитина.',
    canonical: 'https://myrhorodskyi.com/tests/rozshyrenyi-profil-ego-staniv',
    keywords: 'розширений тест его-станів, 6 его-станів тест, транзакційний аналіз тест онлайн, его-стани бунтуюча дитина, слухняна дитина тест',
    jsonLd: createTestJsonLd({
      name: 'Тест: Розширений Профіль Его-станів',
      description: 'Глибинний аналіз особистості на основі транзакційного аналізу з 6 функціональними его-станами.',
      url: 'https://myrhorodskyi.com/tests/rozshyrenyi-profil-ego-staniv',
      questionCount: 42,
      duration: 'PT10M',
    }),
  },
  '/tests/profil-ego-staniv': {
    h1: 'Тест Его-станів (егограма)',
    title: 'Тест Его-станів (егограма) онлайн | myrhorodskyi.com',
    description: 'Пройдіть тест функціональних Его-станів за методикою Джулі Хей онлайн безкоштовно. 40 питань для визначення профілю: Контролюючий Батько, Опікаючий Батько, Дорослий, Вільна Дитина, Адаптована Дитина.',
    canonical: 'https://myrhorodskyi.com/tests/profil-ego-staniv',
    keywords: 'тест его-станів онлайн, егограма тест, транзакційний аналіз тест, его стани Джулі Хей, тест его-станів безкоштовно українською',
    jsonLd: createTestJsonLd({
      name: 'Тест: Профіль Его-станів (Егограма)',
      description: 'Тест функціональних Его-станів за методикою Джулі Хей (транзакційний аналіз).',
      url: 'https://myrhorodskyi.com/tests/profil-ego-staniv',
      questionCount: 40,
      duration: 'PT7M',
    }),
  },
  '/tests/shkala-tryvohy-beka': {
    h1: 'Шкала тривоги Бека (BAI)',
    title: 'Шкала тривоги Бека — онлайн тест | myrhorodskyi.com',
    description: 'Пройдіть тест на тривожність за шкалою Бека (BAI) онлайн безкоштовно. 21 питання для оцінки рівня тривоги з миттєвим результатом та інтерпретацією.',
    canonical: 'https://myrhorodskyi.com/tests/shkala-tryvohy-beka',
    keywords: 'шкала тривоги Бека, BAI тест, тест тривожності онлайн, тест на тривогу безкоштовно, рівень тривоги, тест Бека тривога українською',
    jsonLd: createTestJsonLd({
      name: 'Шкала тривоги Бека (BAI)',
      description: 'Стандартизований тест на тривожність за шкалою Бека з 21 питання.',
      url: 'https://myrhorodskyi.com/tests/shkala-tryvohy-beka',
      questionCount: 21,
      duration: 'PT5M',
    }),
  },
  '/tests/shkala-depresii-beka': {
    h1: 'Шкала депресії Бека (BDI)',
    title: 'Шкала депресії Бека — онлайн тест | myrhorodskyi.com',
    description: 'Пройдіть тест на депресію за шкалою Бека (BDI) онлайн безкоштовно. 21 питання для оцінки ступеня депресивних симптомів з миттєвою інтерпретацією.',
    canonical: 'https://myrhorodskyi.com/tests/shkala-depresii-beka',
    keywords: 'шкала депресії Бека, BDI тест, тест на депресію онлайн, тест депресії безкоштовно, рівень депресії, тест Бека депресія українською',
    jsonLd: createTestJsonLd({
      name: 'Шкала депресії Бека (BDI)',
      description: 'Стандартизований тест на депресію за шкалою Бека з 21 питання.',
      url: 'https://myrhorodskyi.com/tests/shkala-depresii-beka',
      questionCount: 21,
      duration: 'PT10M',
    }),
  },
  '/tests/shkala-stresu-pss10': {
    h1: 'Шкала сприйнятого стресу (PSS-10)',
    title: 'Тест на стрес PSS-10 онлайн | myrhorodskyi.com',
    description: 'Пройдіть тест на стрес PSS-10 онлайн безкоштовно. 10 питань для визначення рівня вашого стресового навантаження за останній місяць з миттєвим результатом.',
    canonical: 'https://myrhorodskyi.com/tests/shkala-stresu-pss10',
    keywords: 'тест на стрес онлайн, шкала стресу PSS-10, рівень стресу тест безкоштовно, сприйнятий стрес, PSS-10 українською',
    jsonLd: createTestJsonLd({
      name: 'Шкала сприйнятого стресу (PSS-10)',
      description: 'Тест на стрес PSS-10 для визначення рівня стресового навантаження.',
      url: 'https://myrhorodskyi.com/tests/shkala-stresu-pss10',
      questionCount: 10,
      duration: 'PT3M',
    }),
  },
  '/tests/test-neiromediatoriv-brovermana': {
    h1: 'Тест нейромедіаторів Бровермана',
    title: 'Тест нейромедіаторів Бровермана — онлайн тест | myrhorodskyi.com',
    description: 'Пройдіть тест нейромедіаторів Бровермана онлайн безкоштовно. 140 питань для оцінки балансу дофаміну, ацетилхоліну, ГАМК та серотоніну з детальним результатом.',
    canonical: 'https://myrhorodskyi.com/tests/test-neiromediatoriv-brovermana',
    keywords: 'тест Бровермана, тест нейромедіаторів онлайн, дофамін серотонін ГАМК ацетилхолін тест, баланс нейромедіаторів безкоштовно, тест Бровермана українською',
    jsonLd: createTestJsonLd({
      name: 'Тест нейромедіаторів Бровермана',
      description: 'Комплексний тест для оцінки балансу нейромедіаторів за методикою Бровермана.',
      url: 'https://myrhorodskyi.com/tests/test-neiromediatoriv-brovermana',
      questionCount: 140,
      duration: 'PT20M',
    }),
  },
  '/tests/temna-triada': {
    h1: 'Коротка Темна Тріада (SD3)',
    title: 'Тест темна тріада особистості онлайн | myrhorodskyi.com',
    description: 'Пройдіть тест Коротка Темна Тріада (SD3) онлайн безкоштовно. 27 питань для оцінки Макіавеллізму, Нарцисизму та Психопатії з детальною інтерпретацією.',
    canonical: 'https://myrhorodskyi.com/tests/temna-triada',
    keywords: 'темна тріада тест, тест на нарцисизм онлайн, макіавеллізм тест, психопатія тест, SD3 тест українською, темна тріада безкоштовно',
    jsonLd: createTestJsonLd({
      name: 'Коротка Темна Тріада (SD3)',
      description: 'Тест для оцінки трьох рис особистості: Макіавеллізму, Нарцисизму та Психопатії.',
      url: 'https://myrhorodskyi.com/tests/temna-triada',
      questionCount: 27,
      duration: 'PT5M',
    }),
  },
  '/tests/temperament-aizenka': {
    h1: 'Тест темпераменту Айзенка (EPI)',
    title: 'Тест темпераменту Айзенка онлайн | myrhorodskyi.com',
    description: 'Визначте свій тип темпераменту за методикою Ганса Айзенка онлайн безкоштовно. 57 питань для оцінки екстраверсії та нейротизму. Сангвінік, холерик, флегматик чи меланхолік?',
    canonical: 'https://myrhorodskyi.com/tests/temperament-aizenka',
    keywords: 'тест Айзенка онлайн, тест на темперамент безкоштовно, сангвінік холерик флегматик меланхолік, EPI тест українською, тип темпераменту тест',
    jsonLd: createTestJsonLd({
      name: 'Тест на темперамент Айзенка (EPI)',
      description: 'Визначте свій тип темпераменту за методикою Ганса Айзенка.',
      url: 'https://myrhorodskyi.com/tests/temperament-aizenka',
      questionCount: 57,
      duration: 'PT15M',
    }),
  },
  '/tests/finansova-osobystist': {
    h1: 'Глибокий аналіз фінансової особистості',
    title: 'Глибокий аналіз фінансової особистості — онлайн тест | myrhorodskyi.com',
    description: 'Безкоштовний психодіагностичний тест: 140 питань, 14 блоків. Фінансовий психологічний портрет, карта внутрішніх блокувань, діагностика фінансової стелі.',
    canonical: 'https://myrhorodskyi.com/tests/finansova-osobystist',
    keywords: 'фінансова психологія, тест фінансова особистість, фінансові переконання, грошові блоки',
    jsonLd: createTestJsonLd({
      name: 'Глибокий аналіз фінансової особистості',
      description: 'Психодіагностичний тест: 140 питань, 14 блоків. Фінансовий психологічний портрет і карта внутрішніх блокувань.',
      url: 'https://myrhorodskyi.com/tests/finansova-osobystist',
      questionCount: 140,
    }),
  },
  '/tests/5-mov-lyubovi': {
    h1: 'Тест «5 мов любові»',
    title: 'Тест 5 мов любові онлайн | myrhorodskyi.com',
    description: 'Дізнайтеся свою мову любові за методикою Ґері Чепмена. 30 питань онлайн безкоштовно: слова заохочення, якісний час, подарунки, акти служіння, фізичний дотик.',
    canonical: 'https://myrhorodskyi.com/tests/5-mov-lyubovi',
    keywords: '5 мов любові тест, тест мови любові онлайн, Ґері Чепмен тест українською, яка моя мова любові, тест мови любові безкоштовно',
    jsonLd: createTestJsonLd({
      name: 'Тест: 5 Мов Любові',
      description: 'Визначте свою мову любові за методикою Ґері Чепмена.',
      url: 'https://myrhorodskyi.com/tests/5-mov-lyubovi',
      questionCount: 30,
      duration: 'PT7M',
    }),
  },
  '/tests/klinichna-shkala-ifs': {
    h1: 'Клінічна шкала IFS',
    title: 'Клінічна шкала IFS — онлайн тест | myrhorodskyi.com',
    description: 'Глибинна клінічна діагностика внутрішньої системи за моделлю IFS. 57 тверджень, 10 субшкал: Самість, Критик, Доглядач, Тривожний, Вигнанці та інші. Безкоштовно українською.',
    canonical: 'https://myrhorodskyi.com/tests/klinichna-shkala-ifs',
    keywords: 'IFS шкала, внутрішні сімейні системи, клінічний тест IFS, частини особистості, Self-Leadership, психологічний тест українською',
    jsonLd: createTestJsonLd({
      name: 'Клінічна шкала IFS',
      description: 'Клінічна діагностика внутрішньої системи за моделлю IFS: 57 тверджень, 10 субшкал.',
      url: 'https://myrhorodskyi.com/tests/klinichna-shkala-ifs',
      questionCount: 57,
    }),
  },
  '/tests/profil-zahysnykiv-ifs': {
    h1: 'Профіль захисників психіки (IFS)',
    title: 'Профіль захисників психіки (IFS) — онлайн тест | myrhorodskyi.com',
    description: 'Безкоштовний тест на визначення провідних захисників психіки за моделлю IFS: Перфекціоніст, Доглядач, Критик, Уникаючий, Агресор. 25 питань, миттєві результати.',
    canonical: 'https://myrhorodskyi.com/tests/profil-zahysnykiv-ifs',
    keywords: 'IFS тест захисники, менеджери пожежники IFS, внутрішні частини психіки, психологічний тест українською',
    jsonLd: createTestJsonLd({
      name: 'Профіль захисників психіки (IFS)',
      description: 'Тест на визначення провідних захисників психіки за моделлю IFS: Перфекціоніст, Доглядач, Критик, Уникаючий, Агресор.',
      url: 'https://myrhorodskyi.com/tests/profil-zahysnykiv-ifs',
      questionCount: 25,
    }),
  },
  '/tests/diagnostyka-samosti-ifs': {
    h1: 'Діагностика Самості (Self) за IFS',
    title: 'Діагностика Самості (Self) за IFS — онлайн тест | myrhorodskyi.com',
    description: 'Безкоштовний тест на рівень доступу до Самості (Self-Leadership) за моделлю IFS. 24 питання, 8 якостей, миттєві результати з радарною діаграмою.',
    canonical: 'https://myrhorodskyi.com/tests/diagnostyka-samosti-ifs',
    keywords: 'IFS тест, Самість, Self-Leadership, внутрішні сімейні системи, психологічний тест українською',
    jsonLd: createTestJsonLd({
      name: 'Діагностика Самості (Self) за IFS',
      description: 'Тест на рівень доступу до Самості (Self-Leadership) за моделлю IFS: 24 питання, 8 якостей.',
      url: 'https://myrhorodskyi.com/tests/diagnostyka-samosti-ifs',
      questionCount: 24,
    }),
  },
  '/tests/ekzystentsiinyi-profil': {
    h1: 'Екзистенційний профіль',
    title: 'Екзистенційний профіль — тест на сенс життя онлайн (Франкл, Ленгле)',
    description: 'Пройди тест «Екзистенційний профіль» українською: 38 тверджень + 16 сфер життя. Виміряй сенс, свободу, відповідальність, цінності та життєву наснагу за мотивами Франкла та Ленгле.',
    canonical: 'https://myrhorodskyi.com/tests/ekzystentsiinyi-profil',
    keywords: 'екзистенційний тест, тест на сенс життя, тест Франкла, тест Ленгле, екзистенційний аналіз, психологічний тест українською, сенс життя, самотрансценденція, життєва наснага',
    ogType: 'article',
    jsonLd: createTestJsonLd({
      name: 'Екзистенційний профіль',
      description: 'Психологічний тест на сенс, свободу, відповідальність, цінності та життєву наснагу — 38 тверджень і 16 сфер життя за мотивами Франкла та Ленгле.',
      url: 'https://myrhorodskyi.com/tests/ekzystentsiinyi-profil',
      questionCount: 54,
      duration: 'PT10M',
    }),
  },
  '/resources': {
    h1: 'Психологічні матеріали',
    title: 'Психологічні матеріали та статті | Психолог Сергій Миргородський',
    description: 'Корисні статті та матеріали з психології: тривога, стосунки, самооцінка, вигорання, сепарація. Практичні інструменти для самостійної роботи.',
    canonical: 'https://myrhorodskyi.com/resources',
    keywords: 'статті з психології, психологічні матеріали, самодопомога, тривога, вигорання, стосунки, самооцінка',
  },
  '/courses': {
    h1: 'Курси та програми',
    title: 'Курси та програми — Психолог Сергій Миргородський',
    description: 'Навчальні курси з психології: управління стресом, емоційний інтелект, здорові відносини. Психолог Сергій Миргородський.',
    canonical: 'https://myrhorodskyi.com/courses',
    keywords: 'курси психології, управління стресом, емоційний інтелект, психолог курси онлайн',
  },
  '/privacy': {
    h1: 'Політика конфіденційності',
    title: 'Політика конфіденційності | Психолог Сергій Миргородський',
    description: 'Політика конфіденційності сайту myrhorodskyi.com. Захист персональних даних та конфіденційність терапевтичних сесій.',
    canonical: 'https://myrhorodskyi.com/privacy',
  },
  '/terms': {
    h1: 'Умови використання',
    title: 'Умови використання | Психолог Сергій Миргородський',
    description: 'Умови використання сайту myrhorodskyi.com та послуг психологічного консультування. Оплата, скасування, правила сесій.',
    canonical: 'https://myrhorodskyi.com/terms',
  },
};

/** SEO-дані сторінки за шляхом, напр. seoFor('/tests'). */
export function seoFor(path: string): PageSEO {
  const page = seoPages[path];
  if (!page) throw new Error(`Немає SEO-даних для ${path} у src/config/seoPages.ts`);
  return page;
}

/** Чи це сторінка тесту (для хлібних крихт і списку в llms.txt). */
export const isTestPath = (path: string) => path.startsWith('/tests/');
