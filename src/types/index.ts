import type { Questionnaire } from '../profile/questionnaire';
export type ActivityGoal = 'walk' | 'cafe_bar' | 'expo_cinema' | 'trip_outdoors' | 'boardgames' | 'sport' | 'other';
export type Gender = 'male' | 'female' | 'not_specified';
export type PreferredGender = 'all' | 'male' | 'female';
export type CasualPace = 'chat_first' | 'coffee_first' | 'direct';

export const CASUAL_PACE_INFO: Record<CasualPace, { emoji: string; label: string; hint: string }> = {
  chat_first: {
    emoji: '💬',
    label: 'Сначала пообщаться в чате',
    hint: 'Немного узнать друг друга в переписке, прежде чем куда-то идти'
  },
  coffee_first: {
    emoji: '☕',
    label: 'Сначала кофе в людном месте',
    hint: 'Встретиться вживую в спокойном месте и проверить симпатию'
  },
  direct: {
    emoji: '⚡',
    label: 'Без долгих переписок',
    hint: 'Сразу к делу, если обоим всё подходит'
  }
};
// cafe_bar («Кофе, бар») и expo_cinema («Арт, кино») — прежние общие типы: их разделили на кафе, бар, ресторан
// и выставку, музей, кино, остались для старых сходок
export type EventCategory = 'walk' | 'cafe' | 'bar' | 'restaurant' | 'exhibition' | 'museum' | 'cinema' | 'cafe_bar' | 'expo_cinema' | 'trip_outdoors' | 'boardgames' | 'sport' | 'relax' | 'learn' | 'support' | 'other';

export interface AgeRange {
  min: number;
  max: number;
}

export interface GoalConfig {
  id: ActivityGoal;
  label: string;
  emoji: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

// Цвета бейджей построены на палитре и сами подстраиваются под светлую/тёмную тему.
// Классы записаны целиком, чтобы Tailwind их увидел
const BADGES = {
  terracotta: { badgeBg: 'bg-zine-terracotta/10', badgeText: 'text-zine-terracotta', badgeBorder: 'border-zine-terracotta/25' },
  mustard: { badgeBg: 'bg-zine-mustard/15', badgeText: 'text-zine-mustardInk', badgeBorder: 'border-zine-mustard/30' },
  plum: { badgeBg: 'bg-zine-plum/10', badgeText: 'text-zine-plum', badgeBorder: 'border-zine-plum/25' },
  sage: { badgeBg: 'bg-zine-sage/15', badgeText: 'text-zine-sage', badgeBorder: 'border-zine-sage/30' },
  sky: { badgeBg: 'bg-zine-sky/10', badgeText: 'text-zine-sky', badgeBorder: 'border-zine-sky/25' },
  blush: { badgeBg: 'bg-zine-blush/15', badgeText: 'text-zine-terracotta', badgeBorder: 'border-zine-blush/30' }
};
const badge = (color: keyof typeof BADGES) => BADGES[color];

export const GOALS_CONFIG: Record<ActivityGoal, GoalConfig> = {
  cafe_bar: { id: 'cafe_bar', label: 'Кафе или бар', emoji: '☕️', ...badge('mustard') },
  walk: { id: 'walk', label: 'Погулять по городу', emoji: '🚶', ...badge('terracotta') },
  expo_cinema: { id: 'expo_cinema', label: 'Выставка или кино', emoji: '🎨', ...badge('plum') },
  trip_outdoors: { id: 'trip_outdoors', label: 'За город, природа', emoji: '🌲', ...badge('sage') },
  boardgames: { id: 'boardgames', label: 'Настолки', emoji: '🎲', ...badge('sky') },
  sport: { id: 'sport', label: 'Спорт, вело', emoji: '🚴', ...badge('sky') },
  other: { id: 'other', label: 'Своя идея', emoji: '✨', ...badge('blush') }
};

// Цель для показа: у «Своей идеи» подпись берём ту, что вписал человек
export const goalOf = (goal: ActivityGoal, customGoal?: string): GoalConfig => {
  const cfg = GOALS_CONFIG[goal] || GOALS_CONFIG.walk;
  return goal === 'other' && customGoal?.trim() ? { ...cfg, label: customGoal.trim() } : cfg;
};

// Все цели человека (старые анкеты хранят только одну)
export const goalsOf = (u: { goal: ActivityGoal; goals?: ActivityGoal[]; customGoal?: string }) =>
  (u.goals?.length ? u.goals : [u.goal]).filter((g) => GOALS_CONFIG[g]).map((g) => goalOf(g, u.customGoal));

// Общие интересы со мной («Своя идея» не в счёт — у каждого она своя)
export const commonGoalIds = (u: { goal: ActivityGoal; goals?: ActivityGoal[] }, myGoals?: ActivityGoal[]) => {
  const mine = new Set<ActivityGoal>((myGoals || []).filter((g) => g !== 'other'));
  return (u.goals?.length ? u.goals : [u.goal]).filter((g) => mine.has(g));
};

export const EVENT_CATEGORIES_CONFIG: Record<EventCategory, { label: string; emoji: string; badgeBg: string; badgeText: string }> = {
  cafe: { label: 'Кафе', emoji: '☕️', ...badge('mustard') },
  bar: { label: 'Бар', emoji: '🍸', ...badge('plum') },
  restaurant: { label: 'Ресторан', emoji: '🍽', ...badge('terracotta') },
  exhibition: { label: 'Выставка', emoji: '🖼', ...badge('plum') },
  museum: { label: 'Музей', emoji: '🏛', ...badge('plum') },
  cinema: { label: 'Кино', emoji: '🎬', ...badge('plum') },
  walk: { label: 'Прогулка', emoji: '🚶', ...badge('terracotta') },
  sport: { label: 'Спорт', emoji: '🚴', ...badge('sky') },
  trip_outdoors: { label: 'За город', emoji: '🌲', ...badge('sage') },
  boardgames: { label: 'Настолки', emoji: '🎲', ...badge('sky') },
  relax: { label: 'Релакс', emoji: '🧖', ...badge('sage') },
  learn: { label: 'Просвещение', emoji: '🧭', ...badge('mustard') },
  support: { label: 'Поныть', emoji: '🫂', ...badge('blush') },
  other: { label: 'Своя идея', emoji: '✨', ...badge('blush') },
  cafe_bar: { label: 'Кофе, бар', emoji: '☕️', ...badge('mustard') },
  expo_cinema: { label: 'Арт, кино', emoji: '🎨', ...badge('plum') }
};

// Старые категории → на какую из новых менять при правке сходки. В форме и фильтрах их не предлагаем
export const LEGACY_CATEGORIES: Partial<Record<EventCategory, EventCategory>> = { cafe_bar: 'cafe', expo_cinema: 'exhibition' };
export const isLegacyCategory = (c: EventCategory) => c in LEGACY_CATEGORIES;

// Форма сходки: чипы по рядам, один ряд — одна группа (посидеть, культура, подвигаться, игры и знания, по душам).
// «Свою идею» форма добавляет отдельным рядом
export const EVENT_CATEGORY_ROWS: EventCategory[][] = [
  ['cafe', 'bar', 'restaurant'],
  ['exhibition', 'museum', 'cinema'],
  ['walk', 'sport', 'trip_outdoors'],
  ['boardgames', 'learn'],
  ['relax', 'support']
];

// Категория сходки для показа: у «Своей идеи» подпись берём ту, что вписал автор
// «Компания собирается · уже N»: ещё не началась, идут меньше трёх (с организатором), есть места и это не «на двоих»
export const GATHERING_BELOW = 3;
export const isGathering = (ev: { dateTime: string | Date; participantsCount: number; maxParticipants?: number }) => {
  const n = ev.participantsCount || 1;
  return n < GATHERING_BELOW && new Date(ev.dateTime).getTime() > Date.now() && ev.maxParticipants !== 2 && (!ev.maxParticipants || n < ev.maxParticipants);
};

export const eventCategoryOf = (ev: { category: EventCategory; customCategory?: string }) => {
  const cfg = EVENT_CATEGORIES_CONFIG[ev.category] || EVENT_CATEGORIES_CONFIG.walk;
  return ev.category === 'other' && ev.customCategory?.trim() ? { ...cfg, label: ev.customCategory.trim() } : cfg;
};

export type LiveStatus = { want: string; offer: string; expiresAt: string };

export interface CityStatus {
  cityId: string;
  cityName: string;
  center: [number, number]; // [lat, lng]
  cityCount: number;
  cityGoal: number;
  ignited: boolean;
  radiusKm: number;
  inCity: string;
}

export interface BelarusCityCluster {
  cityId: string;
  cityName: string;
  coords: [number, number]; // [lat, lng]
  count: number;
  goal: number;
  ignited: boolean;
}

export interface UserProfile {
  questionnaire?: Questionnaire;
  id: string;
  telegramId: number;
  username?: string;
  firstName: string;
  lastName?: string;
  avatarUrl: string;
  bio: string;
  goal: ActivityGoal;
  goals?: ActivityGoal[];
  customGoal?: string; // своя идея, когда среди целей есть 'other'
  goesWith?: GoesWith; // «Обычно хожу»
  isEmpath?: boolean;  // «🫶 Эмпат» — отметил(а) сам(а) в анкете
  ventUntil?: string;  // «🫂 Хочется поныть» — до этого времени (приходит только эмпатам)
  age: number;
  gender: Gender;
  preferredGender: PreferredGender;
  preferredAgeRange: AgeRange;
  openToSerious?: boolean;   // приватная отметка в своей анкете: «❤️ Серьёзные отношения»
  openToCasual?: boolean;    // приватная отметка в своей анкете: «🔥 Близость без обязательств»
  casualPace?: CasualPace;   // выбранный темп близости в своей анкете
  mutualSerious?: boolean;   // приходит с сервера только когда «❤️ Серьёзные отношения» отмечено у обоих
  coordinates?: [number, number]; // [lat, lng], отсутствуют при скрытой метке
  areaName?: string;
  frequentCityIds?: string[];
  cityId?: string;
  cityName?: string;
  isTourist?: boolean;
  hasAgreedToRules?: boolean;
  blockedUsers?: number[];
  distanceMeters?: number;
  lastActiveAt?: string;
  iLiked?: boolean;   // я нажал 👋 «Пообщаться»
  likedMe?: boolean;  // мне нажали 👋
  isMatch?: boolean;  // оба нажали 👋 — на связи, можно писать
  liveStatus?: LiveStatus;
  availableUntil?: string; // «⚡ Хочу сейчас» — до этого времени
  isGuide?: boolean;       // «🧭 Покажу город» — местный гид-волонтёр
  isSupporter?: boolean;   // «🍩 Кормлю ГУЛЯЙ-Печку» — отметил после доната
  isBuddy?: boolean;       // «🌟 Бадди ГУЛЯЙ!» — волонтёр-помощник проекта (/buddy @ник)
  hostedCount?: number;    // сколько сходок провёл(а) — считаются только состоявшиеся
  attendedCount?: number;  // прошедшие сходки с участием человека, включая свои, без отметки «Не пришёл(ла)»
  hostActive?: boolean;    // «🔥 Майстар Сходак»
  invitedCount?: number;   // сколько друзей привёл («🤗 Сябр ГУЛЯЙ!» от 1, «👑 Зорка ГУЛЯЙ!» от 3)
  guideAbout?: string;     // что может показать
  activeRecently?: boolean; // заходил(а) за последние 3 дня
  why?: string[];           // «почему показан»: общие планы и сходки (сервер)
  sharedAnswers?: Pick<Questionnaire, 'topics' | 'companySizes' | 'budget'>;
  wishKinds?: { kind: string; sport?: string; name: string }[]; // общие «Хочу сходить» — нажать и увидеть, кто ещё хочет (у «Своего» текст в sport)
  photos?: string[];        // ещё до 5 фото в анкете (адреса на сервере)
  plusLook?: { material: 'cotton' | 'linen' | 'tram' | 'kraft'; badge: boolean };
  anyaPlaster?: AnyaPlasterPublic; // Пластырь от Ани и цветные закладки (приходит только когда включено)
}

export type PlasterTabKey = 'vibe' | 'unmasked' | 'key';

export interface AnyaPlasterPublic {
  plasterPhrase: string;
  hasOpennessWing?: boolean;
  source?: 'auto_seed' | 'auto_live' | 'interview';
  vibe?: {
    title: string;
    body: string;
    traits: string[];
    ticketStamp: string;
    visible?: boolean;
  };
  unmasked?: {
    include: boolean;
    title: string;
    facet1Label: string;
    facet1Text: string;
    facet2Label: string;
    facet2Text: string;
    warmTruth: string;
    visible?: boolean;
  };
  key?: {
    title: string;
    body: string;
    starterTip: string;
    illustrationTheme: string;
    visible?: boolean;
  };
  seriousFacet?: string;
}

export interface AnyaPlasterOwn extends AnyaPlasterPublic {
  phraseAlternates: string[];
  hiddenByOwner?: boolean;
  interviewCompletedAt?: string;
}

// Фильтр людей: по цели, все или «🧭 Покажут город»
// venting — у кого сейчас «🫂 Хочется поныть» (статус видят только эмпаты)
export type GoalFilter = ActivityGoal | 'all' | 'guides' | 'empaths' | 'venting';

export const matchesGoalFilter = (u: UserProfile, filter: GoalFilter) =>
  filter === 'all'
    ? true
    : filter === 'guides'
    ? Boolean(u.isGuide)
    : filter === 'empaths'
    ? Boolean(u.isEmpath)
    : filter === 'venting'
    ? isVentingNow(u)
    : (u.goals?.length ? u.goals : [u.goal]).includes(filter);

// «⚡ Свободен сейчас» ещё действует?
export const isAvailableNow = (u?: { availableUntil?: string | null } | null) =>
  Boolean(u?.availableUntil && new Date(u.availableUntil).getTime() > Date.now());

export const formatTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';

// Сходки по времени: всё / сегодня / завтра / ближайшие выходные
export type EventWhen = 'all' | 'today' | 'tomorrow' | 'weekend';
export const EVENT_WHEN: [EventWhen, string][] = [
  ['all', 'Все'],
  ['today', 'Сегодня'],
  ['tomorrow', 'Завтра'],
  ['weekend', 'Выходные']
];

export const matchesWhen = (iso: string, when: EventWhen) => {
  if (when === 'all') return true;
  const d = new Date(iso);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const dayDiff = Math.floor((d.getTime() - start.getTime()) / 86400000);
  if (when === 'today') return dayDiff === 0;
  if (when === 'tomorrow') return dayDiff === 1;
  // Ближайшие суббота и воскресенье (если сегодня выходной — эти же)
  const dow = start.getDay(); // 0 — воскресенье, 6 — суббота
  const toSat = dow === 0 ? -1 : 6 - dow;
  return dayDiff >= toSat && dayDiff <= toSat + 1 && dayDiff >= 0;
};

// Пометки организатора: для кого сходка
export type EventTag = 'kids' | 'couples' | 'dogs' | 'empaths';
export const EVENT_TAGS: Record<EventTag, { label: string; emoji: string }> = {
  couples: { label: 'Удобно парами', emoji: '💑' },
  dogs: { label: 'Можно с собакой', emoji: '🐕' },
  empaths: { label: 'Только эмпаты', emoji: '🫶' },
  kids: { label: 'Можно с детьми', emoji: '👶' }
};

// Как человек идёт на сходку: сколько ведёт с собой и есть ли дети
export interface JoinOptions {
  guests: number;
  withKids: boolean;
  entryPoint?: 'bottom_notice' | 'smart_gather_bot';
}

// «Эмпат»: значок и подпись — в одном месте, чтобы легко поменять
export const EMPATH = { emoji: '🫶', label: 'Эмпат' };

// «🫂 Хочется поныть» ещё действует?
export const isVentingNow = (u?: { ventUntil?: string | null } | null) =>
  Boolean(u?.ventUntil && new Date(u.ventUntil).getTime() > Date.now());

// Правила сходки «🫂 Поныть» — показываем на карточке и подтверждаем при записи
export const SUPPORT_RULES = ['Не осуждаем и не даём советов, если не просят', 'Слушаем по очереди', 'Что сказано здесь, остаётся здесь'];

// Куда обращаться, если совсем тяжело
export const HELP_PHONE = '133';
export const HELP_URL = 'https://clck.ru/3MuBz2';

// Подборки от бота: как часто присылать
export type DigestFrequency = 'daily' | 'weekend' | 'weekly' | 'off';
export const DIGEST_OPTIONS: Record<DigestFrequency, { label: string; hint: string; emoji: string }> = {
  daily: { label: 'Каждый день', hint: 'утром: что сегодня и завтра', emoji: '📅' },
  weekend: { label: 'На выходные', hint: 'в четверг вечером', emoji: '🎉' },
  weekly: { label: 'Раз в неделю', hint: 'в понедельник утром', emoji: '🗓' },
  off: { label: 'Не присылать', hint: 'загляну в приложение', emoji: '🔕' }
};

// Район «приезжий»: раньше был «Я турист(ка) / не знаю города» — такие анкеты тоже считаем приезжими
export const TOURIST_AREA = 'В Минске проездом / не знаю города';
export const isTouristArea = (area?: string) => /турист|проездом/i.test(area || '');

// «Обычно хожу» в анкете
export type GoesWith = 'solo' | 'couple' | 'friends' | 'kids';
export const GOES_WITH: Record<GoesWith, { label: string; emoji: string }> = {
  solo: { label: 'Без компании', emoji: '🙂' },
  couple: { label: 'Парой', emoji: '💑' },
  friends: { label: 'Компанией', emoji: '👯' },
  kids: { label: 'С детьми', emoji: '👨‍👩‍👧' }
};

export interface EventExternal {
  platform: 'threads' | 'telegram' | 'web';
  url: string;
  authorName: string;
  authorHandle?: string;
  priceNote?: string;
  claimed?: boolean;
  myClaimPending?: boolean;
}

export const isUnclaimedExternal = (ev?: { external?: EventExternal } | null): boolean =>
  Boolean(ev?.external && !ev.external.claimed);

export interface EventSmartGather {
  mode: 'smart' | 'basic';
  scope?: 'city' | 'area';
  freeTrial?: boolean;
  requested?: boolean;
  approved?: boolean;
  matchedCount?: number;
  deliveredCount?: number;
}

export interface DemandPreviewData {
  active7d: number;
  active14d: number;
  total: number;
  followersCount: number;
  topAreas: Array<{ area: string; count: number }>;
  freeTrialsTotal: number;
  freeTrialsUsed: number;
  freeTrialsLeft: number;
}

export interface ForYouItem {
  event: AppEvent;
  reason: string;
  seen: boolean;
  personal?: boolean;
  wishId?: string;
}

export type TimeRequestSlot = 'late' | 'later_same_day' | 'weekday_evening' | 'weekend';

export interface MyTimeRequest {
  slot: TimeRequestSlot;
  note?: string;
  notify?: boolean;
}

export interface HostTimeRequestsSummary {
  total: number;
  slots: { slot: TimeRequestSlot; count: number }[];
  notes: string[];
}

export interface AppEvent {
  welcome?: string;
  watch?: 'remind'|'seat'|null;
  myTimeRequest?: MyTimeRequest | null;
  timeRequests?: HostTimeRequestsSummary;
  hostStats?: {seen:number;opened:number;joined:number;confirmed:number;attended:number|null};
  id: string;
  external?: EventExternal;
  smartGather?: EventSmartGather;
  isFollowingHost?: boolean;
  smartReason?: string;
  likesCount?: number;
  isLiked?: boolean;
  distanceMeters?: number; // от моего места из анкеты (сервер считает)
  title: string;
  description: string;
  category: EventCategory;
  customCategory?: string; // своя идея, когда category = 'other'
  tags?: EventTag[];
  locationName: string;
  cityId?: string;
  cityName?: string;
  isHidden?: boolean; // только модератору: сходка сейчас скрыта из общей ленты
  coordinates: [number, number]; // [lat, lng]
  dateTime: string;
  createdAt?: string;
  chatExpiresAt?: string;
  creator: {
    telegramId: number;
    name: string;
    username?: string;
    avatarUrl: string;
  };
  participantsCount: number; // занятые места — вместе с гостями
  groupsCount?: number;      // сколько записей (человек со своими гостями — одна)
  withKidsCount?: number;    // сколько записей с детьми
  maxParticipants: number;
  isJoined: boolean;
  myGuests?: number;         // сколько я веду с собой
  myWithKids?: boolean;
  myConfirmed?: boolean; // нажал(а) «Точно приду»
  byRequest?: boolean;   // «По записи»: организатор подтверждает каждого
  myPending?: boolean;   // заявка ждёт подтверждения организатора
  myApproved?: boolean;  // «По записи»: мою запись подтвердили — отменить можно только через организатора
  isOfficial?: boolean; // «⭐ От ГУЛЯЙ!» — сходка автора проекта
  placeId?: string;     // сходка в месте из «Мест»
  templateId?: string;  // по какому шаблону собрана
  durationMinutes?: number;
  extras?: Record<string, string>; // доп. поля шаблона: фильм, вид спорта, уровень…
  badges?: string[];    // метки из доп. полей: «🏓 Настольный теннис · любой уровень»
  photos?: string[];    // до 5 фото: адреса на сервере, первое — обложка
  isPaid?: boolean;     // платная (по умолчанию бесплатная)
  audienceGender?: AudienceGender; // для кого: все / только девушки / только мужчины
  ageMin?: number | null; // возраст «от» (пусто — любой)
  ageMax?: number | null; // возраст «до»
  notForMe?: string;    // почему мне нельзя записаться (модератор видит и сходки не для него)
  price?: number;       // примерно сколько, BYN с человека
  payTo?: PayTo;        // кому платят (нет поля — заведению)
  donation?: boolean;   // взнос организатору — донат по желанию
  payFor?: string;      // за что взнос: «аренда игр»
  participants?: Array<{
    telegramId: number;
    name: string;
    username?: string;
    avatarUrl: string;
    guests?: number;
    withKids?: boolean;
    confirmed?: boolean; // «✅ Точно приду» — значок у аватарки
    pending?: boolean;  // только организатору: заявка ждёт подтверждения
    approved?: boolean;  // «По записи»: организатор подтвердил
    joinedAt?: string;   // только организатору: когда записался
    noShow?: boolean;    // организатор отметил «Не пришёл(ла)» (приходит только организатору)
    buddy?: boolean;     // «👯 идут вместе»: пришёл по приглашению знакомого или позвал сам
  }>;
  buddyPairs?: number;   // организатору: сколько пар пришло по «👯 Пойдём вместе»
  comfort?: { short: string; lines: string[] }; // «Стесняешься идти?» — тем, кто ещё не был на сходках
  recruiting?: boolean;  // «Помощь в наборе»: до начала меньше 48 часов, а идут меньше трёх
  attendanceAnswer?: 'all' | 'marked'; // организатору: ответил ли «Все, кто записался, пришли?»
  host?: HostInfo;       // организатор: сколько сходок провёл и его значки
  weekly?: boolean;      // «🔁 Каждую субботу»: регулярная еженедельная встреча
  weeklyLabel?: string;  // готовая подпись дня недели («Каждую субботу»)
  weeklySeriesId?: string;
  welcomesSolo?: boolean; // «🤝 Встречу новичков на месте»: обещание организатора встретить тех, кто без компании
  repeat?: boolean;      // только в приложении: «Повторить» — открыть форму новой сходки с этими же данными
}

// Организатор: считаются только состоявшиеся сходки (пришли хотя бы двое)
export interface HostInfo {
  held: number;         // всего проведено
  active?: boolean;     // «🔥 Майстар Сходак»: три и больше сходок за два месяца
  supporter?: boolean;  // «🍩 Кормит ГУЛЯЙ-Печку»
  buddy?: boolean;      // «🌟 Бадди ГУЛЯЙ!» — волонтёр-помощник проекта
  invited?: number;     // сколько друзей привёл («🤗 Сябр ГУЛЯЙ!» от 1, «👑 Зорка ГУЛЯЙ!» от 3)
  excellent?: number;   // сколько раз гости поставили «😍 Отлично»
  followers?: number;   // сколько человек подписаны «🔔 Звать на встречи автора»
}
// «Организаторы месяца»
export interface MonthHost extends HostInfo {
  telegramId: number;
  excellent?: number;   // сколько раз участники поставили его сходкам «😍 Отлично»; плохие оценки публично не показываем
  name: string;
  avatarUrl: string;
}

// Кому платят на платной сходке: кассе или заведению (кино, кафе) или организатору (настолка, мастер-класс)
export type PayTo = 'venue' | 'host';

// Что уходит на сервер при создании и изменении сходки
export interface InvitationOrigin {
  screen: 'meetups' | 'people';
  card: 'note' | 'own' | 'coffee' | 'cinema';
  flow: string;
}

export interface EventPayload {
  invitation?: InvitationOrigin;
  welcome?: string;
  title: string;
  description: string;
  category: string;
  customCategory?: string;
  tags?: EventTag[];
  placeId?: string;
  locationName: string;
  coordinates: [number, number];
  dateTime: string;
  maxParticipants?: number;
  templateId?: string;
  durationMinutes?: number;
  extras?: Record<string, string>;
  photos?: string[]; // id фото на сервере
  isPaid?: boolean;
  price?: number;
  payTo?: PayTo;
  donation?: boolean;
  payFor?: string;
  smartGatherMode?: 'smart' | 'basic';
  smartGatherScope?: 'city' | 'area';
  weekly?: boolean;
  weeklySeriesId?: string;
  wishGroupId?: string;
  byRequest?: boolean;
  welcomesSolo?: boolean;
  inviteIds?: number[]; // «Позвать в компанию»: бот пришлёт им приглашение от меня
  buddyId?: number;     // «👯 Пойдём вместе»: после публикации бот позовёт этого знакомого
  audienceGender?: AudienceGender;
  ageMin?: number | null;
  ageMax?: number | null;
}

// Для кого сходка по полу; возраст — отдельно, «от–до»
export type AudienceGender = 'all' | 'female' | 'male';
// «👩 Только девушки · 25–35 лет» — пусто, если сходка для всех
export const audienceLabel = (ev: { audienceGender?: AudienceGender; ageMin?: number | null; ageMax?: number | null }) => {
  const g = ev.audienceGender === 'female' ? '👩 Только девушки' : ev.audienceGender === 'male' ? '👨 Только мужчины' : '';
  const a = ev.ageMin && ev.ageMax ? `${ev.ageMin}–${ev.ageMax} лет` : ev.ageMin ? `от ${ev.ageMin} лет` : ev.ageMax ? `до ${ev.ageMax} лет` : '';
  return [g, a ? (g ? a : `🎂 ${a}`) : ''].filter(Boolean).join(' · ');
};

// Шаблон сходки (правится автором в боте через /templates)
export interface TemplateOption {
  value: string;
  label: string;
  emoji?: string;
  badge?: string;
  say?: string;
  seatsHint?: boolean;
}
export interface TemplateField {
  key: string;
  token?: string;
  label: string;
  type: 'select' | 'text' | 'money';
  required?: boolean;
  placeholder?: string;
  default?: string;
  options?: TemplateOption[];
  allowCustom?: boolean;
  customLabel?: string;
  freeLabel?: string;
  amountLabel?: string;
}
export interface EventTemplate {
  key: string;
  emoji: string;
  name: string;
  category: EventCategory | null;
  title: string;
  fallbackTitle: string;
  description: string;
  seats: number;
  durationMinutes: number;
  placeTypes: string[];
  tags: EventTag[];
  paid: boolean; // по умолчанию «Платно»
  wishPhrase: string; // для «Хочу сходить»: «в кино»; пусто — не вид желания
  fields: TemplateField[];
}
export const CUSTOM_TEMPLATE = 'custom';

// «Хочу сходить»: желание без обязательств
export type WishWindow = 'today' | 'tomorrow' | 'weekend' | 'week';
export interface WishItem {
  id: string;
  kind: string;
  sport: string | null;
  timeWindow: WishWindow;
  placeId: string | null;
  status: 'active' | 'matched';
  what: string; // «в кино»
  when: string; // «на выходных»
  groupSize: number; // совпало: сколько вас
}
// Настоящая статистика сходок (сервер отдаёт только то, где данных достаточно)
export interface MeetupStats {
  meetups?: number;
  people?: number;
  excellentOf10?: number;   // из 10 отзывов — «😍 Отлично»
  keptInTouchOf10?: number; // из 10 участников — на связи с кем-то из компании
}
export interface WishSummaryItem {
  kind: string;
  sport: string | null;
  timeWindow: WishWindow;
  placeId: string | null;
  count: number;
  what: string;
  when: string;
  includesMe: boolean;
}

// Открыть форму сходки уже заполненной: место, шаблон, время (today / tomorrow / saturday / sunday / weekend)
export interface MeetupPlace {
  name: string;
  coordinates: [number, number];
  placeId?: string;
  placeType?: string; // тип места: под него подбираются шаблоны
}
// Откуда открыли форму сходки — для воронки в /stats
export type MeetupFormSource = 'feed' | 'empty' | 'place' | 'link' | 'map' | 'people' | 'buddy' | 'repeat' | 'hosts';
export interface MeetupCreateRequest {
  invitation?: InvitationOrigin;
  place?: MeetupPlace;
  template?: string;
  when?: string;
  source?: MeetupFormSource;
  wishGroupId?: string; // «Соберу я» из сообщения бота
  opt?: string;         // предвыбранный вариант доп. поля (вид спорта)
  invite?: { id: number; name: string }[]; // «Позвать в компанию» из «Тоже хотят»
  buddy?: { id: number; name: string };    // «👯 Пойдём вместе» → «Собери свою сходку»: кого бот позовёт после публикации
  // Только на клиенте: подготовка формы из записки
  presetGender?: AudienceGender;
  presetAgeMin?: number;
  presetAgeMax?: number;
  presetTitle?: string;
  presetDescription?: string;
  presetCategory?: EventCategory;
  presetMaxParticipants?: number;
  presetWelcomesSolo?: boolean;
  presetSmartGatherMode?: 'smart' | 'basic';
}

// Сколько ещё можно взять с собой: свободные места минус я сам (моя прошлая запись не в счёт)
export const maxGuestsFor = (ev: AppEvent) => {
  if (!ev.maxParticipants) return Infinity;
  const mySeats = ev.isJoined && !(ev.myPending && !ev.byRequest) ? 1 + (ev.myGuests || 0) : 0;
  return Math.max(0, ev.maxParticipants - (ev.participantsCount - mySeats) - 1);
};

// «+1, с детьми» — как я иду
export const companyNote = (guests = 0, withKids = false) =>
  [guests > 0 ? `+${guests}` : '', withKids ? 'с детьми' : ''].filter(Boolean).join(', ');

/* ---------- Места по вайбу ---------- */

// Настроения — те же, что рубрики блога yesminsk.com
export type PlaceMood = 'tosku' | 'escape' | 'wow' | 'love' | 'party' | 'solo' | 'food';

export const PLACE_MOODS: Record<PlaceMood, { label: string; emoji: string; blog: string }> = {
  tosku: { label: 'Разогнать тоску', emoji: '🌤', blog: 'https://yesminsk.com/razognat-tosku-minsk/' },
  escape: { label: 'Сбежать от всех', emoji: '🤫', blog: 'https://yesminsk.com/sbezhat-ot-vseh-minsk/' },
  wow: { label: 'Поймать восторг', emoji: '🤩', blog: 'https://yesminsk.com/poymat-vostorg-minsk/' },
  love: { label: 'Влюбиться в Минск', emoji: '💛', blog: 'https://yesminsk.com/vlyubitsya-v-minsk/' },
  party: { label: 'Оторваться компанией', emoji: '🎉', blog: 'https://yesminsk.com/otorvatsya-kompaniey-minsk/' },
  solo: { label: 'Еду соло', emoji: '🎒', blog: 'https://yesminsk.com/edu-solo-minsk/' },
  food: { label: 'Накормить душу', emoji: '🥞', blog: 'https://yesminsk.com/nakormit-dushu-minsk/' }
};

export const PLACE_PRICES: Record<'free' | 'cheap' | 'mid', string> = {
  free: '💸 Бесплатно',
  cheap: '💸 Недорого',
  mid: '💸💸 Средне'
};

// Типы мест — те же, что автор выбирает в боте
export const PLACE_TYPES: Record<string, string> = {
  Архитектура: '🏛',
  Галерея: '🖼',
  Достопримечательность: '📸',
  Зоопарк: '🦒',
  Исторический: '🏰',
  Культурный: '🎨',
  Мемориал: '🕯',
  Музей: '🏺',
  Памятник: '🗿',
  Парк: '🌳',
  Площадь: '⛲',
  Развлечения: '🎡',
  Скульптура: '🗽',
  Смотровая: '🔭',
  Театр: '🎭',
  Храм: '⛪',
  Кафе: '🍽',
  Кофейня: '☕',
  Кинотеатр: '🎬',
  Антикафе: '🎲',
  Спорт: '🏓',
  Сквер: '🌿',
  Горнолыжка: '⛷️'
};
export const placeTypeEmoji = (category?: string) => (category && PLACE_TYPES[category]) || '📍';

// «3 442 оценки» — с пробелом в тысячах и правильным окончанием
export const formatRatingCount = (n: number) => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  const word = mod10 === 1 && mod100 !== 11 ? 'оценка' : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'оценки' : 'оценок';
  return `${n.toLocaleString('ru-RU')} ${word}`;
};

// Куда с детьми
export type KidsLevel = 'top' | 'age' | 'nearby';
export const KIDS_LEVELS: Record<KidsLevel, { label: string; short: string; tiny: string; order: number }> = {
  top: { label: 'Отлично с детьми, стоит ехать специально', short: 'Отлично с детьми', tiny: 'топ для детей', order: 0 },
  age: { label: 'С детьми, смотря какой возраст', short: 'С детьми постарше', tiny: 'детям постарше', order: 1 },
  nearby: { label: 'Можно с детьми, если живёшь рядом', short: 'Можно с детьми', tiny: 'можно с детьми', order: 2 }
};

// Места для фильтра «👶 С детьми»: сначала лучшие
export const placesForKids = <T extends { kidsLevel?: KidsLevel | null }>(places: T[]) =>
  places.filter((p) => p.kidsLevel).sort((a, b) => KIDS_LEVELS[a.kidsLevel!].order - KIDS_LEVELS[b.kidsLevel!].order);

export interface PlaceItem {
  id: string;
  name: string;
  category: string; // достопримечательность, кафе, парк…
  description: string;
  moods: PlaceMood[];
  photos: string[]; // пути на сервере: /api/places/photo/…
  address: string;
  coordinates: [number, number]; // [lat, lng]
  mishaTip: string;
  blogUrl: string;
  mapUrl: string;   // ссылка на Яндекс Карты (отзывы и фото)
  isSaved: boolean; // 🔖 в моём списке «хочу сходить»
  price: 'free' | 'cheap' | 'mid' | null;
  rainOk: boolean;
  evening: boolean;
  oneDay: boolean;
  tipsCount: number;
  // Из Яндекс Карт
  rating?: number | null;
  ratingCount?: number | null;
  hours?: string;
  phone?: string;
  website?: string;
  amenities?: string[];
  reviews?: { rating: number | null; text: string; source: string }[]; // отзывы с Яндекс Карт из таблиц автора
  kidsLevel?: KidsLevel | null;
  kidsNote?: string;
  savedByOthers?: number; // сколько ещё людей сохранили место
  author?: { telegramId: number; name: string; avatarUrl: string } | null; // кто добавил место
}

// Место из «Мест» → место для формы сходки
export const placeForMeetup = (p: PlaceItem): MeetupPlace => ({
  name: p.address && p.address !== p.name ? `${p.name}, ${p.address}` : p.name,
  coordinates: p.coordinates,
  placeId: p.id,
  placeType: p.category
});

export interface PlaceTipItem {
  id: string;
  telegramId?: number; // по аватарке открываем анкету
  name: string;
  avatarUrl: string;
  text: string;
  createdAt: string;
  isMine: boolean;
}

// Опрос автора (/poll в боте): варианты; итоги — только после своего голоса
export const POLL_CUSTOM = 'custom';
export interface PollData {
  id: string;
  question: string;
  note: string;
  options: { key: string; label: string; emoji: string; short?: string }[];
  allowCustom: boolean;
  pill?: string; // своя подпись в шапке карты вместо «Нужен твой совет»
  action?: { text: string; tab: string } | null; // кнопка после голоса: куда позвать
  total: number;
  myVote: { options: string[]; custom: string } | null; // можно отметить несколько вариантов
  results: { key: string; percent: number }[] | null;
}

export type MeetupChatKind = 'group' | 'question';

export interface MeetupChatReply {
  id: string;
  senderName: string;
  text: string;
}

export interface MeetupChatReaction {
  emoji: string;
  count: number;
  mine: boolean;
}

export interface MeetupChatMessage {
  id: string;
  mine: boolean;
  senderId: number;
  name: string;
  avatarUrl?: string;
  text: string;
  replyTo?: MeetupChatReply;
  reactions?: MeetupChatReaction[];
  createdAt: string;
}

export interface MeetupChatThread {
  askerId: number;
  name: string;
  avatarUrl?: string;
  updatedAt: string;
}

export type MeetupChatData = { title: string; expiresAt: string; chatPaused?: boolean } & (
  { threads: MeetupChatThread[] } |
  { messages: MeetupChatMessage[]; canSend: boolean; peerName?: string; peerAvatarUrl?: string; peerId?: number; before: string | null }
);

export interface MeetupChatSummaryItem {
  eventId: string;
  eventTitle: string;
  unreadCount: number;
  lastMessageAt: string;
  lastMessageSenderName: string;
  lastMessagePreview: string;
  lastMessageMine: boolean;
  replyToMe: boolean;
}

export interface MeetupChatsSummary {
  totalUnread: number;
  threads: Record<string, MeetupChatSummaryItem>;
}

export interface DirectChatMessage extends MeetupChatMessage {
  read?: boolean;
}

export interface DirectChatPeer {
  telegramId: number;
  firstName: string;
  age?: number;
  avatarUrl?: string;
}

export interface DirectChatComfort {
  mutualSerious: boolean;
  mutualCasual: boolean;
  myCasualPace?: CasualPace;
  peerCasualPace?: CasualPace;
}

export type AnyaVibeChoice = 'friends' | 'more' | 'unsure';

export interface AnyaChatRoundView {
  index: number;
  total: number;
  question: string;
  options: [string, string];
  isRomantic: boolean;
  myChoice: 0 | 1 | null;
  peerAnswered: boolean;
  revealed: boolean;
  peerChoice: 0 | 1 | null;
  sameChoice: boolean | null;
  hook: string | null;
  meetupHint: string | null;
}

export interface AnyaChatVibeView {
  show: boolean;
  myAnswer: AnyaVibeChoice | null;
  mutualMore: boolean;
}

export interface AnyaChatNoteView {
  introNote: string;
  pose: 'envelope' | 'leave';
  activeRound: number;
  totalRounds: number;
  currentRound: AnyaChatRoundView;
  completedCount: number;
  history: AnyaChatRoundView[];
  canNextRound: boolean;
  allRoundsDone: boolean;
  coinFirstMove: 'me' | 'them' | null;
  vibePrompt: AnyaChatVibeView;
}

export interface DirectChatData {
  peer: DirectChatPeer;
  firstMove: 'me' | 'them' | null;
  firstMoveAt: string | null;
  phrases: string[];
  anyaNote?: AnyaChatNoteView | null;
  messages: DirectChatMessage[];
  peerReadAt?: string | null;
  before: string | null;
  canSend: boolean;
  expiresInDays?: number;
  canPlay?: boolean;
  comfort?: DirectChatComfort;
}

export interface DirectChatThreadSummary {
  unreadCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
  lastMessageMine: boolean;
  lastMessageRead?: boolean;
  peerName?: string;
  peerAvatarUrl?: string;
}

export interface DirectChatsSummary {
  totalUnread: number;
  threads: Record<string, DirectChatThreadSummary>;
}
