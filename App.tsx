import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  GameMode,
  CreatorConfig,
  AdaptationConfig,
  GameContextState,
  TurnResponse,
  Choice,
  InventoryItem,
  ChapterTwist,
  BookmarkedTwist,
  Project,
  LocationNode,
  AuTrope,
  NarrativePov,
  CompiledStoryResult,
} from './types';
import * as GeminiService from './services/geminiService';
import StatsPanel, { StatsLabels } from './components/StatsPanel';
import TypewriterText from './components/TypewriterText';
import MapModal from './components/MapModal';
import adaptationCover from './src/assets/images/adaptation_studio_cover_1796390921997.jpg';
import sandboxCover from './src/assets/images/sandbox_world_cover_1796390922338.jpg';
import heroBanner from './src/assets/images/chronicle_hero_banner_1796390922551.jpg';
import {
  Scroll,
  BookOpen,
  Loader2,
  Play,
  ArrowRight,
  Save,
  Globe,
  Image as ImageIcon,
  History,
  X,
  Trash2,
  Printer,
  Volume2,
  Archive,
  RefreshCw,
  Download,
  Maximize2,
  Bookmark,
  FileText,
  Search,
  AlertCircle,
  BookMarked,
  Send,
  ChevronLeft,
  Check,
  GitBranch,
  Feather,
  Copy,
} from 'lucide-react';

const INITIAL_STATE: GameContextState = {
  stats: {
    chaos: 0,
    fate: 0,
    progress: 0,
    health: 100,
    money: 0,
    currencyName: 'Coins',
    reputation: 0,
  },
  world: {
    inventory: [],
    flags: {},
    currentLocation: 'Prologue',
    locationHierarchy: [],
    chapter: 1,
  },
  history: [],
  chronicle: [],
  worldBible: '',
  characterLog: 'Protagonist starts in baseline attire and condition.',
  narratorTone: 0,
  choices: [],
  auTrope: 'canon_divergence',
  narrativePov: 'third_literary',
};

type PresetCategory = 'all' | 'classics' | 'fandoms' | 'tropes';

interface StoryTemplate {
  id: string;
  category: Exclude<PresetCategory, 'all'>;
  targetMode: GameMode.ADAPTATION | GameMode.CREATOR;
  auTrope: AuTrope;
  title: { en: string; ru: string };
  meta: { en: string; ru: string };
  whatIf: { en: string; ru: string };
  creatorPrefill?: {
    genre: { en: string; ru: string };
    setting: { en: string; ru: string };
    protagonist: { en: string; ru: string };
  };
}

const TEMPLATES: StoryTemplate[] = [
  {
    id: 'crime-punishment',
    category: 'classics',
    targetMode: GameMode.ADAPTATION,
    auTrope: 'canon_divergence',
    title: { en: 'Crime and Punishment', ru: 'Преступление и наказание' },
    meta: { en: 'F. Dostoevsky · Canon Divergence', ru: 'Ф. М. Достоевский · Развилка канона' },
    whatIf: {
      en: 'What if Raskolnikov confessed to Porfiry Petrovich during their very first interrogation?',
      ru: 'Что если Раскольников признается Порфирию Петровичу при первой же встрече?',
    },
  },
  {
    id: 'master-margarita',
    category: 'classics',
    targetMode: GameMode.ADAPTATION,
    auTrope: 'fix_it',
    title: { en: 'The Master and Margarita', ru: 'Мастер и Маргарита' },
    meta: { en: 'M. Bulgakov · Fix-It AU', ru: 'М. А. Булгаков · Спасение канона' },
    whatIf: {
      en: 'What if Berlioz believed Woland at Patriarch’s Ponds and stepped away from the tram tracks in time?',
      ru: 'Что если Берлиоз поверит Воланду на Патриарших прудах и вовремя отойдет от рельсов?',
    },
  },
  {
    id: 'eugene-onegin',
    category: 'classics',
    targetMode: GameMode.ADAPTATION,
    auTrope: 'role_swap',
    title: { en: 'Eugene Onegin', ru: 'Евгений Онегин' },
    meta: { en: 'A. Pushkin · Missing Scene / Role Shift', ru: 'А. С. Пушкин · Смена ролей' },
    whatIf: {
      en: 'What if Tatyana never sent a confession of love, and instead challenged Onegin’s cynicism in an icy letter?',
      ru: 'Что если Татьяна напишет Онегину не любовное признание, а дерзкое письмо-разоблачение?',
    },
  },
  {
    id: 'harry-potter',
    category: 'fandoms',
    targetMode: GameMode.ADAPTATION,
    auTrope: 'canon_divergence',
    title: { en: 'Hogwarts: First Year', ru: 'Хогвартс: Первый курс' },
    meta: { en: 'Wizarding AU · Slytherin Branch', ru: 'Магический AU · Ветка Слизерина' },
    whatIf: {
      en: 'What if the Sorting Hat placed Harry in Slytherin and Draco Malfoy became his reluctant ally?',
      ru: 'Что если Распределяющая шляпа отправит Гарри в Слизерин, а Драко Малфой станет его союзником?',
    },
  },
  {
    id: 'lotr-boromir',
    category: 'fandoms',
    targetMode: GameMode.ADAPTATION,
    auTrope: 'canon_divergence',
    title: { en: 'The Fellowship of the Ring', ru: 'Властелин колец: Братство' },
    meta: { en: 'J. R. R. Tolkien · Amon Hen Fork', ru: 'Дж. Р. Р. Толкин · Развилка у Амон Хена' },
    whatIf: {
      en: 'What if Boromir resisted the Ring at Amon Hen—or took it back to Gondor to confront Denethor?',
      ru: 'Что если Боромир совладает с собой у Амон Хена — или доставит Кольцо в Гондор к Денетору?',
    },
  },
  {
    id: 'sherlock-adler',
    category: 'fandoms',
    targetMode: GameMode.ADAPTATION,
    auTrope: 'role_swap',
    title: { en: 'Baker Street Chronicles', ru: 'Хроники Бейкер-стрит' },
    meta: { en: 'A. C. Doyle · Rivals Alliance', ru: 'А. К. Дойл · Союз антагонистов' },
    whatIf: {
      en: 'What if Irene Adler teamed up with Professor Moriarty—and forced Holmes to bargain for Watson’s safety?',
      ru: 'Что если Ирэн Адлер объединится с Мориарти, вынудив Холмса пойти на сделку?',
    },
  },
  {
    id: 'trope-fix-it',
    category: 'tropes',
    targetMode: GameMode.CREATOR,
    auTrope: 'fix_it',
    title: { en: 'Time-Loop Fix-It', ru: 'Петля времени: Спасти финал' },
    meta: { en: 'Original AU Template · Fix-It', ru: 'Шаблон фанфика · Исправление финала' },
    whatIf: {
      en: 'What if the sole survivor of a tragic finale woke up on the morning everything began—with full memory?',
      ru: 'Что если единственный выживший после трагического финала проснется в начале истории, помня все?',
    },
    creatorPrefill: {
      genre: { en: 'Dramatic Time-Loop Fix-It', ru: 'Драматический Fix-It с петлей времени' },
      setting: {
        en: 'A fragile peace on the eve of a catastrophic betrayal. Only the protagonist remembers the grim future.',
        ru: 'Хрупкое перемирие накануне катастрофического предательства. Только герой помнит грядущую трагедию.',
      },
      protagonist: {
        en: 'A battle-weary strategist trapped in their younger body with 72 hours to change fate.',
        ru: 'Уставший от потерь стратег в своем молодом теле, у которого есть 72 часа, чтобы переписать судьбу.',
      },
    },
  },
  {
    id: 'trope-enemies',
    category: 'tropes',
    targetMode: GameMode.CREATOR,
    auTrope: 'crossover',
    title: { en: 'Enemies in One Boat', ru: 'Заклятые враги в одной упряжке' },
    meta: { en: 'Original AU Template · Forced Alliance', ru: 'Шаблон фанфика · Вынужденный союз' },
    whatIf: {
      en: 'What if bitter rivals woke up handcuffed together in enemy territory with a shared bounty on their heads?',
      ru: 'Что если два непримиримых соперника проснутся скованными на вражеской территории с общей наградой за головы?',
    },
    creatorPrefill: {
      genre: { en: 'Slow-Burn Rivalry Adventure', ru: 'Приключенческий AU о вынужденном союзе' },
      setting: {
        en: 'A rain-slicked border city ruled by corrupt syndicates where neither rival can survive alone.',
        ru: 'Дождливый пограничный город под властью синдикатов, где ни один из врагов не выживет в одиночку.',
      },
      protagonist: {
        en: 'An exiled duelist forced to rely on the wit of their greatest adversary.',
        ru: 'Изгнанный дуэлянт, вынужденный доверить спину своему главному сопернику.',
      },
    },
  },
  {
    id: 'trope-modern-au',
    category: 'tropes',
    targetMode: GameMode.CREATOR,
    auTrope: 'modern_au',
    title: { en: 'Modern AU: Mythic Coffeehouse', ru: 'Modern AU: Мифы в мегаполисе' },
    meta: { en: 'Original AU Template · Urban Slice-of-Life', ru: 'Шаблон фанфика · Современный город' },
    whatIf: {
      en: 'What if ancient tragic heroes ran a 24-hour bookshop and late-night café in modern St. Petersburg?',
      ru: 'Что если герои древних трагедий держали бы круглосуточную книжную кофейню в современном мегаполисе?',
    },
    creatorPrefill: {
      genre: { en: 'Urban Fantasy Modern AU', ru: 'Городское фэнтези Modern AU' },
      setting: {
        en: 'A neon-lit autumn metropolis where old-world grudges play out over espresso and midnight deliveries.',
        ru: 'Осенний мегаполис, где древние обиды и тайны решаются за стойкой ночной кофейни.',
      },
      protagonist: {
        en: 'A sharp-tongued night barista hiding an immortal past.',
        ru: 'Остроумный ночной бариста, скрывающий бессмертное прошлое.',
      },
    },
  },
];

const TROPE_LABELS: Record<'en' | 'ru', Record<AuTrope, string>> = {
  en: {
    canon_divergence: 'Canon Divergence',
    fix_it: 'Fix-It',
    role_swap: 'Role Swap',
    missing_scene: 'Missing Scene',
    modern_au: 'Modern AU',
    crossover: 'Crossover',
  },
  ru: {
    canon_divergence: 'Развилка канона',
    fix_it: 'Fix-It (Спасение)',
    role_swap: 'Смена ролей',
    missing_scene: 'Вырезанная сцена',
    modern_au: 'Modern AU',
    crossover: 'Кроссовер',
  },
};

const POV_LABELS: Record<'en' | 'ru', Record<NarrativePov, string>> = {
  en: {
    third_literary: '3rd Person Prose',
    first_person: '1st Person Voice',
    screenplay: 'Dialogue / Script',
  },
  ru: {
    third_literary: 'От 3-го лица',
    first_person: 'От 1-го лица',
    screenplay: 'Сценарий и диалоги',
  },
};

interface TranslationBundle {
  title: string;
  heroKicker: string;
  heroHeadline: string;
  subtitle: string;
  navModes: string;
  navPresets: string;
  navLibrary: string;
  navBookmarks: string;
  projects: string;
  latest: string;
  resume: string;
  deleteLabel: string;
  reset: string;
  tone: string;
  tones: string[];
  export: string;
  initialize: string;
  forgeNarrative: string;
  adaptationStudio: string;
  worldBuilder: string;
  genre: string;
  genrePlaceholder: string;
  setting: string;
  protagonist: string;
  protagonistPlaceholder: string;
  toneLabel: string;
  tonePlaceholder: string;
  tropeLabel: string;
  povLabel: string;
  sourceMaterial: string;
  sourcePlaceholder: string;
  deviationLabel: string;
  deviationPlaceholder: string;
  cancel: string;
  adaptationTitle: string;
  adaptationSub: string;
  adaptationCta: string;
  sandboxTitle: string;
  sandboxSub: string;
  sandboxCta: string;
  shelfTitle: string;
  shelfSubtitle: string;
  filterAll: string;
  filterClassics: string;
  filterFandoms: string;
  filterTropes: string;
  whatIf: string;
  chronicleTitle: string;
  showChronicle: string;
  worldBibleBtn: string;
  worldBibleTitle: string;
  characterStateTitle: string;
  genVisual: string;
  generatingVisual: string;
  visualsOn: string;
  visualsOff: string;
  thinking: string;
  preparingWorld: string;
  analyzeChapters: string;
  chapterAnalysisTitle: string;
  selectTwist: string;
  dramaticWeight: string;
  chaosCoefficient: string;
  forecast: string;
  impact: string;
  saveBookmark: string;
  bookmarked: string;
  bookmarksTitle: string;
  launchProject: string;
  exportMD: string;
  saveBtn: string;
  savedToast: string;
  customActionPlaceholder: string;
  sendAction: string;
  skipTyping: string;
  chapterLabel: string;
  download: string;
  close: string;
  retry: string;
  validationCreator: string;
  validationAdaptation: string;
  forkNowBtn: string;
  forkFromHere: string;
  forkModalTitle: string;
  forkModalSubtitle: string;
  forkPromptPlaceholder: string;
  forkLaunch: string;
  compileStoryBtn: string;
  compilingStory: string;
  compiledModalTitle: string;
  copyStory: string;
  copiedToast: string;
  downloadStoryMd: string;
  branchTag: string;
  mapLabels: {
    title: string;
    empty: string;
    currentTag: string;
    close: string;
  };
  stats: StatsLabels;
}

const TRANSLATIONS: Record<'en' | 'ru', TranslationBundle> = {
  en: {
    title: 'What If? Studio',
    heroKicker: 'Alternate Plotlines & Fanfiction Studio',
    heroHeadline: 'One “What if?” turns every canon into an untold story.',
    subtitle:
      'Explore chapter-by-chapter canon divergences, write AU fanfiction with persistent character voices, fork timelines at any turning point, and compile polished prose chapters.',
    navModes: 'Studio',
    navPresets: 'Templates',
    navLibrary: 'Timelines',
    navBookmarks: 'Sparks',
    projects: 'Saved Timelines & Fanfics',
    latest: 'Continue Recent Branch',
    resume: 'Resume',
    deleteLabel: 'Delete',
    reset: 'Exit',
    tone: 'Prose Tone',
    tones: ['Playful', 'Warm', 'Balanced', 'Dramatic', 'Dark'],
    export: 'Print / PDF',
    initialize: 'Start AU Story',
    forgeNarrative: 'Launch Divergence',
    adaptationStudio: 'Canon & Fanfic Studio',
    worldBuilder: 'Original AU Builder',
    genre: 'Genre / Fandom Style',
    genrePlaceholder: 'e.g., Slow-Burn Fantasy AU, Gothic Mystery',
    setting: 'World Rules & "What If?" Premise',
    protagonist: 'Protagonist & Pairing / Cast',
    protagonistPlaceholder: 'Main character(s), key relationship dynamic, starting goal',
    toneLabel: 'Stylistic Mood (optional)',
    tonePlaceholder: 'e.g., Psychological tension with sharp banter',
    tropeLabel: 'AU Format / Trope',
    povLabel: 'Narrative POV',
    sourceMaterial: 'Canon / Fandom / Book',
    sourcePlaceholder: 'e.g., Crime and Punishment, Harry Potter, Dune, Hamlet',
    deviationLabel: 'The "What if...?" Divergence Point',
    deviationPlaceholder: 'e.g., What if Raskolnikov confessed immediately?',
    cancel: 'Back',
    adaptationTitle: 'Canon & Fanfic Studio',
    adaptationSub:
      'Pick any book, film, or fandom, analyze pivotal chapters for divergence sparks, and play through your own “What if?” branch.',
    adaptationCta: 'Rewrite a Canon',
    sandboxTitle: 'Original AU Builder',
    sandboxSub:
      'Craft an original universe or trope-driven AU from scratch with custom POV, cast dynamics, and timeline branching.',
    sandboxCta: 'Build Original AU',
    shelfTitle: '“What If?” Template Shelf',
    shelfSubtitle: 'Classic canons, fandoms, and fanfic AU archetypes ready to branch.',
    filterAll: 'All Templates',
    filterClassics: 'Classics',
    filterFandoms: 'Fandoms',
    filterTropes: 'Fanfic Tropes',
    whatIf: 'What if',
    chronicleTitle: 'Timeline Chronicle',
    showChronicle: 'Chronicle',
    worldBibleBtn: 'Canon & Cast',
    worldBibleTitle: 'World Bible & Canon Notes',
    characterStateTitle: 'Character Consistency Log',
    genVisual: 'Illustrate Scene',
    generatingVisual: 'Painting...',
    visualsOn: 'Auto-Visuals: On',
    visualsOff: 'Auto-Visuals: Off',
    thinking: 'Spinning the alternate branch...',
    preparingWorld: 'Drafting canon anchor & characters...',
    analyzeChapters: 'Find Divergence Points',
    chapterAnalysisTitle: 'Chapter-by-Chapter Divergence Map',
    selectTwist: 'Use This Premise',
    dramaticWeight: 'Dramatic Weight',
    chaosCoefficient: 'Canon Divergence',
    forecast: 'Plot Forecast',
    impact: 'Ending Impact',
    saveBookmark: 'Save Spark',
    bookmarked: 'Saved',
    bookmarksTitle: 'Saved “What If?” Sparks',
    launchProject: 'Open Template',
    exportMD: 'Export Markdown',
    saveBtn: 'Save',
    savedToast: 'Saved',
    customActionPlaceholder: 'Direct the scene: add dialogue, a sudden arrival, or “What if...”',
    sendAction: 'Write Beat',
    skipTyping: 'Show full text',
    chapterLabel: 'Chapter',
    download: 'Download',
    close: 'Close',
    retry: 'Retry',
    validationCreator: 'Please fill in Genre, Premise, and Protagonist before starting.',
    validationAdaptation: 'Please enter both the Canon/Fandom and your “What if?” premise.',
    forkNowBtn: 'Fork “What If?”',
    forkFromHere: 'Fork timeline from here',
    forkModalTitle: 'Create an Alternate Branch',
    forkModalSubtitle:
      'Your current timeline stays saved in the Library. Enter a new “What if?” twist to spin off a parallel branch from this exact scene.',
    forkPromptPlaceholder:
      'e.g., What if an unexpected ally bursts through the door instead?',
    forkLaunch: 'Fork & Generate Branch',
    compileStoryBtn: 'Compile Fanfic Chapter',
    compilingStory: 'Polishing prose...',
    compiledModalTitle: 'Compiled Story Draft',
    copyStory: 'Copy Text',
    copiedToast: 'Copied',
    downloadStoryMd: 'Download .MD',
    branchTag: 'Branch',
    mapLabels: {
      title: 'Story Map',
      empty: 'No locations discovered yet.',
      currentTag: 'Current',
      close: 'Close map',
    },
    stats: {
      characterSheet: 'Timeline Pulse',
      progress: 'Story Arc',
      chaos: 'Divergence',
      fate: 'Tension',
      money: 'Resources',
      health: 'Condition',
      reputation: 'Standing',
      location: 'Scene',
      inventory: 'Props & Clues',
      empty: 'None yet',
      use: 'Use',
      healthStates: {
        critical: 'Critical',
        wounded: 'Strained',
        steady: 'Steady',
      },
    },
  },
  ru: {
    title: 'Что если? Studio',
    heroKicker: 'Мастерская альтернативных сюжетов и фанфиков',
    heroHeadline: 'Один вопрос «Что если?» — и знакомая история пойдет иначе.',
    subtitle:
      'Изучайте ключевые развилки любимых книг и фандомов, пишите AU-фанфики с живой памятью персонажей, ветвите таймлайн в любой сцене и собирайте готовые литературные главы.',
    navModes: 'Мастерская',
    navPresets: 'Шаблоны',
    navLibrary: 'Таймлайны',
    navBookmarks: 'Искры',
    projects: 'Библиотека веток и фанфиков',
    latest: 'Продолжить последнюю ветку',
    resume: 'Продолжить',
    deleteLabel: 'Удалить',
    reset: 'Выйти',
    tone: 'Тональность текста',
    tones: ['Ироничный', 'Теплый', 'Авторский', 'Драматичный', 'Мрачный'],
    export: 'Печать / PDF',
    initialize: 'Запустить AU',
    forgeNarrative: 'Открыть развилку',
    adaptationStudio: 'Студия канона и фанфиков',
    worldBuilder: 'Конструктор AU-миров',
    genre: 'Жанр или стиль фандома',
    genrePlaceholder: 'например, Медленный драматичный AU, Готический детектив',
    setting: 'Мир, правила и завязка «Что если?»',
    protagonist: 'Герой и ключевые персонажи / пейринг',
    protagonistPlaceholder: 'Главные герои, их отношения и стартовый конфликт',
    toneLabel: 'Атмосфера (необязательно)',
    tonePlaceholder: 'например, Психологическое напряжение и острые диалоги',
    tropeLabel: 'Формат / Троп AU',
    povLabel: 'Лицо и формат текста',
    sourceMaterial: 'Канон / Книга / Фандом',
    sourcePlaceholder: 'например, Преступление и наказание, Гарри Поттер, Дюна',
    deviationLabel: 'Точка расхождения («Что если?..»)',
    deviationPlaceholder: 'например, Что если Раскольников признается сразу?',
    cancel: 'Назад',
    adaptationTitle: 'Студия канона и фанфиков',
    adaptationSub:
      'Возьмите любую книгу, фильм или вселенную, найдите переломные главы и проживите собственную альтернативную ветку сюжета.',
    adaptationCta: 'Переписать канон',
    sandboxTitle: 'Конструктор оригинальных AU',
    sandboxSub:
      'Соберите собственный мир или популярный фанфик-троп с нуля: выберите фокал, характеры героев и отправную точку.',
    sandboxCta: 'Создать свой AU',
    shelfTitle: 'Готовые шаблоны «Что если?»',
    shelfSubtitle: 'Классика, фандомы и популярные AU-тропы для мгновенного старта.',
    filterAll: 'Все шаблоны',
    filterClassics: 'Классика',
    filterFandoms: 'Фандомы',
    filterTropes: 'Тропы фанфиков',
    whatIf: 'Что если',
    chronicleTitle: 'Хроника таймлайна',
    showChronicle: 'Хроника',
    worldBibleBtn: 'Канон и герои',
    worldBibleTitle: 'Библия мира и канон',
    characterStateTitle: 'Журнал состояния героев',
    genVisual: 'Иллюстрация сцены',
    generatingVisual: 'Рисуем...',
    visualsOn: 'Авто-иллюстрации: ВКЛ',
    visualsOff: 'Авто-иллюстрации: ВЫКЛ',
    thinking: 'Выстраиваем альтернативную ветку...',
    preparingWorld: 'Фиксируем канон и голоса героев...',
    analyzeChapters: 'Найти развилки по главам',
    chapterAnalysisTitle: 'Карта развилок по главам',
    selectTwist: 'Взять за основу',
    dramaticWeight: 'Драматизм',
    chaosCoefficient: 'Отход от канона',
    forecast: 'Прогноз развития',
    impact: 'Влияние на финал',
    saveBookmark: 'Сохранить искру',
    bookmarked: 'Сохранено',
    bookmarksTitle: 'Сохраненные идеи «Что если?»',
    launchProject: 'Открыть шаблон',
    exportMD: 'Экспорт в MD',
    saveBtn: 'Сохранить',
    savedToast: 'Сохранено',
    customActionPlaceholder: 'Направьте сцену: реплика героя, внезапное событие или «А что, если...»',
    sendAction: 'Добавить ход',
    skipTyping: 'Показать сразу',
    chapterLabel: 'Глава',
    download: 'Скачать',
    close: 'Закрыть',
    retry: 'Повторить',
    validationCreator: 'Заполните жанр, завязку и главных героев перед запуском.',
    validationAdaptation: 'Укажите произведение-канон и точку расхождения «Что если?».',
    forkNowBtn: 'Ответвить «Что если?»',
    forkFromHere: 'Ответвить сюжет отсюда',
    forkModalTitle: 'Создать параллельную ветку сюжета',
    forkModalSubtitle:
      'Текущий таймлайн останется в Библиотеке. Задайте новый поворот «Что если?», чтобы пустить историю по другому руслу прямо с этого момента.',
    forkPromptPlaceholder:
      'например, Что если вместо стражи в комнату войдет старый союзник?',
    forkLaunch: 'Создать ветку',
    compileStoryBtn: 'Собрать главу фанфика',
    compilingStory: 'Собираем литературный текст...',
    compiledModalTitle: 'Готовая глава фанфика',
    copyStory: 'Копировать текст',
    copiedToast: 'Скопировано',
    downloadStoryMd: 'Скачать .MD',
    branchTag: 'Ветка',
    mapLabels: {
      title: 'Карта сцен',
      empty: 'Локации пока не открыты.',
      currentTag: 'Сейчас',
      close: 'Закрыть карту',
    },
    stats: {
      characterSheet: 'Пульс сюжета',
      progress: 'Дуга сюжета',
      chaos: 'Отход от канона',
      fate: 'Напряжение',
      money: 'Ресурсы',
      health: 'Состояние',
      reputation: 'Репутация',
      location: 'Сцена',
      inventory: 'Предметы и улики',
      empty: 'Пусто',
      use: 'Исп.',
      healthStates: {
        critical: 'Критическое',
        wounded: 'На пределе',
        steady: 'Стабильно',
      },
    },
  },
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function isSafeImageSrc(src: string | undefined): src is string {
  if (!src) return false;
  return src.startsWith('data:image/') || src.startsWith('/') || src.startsWith('blob:');
}

function mergeLocationHierarchy(
  existing: LocationNode[],
  updates: LocationNode[] | undefined,
  currentLocation: string
): LocationNode[] {
  const map = new Map<string, LocationNode>();
  for (const node of existing) {
    map.set(node.id || node.name.toLowerCase(), { ...node });
  }
  if (Array.isArray(updates)) {
    for (const upd of updates) {
      if (!upd?.name) continue;
      const key = upd.id || upd.name.toLowerCase();
      map.set(key, {
        id: upd.id || key,
        name: upd.name,
        status: upd.status || 'known',
        subLocations: upd.subLocations,
      });
    }
  }
  if (currentLocation) {
    const currentKey = Array.from(map.keys()).find(
      (k) => map.get(k)?.name.toLowerCase() === currentLocation.toLowerCase()
    );
    if (currentKey) {
      const target = map.get(currentKey)!;
      map.set(currentKey, { ...target, status: 'visited' });
    } else {
      map.set(currentLocation.toLowerCase(), {
        id: currentLocation.toLowerCase().replace(/\s+/g, '-'),
        name: currentLocation,
        status: 'visited',
      });
    }
  }
  return Array.from(map.values());
}

function mergeInventory(
  existing: InventoryItem[],
  update: TurnResponse['inventoryUpdate']
): InventoryItem[] {
  let next = [...existing];
  if (update?.removeIds?.length) {
    const removeSet = new Set(update.removeIds);
    next = next.filter((item) => !removeSet.has(item.id));
  }
  if (update?.add?.length) {
    for (const added of update.add) {
      if (!added?.name) continue;
      const idx = next.findIndex(
        (i) => i.id === added.id || i.name.toLowerCase() === added.name.toLowerCase()
      );
      if (idx >= 0) {
        next[idx] = {
          ...next[idx],
          quantity: Math.max(1, next[idx].quantity + (added.quantity || 1)),
          description: added.description || next[idx].description,
        };
      } else {
        next.push({
          ...added,
          id: added.id || `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          quantity: Math.max(1, added.quantity || 1),
        });
      }
    }
  }
  return next;
}

function sanitizeStateForStorage(state: GameContextState): GameContextState {
  return {
    ...state,
    sceneImage: undefined,
    chronicle: state.chronicle.slice(-40).map((entry) => ({
      ...entry,
      image: undefined,
    })),
  };
}

const EditorialImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}> = ({ src, alt, className = '', fallbackTitle }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`bg-gradient-to-br from-ink-elevated via-ink-surface to-obsidian flex items-center justify-center p-6 border border-ink-border ${className}`}
      >
        <span className="font-display text-sm text-amber-gold/80 tracking-wide text-center">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export default function App() {
  const [uiLang, setUiLang] = useState<'en' | 'ru'>('ru');
  const [templateFilter, setTemplateFilter] = useState<PresetCategory>('all');
  const [mode, setMode] = useState<GameMode>(GameMode.HOME);
  const [sourceMode, setSourceMode] = useState<GameMode.CREATOR | GameMode.ADAPTATION>(
    GameMode.ADAPTATION
  );
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeBranchLabel, setActiveBranchLabel] = useState<string | undefined>(undefined);
  const [gameState, setGameState] = useState<GameContextState>(INITIAL_STATE);

  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState<string>('');
  const [imageLoading, setImageLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [showChronicle, setShowChronicle] = useState(false);
  const [showBibleDrawer, setShowBibleDrawer] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [isImageGenEnabled, setIsImageGenEnabled] = useState(false);
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null);
  const [customAction, setCustomAction] = useState('');

  const [forkDraft, setForkDraft] = useState<{
    open: boolean;
    chronicleIndex: number | null;
    twistPrompt: string;
  }>({ open: false, chronicleIndex: null, twistPrompt: '' });

  const [compilingStory, setCompilingStory] = useState(false);
  const [compiledStory, setCompiledStory] = useState<CompiledStoryResult | null>(null);
  const [copiedStory, setCopiedStory] = useState(false);

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [saveNotice, setSaveNotice] = useState(false);

  const [projects, setProjects] = useState<Project[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkedTwist[]>([]);
  const [analysisResults, setAnalysisResults] = useState<ChapterTwist[] | null>(null);

  const [creatorConfig, setCreatorConfig] = useState<CreatorConfig>({
    genre: '',
    setting: '',
    protagonist: '',
    tone: '',
    language: 'Russian',
    auTrope: 'fix_it',
    narrativePov: 'third_literary',
  });

  const [adaptConfig, setAdaptConfig] = useState<AdaptationConfig>({
    sourceMaterial: '',
    deviationPoint: '',
    language: 'Russian',
    auTrope: 'canon_divergence',
    narrativePov: 'third_literary',
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const t = TRANSLATIONS[uiLang];

  useEffect(() => {
    try {
      const storedProjects = localStorage.getItem('narrative_projects');
      const storedBookmarks = localStorage.getItem('narrative_bookmarks');
      if (storedProjects) setProjects(JSON.parse(storedProjects));
      if (storedBookmarks) setBookmarks(JSON.parse(storedBookmarks));
    } catch {
      // Ignore malformed local storage
    }
  }, []);

  useEffect(() => {
    const langName = uiLang === 'ru' ? 'Russian' : 'English';
    setCreatorConfig((prev) => ({ ...prev, language: langName }));
    setAdaptConfig((prev) => ({ ...prev, language: langName }));
  }, [uiLang]);

  const persistProjects = useCallback((updated: Project[]) => {
    setProjects(updated);
    try {
      localStorage.setItem('narrative_projects', JSON.stringify(updated));
    } catch {
      const stripped = updated.map((p) => ({
        ...p,
        savedState: p.savedState ? sanitizeStateForStorage(p.savedState) : undefined,
      }));
      try {
        localStorage.setItem('narrative_projects', JSON.stringify(stripped));
      } catch {
        // Storage full; keep in-memory state
      }
    }
  }, []);

  const saveProjectSnapshot = useCallback(
    (
      stateToSave: GameContextState,
      explicitSourceMode?: GameMode.CREATOR | GameMode.ADAPTATION,
      explicitId?: string,
      explicitBranchLabel?: string,
      parentId?: string
    ) => {
      const resolvedSource = explicitSourceMode || sourceMode;
      const projectId = explicitId || activeProjectId || Date.now().toString();
      const rawTitle =
        resolvedSource === GameMode.ADAPTATION
          ? adaptConfig.sourceMaterial.trim()
          : creatorConfig.genre.trim();
      const baseTitle =
        rawTitle ||
        (uiLang === 'ru' ? 'Безымянная ветка' : 'Untitled Timeline');

      const resolvedBranch = explicitBranchLabel ?? activeBranchLabel;
      const entry: Project = {
        id: projectId,
        title: resolvedBranch ? `${baseTitle} (${resolvedBranch})` : baseTitle,
        mode: stateToSave.chronicle.length > 0 ? GameMode.PLAYING : resolvedSource,
        sourceMode: resolvedSource,
        parentProjectId: parentId,
        branchLabel: resolvedBranch,
        config: resolvedSource === GameMode.ADAPTATION ? adaptConfig : creatorConfig,
        bible: stateToSave.worldBible,
        savedState: sanitizeStateForStorage(stateToSave),
        lastPlayed: Date.now(),
      };

      setActiveProjectId(projectId);
      setProjects((prev) => {
        const updated = [entry, ...prev.filter((p) => p.id !== projectId)].slice(0, 20);
        try {
          localStorage.setItem('narrative_projects', JSON.stringify(updated));
        } catch {
          // Ignore quota error
        }
        return updated;
      });
    },
    [activeBranchLabel, activeProjectId, adaptConfig, creatorConfig, sourceMode, uiLang]
  );

  const handleManualSave = () => {
    saveProjectSnapshot(gameState);
    setSaveNotice(true);
    window.setTimeout(() => setSaveNotice(false), 2000);
  };

  const handleDeleteProject = (id: string) => {
    const updated = projects.filter((p) => p.id !== id);
    persistProjects(updated);
    if (activeProjectId === id) setActiveProjectId(null);
  };

  const handleDeleteBookmark = (id: string) => {
    const updated = bookmarks.filter((b) => b.id !== id);
    setBookmarks(updated);
    localStorage.setItem('narrative_bookmarks', JSON.stringify(updated));
  };

  const handleResumeProject = (project: Project) => {
    setErrorBanner(null);
    const resolvedSource =
      project.sourceMode ||
      (project.mode === GameMode.CREATOR ? GameMode.CREATOR : GameMode.ADAPTATION);
    setSourceMode(resolvedSource);
    setActiveProjectId(project.id);
    setActiveBranchLabel(project.branchLabel);

    if (resolvedSource === GameMode.ADAPTATION) {
      setAdaptConfig(project.config as AdaptationConfig);
    } else {
      setCreatorConfig(project.config as CreatorConfig);
    }

    if (project.savedState && project.savedState.chronicle?.length > 0) {
      setGameState(project.savedState);
      setIsTyping(false);
      setMode(GameMode.PLAYING);
    } else {
      setGameState({ ...INITIAL_STATE, worldBible: project.bible });
      setMode(resolvedSource);
    }
  };

  const attachSceneImage = useCallback(async (prompt: string) => {
    if (!prompt) return;
    setImageLoading(true);
    try {
      const imgUrl = await GeminiService.generateSceneImage(prompt);
      if (isSafeImageSrc(imgUrl)) {
        setGameState((prev) => {
          const newChronicle = [...prev.chronicle];
          if (newChronicle.length > 0) {
            newChronicle[newChronicle.length - 1] = {
              ...newChronicle[newChronicle.length - 1],
              image: imgUrl,
            };
          }
          return { ...prev, sceneImage: imgUrl, chronicle: newChronicle };
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate scene image.';
      setErrorBanner(msg);
    } finally {
      setImageLoading(false);
    }
  }, []);

  const applyTurnAndPersist = useCallback(
    (
      turn: TurnResponse,
      baseState: GameContextState,
      playerActionText: string,
      recordUserChoiceInHistory: boolean,
      explicitSource?: GameMode.CREATOR | GameMode.ADAPTATION,
      explicitProjectId?: string,
      explicitBranchLabel?: string,
      parentId?: string
    ) => {
      const upd = turn.stateUpdate || {};
      const updatedStats = {
        ...baseState.stats,
        health:
          typeof upd.health === 'number'
            ? clamp(upd.health, 0, 100)
            : baseState.stats.health,
        progress:
          typeof upd.progress === 'number'
            ? clamp(upd.progress, 0, 100)
            : baseState.stats.progress,
        chaos:
          typeof upd.chaos === 'number'
            ? clamp(upd.chaos, 0, 100)
            : baseState.stats.chaos,
        fate:
          typeof upd.fate === 'number'
            ? clamp(upd.fate, 0, 100)
            : baseState.stats.fate,
        reputation:
          typeof upd.reputation === 'number'
            ? clamp(upd.reputation, -100, 100)
            : baseState.stats.reputation,
        money:
          typeof upd.money === 'number'
            ? Math.max(0, Math.round(upd.money))
            : baseState.stats.money,
      };

      const nextLocation = turn.locationUpdate?.current || baseState.world.currentLocation;
      const nextHierarchy = mergeLocationHierarchy(
        baseState.world.locationHierarchy,
        turn.locationUpdate?.hierarchyUpdate,
        nextLocation
      );
      const nextInventory = mergeInventory(baseState.world.inventory, turn.inventoryUpdate);
      const nextFlags = {
        ...baseState.world.flags,
        ...(turn.worldFlagsUpdate || {}),
      };

      const nextHistory = [
        ...baseState.history,
        ...(recordUserChoiceInHistory
          ? [{ role: 'user' as const, text: playerActionText }]
          : []),
        { role: 'model' as const, text: turn.narrative },
      ];

      const nextState: GameContextState = {
        ...baseState,
        stats: updatedStats,
        world: {
          inventory: nextInventory,
          flags: nextFlags,
          currentLocation: nextLocation,
          locationHierarchy: nextHierarchy,
          chapter: turn.chapterAdvance
            ? baseState.world.chapter + 1
            : baseState.world.chapter,
        },
        characterLog: turn.characterUpdate || baseState.characterLog,
        chronicle: [
          ...baseState.chronicle,
          {
            type: 'narrative',
            text: turn.narrative,
            timestamp: Date.now(),
            imagePrompt: turn.imagePrompt,
          },
        ],
        history: nextHistory,
        choices: Array.isArray(turn.choices) ? turn.choices : [],
        lastImagePrompt: turn.imagePrompt || baseState.lastImagePrompt,
      };

      setIsTyping(true);
      setGameState(nextState);
      saveProjectSnapshot(
        nextState,
        explicitSource,
        explicitProjectId,
        explicitBranchLabel,
        parentId
      );

      if (scrollRef.current) {
        scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      }

      if (isImageGenEnabled && turn.imagePrompt) {
        void attachSceneImage(turn.imagePrompt);
      }
    },
    [attachSceneImage, isImageGenEnabled, saveProjectSnapshot]
  );

  const handleLaunchFromStudio = async () => {
    setErrorBanner(null);
    setRetryAction(null);

    if (mode === GameMode.CREATOR) {
      if (
        !creatorConfig.genre.trim() ||
        !creatorConfig.setting.trim() ||
        !creatorConfig.protagonist.trim()
      ) {
        setErrorBanner(t.validationCreator);
        return;
      }
    } else if (mode === GameMode.ADAPTATION) {
      if (!adaptConfig.sourceMaterial.trim() || !adaptConfig.deviationPoint.trim()) {
        setErrorBanner(t.validationAdaptation);
        return;
      }
    }

    const activeSource = mode === GameMode.CREATOR ? GameMode.CREATOR : GameMode.ADAPTATION;
    const newProjectId = Date.now().toString();
    const storyLang = uiLang === 'ru' ? 'Russian' : 'English';
    const selectedTrope =
      activeSource === GameMode.CREATOR ? creatorConfig.auTrope : adaptConfig.auTrope;
    const selectedPov =
      activeSource === GameMode.CREATOR ? creatorConfig.narrativePov : adaptConfig.narrativePov;

    setLoading(true);
    setLoadingLabel(t.preparingWorld);

    try {
      const bibleResult =
        activeSource === GameMode.CREATOR
          ? await GeminiService.generateWorldBible(creatorConfig)
          : await GeminiService.analyzeAdaptation(adaptConfig);

      const newState: GameContextState = {
        ...INITIAL_STATE,
        stats: {
          ...INITIAL_STATE.stats,
          currencyName: bibleResult.currencyName || INITIAL_STATE.stats.currencyName,
        },
        world: {
          ...INITIAL_STATE.world,
          currentLocation: bibleResult.initialLocation || INITIAL_STATE.world.currentLocation,
          locationHierarchy: bibleResult.initialLocation
            ? [
                {
                  id: 'start-location',
                  name: bibleResult.initialLocation,
                  status: 'visited',
                },
              ]
            : [],
        },
        worldBible: bibleResult.worldBible,
        characterLog: bibleResult.initialCharacterLog || INITIAL_STATE.characterLog,
        narratorTone: gameState.narratorTone,
        auTrope: selectedTrope,
        narrativePov: selectedPov,
      };

      setLoadingLabel(t.thinking);
      const firstAction =
        activeSource === GameMode.CREATOR
          ? `Establish the opening scene of this AU story: ${creatorConfig.setting}`
          : `Set the opening scene right at the "What if?" divergence point: ${adaptConfig.deviationPoint}`;

      const turn = await GeminiService.generateNextTurn(newState, firstAction, storyLang);
      setSourceMode(activeSource);
      setActiveProjectId(newProjectId);
      setActiveBranchLabel(undefined);
      setMode(GameMode.PLAYING);
      applyTurnAndPersist(turn, newState, firstAction, false, activeSource, newProjectId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to initialize world.';
      setErrorBanner(msg);
      setRetryAction(() => () => void handleLaunchFromStudio());
    } finally {
      setLoading(false);
      setLoadingLabel('');
    }
  };

  const handleChoice = async (choice: Choice) => {
    if (loading) return;
    setErrorBanner(null);
    setRetryAction(null);
    setLoading(true);
    setLoadingLabel(t.thinking);

    const storyLang = uiLang === 'ru' ? 'Russian' : 'English';
    const nextState: GameContextState = {
      ...gameState,
      chronicle: [
        ...gameState.chronicle,
        { type: 'choice', text: choice.text, timestamp: Date.now(), wasChoice: true },
      ],
    };
    setGameState(nextState);

    try {
      const turn = await GeminiService.generateNextTurn(nextState, choice.text, storyLang);
      applyTurnAndPersist(turn, nextState, choice.text, true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate next turn.';
      setErrorBanner(msg);
      setGameState(gameState);
      setRetryAction(() => () => void handleChoice(choice));
    } finally {
      setLoading(false);
      setLoadingLabel('');
    }
  };

  const handleSubmitCustomAction = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customAction.trim();
    if (!trimmed || loading) return;
    setCustomAction('');
    void handleChoice({
      id: `custom-${Date.now()}`,
      text: trimmed,
      type: 'dramatic',
    });
  };

  const handleUseItem = (item: InventoryItem) => {
    const hpGain = item.type === 'food' ? 12 : item.type === 'medicine' ? 30 : 0;
    const updatedState: GameContextState = {
      ...gameState,
      stats: {
        ...gameState.stats,
        health: Math.min(100, gameState.stats.health + hpGain),
      },
      world: {
        ...gameState.world,
        inventory: gameState.world.inventory
          .map((i) => (i.id === item.id ? { ...i, quantity: i.quantity - 1 } : i))
          .filter((i) => i.quantity > 0),
      },
    };
    setGameState(updatedState);
    const actionText =
      uiLang === 'ru' ? `Использовать предмет: ${item.name}` : `Use item: ${item.name}`;

    void (async () => {
      setErrorBanner(null);
      setLoading(true);
      setLoadingLabel(t.thinking);
      const stateWithChoice: GameContextState = {
        ...updatedState,
        chronicle: [
          ...updatedState.chronicle,
          { type: 'choice', text: actionText, timestamp: Date.now(), wasChoice: true },
        ],
      };
      setGameState(stateWithChoice);
      try {
        const turn = await GeminiService.generateNextTurn(
          stateWithChoice,
          actionText,
          uiLang === 'ru' ? 'Russian' : 'English'
        );
        applyTurnAndPersist(turn, stateWithChoice, actionText, true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Action failed.';
        setErrorBanner(msg);
      } finally {
        setLoading(false);
        setLoadingLabel('');
      }
    })();
  };

  const handleExecuteFork = async (e: React.FormEvent) => {
    e.preventDefault();
    const twist = forkDraft.twistPrompt.trim();
    if (!twist || loading) return;

    // Save current timeline before branching
    saveProjectSnapshot(gameState);

    const cutIndex =
      forkDraft.chronicleIndex !== null
        ? forkDraft.chronicleIndex
        : gameState.chronicle.length - 1;
    const slicedChronicle = gameState.chronicle.slice(0, Math.max(1, cutIndex + 1));
    const narrativeTexts = slicedChronicle
      .filter((entry) => entry.type === 'narrative')
      .map((entry) => entry.text);
    const rebuiltHistory = slicedChronicle.map((entry) => ({
      role: entry.type === 'choice' ? ('user' as const) : ('model' as const),
      text: entry.text,
    }));

    const branchNum =
      projects.filter((p) => p.parentProjectId === activeProjectId || p.branchLabel).length + 2;
    const newBranchLabel = `${t.branchTag} ${branchNum}`;
    const newBranchId = Date.now().toString();
    const parentId = activeProjectId || undefined;

    const forkedDirection =
      uiLang === 'ru'
        ? `ВЕТВЛЕНИЕ ТАЙМЛАЙНА («Что если?»): ${twist}`
        : `TIMELINE FORK ("What if?"): ${twist}`;

    const forkedBaseState: GameContextState = {
      ...gameState,
      chronicle: [
        ...slicedChronicle,
        { type: 'choice', text: forkedDirection, timestamp: Date.now(), wasChoice: true },
      ],
      history: rebuiltHistory.slice(-12),
      sceneImage: slicedChronicle[slicedChronicle.length - 1]?.image,
      stats: {
        ...gameState.stats,
        chaos: clamp(gameState.stats.chaos + 15, 0, 100),
      },
    };

    if (narrativeTexts.length === 0) return;

    setForkDraft({ open: false, chronicleIndex: null, twistPrompt: '' });
    setShowChronicle(false);
    setErrorBanner(null);
    setLoading(true);
    setLoadingLabel(t.thinking);

    try {
      const turn = await GeminiService.generateNextTurn(
        forkedBaseState,
        forkedDirection,
        uiLang === 'ru' ? 'Russian' : 'English'
      );
      setActiveProjectId(newBranchId);
      setActiveBranchLabel(newBranchLabel);
      applyTurnAndPersist(
        turn,
        forkedBaseState,
        forkedDirection,
        true,
        sourceMode,
        newBranchId,
        newBranchLabel,
        parentId
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fork timeline.';
      setErrorBanner(msg);
    } finally {
      setLoading(false);
      setLoadingLabel('');
    }
  };

  const handleCompileStory = async () => {
    if (compilingStory || gameState.chronicle.length === 0) return;
    setCompilingStory(true);
    setErrorBanner(null);
    try {
      const titleHint =
        sourceMode === GameMode.ADAPTATION
          ? adaptConfig.sourceMaterial
          : creatorConfig.genre;
      const result = await GeminiService.compileFanficStory({
        worldBible: gameState.worldBible,
        chronicle: gameState.chronicle,
        titleHint,
        language: uiLang === 'ru' ? 'Russian' : 'English',
        auTrope: gameState.auTrope,
        narrativePov: gameState.narrativePov,
      });
      setCompiledStory(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to compile story.';
      setErrorBanner(msg);
    } finally {
      setCompilingStory(false);
    }
  };

  const handleCopyCompiledStory = async () => {
    if (!compiledStory) return;
    const text = `# ${compiledStory.title}\n\n> ${compiledStory.premise}\n\n${compiledStory.body}`;
    await navigator.clipboard.writeText(text);
    setCopiedStory(true);
    window.setTimeout(() => setCopiedStory(false), 2000);
  };

  const handleDownloadCompiledMd = () => {
    if (!compiledStory) return;
    const md = `# ${compiledStory.title}\n\n> *${compiledStory.premise}*\n\n${compiledStory.body}\n`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${compiledStory.title.replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'fanfic_chapter'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAnalyzeChapters = async () => {
    if (!adaptConfig.sourceMaterial.trim()) {
      setErrorBanner(t.validationAdaptation);
      return;
    }
    setErrorBanner(null);
    setLoading(true);
    setLoadingLabel(t.analyzeChapters);
    try {
      const results = await GeminiService.analyzeSourceMaterialChapters(
        adaptConfig.sourceMaterial.trim(),
        uiLang === 'ru' ? 'Russian' : 'English'
      );
      setAnalysisResults(results);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Chapter analysis failed.';
      setErrorBanner(msg);
    } finally {
      setLoading(false);
      setLoadingLabel('');
    }
  };

  const handleRegenerateTwist = async () => {
    if (!adaptConfig.sourceMaterial.trim()) return;
    setErrorBanner(null);
    setLoading(true);
    try {
      const newTwist = await GeminiService.regenerateWhatIf(
        adaptConfig.sourceMaterial.trim(),
        adaptConfig.deviationPoint,
        uiLang === 'ru' ? 'Russian' : 'English',
        adaptConfig.auTrope
      );
      setAdaptConfig((prev) => ({ ...prev, deviationPoint: newTwist }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate twist.';
      setErrorBanner(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleExportMD = () => {
    if (!analysisResults) return;
    const content = analysisResults
      .map(
        (r) =>
          `## ${r.chapterTitle}\n\n**${t.whatIf}:** ${r.twistDescription}\n- **${t.dramaticWeight}:** ${r.dramaticWeight}%\n- **${t.chaosCoefficient}:** ${r.chaosCoefficient}%\n\n**${t.forecast}:** ${r.plotForecast}\n**${t.impact}:** ${r.endingImpact}\n\n---`
      )
      .join('\n\n');
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Analysis_${adaptConfig.sourceMaterial.replace(/\s+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveBookmark = (twist: string) => {
    if (bookmarks.some((b) => b.twist === twist && b.sourceMaterial === adaptConfig.sourceMaterial)) {
      return;
    }
    const newBookmark: BookmarkedTwist = {
      id: Date.now().toString(),
      sourceMaterial: adaptConfig.sourceMaterial,
      twist,
      timestamp: Date.now(),
    };
    const updated = [newBookmark, ...bookmarks];
    setBookmarks(updated);
    localStorage.setItem('narrative_bookmarks', JSON.stringify(updated));
  };

  const applyTemplate = (tpl: StoryTemplate) => {
    setErrorBanner(null);
    const langName = uiLang === 'ru' ? 'Russian' : 'English';
    if (tpl.targetMode === GameMode.ADAPTATION) {
      setAdaptConfig({
        sourceMaterial: tpl.title[uiLang],
        deviationPoint: tpl.whatIf[uiLang],
        language: langName,
        auTrope: tpl.auTrope,
        narrativePov: 'third_literary',
      });
      setSourceMode(GameMode.ADAPTATION);
      setMode(GameMode.ADAPTATION);
    } else {
      setCreatorConfig({
        genre: tpl.creatorPrefill?.genre[uiLang] || tpl.title[uiLang],
        setting: tpl.creatorPrefill?.setting[uiLang] || tpl.whatIf[uiLang],
        protagonist: tpl.creatorPrefill?.protagonist[uiLang] || '',
        tone: '',
        language: langName,
        auTrope: tpl.auTrope,
        narrativePov: 'third_literary',
      });
      setSourceMode(GameMode.CREATOR);
      setMode(GameMode.CREATOR);
    }
  };

  const latestProject = projects[0];
  const filteredTemplates =
    templateFilter === 'all'
      ? TEMPLATES
      : TEMPLATES.filter((tpl) => tpl.category === templateFilter);

  if (mode === GameMode.HOME) {
    return (
      <div className="min-h-screen bg-obsidian text-parchment flex flex-col">
        <header className="sticky top-0 z-40 bg-obsidian/90 backdrop-blur-md border-b border-ink-border">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
            <a
              href="#top"
              className="font-display text-lg font-bold tracking-tight text-amber-gold whitespace-nowrap shrink-0 flex items-center gap-2"
            >
              <GitBranch size={18} />
              <span>{t.title}</span>
            </a>

            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-parchment-muted">
              <a
                href="#modes"
                className="hover:text-parchment hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navModes}
              </a>
              <a
                href="#presets"
                className="hover:text-parchment hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navPresets}
              </a>
              <a
                href="#library"
                className="hover:text-parchment hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navLibrary}
              </a>
              <a
                href="#bookmarks"
                className="hover:text-parchment hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navBookmarks}
              </a>
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setUiLang(uiLang === 'en' ? 'ru' : 'en')}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-ink-surface border border-ink-border hover:border-amber-gold text-xs font-semibold text-parchment flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold"
              >
                <Globe size={15} />
                <span>{uiLang.toUpperCase()}</span>
              </button>
            </div>
          </div>
        </header>

        <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 space-y-20">
          {/* Split Hero */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-medium tracking-wide text-amber-gold">
                {t.heroKicker}
              </p>
              <h1
                className="font-display font-bold text-parchment leading-[1.12] tracking-tight"
                style={{
                  fontSize: 'clamp(2.15rem, 3.6vw, 3.35rem)',
                  textWrap: 'balance',
                }}
              >
                {t.heroHeadline}
              </h1>
              <p className="font-serif text-base md:text-lg text-parchment-muted leading-relaxed max-w-xl">
                {t.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorBanner(null);
                    setSourceMode(GameMode.ADAPTATION);
                    setMode(GameMode.ADAPTATION);
                  }}
                  className="min-h-[44px] px-6 py-3 rounded-lg bg-amber-gold text-obsidian font-semibold text-sm hover:bg-amber-gold/90 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold"
                >
                  <BookOpen size={17} />
                  <span>{t.adaptationCta}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorBanner(null);
                    setSourceMode(GameMode.CREATOR);
                    setMode(GameMode.CREATOR);
                  }}
                  className="min-h-[44px] px-6 py-3 rounded-lg bg-ink-surface border border-ink-border text-parchment font-semibold text-sm hover:border-amber-gold/60 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold"
                >
                  <Feather size={17} />
                  <span>{t.sandboxCta}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[280px] rounded-xl overflow-hidden border border-ink-border">
              <EditorialImage
                src={heroBanner}
                alt="Candlelit literary scriptorium"
                fallbackTitle={t.title}
                className="w-full h-full lg:h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-obsidian/20 to-transparent pointer-events-none" />
            </div>
          </section>

          {/* Latest Project Resume Strip */}
          {latestProject && (
            <section className="bg-ink-surface border border-amber-gold/40 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-medium text-amber-gold">{t.latest}</p>
                <h2 className="text-2xl font-display font-semibold text-parchment truncate">
                  {latestProject.title}
                </h2>
                <p className="text-xs text-parchment-muted flex items-center gap-2">
                  <span>
                    {latestProject.sourceMode === GameMode.CREATOR
                      ? t.sandboxTitle
                      : t.adaptationTitle}
                  </span>
                  {latestProject.savedState && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {t.chapterLabel} {latestProject.savedState.world.chapter}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {latestProject.savedState.stats.progress}%
                      </span>
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleResumeProject(latestProject)}
                className="min-h-[44px] px-6 py-3 bg-garnet hover:bg-garnet-deep text-white rounded-lg font-semibold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold"
              >
                <Play size={16} />
                <span>{t.resume}</span>
              </button>
            </section>
          )}

          {/* Modes Grid */}
          <section id="modes" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-8">
              <button
                type="button"
                onClick={() => {
                  setErrorBanner(null);
                  setSourceMode(GameMode.ADAPTATION);
                  setMode(GameMode.ADAPTATION);
                }}
                className="bg-ink-surface border border-ink-border hover:border-amber-gold/70 rounded-xl overflow-hidden text-left group transition-colors flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold"
              >
                <div className="aspect-video w-full overflow-hidden border-b border-ink-border relative">
                  <EditorialImage
                    src={adaptationCover}
                    alt={t.adaptationTitle}
                    fallbackTitle={t.adaptationTitle}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-surface/80 via-transparent to-transparent pointer-events-none" />
                </div>
                <div className="p-6 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <h2 className="text-2xl font-display font-semibold text-parchment group-hover:text-amber-gold transition-colors">
                      {t.adaptationTitle}
                    </h2>
                    <p className="mt-2 text-sm text-parchment-muted leading-relaxed">
                      {t.adaptationSub}
                    </p>
                  </div>
                  <div className="pt-4 text-xs font-semibold text-amber-gold flex items-center gap-1.5">
                    <span>{t.adaptationCta}</span>
                    <ArrowRight size={14} />
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setErrorBanner(null);
                  setSourceMode(GameMode.CREATOR);
                  setMode(GameMode.CREATOR);
                }}
                className="bg-ink-surface border border-ink-border hover:border-amber-gold/70 rounded-xl overflow-hidden text-left group transition-colors flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold"
              >
                <div className="aspect-video w-full overflow-hidden border-b border-ink-border relative">
                  <EditorialImage
                    src={sandboxCover}
                    alt={t.sandboxTitle}
                    fallbackTitle={t.sandboxTitle}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-surface/80 via-transparent to-transparent pointer-events-none" />
                </div>
                <div className="p-6 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <h2 className="text-2xl font-display font-semibold text-parchment group-hover:text-amber-gold transition-colors">
                      {t.sandboxTitle}
                    </h2>
                    <p className="mt-2 text-sm text-parchment-muted leading-relaxed">
                      {t.sandboxSub}
                    </p>
                  </div>
                  <div className="pt-4 text-xs font-semibold text-amber-gold flex items-center gap-1.5">
                    <span>{t.sandboxCta}</span>
                    <ArrowRight size={14} />
                  </div>
                </div>
              </button>
            </div>
          </section>

          {/* Categorized "What If?" & Fanfiction Templates Shelf */}
          <section id="presets" className="space-y-6">
            <div className="border-b border-ink-border pb-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-display font-semibold text-parchment">
                  {t.shelfTitle}
                </h2>
                <p className="text-sm text-parchment-muted mt-1">{t.shelfSubtitle}</p>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-ink-surface border border-ink-border rounded-lg self-start md:self-auto">
                {(
                  [
                    ['all', t.filterAll],
                    ['classics', t.filterClassics],
                    ['fandoms', t.filterFandoms],
                    ['tropes', t.filterTropes],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTemplateFilter(key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      templateFilter === key
                        ? 'bg-amber-gold text-obsidian font-semibold'
                        : 'text-parchment-muted hover:text-parchment'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {filteredTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="p-6 bg-ink-surface border border-ink-border rounded-xl hover:border-amber-gold/60 transition-colors text-left flex flex-col justify-between gap-4 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold"
                >
                  <div className="space-y-2">
                    <div className="text-xs text-parchment-muted">{tpl.meta[uiLang]}</div>
                    <h3 className="text-lg font-display font-semibold text-parchment group-hover:text-amber-gold transition-colors">
                      {tpl.title[uiLang]}
                    </h3>
                    <p className="font-serif italic text-sm text-parchment/85 leading-relaxed">
                      {tpl.whatIf[uiLang]}
                    </p>
                  </div>
                  <div className="text-xs font-semibold text-amber-gold flex items-center gap-1.5">
                    <span>{t.launchProject}</span>
                    <ArrowRight size={14} />
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Project Library */}
          {projects.length > 0 && (
            <section id="library" className="space-y-6">
              <div className="border-b border-ink-border pb-4 flex items-center justify-between">
                <h2 className="text-xl font-display font-semibold text-parchment flex items-center gap-2">
                  <Archive size={18} className="text-amber-gold" />
                  <span>{t.projects}</span>
                </h2>
                <span className="font-mono tabular-nums text-xs text-parchment-muted">
                  {projects.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    className="p-5 bg-ink-surface border border-ink-border rounded-xl flex flex-col justify-between gap-4 hover:border-ink-border/80"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <h3 className="text-base font-semibold text-parchment truncate">
                        {p.title}
                      </h3>
                      <div className="text-xs text-parchment-muted flex flex-wrap items-center gap-1.5">
                        <span>
                          {p.sourceMode === GameMode.CREATOR
                            ? t.sandboxTitle
                            : t.adaptationTitle}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {new Date(p.lastPlayed).toLocaleDateString()}
                        </span>
                        {p.savedState && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {t.chapterLabel} {p.savedState.world.chapter}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-ink-border/60">
                      <button
                        type="button"
                        onClick={() => handleResumeProject(p)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-ink-elevated hover:bg-amber-gold hover:text-obsidian text-xs font-semibold text-parchment transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Play size={13} />
                        <span>{t.resume}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProject(p.id)}
                        aria-label={`${t.deleteLabel} ${p.title}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-parchment-muted hover:text-garnet hover:bg-ink-elevated transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Bookmarks */}
          {bookmarks.length > 0 && (
            <section id="bookmarks" className="space-y-6 pb-8">
              <div className="border-b border-ink-border pb-4 flex items-center justify-between">
                <h2 className="text-xl font-display font-semibold text-parchment flex items-center gap-2">
                  <Bookmark size={18} className="text-amber-gold" />
                  <span>{t.bookmarksTitle}</span>
                </h2>
                <span className="font-mono tabular-nums text-xs text-parchment-muted">
                  {bookmarks.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bookmarks.map((b) => (
                  <div
                    key={b.id}
                    className="p-5 bg-ink-surface border border-ink-border rounded-xl flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="text-xs font-semibold text-amber-gold">
                        {b.sourceMaterial}
                      </div>
                      <p className="font-serif text-sm text-parchment/90 italic mt-2 leading-relaxed">
                        “{b.twist}”
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-ink-border/60">
                      <button
                        type="button"
                        onClick={() => {
                          setAdaptConfig({
                            sourceMaterial: b.sourceMaterial,
                            deviationPoint: b.twist,
                            language: uiLang === 'ru' ? 'Russian' : 'English',
                            auTrope: 'canon_divergence',
                            narrativePov: 'third_literary',
                          });
                          setSourceMode(GameMode.ADAPTATION);
                          setMode(GameMode.ADAPTATION);
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-ink-elevated hover:bg-amber-gold hover:text-obsidian text-xs font-semibold text-parchment transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <ArrowRight size={13} />
                        <span>{t.launchProject}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBookmark(b.id)}
                        aria-label={t.deleteLabel}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-parchment-muted hover:text-garnet hover:bg-ink-elevated transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    );
  }

  if (mode === GameMode.CREATOR || mode === GameMode.ADAPTATION) {
    const activeTrope =
      mode === GameMode.CREATOR ? creatorConfig.auTrope : adaptConfig.auTrope;
    const activePov =
      mode === GameMode.CREATOR ? creatorConfig.narrativePov : adaptConfig.narrativePov;

    const setActiveTrope = (trope: AuTrope) => {
      if (mode === GameMode.CREATOR) {
        setCreatorConfig((prev) => ({ ...prev, auTrope: trope }));
      } else {
        setAdaptConfig((prev) => ({ ...prev, auTrope: trope }));
      }
    };

    const setActivePov = (pov: NarrativePov) => {
      if (mode === GameMode.CREATOR) {
        setCreatorConfig((prev) => ({ ...prev, narrativePov: pov }));
      } else {
        setAdaptConfig((prev) => ({ ...prev, narrativePov: pov }));
      }
    };

    return (
      <div className="min-h-screen bg-obsidian text-parchment flex flex-col">
        <header className="border-b border-ink-border bg-obsidian/90 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => {
                setErrorBanner(null);
                setMode(GameMode.HOME);
              }}
              className="font-display text-lg font-bold tracking-tight text-amber-gold whitespace-nowrap shrink-0 flex items-center gap-2"
            >
              <GitBranch size={18} />
              <span>{t.title}</span>
            </button>

            <div className="hidden md:flex items-center gap-6 text-sm text-parchment-muted">
              <button
                type="button"
                onClick={() => setMode(GameMode.ADAPTATION)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  mode === GameMode.ADAPTATION
                    ? 'text-parchment font-semibold'
                    : 'hover:text-parchment'
                }`}
              >
                {t.adaptationStudio}
              </button>
              <button
                type="button"
                onClick={() => setMode(GameMode.CREATOR)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  mode === GameMode.CREATOR
                    ? 'text-parchment font-semibold'
                    : 'hover:text-parchment'
                }`}
              >
                {t.worldBuilder}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setUiLang(uiLang === 'en' ? 'ru' : 'en')}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-ink-surface border border-ink-border hover:border-amber-gold text-xs font-semibold text-parchment flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Globe size={15} />
              <span>{uiLang.toUpperCase()}</span>
            </button>
          </div>
        </header>

        {/* Chapter Analysis Modal */}
        {analysisResults && (
          <div
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm p-6 md:p-10 overflow-y-auto flex flex-col items-center"
            role="dialog"
            aria-modal="true"
            aria-label={t.chapterAnalysisTitle}
          >
            <div className="max-w-4xl w-full space-y-6 pb-12">
              <div className="flex flex-wrap justify-between items-center gap-4 pb-5 border-b border-ink-border sticky top-0 bg-obsidian/95 py-4 z-10">
                <h2 className="text-2xl font-display font-bold text-amber-gold">
                  {t.chapterAnalysisTitle}
                </h2>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleExportMD}
                    className="min-h-[40px] px-4 py-2 bg-ink-surface text-parchment hover:border-amber-gold rounded-lg border border-ink-border flex items-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <FileText size={15} />
                    <span>{t.exportMD}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnalysisResults(null)}
                    aria-label={t.close}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-parchment-muted hover:text-parchment hover:bg-ink-surface transition-colors"
                  >
                    <X size={22} />
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                {analysisResults.map((r, i) => {
                  const alreadyBookmarked = bookmarks.some(
                    (b) =>
                      b.twist === r.twistDescription &&
                      b.sourceMaterial === adaptConfig.sourceMaterial
                  );
                  return (
                    <div
                      key={i}
                      className="p-6 bg-ink-surface border border-ink-border rounded-xl space-y-5"
                    >
                      <h3 className="text-xl font-display font-semibold text-parchment">
                        {r.chapterTitle}
                      </h3>
                      <p className="font-serif italic text-lg text-amber-gold leading-relaxed">
                        “{r.twistDescription}”
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div>
                          <div className="flex justify-between text-xs text-parchment-muted mb-1.5">
                            <span>{t.dramaticWeight}</span>
                            <span className="font-mono tabular-nums text-parchment">
                              {r.dramaticWeight}%
                            </span>
                          </div>
                          <div className="h-1.5 bg-obsidian rounded-full overflow-hidden border border-ink-border">
                            <div
                              className="h-full bg-amber-gold"
                              style={{ width: `${clamp(r.dramaticWeight, 0, 100)}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-xs text-parchment-muted mb-1.5">
                            <span>{t.chaosCoefficient}</span>
                            <span className="font-mono tabular-nums text-parchment">
                              {r.chaosCoefficient}%
                            </span>
                          </div>
                          <div className="h-1.5 bg-obsidian rounded-full overflow-hidden border border-ink-border">
                            <div
                              className="h-full bg-garnet"
                              style={{ width: `${clamp(r.chaosCoefficient, 0, 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 text-sm text-parchment-muted leading-relaxed">
                        <p>
                          <strong className="text-parchment">{t.forecast}:</strong>{' '}
                          {r.plotForecast}
                        </p>
                        <p>
                          <strong className="text-parchment">{t.impact}:</strong>{' '}
                          {r.endingImpact}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setAdaptConfig((prev) => ({
                              ...prev,
                              deviationPoint: r.twistDescription,
                            }));
                            setAnalysisResults(null);
                          }}
                          className="min-h-[40px] px-5 py-2 bg-amber-gold text-obsidian rounded-lg text-xs font-semibold hover:bg-amber-gold/90 transition-colors"
                        >
                          {t.selectTwist}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveBookmark(r.twistDescription)}
                          disabled={alreadyBookmarked}
                          className="min-h-[40px] px-5 py-2 bg-ink-elevated text-parchment border border-ink-border rounded-lg text-xs font-semibold hover:border-amber-gold/60 transition-colors flex items-center gap-2 disabled:opacity-60"
                        >
                          {alreadyBookmarked ? <Check size={14} /> : <Bookmark size={14} />}
                          <span>{alreadyBookmarked ? t.bookmarked : t.saveBookmark}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="bg-ink-surface border border-ink-border rounded-2xl p-8 md:p-10 max-w-2xl w-full space-y-6">
            <div className="flex items-center gap-4 border-b border-ink-border pb-5">
              {mode === GameMode.CREATOR ? (
                <Feather className="text-amber-gold w-7 h-7 shrink-0" />
              ) : (
                <BookOpen className="text-amber-gold w-7 h-7 shrink-0" />
              )}
              <h1 className="text-2xl md:text-3xl font-display font-bold text-parchment">
                {mode === GameMode.CREATOR ? t.worldBuilder : t.adaptationStudio}
              </h1>
            </div>

            {errorBanner && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-garnet/15 border border-garnet/50 text-parchment text-sm flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle size={18} className="text-garnet shrink-0 mt-0.5" />
                  <span>{errorBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="text-parchment-muted hover:text-parchment"
                  aria-label={t.close}
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <div className="space-y-5">
              {mode === GameMode.CREATOR ? (
                <>
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-parchment-muted">
                      {t.genre}
                    </label>
                    <input
                      type="text"
                      placeholder={t.genrePlaceholder}
                      value={creatorConfig.genre}
                      onChange={(e) =>
                        setCreatorConfig({ ...creatorConfig, genre: e.target.value })
                      }
                      className="w-full bg-obsidian border border-ink-border rounded-xl px-4 py-3 text-sm text-parchment placeholder:text-parchment-muted/60 focus:border-amber-gold outline-none transition-colors"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-parchment-muted">
                      {t.setting}
                    </label>
                    <textarea
                      placeholder={t.setting}
                      value={creatorConfig.setting}
                      onChange={(e) =>
                        setCreatorConfig({ ...creatorConfig, setting: e.target.value })
                      }
                      className="w-full bg-obsidian border border-ink-border rounded-xl px-4 py-3 text-sm text-parchment placeholder:text-parchment-muted/60 focus:border-amber-gold outline-none h-28 resize-none transition-colors"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-parchment-muted">
                      {t.protagonist}
                    </label>
                    <input
                      type="text"
                      placeholder={t.protagonistPlaceholder}
                      value={creatorConfig.protagonist}
                      onChange={(e) =>
                        setCreatorConfig({ ...creatorConfig, protagonist: e.target.value })
                      }
                      className="w-full bg-obsidian border border-ink-border rounded-xl px-4 py-3 text-sm text-parchment placeholder:text-parchment-muted/60 focus:border-amber-gold outline-none transition-colors"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-parchment-muted">
                      {t.toneLabel}
                    </label>
                    <input
                      type="text"
                      placeholder={t.tonePlaceholder}
                      value={creatorConfig.tone}
                      onChange={(e) =>
                        setCreatorConfig({ ...creatorConfig, tone: e.target.value })
                      }
                      className="w-full bg-obsidian border border-ink-border rounded-xl px-4 py-3 text-sm text-parchment placeholder:text-parchment-muted/60 focus:border-amber-gold outline-none transition-colors"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-parchment-muted">
                      {t.sourceMaterial}
                    </label>
                    <div className="flex gap-3">
                      <input
                        type="text"
                        placeholder={t.sourcePlaceholder}
                        value={adaptConfig.sourceMaterial}
                        onChange={(e) =>
                          setAdaptConfig({ ...adaptConfig, sourceMaterial: e.target.value })
                        }
                        className="flex-1 bg-obsidian border border-ink-border rounded-xl px-4 py-3 text-sm text-parchment placeholder:text-parchment-muted/60 focus:border-amber-gold outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={handleAnalyzeChapters}
                        disabled={loading || !adaptConfig.sourceMaterial.trim()}
                        title={t.analyzeChapters}
                        className="min-h-[44px] px-4 bg-ink-elevated border border-ink-border text-amber-gold rounded-xl hover:border-amber-gold transition-colors disabled:opacity-50 flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        <Search size={16} />
                        <span className="hidden sm:inline">{t.analyzeChapters}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-parchment-muted">
                      {t.deviationLabel}
                    </label>
                    <div className="relative">
                      <textarea
                        placeholder={t.deviationPlaceholder}
                        value={adaptConfig.deviationPoint}
                        onChange={(e) =>
                          setAdaptConfig({ ...adaptConfig, deviationPoint: e.target.value })
                        }
                        className="w-full bg-obsidian border border-ink-border rounded-xl px-4 py-3 pr-14 text-sm text-parchment placeholder:text-parchment-muted/60 focus:border-amber-gold outline-none h-32 resize-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={handleRegenerateTwist}
                        disabled={loading || !adaptConfig.sourceMaterial.trim()}
                        title="Generate another What-if twist"
                        aria-label="Generate another What-if twist"
                        className="absolute bottom-3 right-3 min-w-[38px] min-h-[38px] flex items-center justify-center bg-ink-elevated border border-ink-border rounded-lg text-amber-gold hover:border-amber-gold transition-colors disabled:opacity-50"
                      >
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* AU Format & Narrative POV Selectors */}
              <div className="space-y-3 pt-2 border-t border-ink-border/70">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-parchment-muted">
                    {t.tropeLabel}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(TROPE_LABELS[uiLang]) as AuTrope[]).map((tropeKey) => (
                      <button
                        key={tropeKey}
                        type="button"
                        onClick={() => setActiveTrope(tropeKey)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                          activeTrope === tropeKey
                            ? 'bg-amber-gold/15 border-amber-gold text-amber-gold'
                            : 'bg-obsidian border-ink-border text-parchment-muted hover:text-parchment'
                        }`}
                      >
                        {TROPE_LABELS[uiLang][tropeKey]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-parchment-muted">
                    {t.povLabel}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(POV_LABELS[uiLang]) as NarrativePov[]).map((povKey) => (
                      <button
                        key={povKey}
                        type="button"
                        onClick={() => setActivePov(povKey)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                          activePov === povKey
                            ? 'bg-amber-gold/15 border-amber-gold text-amber-gold'
                            : 'bg-obsidian border-ink-border text-parchment-muted hover:text-parchment'
                        }`}
                      >
                        {POV_LABELS[uiLang][povKey]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 pt-4 border-t border-ink-border">
                <button
                  type="button"
                  onClick={() => {
                    setErrorBanner(null);
                    setMode(GameMode.HOME);
                  }}
                  className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-parchment-muted hover:text-parchment transition-colors flex items-center gap-1.5"
                >
                  <ChevronLeft size={16} />
                  <span>{t.cancel}</span>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleLaunchFromStudio()}
                  className="min-h-[44px] px-7 py-3 rounded-xl font-semibold text-sm bg-amber-gold text-obsidian hover:bg-amber-gold/90 transition-colors flex items-center gap-2.5 disabled:opacity-60 whitespace-nowrap"
                >
                  {loading ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      <span>{loadingLabel || t.thinking}</span>
                    </>
                  ) : (
                    <>
                      <Play size={16} />
                      <span>
                        {mode === GameMode.CREATOR ? t.initialize : t.forgeNarrative}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-obsidian text-parchment flex flex-col md:flex-row font-sans">
      {/* Left Sidebar HUD */}
      <aside className="no-print w-full md:w-80 bg-ink-surface border-b md:border-b-0 md:border-r border-ink-border p-5 flex flex-col md:h-screen md:sticky md:top-0 shrink-0 gap-5 overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMode(GameMode.HOME)}
            className="font-display font-bold text-base text-amber-gold hover:text-amber-gold/80 transition-colors text-left truncate flex items-center gap-1.5"
          >
            <GitBranch size={16} className="shrink-0" />
            <span className="truncate">{t.title}</span>
          </button>
          <button
            type="button"
            onClick={() => setUiLang(uiLang === 'en' ? 'ru' : 'en')}
            className="px-2.5 py-1 rounded-md bg-ink-elevated border border-ink-border text-xs font-semibold text-parchment-muted hover:text-parchment transition-colors"
          >
            {uiLang.toUpperCase()}
          </button>
        </div>

        <StatsPanel
          stats={gameState.stats}
          world={gameState.world}
          labels={t.stats}
          onUseItem={handleUseItem}
          onOpenMap={() => setShowMap(true)}
        />

        <div className="mt-auto space-y-3 pt-4 border-t border-ink-border">
          <div>
            <label className="text-xs text-parchment-muted font-medium flex items-center justify-between gap-2 mb-2">
              <span className="flex items-center gap-1.5">
                <Volume2 size={13} />
                <span>{t.tone}</span>
              </span>
              <span className="text-parchment font-semibold">
                {t.tones[gameState.narratorTone + 2]}
              </span>
            </label>
            <input
              type="range"
              min="-2"
              max="2"
              step="1"
              value={gameState.narratorTone}
              onChange={(e) =>
                setGameState((s) => ({
                  ...s,
                  narratorTone: parseInt(e.target.value, 10),
                }))
              }
              className="w-full h-1.5 bg-obsidian rounded-lg appearance-none cursor-pointer accent-amber-gold"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsImageGenEnabled(!isImageGenEnabled)}
            className={`w-full min-h-[40px] py-2 px-3 text-xs font-semibold rounded-lg border transition-colors flex items-center justify-center gap-2 ${
              isImageGenEnabled
                ? 'bg-amber-gold/15 border-amber-gold text-amber-gold'
                : 'bg-ink-elevated border-ink-border text-parchment-muted hover:text-parchment'
            }`}
          >
            <ImageIcon size={14} />
            <span>{isImageGenEnabled ? t.visualsOn : t.visualsOff}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleManualSave}
              className="min-h-[40px] py-2 px-3 text-xs font-semibold bg-ink-elevated border border-ink-border rounded-lg text-parchment hover:border-amber-gold/60 flex items-center justify-center gap-1.5 transition-colors"
            >
              {saveNotice ? <Check size={14} className="text-emerald-400" /> : <Save size={14} />}
              <span>{saveNotice ? t.savedToast : t.saveBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode(GameMode.HOME);
                setErrorBanner(null);
              }}
              className="min-h-[40px] py-2 px-3 text-xs font-semibold bg-ink-elevated border border-ink-border rounded-lg text-parchment-muted hover:text-parchment flex items-center justify-center gap-1.5 transition-colors"
            >
              <ChevronLeft size={14} />
              <span>{t.reset}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Narrative Workspace */}
      <main className="flex-1 flex flex-col min-h-screen md:h-screen relative bg-obsidian">
        {showMap && (
          <MapModal
            hierarchy={gameState.world.locationHierarchy}
            current={gameState.world.currentLocation}
            labels={t.mapLabels}
            onClose={() => setShowMap(false)}
          />
        )}

        {/* Fork Timeline Modal */}
        {forkDraft.open && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
            onClick={() => setForkDraft({ open: false, chronicleIndex: null, twistPrompt: '' })}
            role="dialog"
            aria-modal="true"
            aria-label={t.forkModalTitle}
          >
            <form
              onSubmit={(e) => void handleExecuteFork(e)}
              onClick={(e) => e.stopPropagation()}
              className="bg-ink-surface border border-ink-border w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-ink-border bg-ink-elevated flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-amber-gold flex items-center gap-2">
                  <GitBranch size={18} />
                  <span>{t.forkModalTitle}</span>
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setForkDraft({ open: false, chronicleIndex: null, twistPrompt: '' })
                  }
                  aria-label={t.close}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-parchment-muted hover:text-parchment"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-sm text-parchment-muted leading-relaxed">
                  {t.forkModalSubtitle}
                </p>
                <textarea
                  autoFocus
                  value={forkDraft.twistPrompt}
                  onChange={(e) =>
                    setForkDraft((prev) => ({ ...prev, twistPrompt: e.target.value }))
                  }
                  placeholder={t.forkPromptPlaceholder}
                  className="w-full bg-obsidian border border-ink-border rounded-xl px-4 py-3 text-sm text-parchment placeholder:text-parchment-muted/60 focus:border-amber-gold outline-none h-28 resize-none"
                />
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForkDraft({ open: false, chronicleIndex: null, twistPrompt: '' })
                    }
                    className="min-h-[40px] px-4 py-2 text-xs font-semibold text-parchment-muted hover:text-parchment"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={!forkDraft.twistPrompt.trim() || loading}
                    className="min-h-[40px] px-5 py-2 rounded-lg bg-amber-gold text-obsidian font-semibold text-xs hover:bg-amber-gold/90 transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    <GitBranch size={14} />
                    <span>{t.forkLaunch}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Compiled Story Draft Modal */}
        {compiledStory && (
          <div
            className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-sm p-6 md:p-10 overflow-y-auto flex flex-col items-center"
            role="dialog"
            aria-modal="true"
            aria-label={t.compiledModalTitle}
          >
            <div className="max-w-3xl w-full bg-ink-surface border border-ink-border rounded-2xl p-6 md:p-10 space-y-6 my-auto">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink-border pb-4">
                <span className="text-xs font-semibold text-amber-gold flex items-center gap-2">
                  <Feather size={15} />
                  <span>{t.compiledModalTitle}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyCompiledStory()}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-ink-elevated border border-ink-border hover:border-amber-gold text-xs font-semibold text-parchment flex items-center gap-1.5"
                  >
                    {copiedStory ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    <span>{copiedStory ? t.copiedToast : t.copyStory}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCompiledMd}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-gold text-obsidian text-xs font-semibold hover:bg-amber-gold/90 flex items-center gap-1.5"
                  >
                    <Download size={14} />
                    <span>{t.downloadStoryMd}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompiledStory(null)}
                    aria-label={t.close}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-parchment-muted hover:text-parchment"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <h2 className="text-2xl md:text-3xl font-display font-bold text-parchment">
                  {compiledStory.title}
                </h2>
                {compiledStory.premise && (
                  <p className="font-serif italic text-base text-amber-gold border-b border-ink-border pb-4">
                    {compiledStory.premise}
                  </p>
                )}
                <div className="font-serif text-[16px] text-parchment leading-[1.85] whitespace-pre-line max-h-[55vh] overflow-y-auto pr-2">
                  {compiledStory.body}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* World Bible & Character Log Modal */}
        {showBibleDrawer && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
            onClick={() => setShowBibleDrawer(false)}
            role="dialog"
            aria-modal="true"
            aria-label={t.worldBibleTitle}
          >
            <div
              className="bg-ink-surface border border-ink-border w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-ink-border bg-ink-elevated flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-amber-gold flex items-center gap-2">
                  <BookMarked size={18} />
                  <span>{t.worldBibleTitle}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setShowBibleDrawer(false)}
                  aria-label={t.close}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-parchment-muted hover:text-parchment"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-6">
                <div>
                  <h3 className="text-xs font-semibold text-amber-gold mb-2">
                    {t.characterStateTitle}
                  </h3>
                  <p className="font-serif text-sm text-parchment leading-relaxed bg-ink-elevated p-4 rounded-xl border border-ink-border">
                    {gameState.characterLog}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-amber-gold mb-2">
                    {t.worldBibleTitle}
                  </h3>
                  <p className="font-serif text-sm text-parchment-muted leading-relaxed whitespace-pre-line">
                    {gameState.worldBible}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Fullscreen Image Lightbox */}
        {fullScreenImage && isSafeImageSrc(fullScreenImage) && (
          <div
            className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-6 md:p-10"
            onClick={() => setFullScreenImage(null)}
            role="dialog"
            aria-modal="true"
          >
            <img
              src={fullScreenImage}
              alt="Scene illustration"
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[78vh] object-contain rounded-xl border border-ink-border"
              onClick={(e) => e.stopPropagation()}
            />
            <div className="mt-6 flex gap-4">
              <a
                href={fullScreenImage}
                download="whatif-scene.png"
                className="min-h-[44px] flex items-center gap-2 bg-amber-gold text-obsidian px-6 py-2.5 rounded-lg font-semibold text-sm hover:bg-amber-gold/90 transition-colors"
                onClick={(e) => e.stopPropagation()}
              >
                <Download size={16} />
                <span>{t.download}</span>
              </a>
              <button
                type="button"
                className="min-h-[44px] flex items-center gap-2 bg-ink-elevated text-parchment border border-ink-border px-6 py-2.5 rounded-lg font-semibold text-sm hover:border-parchment-muted transition-colors"
                onClick={() => setFullScreenImage(null)}
              >
                <X size={16} />
                <span>{t.close}</span>
              </button>
            </div>
          </div>
        )}

        {/* Chronicle Modal with Timeline Forking & Fanfic Compiler */}
        {showChronicle && (
          <div className="fixed inset-0 z-50 bg-obsidian p-6 md:p-12 overflow-y-auto flex flex-col print-only-prose">
            <div className="max-w-3xl mx-auto w-full space-y-8 pb-20">
              <div className="no-print flex flex-wrap justify-between items-center gap-4 border-b border-ink-border pb-5">
                <h2 className="text-2xl md:text-3xl font-display font-bold text-amber-gold">
                  {t.chronicleTitle}
                </h2>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={compilingStory || gameState.chronicle.length === 0}
                    onClick={() => void handleCompileStory()}
                    className="min-h-[40px] flex items-center gap-2 bg-amber-gold text-obsidian px-4 py-2 rounded-lg text-xs font-semibold hover:bg-amber-gold/90 transition-colors disabled:opacity-50"
                  >
                    {compilingStory ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Feather size={15} />
                    )}
                    <span>{compilingStory ? t.compilingStory : t.compileStoryBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[40px] flex items-center gap-2 bg-ink-surface text-parchment hover:border-amber-gold px-4 py-2 rounded-lg border border-ink-border transition-colors text-xs font-semibold"
                  >
                    <Printer size={15} />
                    <span>{t.export}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowChronicle(false)}
                    aria-label={t.close}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-parchment-muted hover:text-parchment"
                  >
                    <X size={22} />
                  </button>
                </div>
              </div>

              <div className="space-y-8">
                {gameState.chronicle.map((e, i) => (
                  <div
                    key={i}
                    className={
                      e.type === 'choice'
                        ? 'px-5 py-3.5 rounded-xl bg-ink-surface border border-amber-gold/30'
                        : 'text-parchment space-y-3'
                    }
                  >
                    <p
                      className={`font-serif text-base md:text-lg leading-relaxed whitespace-pre-line ${
                        e.type === 'choice' ? 'italic text-amber-gold' : ''
                      }`}
                    >
                      {e.type === 'choice' ? `› ${e.text}` : e.text}
                    </p>
                    {e.image && isSafeImageSrc(e.image) && (
                      <img
                        src={e.image}
                        alt="Chronicle scene"
                        referrerPolicy="no-referrer"
                        onClick={() => setFullScreenImage(e.image!)}
                        className="w-full max-h-[420px] object-cover rounded-xl mt-4 border border-ink-border cursor-zoom-in"
                      />
                    )}
                    {e.type === 'narrative' && (
                      <div className="no-print flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setForkDraft({ open: true, chronicleIndex: i, twistPrompt: '' })
                          }
                          className="text-xs font-medium text-parchment-muted hover:text-amber-gold flex items-center gap-1.5 transition-colors py-1"
                        >
                          <GitBranch size={13} />
                          <span>{t.forkFromHere}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Active Story Header */}
        <div className="no-print border-b border-ink-border bg-obsidian/90 backdrop-blur-sm px-6 md:px-10 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs font-medium text-parchment-muted flex items-center gap-2 min-w-0">
            <span className="font-mono tabular-nums text-amber-gold font-semibold">
              {t.chapterLabel} {gameState.world.chapter}
            </span>
            {activeBranchLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-parchment">{activeBranchLabel}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="truncate">{gameState.world.currentLocation}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading || gameState.chronicle.length === 0}
              onClick={() =>
                setForkDraft({
                  open: true,
                  chronicleIndex: gameState.chronicle.length - 1,
                  twistPrompt: '',
                })
              }
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-ink-surface border border-amber-gold/40 hover:border-amber-gold text-xs font-medium text-amber-gold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <GitBranch size={14} />
              <span>{t.forkNowBtn}</span>
            </button>
            {gameState.lastImagePrompt && (
              <button
                type="button"
                disabled={imageLoading}
                onClick={() => void attachSceneImage(gameState.lastImagePrompt!)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-ink-surface border border-ink-border hover:border-amber-gold/60 text-xs font-medium text-parchment flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {imageLoading ? (
                  <Loader2 size={14} className="animate-spin text-amber-gold" />
                ) : (
                  <ImageIcon size={14} className="text-amber-gold" />
                )}
                <span className="hidden sm:inline">
                  {imageLoading ? t.generatingVisual : t.genVisual}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowBibleDrawer(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-ink-surface border border-ink-border hover:border-amber-gold/60 text-xs font-medium text-parchment flex items-center gap-1.5 transition-colors"
            >
              <BookMarked size={14} />
              <span className="hidden sm:inline">{t.worldBibleBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowChronicle(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-ink-surface border border-ink-border hover:border-amber-gold/60 text-xs font-medium text-parchment flex items-center gap-1.5 transition-colors"
            >
              <History size={14} />
              <span>{t.showChronicle}</span>
            </button>
          </div>
        </div>

        {/* Prose & Scene Scroll Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 md:px-12 py-8">
          <div className="max-w-3xl mx-auto space-y-8">
            {errorBanner && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-garnet/15 border border-garnet/50 text-parchment text-sm flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle size={18} className="text-garnet shrink-0" />
                  <span>{errorBanner}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {retryAction && (
                    <button
                      type="button"
                      onClick={retryAction}
                      className="px-3 py-1.5 rounded-md bg-garnet text-white text-xs font-semibold hover:bg-garnet-deep transition-colors"
                    >
                      {t.retry}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setErrorBanner(null)}
                    aria-label={t.close}
                    className="text-parchment-muted hover:text-parchment p-1"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            )}

            {gameState.sceneImage && isSafeImageSrc(gameState.sceneImage) && (
              <div className="relative group rounded-xl overflow-hidden border border-ink-border">
                <img
                  src={gameState.sceneImage}
                  alt="Current scene illustration"
                  referrerPolicy="no-referrer"
                  onClick={() => setFullScreenImage(gameState.sceneImage!)}
                  className="w-full max-h-[380px] object-cover cursor-zoom-in"
                />
                <div className="absolute top-3 right-3 p-2 bg-black/60 backdrop-blur-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  <Maximize2 size={16} className="text-white" />
                </div>
              </div>
            )}

            <TypewriterText
              text={gameState.history[gameState.history.length - 1]?.text || ''}
              skipLabel={t.skipTyping}
              onComplete={() => setIsTyping(false)}
            />

            {loading && (
              <div className="py-6 text-amber-gold flex items-center gap-3 text-sm font-medium">
                <Loader2 className="animate-spin" size={18} />
                <span>{loadingLabel || t.thinking}</span>
              </div>
            )}
          </div>
        </div>

        {/* Choices & Custom Direction Footer */}
        <div className="no-print border-t border-ink-border bg-ink-surface/60 backdrop-blur-sm px-6 md:px-12 py-5">
          <div className="max-w-3xl mx-auto space-y-3">
            {!loading && !isTyping && gameState.choices.length > 0 && (
              <div className="grid grid-cols-1 gap-2.5">
                {gameState.choices.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => void handleChoice(c)}
                    className={`min-h-[46px] px-5 py-3 rounded-xl border text-left transition-colors flex justify-between items-center gap-4 group ${
                      c.type === 'dramatic'
                        ? 'bg-garnet/10 border-amber-gold/50 text-parchment hover:border-amber-gold'
                        : 'bg-ink-surface border-ink-border text-parchment/90 hover:border-parchment-muted'
                    }`}
                  >
                    <span className="font-serif text-[15px] leading-snug">{c.text}</span>
                    <ArrowRight
                      size={16}
                      className="text-amber-gold opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0"
                    />
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmitCustomAction} className="flex gap-2.5 pt-1">
              <input
                type="text"
                disabled={loading}
                value={customAction}
                onChange={(e) => setCustomAction(e.target.value)}
                placeholder={t.customActionPlaceholder}
                className="flex-1 min-h-[44px] bg-obsidian border border-ink-border rounded-xl px-4 py-2.5 text-sm text-parchment placeholder:text-parchment-muted/60 focus:border-amber-gold outline-none transition-colors disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={loading || !customAction.trim()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-gold text-obsidian font-semibold text-sm hover:bg-amber-gold/90 transition-colors disabled:opacity-50 flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Send size={15} />
                <span>{t.sendAction}</span>
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
