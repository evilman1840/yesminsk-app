import { coverTime, eventBadge } from '../i18n/eventLabels';
import { getLanguage } from '../i18n/language';
import { ui } from '../i18n/translate';
import { Duration, GatherPreview, GatherSuccess, cost, tones } from '../components/events/GatherFields';
import { NavDrawerSlot } from '../components/common/AppNavOverlays';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { thumb, NO_PHOTO } from '../utils/thumb';
import { Plus, Check, Clock, Loader2, Edit2, Trash2, Repeat2, Navigation, MapPinned, Share2, ChevronRight, CalendarDays, ChevronDown, Star, EyeOff, SlidersHorizontal, X, MapPin } from 'lucide-react';
import { AppEvent, AudienceGender, audienceLabel, EventCategory, EVENT_CATEGORIES_CONFIG, LEGACY_CATEGORIES, isLegacyCategory, eventCategoryOf, isGathering, isUnclaimedExternal, EventTag, EVENT_TAGS, JoinOptions, EventWhen, EVENT_WHEN, matchesWhen, EventPayload, EventTemplate, TemplateField, CUSTOM_TEMPLATE, SUPPORT_RULES, MeetupCreateRequest, MeetupPlace, MeetupFormSource, PlaceItem, WishSummaryItem, WishWindow, PayTo, UserProfile } from '../types';
import { telegramService } from '../services/telegram';
import { api, AnyaWeeklyComfort, AnyaWeeklyMood, AnyaWeeklyPlanResponse, AnyaWeeklyTimeSlot, AnyaWeeklyWhen } from '../services/api';
import { BottomSheet } from '../components/ui/BottomSheet';
import { HostDonateSheet } from '../components/common/HostDonateSheet';
import { HostBadges, HostsReel, HostsSheet, PastReel, loadMonthHosts } from '../components/common/HostBadges';
import { useOpenUser } from '../context/openUser';
import type { MonthHost } from '../types';
import { markHostDonateSeen } from '../utils/hostDonate';
import { formatEventDate } from './MapScreen';
import { SwipeReel } from '../components/ui/SwipeReel';
import { MapPicker } from '../components/common/MapPicker';
import { plural } from '../components/common/EventDetails';
import { MeetupDetailsSheet } from '../components/common/MeetupDetailsSheet';
import { TimeRequestSheet, timeRequestShort } from '../components/common/TimeRequestSheet';
import { JoinSheet } from '../components/common/JoinSheet';
import { formatDistance } from '../components/common/UserBottomSheet';
import { loadSeenEvents, markEventSeen } from '../utils/seenEvents';
import { UndoToast } from '../components/ui/UndoToast';
import { FilterChip } from '../components/ui/FilterChip';
import { useClosingConfirmation, useMainButton } from '../hooks/useTelegram';
import { HelpLine } from '../components/common/HelpLine';
import { PhotoPicker, PickedPhoto, photoFromUrl, photoSrc } from '../components/common/PhotoPicker';
import { PHOTO_TEXTS } from '../texts/photos';
import { BUDDY_TEXTS } from '../texts/buddies';
import { WishPilotCard } from '../plus/WishPilot';
import { usePlusTracking } from '../plus/context';
import { WishSheet, DELICATE_KINDS } from '../components/common/WishSheet';
import { pickReelWishes, reelSlotAfter } from '../utils/invitationSlots';
import { InvitationReel } from '../components/common/WishReel';
import { WISH_TEXTS, bareWishPhrase } from '../texts/wishes';
import { MEETUP_TEXTS as M, priceLabel } from '../texts/meetups';
import { confirmAttendance } from '../context/eventUpdates';
import { areaOf, distanceMeters, farMentionedArea, isKnownPoint, AREA_CHOICES } from '../utils/minskAreas';
import { templateTitle, templateDescription, defaultExtras, templatesForPlace, quickTimes, toLocalInput, eventTemplateEmoji, quickTimeFromParam } from '../utils/meetupTemplates';

import { cachedTemplates, loadTemplates } from '../utils/templatesStore';
import { placeNamedIn } from '../components/places/PlaceSheet';
import { Heart } from 'lucide-react';
import { EventLikeButton } from '../components/common/EventLikeButton';
import { DraftCardUser } from '../components/common/PersonalDraftNoteCard';
import { EVENT_UPDATED } from '../context/eventUpdates';
import { EVENT_DELETED } from '../context/admin';
import { findCityBySlug, formatEventLocation, inBelarusBounds } from '../config/belarusCities';
import {
  EventsCalendarSheet,
  EventsDayListView,
  formatWhenButtonLabel,
  matchesDateFilter,
  parseLocalDateKey
} from '../components/events/EventsCalendarAndList';
import { AnyaWeeklyCard } from '../components/events/AnyaWeeklyCard';

export const MINSK_SPOTS_PRESETS: Array<{ name: string; aliases: string[]; coords: [number, number] }> = [
  { name: 'ул. Ленина 5', aliases: ['ленина 5', 'ленина, 5', 'ул. ленина 5', 'ленина'], coords: [53.8998, 27.5585] },
  { name: 'Октябрьская 19', aliases: ['октябрьская 19', 'октябрьская', 'oktyabr'], coords: [53.8905, 27.5740] },
  { name: 'Зыбицкая 6', aliases: ['зыбицкая 6', 'зыбицкая'], coords: [53.9056, 27.5585] },
  { name: 'Немига 3', aliases: ['немига 3', 'немига', 'верхний город'], coords: [53.9045, 27.5520] },
  { name: 'Осмоловка / Киселёва', aliases: ['осмоловк', 'киселёв', 'зерно'], coords: [53.9115, 27.5612] },
  { name: 'пр-т Независимости 4', aliases: ['независимости 4', 'независимост'], coords: [53.8965, 27.5510] },
  { name: 'Galleria Minsk (Победителей 9)', aliases: ['победителей 9', 'победител', 'галерея', 'galleria'], coords: [53.9095, 27.5480] },
  { name: 'Песочница (Куйбышева 45)', aliases: ['песочниц', 'куйбышева 45', 'куйбышев'], coords: [53.9155, 27.5690] },
  { name: 'Комаровка', aliases: ['комаровк'], coords: [53.9190, 27.5800] },
  { name: 'Парк Челюскинцев', aliases: ['челюскин', 'ботаническ'], coords: [53.9240, 27.6150] },
  { name: 'Парк Горького', aliases: ['горьког'], coords: [53.9030, 27.5760] },
  { name: 'Площадь Победы', aliases: ['площадь побед', 'пл. побед'], coords: [53.9085, 27.5750] },
  { name: 'Новая Боровая', aliases: ['боров'], coords: [53.9550, 27.6750] },
  { name: 'Восток / Dana Mall', aliases: ['восток', 'библиотек', 'dana mall', 'дана молл'], coords: [53.9335, 27.6530] },
  { name: 'Уручье / Музей валунов', aliases: ['уручь', 'музей валунов', 'валун'], coords: [53.9450, 27.6880] }
];

export interface FoundPlace {
  coords: [number, number]; // [lat, lng]
  label: string;            // что нашли — показываем пользователю для проверки
}

// Слова-уточнения, которые мешают поиску адреса («у входа», «возле кафе»…)
const FILLER_RE = /(?:^|[\s,]+)(у|возле|около|напротив|рядом\s+с|за|перед|под|над|во\s+дворе|в\s+холле|вход|подъезд|этаж)(?=[\s,.]|$).*$/i;

/**
 * Варианты адреса для поиска: целиком, без уточнений после запятых, без слов «у входа» и т.п.
 * «Юрово-Завальная 15, у входа» → «Юрово-Завальная 15, у входа», «Юрово-Завальная 15»
 */
const addressVariants = (address: string): string[] => {
  const variants: string[] = [address];
  const noFiller = address.replace(FILLER_RE, '').replace(/[,\s]+$/, '').trim();
  if (noFiller) variants.push(noFiller);
  const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  for (let n = parts.length - 1; n >= 1; n--) variants.push(parts.slice(0, n).join(', '));
  return [...new Set(variants)].filter((v) => v.length >= 3);
};

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const withCity = (q: string, cityName = 'Минск') => {
  const cleanCity = (cityName || 'Минск').replace(/^(г\.|д\.|аг\.|г\.п\.|п\.)\s*/i, '').trim() || 'Минск';
  const low = q.toLowerCase();
  if (low.includes(cleanCity.toLowerCase()) || low.includes('беларусь')) return q;
  return `Беларусь, ${cleanCity}, ${q}`;
};

const stripCityPrefix = (line: string, cityName = 'Минск') => {
  let out = line.replace(/^Беларусь,\s*/i, '').replace(/^[^,]*область,\s*/i, '').replace(/^[^,]*район,\s*/i, '');
  const cleanCity = (cityName || 'Минск').replace(/^(г\.|д\.|аг\.|г\.п\.|п\.)\s*/i, '').trim();
  if (cleanCity) {
    out = out.replace(new RegExp(`^(?:г\\.\\s*)?${escapeRegExp(cleanCity)},\\s*`, 'i'), '');
  }
  return out.replace(/^Минск,\s*/i, '');
};

const anyaMeetupsWord = (n: number): string => {
  const mod100 = Math.abs(n) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 19) return 'сходок';
  if (mod10 === 1) return 'сходку';
  if (mod10 >= 2 && mod10 <= 4) return 'сходки';
  return 'сходок';
};

// Короткая строка остаётся неподвижной, а если название сходки не поместилось — плавно едет бегущей строкой
const AnyaBannerText: React.FC<{ text: string }> = ({ text }) => {
  const boxRef = useRef<HTMLSpanElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    const measure = measureRef.current;
    if (!box || !measure) return;
    const check = () => {
      setOverflows(measure.scrollWidth > box.clientWidth + 2);
    };
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(check);
    ro.observe(box);
    return () => ro.disconnect();
  }, [text]);

  const durSec = Math.max(7, Math.min(16, Math.round(text.length * 0.22)));

  return (
    <span
      ref={boxRef}
      className={`relative min-w-0 flex-1 overflow-hidden whitespace-nowrap text-cap font-bold text-zine-ink ${
        overflows ? 'zine-marquee-mask' : ''
      }`}
    >
      {/* Невидимый эталон ширины одной строки для точного замера */}
      <span ref={measureRef} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap">
        {text}
      </span>
      {overflows ? (
        <span
          className="zine-marquee-track"
          style={{ ['--marquee-dur' as string]: `${durSec}s` }}
        >
          <span className="pr-8">{text}</span>
          <span aria-hidden="true" className="pr-8">{text}</span>
        </span>
      ) : (
        <span className="block truncate">{text}</span>
      )}
    </span>
  );
};

// Яндекс: принимаем конкретное место (дом, улица, метро, парк) в пределах Беларуси
const geocodeYandex = async (q: string, cityName = 'Минск', allowLocality = false): Promise<FoundPlace | null> => {
  const ymaps = (window as any).ymaps;
  if (!ymaps) return null;
  if (typeof ymaps.geocode !== 'function' && typeof ymaps.load === 'function') {
    await ymaps.load(['geocode']).catch(() => {});
  }
  if (typeof ymaps.geocode !== 'function') return null;
  const res = await ymaps.geocode(withCity(q, cityName), { results: 1 });
  const obj = res.geoObjects?.get?.(0);
  if (!obj) return null;
  const kind = obj.properties?.get('metaDataProperty.GeocoderMetaData.kind');
  const blockedKinds = allowLocality ? ['country', 'province', 'area'] : ['country', 'province', 'area', 'locality'];
  if (blockedKinds.includes(kind)) return null;
  const [a, b] = (obj.geometry?.getCoordinates() || []).map(Number);
  const coords: [number, number] = a > b ? [a, b] : [b, a];
  if (!inBelarusBounds(coords[0], coords[1])) return null;
  const line: string = obj.getAddressLine?.() || obj.properties?.get('name') || q;
  return { coords, label: stripCityPrefix(line, cityName) };
};

// OpenStreetMap: запасной вариант по всей Беларуси
const geocodeOsm = async (q: string, cityName = 'Минск'): Promise<FoundPlace | null> => {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&countrycodes=by&limit=1&q=${encodeURIComponent(withCity(q, cityName))}`,
    { headers: { 'Accept-Language': 'ru' } }
  );
  if (!response.ok) return null;
  const data = await response.json();
  if (!Array.isArray(data) || !data[0]) return null;
  const lat = parseFloat(data[0].lat);
  const lng = parseFloat(data[0].lon);
  if (isNaN(lat) || isNaN(lng) || !inBelarusBounds(lat, lng)) return null;
  // «15, Юрово-Завальная улица, …» → «Юрово-Завальная улица, 15»
  const [first, second] = String(data[0].display_name || q).split(',').map((p: string) => p.trim());
  const label = /^\d/.test(first) && second ? `${second}, ${first}` : first;
  return { coords: [lat, lng], label };
};

/**
 * Ищет место встречи в городе пользователя (или любом названном месте Беларуси).
 * Возвращает null, если адрес не нашёлся — тогда не ставим сходку куда попало, а просим уточнить адрес
 */
export const findEventPlace = async (
  address: string,
  opts?: { cityId?: string; cityName?: string }
): Promise<FoundPlace | null> => {
  const trimmed = address.trim();
  if (!trimmed) return null;
  const cityId = (opts?.cityId || 'minsk').trim().toLowerCase();
  const cityName = (opts?.cityName || 'Минск').trim() || 'Минск';
  const isMinsk = !cityId || cityId === 'minsk';
  const isVillage = cityId.startsWith('geo:') || /^(д\.|аг\.|п\.|г\.п\.)/i.test(cityName);

  for (const variant of addressVariants(trimmed)) {
    try {
      const found = await geocodeYandex(variant, cityName, isVillage);
      if (found) return found;
    } catch (err) {
      console.warn('Yandex Geocode error:', err);
    }
  }

  // Популярные места Минска — только если организатор собирает встречу в Минске
  if (isMinsk) {
    const lower = trimmed.toLowerCase();
    const spot = MINSK_SPOTS_PRESETS.find((s) => s.aliases.some((alias) => lower.includes(alias)));
    if (spot) return { coords: spot.coords, label: spot.name };
  }

  for (const variant of addressVariants(trimmed)) {
    try {
      const found = await geocodeOsm(variant, cityName);
      if (found) return found;
    } catch (err) {
      console.warn('Nominatim error:', err);
    }
  }

  return null;
};

// Сходки, смахнутые влево («Неинтересно»). На сервере тоже сохраняются —
// при следующем запуске сервер их уже не пришлёт
const notInterestedEvents = new Set<string>();
export const forgetNotInterestedEvent = (id: string) => notInterestedEvents.delete(id);
export const markNotInterestedEvent = (id: string) => notInterestedEvents.add(id); // «Неинтересно» на сходке в «Людях»

export interface EventsScreenProps {
  events: AppEvent[];
  currentUser?: DraftCardUser;
  currentUserId?: number;
  onCreateEvent?: (eventData: EventPayload) => Promise<any>;
  onUpdateEvent?: (eventId: string, eventData: EventPayload) => Promise<any>;
  onDeleteEvent?: (eventId: string) => Promise<any> | void;
  // options — с кем идёшь; null — «Не пойду». Вернёт обновлённую сходку или null
  onJoin?: (event: AppEvent, options: JoinOptions | null) => Promise<AppEvent | null>;
  onRefreshEvents?: () => void;
  // Открыть форму уже заполненной: «Сходка сюда» из карточки места, ссылка из бота или поста
  initialCreate?: MeetupCreateRequest | null;
  onInitialCreateUsed?: () => void;
  places?: PlaceItem[]; // для «Хочу сходить»: выбор места
  myCoords?: [number, number]; // точка из анкеты [lat, lng]: расстояние до мест в форме сходки
  myGender?: string; // свой пол: «только девушки / мужчины» можно выбрать только свой
  myHostedCount?: number; // сколько состоявшихся сходок уже провёл(а) — опытным памятку новичка не показываем
  initialWish?: { placeId?: string; mine?: boolean; kind?: string; sport?: string | null; wishId?: string } | null;
  onInitialWishUsed?: () => void;
  onOpenWishPeople?: (item: WishSummaryItem) => void; // «76 человек хотят на кофе»: список людей, 👋 и «Позвать в компанию»
  onOpenWishMeetup?: (event: AppEvent) => void;
  initialEdit?: AppEvent | null; // «Изменить» из подробной карточки (карта, места, ссылка): сразу форма редактирования
  onInitialEditUsed?: () => void;
  onOpenWishKind?: (kind: string, includesMe: boolean) => void; // пилюля «☕ Кофе 30»: все, кто хочет этого в любое время
  openMineAt?: number; // переход из бокового меню в «⭐ Мои сходки»
  openLikedAt?: number; // переход из «Подобрано для тебя» в «❤️ Лайки»
  belarusView?: boolean;
}

const EVENTS_VIEW_MODE_KEY = 'yesminsk_events_view_mode';

function buildDevPreviewEvents(): AppEvent[] {
  const mkDate = (addDays: number, hour: number, minute = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + addDays);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };
  return [
    {
      id: 'dev-ev-1',
      title: 'Вечерний фильтр-кофе и знакомство в Осмоловке',
      description: 'Берём кофе и неспешно гуляем по тихим улочкам центра.',
      category: 'cafe',
      locationName: 'ул. Киселёва, 20',
      coordinates: [53.9115, 27.5612],
      dateTime: mkDate(0, 19, 30),
      creator: { telegramId: 9101, name: 'Даша', avatarUrl: '/no-photo.svg' },
      participantsCount: 4,
      maxParticipants: 6,
      isJoined: false,
      isPaid: false,
      welcomesSolo: true
    },
    {
      id: 'dev-ev-2',
      title: 'Настолки после работы: Имаджинариум и Кодовые имена',
      description: 'Лёгкие игры для новичков, правила объясним за две минуты.',
      category: 'boardgames',
      locationName: 'Немига, 3',
      coordinates: [53.9045, 27.552],
      dateTime: mkDate(1, 19, 0),
      creator: { telegramId: 9102, name: 'Артём', avatarUrl: '/no-photo.svg' },
      participantsCount: 5,
      maxParticipants: 8,
      isJoined: false,
      isPaid: true,
      price: 10,
      payTo: 'venue'
    },
    {
      id: 'dev-ev-3',
      title: 'Ищу компанию на выставку и горячий какао',
      description: 'Хочется выбраться в субботу днём и обсудить впечатления.',
      category: 'exhibition',
      locationName: 'ул. Ленина, 20',
      coordinates: [53.8985, 27.5615],
      dateTime: mkDate(4, 15, 0),
      creator: { telegramId: 9103, name: 'Катя', avatarUrl: '/no-photo.svg' },
      participantsCount: 2,
      maxParticipants: 0,
      isJoined: false,
      isPaid: false,
      external: {
        platform: 'threads',
        url: 'https://www.threads.net',
        authorHandle: 'katya_minsk',
        authorName: 'Катя'
      }
    },
    {
      id: 'dev-ev-4',
      title: 'Зимняя прогулка в парке Челюскинцев',
      description: 'Берём термосы с чаем и идём кормить белок.',
      category: 'walk',
      locationName: 'Парк Челюскинцев, главный вход',
      coordinates: [53.924, 27.615],
      dateTime: mkDate(4, 12, 30),
      creator: { telegramId: 9104, name: 'Максим', avatarUrl: '/no-photo.svg' },
      participantsCount: 6,
      maxParticipants: 10,
      isJoined: true,
      isPaid: false,
      welcomesSolo: true
    }
  ];
}

// Порядок шаблонов по реальному спросу из базы (подстраховка, если на сервере ещё старый порядок)
const DEMAND_TEMPLATE_ORDER = ['walk', 'coffee', 'boardgames', 'cinema', 'sport', 'learn', 'relax', 'support', 'expo', 'skiing'];
const PRIMARY_CUSTOM_CATEGORIES: EventCategory[] = ['walk', 'cafe', 'boardgames', 'sport', 'learn', 'trip_outdoors'];
const EXTRA_CUSTOM_CATEGORIES: EventCategory[] = ['cinema', 'relax', 'support', 'exhibition', 'bar', 'restaurant', 'museum'];
// Баннер «Хочу сходить»: из скольких лучших желаний показываем по очереди и насколько поднимаем ближайшие
const BAR_WISHES = 4;
// Подсказка у звезды «Мои»: сколько раз показали и когда (чтобы не больше двух раз)
const MINE_HINT_KEY = 'yesminsk_mine_hint';
const MINE_HINT_TIMES = 2;
const WINDOW_BOOST: Record<WishWindow, number> = { today: 3, tomorrow: 2, weekend: 1.5, week: 1 };
const nextWishBarTurn = () => {
  try {
    const n = Number(localStorage.getItem('yesminsk_wish_bar_turn') || 0) + 1;
    localStorage.setItem('yesminsk_wish_bar_turn', String(n));
    return n;
  } catch {
    return Math.floor(Math.random() * BAR_WISHES);
  }
};

export const EventsScreen: React.FC<EventsScreenProps> = ({
  events,
  currentUser,
  currentUserId: propUserId,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onJoin,
  onRefreshEvents,
  initialCreate,
  onInitialCreateUsed,
  places = [],
  myCoords,
  myGender,
  initialWish,
  onInitialWishUsed,
  onOpenWishPeople,
  onOpenWishMeetup,
  onOpenWishKind,
  initialEdit,
  onInitialEditUsed,
  openMineAt,
  openLikedAt,
  belarusView = false
}) => {
  // Телевизор сериала в шапке (пока только у админов); без него — шапка как была
  const currentTgUser = telegramService.getUser();
  const currentUserId = propUserId || currentTgUser?.id;
  const eventsSource =
    import.meta.env.DEV &&
    events.length === 0 &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('devEvents') === '1'
      ? buildDevPreviewEvents()
      : events;
  // Заменяем пустой список на демо-сходки только при ?devEvents=1 в локальной разработке
  events = eventsSource;

  // 'kids' — «👶 С детьми»: сходки, куда можно с детьми
  const [selectedCategory, setSelectedCategory] = useState<EventCategory | 'all' | 'kids'>('all');
  const [eventWhen, setEventWhen] = useState<EventWhen>('all'); // сегодня / завтра / выходные
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null); // конкретная дата YYYY-MM-DD из календарика
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'list'>(() => {
    try {
      return localStorage.getItem(EVENTS_VIEW_MODE_KEY) === 'list' ? 'list' : 'cards';
    } catch {
      return 'cards';
    }
  });
  const trackPlus = usePlusTracking();
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [onlyMine, setOnlyMine] = useState(false); // «⭐ Мои»: собираю или иду
  const [onlyLiked, setOnlyLiked] = useState(false);
  const [onlyThreads, setOnlyThreads] = useState(false); // «@ Из Threads»: городские находки из Threads
  const [onlyFree, setOnlyFree] = useState(false); // «💚 Бесплатно»: только бесплатные сходки
  const [ideaSeed] = useState(() => Math.floor(Math.random() * 120));
  const [likedEvents, setLikedEvents] = useState<AppEvent[]>([]);
  const [likesLoading, setLikesLoading] = useState(false);
  const [likesError, setLikesError] = useState(false);
  const [likesRetry, setLikesRetry] = useState(0);
  useEffect(() => {
    if (!onlyLiked) return;
    let active = true;
    setLikesLoading(true);
    setLikesError(false);
    api.getLikedEvents().then(data => { if (active) setLikedEvents(data); })
      .catch(() => { if (active) setLikesError(true); })
      .finally(() => { if (active) setLikesLoading(false); });
    return () => { active = false; };
  }, [onlyLiked, likesRetry]);
  useEffect(() => {
    const update = (message: Event) => {
      const next = (message as CustomEvent<Partial<AppEvent> & { id: string }>).detail;
      setLikedEvents(items => items.map(item => item.id === next.id ? { ...item, ...next } : item).filter(item => item.isLiked));
    };
    window.addEventListener(EVENT_UPDATED, update);
    const remove = (message: Event) => setLikedEvents(items => items.filter(item => item.id !== (message as CustomEvent<string>).detail));
    window.addEventListener(EVENT_DELETED, remove);
    return () => { window.removeEventListener(EVENT_UPDATED, update); window.removeEventListener(EVENT_DELETED, remove); };
  }, []);
  const [mineHint, setMineHint] = useState(false); // подсказка у звезды: «Твои сходки здесь»
  const mineHintTried = useRef(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false); // категория и «Мои» — в шторке
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [isRepeat, setIsRepeat] = useState(false); // форма открыта по «Повторить»
  const [isWeekly, setIsWeekly] = useState(false); // «🔁 Проводить каждую неделю»
  const [weeklySeriesId, setWeeklySeriesId] = useState<string | undefined>(undefined);
  const [welcomesSolo, setWelcomesSolo] = useState(false); // «🤝 Встречу новичков на месте»
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [detailsEventId, setDetailsEventId] = useState<string | null>(null);
  const [timeRequestEventId, setTimeRequestEventId] = useState<string | null>(null);
  const [, setHiddenVersion] = useState(0); // перерисовать после «Неинтересно»
  // Уже пролистанные сходки — в конец ленты. Список берём при открытии, чтобы карточки не прыгали, пока листаешь
  const [seenAtOpen] = useState<Set<string>>(() => loadSeenEvents());
  const [justHidden, setJustHidden] = useState<AppEvent | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<EventCategory>('cafe');
  const [customCategory, setCustomCategory] = useState('');
  const [locationName, setLocationName] = useState('');
  const [customCoords, setCustomCoords] = useState<[number, number] | null>(null);
  // Что нашли по адресу: подпись для проверки или «не нашли»
  const [placeLabel, setPlaceLabel] = useState<string | null>(null);
  const [placeNotFound, setPlaceNotFound] = useState(false);
  // Точку поставили на карте — правка текста адреса её не сбрасывает («у входа» и т.п.)
  const [isPickedOnMap, setIsPickedOnMap] = useState(false);
  const [isMapPickerOpen, setIsMapPickerOpen] = useState(false);
  const [isAreaPickerOpen, setIsAreaPickerOpen] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [dateTime, setDateTime] = useState('');
  const [maxParticipants, setMaxParticipants] = useState('0');
  const [seatsBumped, setSeatsBumped] = useState(false);
  const [tags, setTags] = useState<EventTag[]>([]);
  // Для кого: пол и возраст «от–до» (по желанию организатора)
  const [audienceGender, setAudienceGender] = useState<AudienceGender>('all');
  const [ageMin, setAgeMin] = useState('');
  const [ageMax, setAgeMax] = useState('');
  // Сходка из карточки места — тогда напишем тем, кто его сохранил
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [joinEventId, setJoinEventId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Шаблоны: сначала выбор идеи, потом заполненная форма
  const [templates, setTemplates] = useState<EventTemplate[] | null>(cachedTemplates());
  const [formStep, setFormStep] = useState<'pick' | 'form'>('pick');
  const [templateKey, setTemplateKey] = useState<string | null>(null);
  const [extras, setExtras] = useState<Record<string, string>>({});
  const [preview,setPreview]=useState<EventPayload|null>(null);
  const [published,setPublished]=useState<AppEvent|null>(null);
  const [welcome,setWelcome]=useState('');
  const [windows,setWindows]=useState<NonNullable<Awaited<ReturnType<typeof api.getWishes>>['windowCounts']>>([]);
  const [durationMinutes, setDurationMinutes] = useState(0);
  const [pickPlaceType, setPickPlaceType] = useState<string | undefined>(undefined);
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  // Цена: по умолчанию бесплатно
  const [isPaid, setIsPaid] = useState(false);
  const [payTo, setPayTo] = useState<PayTo>('venue'); // кому платят: заведению или организатору
  const [donation, setDonation] = useState(false);     // взнос организатору — донат по желанию
  const [payFor, setPayFor] = useState('');            // за что взнос
  const [smartGatherMode, setSmartGatherMode] = useState<'smart' | 'basic'>('smart');
  const [smartGatherScope, setSmartGatherScope] = useState<'city' | 'area'>('city');
  const [hostDonateOpen, setHostDonateOpen] = useState(false); // опубликовал сходку со взносом — напомнить про донат
  const [byRequest, setByRequest] = useState(false); // «По записи»
  // «Соберу я» из «Хочу сходить»: после публикации бот напишет остальным
  const [wishGroupId, setWishGroupId] = useState<string | null>(null);
  const [invite, setInvite] = useState<{ id: number; name: string }[]>([]); // «Позвать в компанию»
  const [buddy, setBuddy] = useState<{ id: number; name: string } | null>(null); // «👯 Пойдём вместе»: кого бот позовёт после публикации
  // «Хочу сходить»: плашка в ленте и шторка
  const [isWishOpen, setIsWishOpen] = useState(false);
  // Шторка открыта с уже выбранным видом (чип, пустой фильтр): быстрый режим — осталось «когда»
  const [wishPreset, setWishPreset] = useState<{ kind: string | null; sport?: string | null; window: WishWindow | null; quick: boolean } | null>(null);
  const openWish = (preset?: { kind: string | null; window?: WishWindow | null }, mine = false) => {
    telegramService.haptic('selection');
    setWishFocusMine(mine);
    setFocusedWishId(undefined);
    setWishPreset(preset ? { kind: preset.kind, window: preset.window || null, quick: true } : null);
    setIsWishOpen(true);
  };
  const [wishPlace, setWishPlace] = useState<PlaceItem | null>(null);
  const [wishFocusMine, setWishFocusMine] = useState(false); // упёрлись в лимит — открыть сразу на «Моих желаниях»
  const [focusedWishId, setFocusedWishId] = useState<string>();
  useEffect(() => {
    if (!initialWish) return;
    setWishPlace((initialWish.placeId && places.find((p) => p.id === initialWish.placeId)) || null);
    setWishFocusMine(Boolean(initialWish.mine));
    setFocusedWishId(initialWish.wishId);
    setWishPreset(initialWish.kind ? { kind: initialWish.kind, sport: initialWish.sport, window: null, quick: !initialWish.sport } : null);
    setIsWishOpen(true);
    onInitialWishUsed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialWish]);
  const [wishSummary, setWishSummary] = useState<WishSummaryItem[]>([]);
  const [wishKindCounts, setWishKindCounts] = useState<Record<string, number>>({});
  const [myWishCount, setMyWishCount] = useState(0);
  const [totalWishes, setTotalWishes] = useState<number | null>(null);
  // «Организаторы месяца» — карточка в ленте; не загрузились или их меньше двух — карточки просто нет
  const [monthHosts, setMonthHosts] = useState<MonthHost[]>([]);
  const openUser = useOpenUser();
  useEffect(() => {
    loadMonthHosts().then(setMonthHosts);
  }, []);
  const [isHostsOpen, setIsHostsOpen] = useState(false); // 🏆 в ряду чипов
  // Ближайшая сходка организатора из тех, что мне видны
  const nextEventOf = (id: number) =>
    events
      .filter((e) => Number(e.creator?.telegramId) === id && new Date(e.dateTime).getTime() > Date.now())
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())[0];
  // «Прошедшие» в «⭐ Мои»: свои сходки за три месяца. Обновляем вместе со списком сходок (собрал новую, удалил старую)
  const [pastMine, setPastMine] = useState<AppEvent[]>([]);
  useEffect(() => {
    api.getPastMine().then(setPastMine).catch(() => {});
  }, [events.length]);
  const refreshWishes = () =>
    api
      .getWishes()
      .then((r) => {
        setWishSummary(r.summary || []);
        setWindows(r.windowCounts||[]);
        setWishKindCounts(r.kindCounts || {});
        setMyWishCount((r.mine || []).length);
        setTotalWishes(typeof r.totalActive === 'number' ? r.totalActive : null);
      })
      .catch(() => {});
  useEffect(() => {
    refreshWishes();
  }, []);
  const [anyaWeekly, setAnyaWeekly] = useState<AnyaWeeklyPlanResponse | null>(null);
  const [anyaWeeklyLoading, setAnyaWeeklyLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api
      .getAnyaWeeklyPlan()
      .then((res) => {
        if (active) setAnyaWeekly(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAnyaWeeklyLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const handleSaveAnyaWeeklyPlan = async (payload: {
    when: AnyaWeeklyWhen;
    customDates?: string[];
    timeSlots?: AnyaWeeklyTimeSlot[];
    mood?: AnyaWeeklyMood;
    comfort?: AnyaWeeklyComfort;
  }) => {
    const res = await api.saveAnyaWeeklyPlan(payload);
    setAnyaWeekly(res);
    if (res.wishCreated) refreshWishes();
  };
  const handleToggleAnyaWeeklyNotify = async (enabled: boolean) => {
    const res = await api.setAnyaWeeklyNotify(enabled);
    setAnyaWeekly((prev) => (prev ? { ...prev, plan: res.plan } : prev));
  };
  const markAnyaMatchesSeen = (eventIds: string[]) => {
    if (!eventIds.length) return;
    const idSet = new Set(eventIds.map(String));
    let hadNew = false;
    setAnyaWeekly((prev) => {
      if (!prev) return prev;
      const updated = prev.matchingEvents.map((m) => {
        if (idSet.has(String(m.id)) && m.isNew) {
          hadNew = true;
          return { ...m, isNew: false };
        }
        return m;
      });
      if (!hadNew && (prev.unseenCount || 0) === 0) return prev;
      return {
        ...prev,
        matchingEvents: updated,
        unseenCount: updated.filter((m) => m.isNew).length
      };
    });
    api.markAnyaWeeklyMatchesSeen(eventIds).catch(() => {});
  };
  const anyaMatchesById = new Map<string, { reason: string; isNew?: boolean }>(
    (anyaWeekly?.matchingEvents || []).map((m) => [String(m.id), { reason: m.reason, isNew: m.isNew }])
  );
  const anyaUnseenMatches = (anyaWeekly?.matchingEvents || []).filter((m) => m.isNew);
  const anyaUnseenCount = anyaWeekly?.unseenCount ?? anyaUnseenMatches.length;
  // Какое желание показать в баннере: мои (где есть ещё люди) важнее, ближайшее время важнее, больше людей — выше.
  // Через раз — самое лучшее, в остальные заходы по очереди следующие из BAR_WISHES.
  // «Погулять на неделе» в разных местах — одно и то же для баннера: берём то, где больше людей
  const [barTurn] = useState(nextWishBarTurn);
  const barWishes = wishSummary
    .filter((s) => s.count - (s.includesMe ? 1 : 0) > 0)
    .map((s) => ({ s, score: (s.count - (s.includesMe ? 1 : 0)) * WINDOW_BOOST[s.timeWindow] * (s.includesMe ? 2 : 1) }))
    .sort((a, b) => b.score - a.score)
    .filter((x, i, all) => all.findIndex((y) => y.s.kind === x.s.kind && y.s.sport === x.s.sport && y.s.timeWindow === x.s.timeWindow) === i)
    .slice(0, BAR_WISHES)
    .map((x) => x.s);
  // «И ты?» в ленте: чужие желания, к которым я ещё не присоединился(ась)
  const reelWishes = pickReelWishes(wishSummary, places);
  const topWish = barWishes.length < 2 || barTurn % 2 === 0 ? barWishes[0] : barWishes[1 + (Math.floor(barTurn / 2) % (barWishes.length - 1))];
  const [price, setPrice] = useState('');
  const [isPhotoUploading, setIsPhotoUploading] = useState(false);
  const [showMoreTemplates, setShowMoreTemplates] = useState(false);
  const [isTemplateTextOpen, setIsTemplateTextOpen] = useState(false);
  const [isCustomMoreCatsOpen, setIsCustomMoreCatsOpen] = useState(false);
  const [isCustomSeatsInput, setIsCustomSeatsInput] = useState(false);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  // Последние название и описание, которые заполнил шаблон: пока человек их не правил, обновляем вместе с полями
  const autoText = useRef<{ title: string; description: string }>({ title: '', description: '' });
  const template = templates?.find((t) => t.key === templateKey) || null;
  const isTemplateForm = Boolean(template && template.key !== CUSTOM_TEMPLATE);

  useEffect(() => {
    if (!templates) loadTemplates().then(setTemplates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const formRef = useRef<HTMLFormElement>(null);
  const formErrorRef = useRef<HTMLDivElement>(null);

  // «Опубликовать» — нативная MainButton; requestSubmit запускает и проверку required-полей
  const hasNativeSubmit = useMainButton({
    text: editingEventId ? 'Сохранить' : preview || isRepeat ? 'Опубликовать' : 'Предпросмотр',
    onClick: () => preview ? void publish(preview) : formRef.current?.requestSubmit(),
    loading: isSubmitting,
    active: isModalOpen && !isMapPickerOpen && formStep === 'form'
  });
  useClosingConfirmation(isModalOpen && Boolean(title.trim() || description.trim()));

  // Ошибка формы вверху шторки — прокручиваем к ней, кнопка-то внизу
  useEffect(() => {
    if (!formError) return;
    telegramService.haptic('error');
    formErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [formError]);

  // Звезду «Мои» мало кто замечает. Как только появилась своя сходка (записался или собрал — тут, в «Людях» или на карте),
  // подсказываем у звезды: дважды за всё время и не чаще раза в полсуток; нажал на звезду — больше не показываем
  const hasMine = events.some((e) => e.isJoined || Number(e.creator?.telegramId) === Number(currentUserId));
  // Цифра на звезде: сколько своих ещё впереди (или начались меньше получаса назад), чтобы звезду было видно и без подсказки
  const upcomingMineCount = events.filter(
    (e) => (e.isJoined || Number(e.creator?.telegramId) === Number(currentUserId)) && new Date(e.dateTime).getTime() > Date.now() - 30 * 60 * 1000
  ).length;
  useEffect(() => {
    if (mineHintTried.current || !hasMine || onlyMine || isModalOpen) return;
    mineHintTried.current = true;
    let seen: { n: number; at: number } = { n: 0, at: 0 };
    try {
      seen = JSON.parse(localStorage.getItem(MINE_HINT_KEY) || 'null') || seen;
    } catch {
      return;
    }
    if (seen.n >= MINE_HINT_TIMES || Date.now() - seen.at < 12 * 60 * 60 * 1000) return;
    try {
      localStorage.setItem(MINE_HINT_KEY, JSON.stringify({ n: seen.n + 1, at: Date.now() }));
    } catch {}
    setMineHint(true);
    const t = setTimeout(() => setMineHint(false), 8000);
    return () => clearTimeout(t);
  }, [hasMine, onlyMine, isModalOpen]);
  // Нашёл звезду сам или по подсказке — больше не надоедаем
  const openMine = () => {
    setOnlyLiked(false);
    setOnlyThreads(false);
    telegramService.haptic('selection');
    setOnlyMine(true);
    setEventWhen('all');
    setSelectedDateKey(null);
    setMineHint(false);
    try {
      localStorage.setItem(MINE_HINT_KEY, JSON.stringify({ n: MINE_HINT_TIMES, at: Date.now() }));
    } catch {}
  };
  const toggleMine = () => {
    if (onlyMine) {
      telegramService.haptic('selection');
      setOnlyMine(false);
      return;
    }
    openMine();
  };
  const toggleLiked = () => {
    telegramService.haptic('selection');
    if (onlyLiked) {
      setOnlyLiked(false);
      return;
    }
    setOnlyLiked(true);
    setOnlyMine(false);
    setOnlyThreads(false);
    setMineHint(false);
    setEventWhen('all');
    setSelectedDateKey(null);
    setSelectedCategory('all');
  };
  const changeViewMode = (next: 'cards' | 'list') => {
    if (viewMode === next) return;
    telegramService.haptic('selection');
    setViewMode(next);
    try {
      localStorage.setItem(EVENTS_VIEW_MODE_KEY, next);
    } catch {}
  };
  useEffect(() => {
    setActiveCardIndex(0);
  }, [onlyLiked, onlyMine, onlyThreads, onlyFree, selectedCategory, eventWhen, selectedDateKey]);
  useEffect(() => {
    if (openMineAt) openMine();
  }, [openMineAt]);
  useEffect(() => {
    if (!openLikedAt) return;
    setOnlyMine(false);
    setOnlyThreads(false);
    setOnlyFree(false);
    setSelectedDateKey(null);
    setOnlyLiked(true);
    setLikesRetry((r) => r + 1);
  }, [openLikedAt]);

  const threadsTotalCount = events.filter(
    (e) => Boolean(e.external) && !notInterestedEvents.has(String(e.id)) && Number(e.creator?.telegramId) !== Number(currentUserId) && new Date(e.dateTime).getTime() > Date.now() - 30 * 60 * 1000
  ).length;

  const freeTotalCount = events.filter(
    (e) => !e.isPaid && !notInterestedEvents.has(String(e.id)) && Number(e.creator?.telegramId) !== Number(currentUserId) && new Date(e.dateTime).getTime() > Date.now() - 30 * 60 * 1000
  ).length;

  // Сходки для подсчёта точек и цифр в календарике (с учётом выбранной категории, «Бесплатно» и «Из Threads»)
  const calendarScopeEvents = (selectedCategory === 'all'
    ? events
    : selectedCategory === 'kids'
    ? events.filter((e) => e.tags?.includes('kids'))
    : events.filter((e) => e.category === selectedCategory)
  ).filter(
    (e) =>
      !notInterestedEvents.has(String(e.id)) &&
      (!onlyThreads || Boolean(e.external)) &&
      (!onlyFree || !e.isPaid) &&
      Number(e.creator?.telegramId) !== Number(currentUserId) &&
      new Date(e.dateTime).getTime() > Date.now() - 30 * 60 * 1000
  );

  const filteredEvents = (onlyLiked ? likedEvents : selectedCategory === 'all'
    ? events
    : selectedCategory === 'kids'
    ? events.filter((e) => e.tags?.includes('kids'))
    : events.filter((e) => e.category === selectedCategory)
  )
    .filter((e) => !notInterestedEvents.has(String(e.id)) && (!onlyThreads || Boolean(e.external)) && (!onlyFree || !e.isPaid) && (onlyLiked || matchesDateFilter(e.dateTime, eventWhen, selectedDateKey)))
    // «⭐ Мои»: что я собираю и куда иду. Во «Все» своих не показываем — они в «Мои»
    .filter((e) => {
      const mine = Number(e.creator?.telegramId) === Number(currentUserId);
      // Во «Все» начавшиеся больше получаса назад не показываем — они остаются в «Мои»
      return onlyLiked ? e.isLiked : onlyMine ? e.isJoined || mine : !mine && new Date(e.dateTime).getTime() > Date.now() - 30 * 60 * 1000;
    })
    // Во «Все»: сначала новые находки Ани под выбранное время, затем новые для меня, потом пролистанные, в конце — куда уже записан
    .map((e, i) => {
      const id = String(e.id);
      const anyaHit = anyaMatchesById.get(id);
      const rank = onlyMine
        ? 0
        : e.isJoined
          ? 3
          : anyaHit?.isNew
            ? -2
            : anyaHit && !seenAtOpen.has(id)
              ? -1
              : seenAtOpen.has(id)
                ? 2
                : 0;
      return { e, i, rank };
    })
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map(({ e }) => e);
  // Считаем только сходки. Организаторы один раз занимают место пятой вставки.
  const showAnyaWeekly =
    !onlyMine && !onlyLiked && !onlyThreads && !selectedDateKey && eventWhen === 'all' && selectedCategory === 'all' && !onlyFree;
  type FeedItem = { type: 'anya_weekly' } | { type: 'event'; ev: AppEvent } | { type: 'invitation'; slot: number } | { type: 'hosts' } | { type: 'past' };
  const feedItems: FeedItem[] = [];
  if (showAnyaWeekly && anyaWeekly?.shouldShowCard) {
    feedItems.push({ type: 'anya_weekly' });
  }
  filteredEvents.forEach((ev, i) => {
    feedItems.push({ type: 'event', ev });
    if (onlyMine || onlyLiked || onlyThreads) return;
    const slot = reelSlotAfter(i);
    if (slot === null) return;
    feedItems.push(slot === 4 && monthHosts.length ? { type: 'hosts' } : { type: 'invitation', slot });
  });
  // «Прошедшие» — последней карточкой в «⭐ Мои» (и единственной, если впереди своих сходок нет)
  if (onlyMine && pastMine.length) feedItems.push({ type: 'past' });
  const availableEvents = onlyLiked ? [...likedEvents, ...events] : events;
  const detailsEvent = detailsEventId ? availableEvents.find((e) => String(e.id) === detailsEventId) || null : null;
  const joinEvent = joinEventId ? availableEvents.find((e) => String(e.id) === joinEventId) || null : null;
  // После «Вернуть» — сразу показываем возвращённую карточку
  const listRef = useRef<HTMLDivElement>(null);
  const anyaScrolledTopRef = useRef(false);
  useLayoutEffect(() => {
    if (anyaScrolledTopRef.current) return;
    if (!showAnyaWeekly || !anyaWeekly?.shouldShowCard || viewMode !== 'cards') return;
    const list = listRef.current;
    if (list && activeCardIndex === 0) {
      anyaScrolledTopRef.current = true;
      list.scrollTo({ top: 0 });
    }
  }, [showAnyaWeekly, anyaWeekly?.shouldShowCard, viewMode, activeCardIndex]);
  const [scrollToId, setScrollToId] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (!scrollToId) return;
    const index = feedItems.findIndex((item) => item.type === 'event' && String(item.ev.id) === scrollToId);
    const list = listRef.current;
    if (list && index >= 0) list.scrollTo({ top: index * list.clientHeight });
    setScrollToId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollToId]);

  // Одно открытие формы — для воронки «открыли → выбрали идею → опубликовали»
  const formSession = useRef<{ boardgamePilot?: boolean; id: string; done: boolean; invitation?: MeetupCreateRequest['invitation']; source?: MeetupFormSource } | null>(null);
  const track = (
    step: 'opened' | 'template' | 'published' | 'closed' | 'error',
    extra: { template?: string; source?: MeetupFormSource; closedAt?: 'pick' | 'form'; missing?: string[]; error?: string } = {}
  ) => {
    if (formSession.current) api.trackMeetupForm({ sessionId: formSession.current.id, step, ...extra });
  };
  const myCityId = ((currentUser as any)?.cityId || (typeof localStorage !== 'undefined' && localStorage.getItem('yesminsk_city_id')) || 'minsk')
    .trim()
    .toLowerCase();
  const myKnownCity = findCityBySlug(myCityId);
  const myCityName =
    ((currentUser as any)?.cityName || myKnownCity?.name || (typeof localStorage !== 'undefined' && localStorage.getItem('yesminsk_city_name')) || 'Минск').trim();
  const isMinskCity = !myCityId || myCityId === 'minsk';
  const myCityCenterCoords: [number, number] = myKnownCity?.coords || (Array.isArray(myCoords) && myCoords.length === 2 ? myCoords : [53.9045, 27.5615]);
  const me = isMinskCity ? (isKnownPoint(myCoords) ? myCoords : null) : (Array.isArray(myCoords) && myCoords.length === 2 ? myCoords : myCityCenterCoords);
  // Район и расстояние у места: «Центр · 1,2 км» (в регионах районы Минска не подписываем)
  const whereLine = (coords?: [number, number] | null) =>
    [isMinskCity ? areaOf(coords) : null, me && coords ? formatDistance(distanceMeters(me, coords)) : null].filter(Boolean).join(' · ');
  // Подсказки в поле «Где встречаемся?» — только по делу: места из «Мест» того типа, что нужен шаблону (кофе → кофейни).
  // Подходящих нет — не подставляем «лучшие по рейтингу»: для бассейна кинотеатр только сбивает
  const placeTypes = template && template.key !== CUSTOM_TEMPLATE ? template.placeTypes : [];
  const placeHints = (() => {
    const matching = placeTypes.length ? places.filter((p) => placeTypes.includes(p.category)) : [];
    // Знаем, где человек, — сначала ближайшие
    return (me ? [...matching].sort((a, b) => distanceMeters(me, a.coordinates) - distanceMeters(me, b.coordinates)) : matching).slice(0, 8);
  })();
  // Популярные точки Минска (парки, скверы, площади) — только для Минска
  const showSpots = isMinskCity && (!template || template.key === CUSTOM_TEMPLATE || placeTypes.some((t) => t === 'Парк' || t === 'Сквер'));
  // Один ряд кнопок: подходящие места из «Мест» (с placeId), за ними точки Минска. Пусто — ряда нет, остаются адрес и карта
  const placeChips = [
    ...placeHints.map((p) => ({ key: `p-${p.id}`, placeId: p.id as string | null, name: p.name, text: p.address && p.address !== p.name ? `${p.name}, ${p.address}` : p.name, coords: p.coordinates })),
    ...(showSpots ? (me ? [...MINSK_SPOTS_PRESETS].sort((a, b) => distanceMeters(me, a.coords) - distanceMeters(me, b.coords)) : MINSK_SPOTS_PRESETS) : [])
      .slice(0, 6)
      .filter((spot) => !placeHints.some((p) => p.name === spot.name))
      .map((spot) => ({ key: `s-${spot.name}`, placeId: null as string | null, name: spot.name, text: spot.name, coords: spot.coords }))
  ];

  const handlePickCityCenterTogether = () => {
    telegramService.haptic('selection');
    setLocationName(`${myCityName}, в центре (решим вместе)`);
    setCustomCoords(myCityCenterCoords);
    setPlaceLabel(M.areaOnlyLabel);
    setPlaceNotFound(false);
    setIsPickedOnMap(true);
    setPlaceId(null);
    setIsAreaPickerOpen(false);
    setFormError(null);
  };

  // Выбор района вместо точного места (для Минска): открывается чипом «🤔 Решим вместе»
  const areaPicker = isMinskCity && isAreaPickerOpen ? (
    <>
      <p className="mb-1.5 text-cap text-zine-inkMuted">{M.areaOnlyHint}</p>
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 mb-3">
        {(me ? [...AREA_CHOICES].sort((a, b) => distanceMeters(me, a.coords) - distanceMeters(me, b.coords)) : AREA_CHOICES).map((area) => (
          <button
            type="button"
            key={area.name}
            onClick={() => {
              telegramService.haptic('selection');
              setLocationName(M.areaOnly(area.name));
              setCustomCoords(area.coords);
              setPlaceLabel(M.areaOnlyLabel);
              setPlaceNotFound(false);
              setIsPickedOnMap(true);
              setPlaceId(null);
              setIsAreaPickerOpen(false);
              setFormError(null);
            }}
            className="h-10 px-3.5 shrink-0 rounded-full border-2 border-zine-border bg-zine-cardElevated text-sm2 text-zine-ink whitespace-nowrap cursor-pointer"
          >
            {area.name}
          </button>
        ))}
      </div>
    </>
  ) : null;

  // Какие обязательные поля пустые — для подсказки и воронки
  const missingFields = () => {
    const list: string[] = [];
    if (!title.trim()) list.push('title');
    if (!description.trim()) list.push('description');
    if (!locationName.trim()) list.push('place');
    if (!dateTime) list.push('time');
    if (template?.fields.some((f) => f.required && !extras[f.key])) list.push('templateField');
    return list;
  };

  const closeModal = () => {
    setPreview(null);
    // Закрыли новую сходку, не опубликовав: где именно и на каком шаблоне
    if (!editingEventId && formSession.current && !formSession.current.done) {
      track('closed', {
        closedAt: formStep,
        template: templateKey || undefined,
        missing: formStep === 'form' ? missingFields() : undefined
      });
    }
    formSession.current = null;
    setIsModalOpen(false);
  };

  const handleOpenCreateModal = (presetCategory?: EventCategory, place?: MeetupPlace, source: MeetupFormSource = 'feed', invitation?: MeetupCreateRequest['invitation']) => {
    formSession.current = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, done: false, source, invitation };
    if (invitation) api.trackInvitation(invitation, 'form_opened');
    track('opened', { source });
    setPlaceId(place?.placeId || null);
    setPickPlaceType(place?.placeType);
    setTemplateKey(null);
    setExtras({});
    setWelcome('');
    setDurationMinutes(0);
    setPhotos([]);
    setIsPhotoUploading(false);
    setShowMoreTemplates(false);
    setIsTemplateTextOpen(false);
    setIsCustomMoreCatsOpen(false);
    setIsCustomSeatsInput(false);
    setIsAdvancedOpen(false);
    setSeatsBumped(false);
    setIsPaid(false);
    setPayTo('venue');
    setDonation(false);
    setPayFor('');
    setByRequest(false);
    setPrice('');
    setWishGroupId(null);
    setInvite([]);
    setBuddy(null);
    setSmartGatherMode('smart');
    setSmartGatherScope('city');
    // Шаблоны не загрузились — сразу обычная форма
    setFormStep(templates && templates.length ? 'pick' : 'form');
    telegramService.haptic('selection');
    setEditingEventId(null);
    setIsRepeat(false);
    setIsWeekly(false);
    setWeeklySeriesId(undefined);
    setWelcomesSolo(false);
    setTitle('');
    setDescription('');
    const startCategory = presetCategory || 'other';
    setCategory(startCategory);
    setCustomCategory('');
    setLocationName(place?.name || '');
    setCustomCoords(place?.coordinates || null);
    setPlaceLabel(place?.name || null);
    setPlaceNotFound(false);
    setIsPickedOnMap(Boolean(place));
    setIsAreaPickerOpen(false);
    // По умолчанию — завтра вечером; быстрые кнопки рядом
    setDateTime(toLocalInput(quickTimes().find((q) => q.id === 'tomorrowEvening')!.date));
    setMaxParticipants('0');
    setTags([]);
    setAudienceGender('all');
    setAgeMin('');
    setAgeMax('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const openCreateFromDraft = (req: MeetupCreateRequest) => {
    handleOpenCreateModal(req.presetCategory, req.place, req.source || 'feed', req.invitation);
    setFormStep('form');
    if (req.presetGender && req.presetGender === myGender) setAudienceGender(req.presetGender);
    if (req.presetAgeMin) setAgeMin(String(req.presetAgeMin));
    if (req.presetAgeMax) setAgeMax(String(req.presetAgeMax));
    if (req.presetTitle) setTitle(req.presetTitle);
    if (req.presetDescription) setDescription(req.presetDescription);
    if (req.presetCategory) setCategory(req.presetCategory);
    if (req.presetMaxParticipants) setMaxParticipants(String(req.presetMaxParticipants));
    if (req.presetWelcomesSolo) setWelcomesSolo(true);
    setIsPaid(false);
    if (req.presetSmartGatherMode) setSmartGatherMode(req.presetSmartGatherMode);
  };

  const openRequest = (initialCreate: MeetupCreateRequest) => {
    if (initialCreate.presetTitle || initialCreate.presetDescription) {
      openCreateFromDraft(initialCreate);
      return;
    }
    handleOpenCreateModal(undefined, initialCreate.place, initialCreate.source || 'place', initialCreate.invitation);
    const tpl = initialCreate.template ? templates?.find((t) => t.key === initialCreate.template) : null;
    if (tpl) {
      // Вид спорта из ссылки — в первое обязательное поле-выбор
      const sub = initialCreate.opt ? tpl.fields.find((f) => f.type === 'select' && f.required && f.options?.some((o) => o.value === initialCreate.opt)) : null;
      applyTemplate(tpl, sub ? { [sub.key]: initialCreate.opt! } : undefined);
    }
    if (initialCreate.wishGroupId) setWishGroupId(initialCreate.wishGroupId);
    if (initialCreate.invite?.length) setInvite(initialCreate.invite);
    if (initialCreate.buddy) setBuddy(initialCreate.buddy);
    const when = quickTimeFromParam(initialCreate.when);
    if (when) setDateTime(toLocalInput(when));
  };

  useEffect(() => {
    if (!initialCreate || !templates) return;
    openRequest(initialCreate);
    onInitialCreateUsed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCreate, templates]);

  const handleOpenEditModal = (ev: AppEvent) => {
    telegramService.haptic('selection');
    const targetId = String(ev.id || (ev as any)._id);
    setEditingEventId(targetId);
    setIsRepeat(false);
    setTitle(ev.title || '');
    setDescription(ev.description || '');
    // Старые общие типы («Кофе, бар», «Арт, кино») в форме — как первый из новых
    setCategory(LEGACY_CATEGORIES[ev.category] || ev.category || 'walk');
    setCustomCategory(ev.customCategory || '');
    setLocationName(ev.locationName || '');
    setCustomCoords(ev.coordinates || null);
    setPlaceLabel(ev.coordinates ? ev.locationName : null);
    setPlaceNotFound(false);
    setIsPickedOnMap(Boolean(ev.coordinates));
    // Время — в местном часовом поясе (раньше уходило по UTC, и при сохранении сдвигалось на 3 часа)
    const d = new Date(ev.dateTime);
    setDateTime(Number.isNaN(d.getTime()) ? '' : toLocalInput(d));
    setMaxParticipants(String(ev.maxParticipants || 0));
    setTags(ev.tags || []);
    setAudienceGender(ev.audienceGender || 'all');
    setAgeMin(ev.ageMin ? String(ev.ageMin) : '');
    setAgeMax(ev.ageMax ? String(ev.ageMax) : '');
    setTemplateKey(ev.templateId || null);
    setExtras(ev.extras || {});
    setWelcome(ev.welcome||'');
    setDurationMinutes(ev.durationMinutes || 0);
    setPhotos((ev.photos || []).map(photoFromUrl));
    setIsPaid(Boolean(ev.isPaid));
    setPayTo(ev.payTo === 'host' ? 'host' : 'venue');
    setDonation(Boolean(ev.donation));
    setPayFor(ev.payFor || '');
    setByRequest(Boolean(ev.byRequest));
    setIsWeekly(Boolean(ev.weekly));
    setWeeklySeriesId(ev.weeklySeriesId);
    setWelcomesSolo(Boolean(ev.welcomesSolo));
    setPrice(ev.price ? String(ev.price).replace('.', ',') : '');
    setIsPhotoUploading(false);
    setIsTemplateTextOpen(Boolean(ev.templateId && ev.templateId !== CUSTOM_TEMPLATE));
    setIsCustomMoreCatsOpen(false);
    setIsCustomSeatsInput(false);
    setIsAdvancedOpen(false);
    setSeatsBumped(false);
    autoText.current = { title: ev.title || '', description: ev.description || '' };
    setFormStep('form');
    setFormError(null);
    setIsModalOpen(true);
  };

  // «Повторить»: новая сходка с теми же данными и фото, дата — тот же день недели и время, ближайшие через неделю.
  // Остаётся проверить и нажать «Опубликовать»
  const handleOpenRepeatModal = (ev: AppEvent) => {
    handleOpenEditModal(ev);
    setEditingEventId(null);
    setIsRepeat(true);
    formSession.current = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, done: false, source: 'repeat' };
    track('opened', { source: 'repeat' });
    setPlaceId(ev.placeId || null);
    setPickPlaceType(undefined);
    setWishGroupId(null);
    setInvite([]);
    setBuddy(null);
    setSmartGatherMode('smart');
    setSmartGatherScope('city');
    const d = new Date(ev.dateTime);
    if (Number.isNaN(d.getTime())) {
      setDateTime(toLocalInput(quickTimes().find((q) => q.id === 'tomorrowEvening')!.date));
    } else {
      do d.setDate(d.getDate() + 7);
      while (d.getTime() < Date.now() + 60 * 60 * 1000);
      setDateTime(toLocalInput(d));
    }
  };

  // Выбрали шаблон — заполняем форму за человека (всегда с самого верха шторки, без прыжков скролла)
  const applyTemplate = (tpl: EventTemplate, presetExtras?: Record<string, string>) => {
    telegramService.haptic('selection');
    if (!editingEventId) track('template', { template: tpl.key });
    setTemplateKey(tpl.key);
    setFormError(null);
    setIsTemplateTextOpen(false);
    setIsCustomMoreCatsOpen(false);
    setIsCustomSeatsInput(false);
    setIsAdvancedOpen(false);
    setSeatsBumped(false);
    if (tpl.key === CUSTOM_TEMPLATE) {
      setExtras({});
      setDurationMinutes(0);
      setTitle('');
      setDescription('');
      setCategory('other');
      setCustomCategory('');
      setTags([]);
      setMaxParticipants('0');
      setIsPaid(false);
      setPayTo('venue');
      setDonation(false);
      setPayFor('');
      setPrice('');
      autoText.current = { title: '', description: '' };
    } else {
      const ex = { ...defaultExtras(tpl), ...presetExtras };
      const nextTitle = templateTitle(tpl, ex);
      const nextDescription = templateDescription(tpl, ex);
      setExtras(ex);
      setTitle(nextTitle);
      setDescription(nextDescription);
      setCategory(tpl.category || 'other');
      setCustomCategory(tpl.category ? '' : tpl.name);
      setTags(tpl.tags || []);
      setMaxParticipants(String(tpl.seats || 0));
      setDurationMinutes(tpl.durationMinutes || 0);
      setIsPaid(tpl.key==='coffee'||(tpl.key!=='walk' && Boolean(tpl.paid)));
      setPayTo('venue');
      setDonation(false);
      setPayFor('');
      setPrice('');
      autoText.current = { title: nextTitle, description: nextDescription };
    }
    setFormStep('form');
  };

  // Поменяли доп. поле (фильм, вид спорта, уровень): название и описание обновляем, если их не правили руками
  const updateExtra = (key: string, value: string) => {
    const next = { ...extras, [key]: value };
    if (!value) delete next[key];
    setExtras(next);
    if (!template) return;
    const nextTitle = templateTitle(template, next);
    const nextDescription = templateDescription(template, next);
    if (title === autoText.current.title) setTitle(nextTitle);
    if (description === autoText.current.description) setDescription(nextDescription);
    autoText.current = { title: nextTitle, description: nextDescription };
  };

  const handleGeocodeAddress = async (addr: string): Promise<FoundPlace | null> => {
    if (!addr.trim()) return null;
    setIsGeocoding(true);
    try {
      const found = await findEventPlace(addr.trim(), { cityId: myCityId, cityName: myCityName });
      setCustomCoords(found ? found.coords : null);
      setPlaceLabel(found ? found.label : null);
      setPlaceNotFound(!found);
      telegramService.haptic(found ? 'selection' : 'warning');
      return found;
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleGetGPS = () => {
    if (!navigator.geolocation) {
      telegramService.alert('Геолокация не поддерживается');
      return;
    }
    setIsLocating(true);
    telegramService.haptic('selection');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCustomCoords([lat, lng]);
        setPlaceLabel('Твоё текущее место (по GPS)');
        setPlaceNotFound(false);
        setIsPickedOnMap(true);
        setPlaceId(null);
        telegramService.haptic('success');
      },
      (err) => {
        setIsLocating(false);
        console.warn('GPS error:', err);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => {
    if (!initialEdit) return;
    setDetailsEventId(null);
    if (initialEdit.repeat) handleOpenRepeatModal(initialEdit);
    else handleOpenEditModal(initialEdit);
    onInitialEditUsed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEdit]);

  const handleDeleteEvent = async (ev: AppEvent) => {
    const targetId = ev.id || (ev as any)._id;
    if (!targetId) return;
    if (!(await telegramService.confirm(`Удалить сходку «${ev.title}»?`, { destructive: true }))) return;

    setDeletingId(String(targetId));
    try {
      if (onDeleteEvent) {
        await onDeleteEvent(String(targetId));
      } else {
        await api.deleteEvent(String(targetId));
      }
      setLikedEvents(items => items.filter(item => item.id !== String(targetId)));
      telegramService.haptic('success');
      onRefreshEvents?.();
    } catch (err: any) {
      telegramService.alert(err.message || 'Ошибка удаления');
    } finally {
      setDeletingId(null);
    }
  };

  // Записаться / поменять, с кем идёшь / «Не пойду» (options = null)
  const handleJoin = async (event: AppEvent, options: JoinOptions | null) => {
    const targetId = String(event.id || (event as any)._id);
    setJoiningId(targetId);
    try {
      if (onJoin) {
        const updated = await onJoin(event, options);
        if (!updated) return;
        setLikedEvents(items => items.map(item => item.id === updated.id ? updated : item));
      } else if (options) {
        await api.joinEvent(targetId, options);
      } else {
        await api.leaveEvent(targetId);
      }
      onRefreshEvents?.();
    } catch (err: any) {
      telegramService.alert(err.message || 'Ошибка обновления участия');
    } finally {
      setJoiningId(null);
    }
  };

  // Ошибка формы: показываем и записываем в воронку (чтобы понять, где бросают)
  const failForm = (text: string, error: string) => {
    setFormError(text);
    if (!editingEventId) track('error', { error, template: templateKey || undefined, missing: missingFields() });
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = missingFields().filter((f) => f !== 'templateField');
    if (missing.length) {
      if (isTemplateForm && (missing.includes('title') || missing.includes('description'))) {
        setIsTemplateTextOpen(true);
      }
      failForm(M.missingFields(missing.map((f) => M.fieldNames[f]).join(', ')), 'required');
      return;
    }
    if (isPhotoUploading) {
      failForm(PHOTO_TEXTS.wait, 'photoWait');
      return;
    }
    const missingField = template?.fields.find((f) => f.required && (!extras[f.key] || (extras[f.key] === 'other' && f.allowCustom && !extras[`${f.key}Custom`])));
    if (missingField) {
      failForm(M.fieldRequired(missingField.label), 'templateField');
      return;
    }
    if (category === 'other' && !customCategory.trim()) {
      failForm(M.customCategoryRequired, 'customCategory');
      return;
    }
    // Фиксированный взнос организатору — без суммы непонятно, сколько нести
    if (isPaid && payTo === 'host' && !donation && !(Number(price.replace(',', '.')) > 0)) {
      failForm(M.priceHostNeedAmount, 'hostPrice');
      return;
    }

    setIsSubmitting(true);
    try {
      // Всегда определяем точные координаты по введенному адресу
      let resolvedCoords = customCoords;
      // В адресе названо место из «Мест» — ставим сходку в его точку и привязываем к нему (геокодер нашёл бы только улицу)
      const namedPlace = !placeId && !customCoords ? placeNamedIn(locationName, places) : null;
      if (namedPlace) resolvedCoords = namedPlace.coordinates;
      const linkedPlaceId = placeId || namedPlace?.id || null;
      if (!resolvedCoords || resolvedCoords.length !== 2) {
        const found = await handleGeocodeAddress(locationName.trim());
        if (!found) {
          failForm(M.placeNotFound, 'geocode');
          return;
        }
        resolvedCoords = found.coords;
      }

      // «Гуляем в Уручье», а точка в центре — переспрашиваем (только для районов Минска)
      const far = isMinskCity ? farMentionedArea(`${title}\n${description}`, resolvedCoords as [number, number]) : null;
      if (far && !(await telegramService.confirm(M.areaMismatch(far.mentioned, areaOf(resolvedCoords as [number, number]), far.distanceKm), { okText: M.areaMismatchOk }))) {
        return;
      }

      const payload = {
        ...(!editingEventId && formSession.current?.invitation ? { invitation: formSession.current.invitation } : {}),
        title: title.trim(),
        description: description.trim(),
        category,
        customCategory: category === 'other' ? customCategory.trim() : '',
        locationName: locationName.trim(),
        coordinates: resolvedCoords,
        dateTime: new Date(dateTime).toISOString(),
        maxParticipants: Number(maxParticipants) === 1 ? 2 : Number(maxParticipants) || 0,
        tags,
        audienceGender,
        ageMin: ageMin ? Number(ageMin) : null,
        ageMax: ageMax ? Number(ageMax) : null,
        ...(linkedPlaceId && !editingEventId ? { placeId: linkedPlaceId } : {}),
        ...(templateKey && !editingEventId ? { templateId: templateKey } : {}),
        ...(wishGroupId && !editingEventId ? { wishGroupId } : {}),
        ...(invite.length && !editingEventId ? { inviteIds: invite.map((p) => p.id) } : {}),
        ...(buddy && !editingEventId ? { buddyId: buddy.id } : {}),
        // Из «Тоже хотят» — бот напишет всем, кто хотел того же на это время
        ...(formSession.current?.source === 'people' && !editingEventId ? { notifyWishers: true } : {}),
        durationMinutes,
        photos: photos.map((p) => p.id).filter(Boolean),
        isPaid,
        byRequest,
        welcome,
        welcomesSolo,
        weekly: isWeekly,
        ...(isWeekly && weeklySeriesId && !editingEventId ? { weeklySeriesId } : {}),
        price: isPaid && price ? Number(price.replace(',', '.')) || undefined : undefined,
        payTo: isPaid ? payTo : undefined,
        donation: isPaid && payTo === 'host' ? donation : undefined,
        payFor: isPaid && payTo === 'host' ? payFor.trim() : undefined,
        ...(!editingEventId ? { smartGatherMode: 'basic' as const, smartGatherScope: 'city' as const } : {}),
        // «Делим аренду» без суммы — просто не указываем
        ...(template?.fields.length ? { extras: Object.fromEntries(Object.entries(extras).filter(([, v]) => v && v !== 'split')) } : {})
      };

      setFormError(null);
      if (!editingEventId && !isRepeat) setPreview(payload);
      else await publish(payload);
    } catch (err:any) {
      failForm(err.message || M.saveFailed,'server');
    } finally {setIsSubmitting(false);}
  };
  const publish=async(payload:EventPayload)=>{
    setIsSubmitting(true);
    setFormError(null);
    try {
      let createdEvent: AppEvent | null = null;
      if (editingEventId) {
        if (onUpdateEvent) {
          await onUpdateEvent(editingEventId, payload);
        } else {
          await api.updateEvent(editingEventId, payload);
        }
      } else {
        const created = onCreateEvent ? await onCreateEvent(payload) : await api.createEvent(payload);
        createdEvent = created;
        // По этой сходке окно доната — только сейчас, при входе в приложение второй раз не покажем
        const createdId = created && String(created.id || created._id || '');
        if (createdId) markHostDonateSeen([createdId]);
        if (createdId && formSession.current?.boardgamePilot && templateKey === 'boardgames') trackPlus('wish_host_created');
      }

      if (!editingEventId && formSession.current) {
        track('published', { template: templateKey || undefined });
        formSession.current.done = true;
      }
      closeModal();
      telegramService.haptic('success');
      onRefreshEvents?.();
      if (createdEvent) setPublished(createdEvent);
    } catch (err: any) {
      failForm(err.message || M.saveFailed, 'server');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryIds = (Object.keys(EVENT_CATEGORIES_CONFIG) as EventCategory[]).filter(
    // «Своя идея» и старые категории — только если такие сходки есть
    (c) => (c !== 'other' && !isLegacyCategory(c)) || events.some((e) => e.category === c)
  );

  const categoryItems = [['all', 'Все', ''], ...categoryIds.map((c) => [c, EVENT_CATEGORIES_CONFIG[c].label, EVENT_CATEGORIES_CONFIG[c].emoji]), ['kids', 'С детьми', '👶']] as [EventCategory | 'all' | 'kids', string, string][];
  const activeCategory = selectedCategory !== 'all' ? categoryItems.find(([id]) => id === selectedCategory) : undefined;
  const activeFilters = Number(selectedCategory !== 'all') + Number(onlyThreads) + Number(onlyFree);
  const hasDateFilter = Boolean(selectedDateKey) || eventWhen !== 'all';
  const whenButtonLabel = formatWhenButtonLabel(eventWhen, selectedDateKey);
  // «Хочу сходить» в одно нажатие: виды желаний чипами, у каждого — сколько людей уже хотят (кроме меня; «поныть» без счётчика)
  const wishKinds = (templates || []).filter((t) => t.key !== CUSTOM_TEMPLATE && t.wishPhrase);
  // Разные люди, а не сумма по «когда» и местам: того, кто хочет на кофе и на неделе, и в выходные, считаем один раз
  const wishKindCount = (kind: string) => (DELICATE_KINDS.includes(kind) ? 0 : wishKindCounts[kind] || 0);
  // Пустая лента с фильтром: желание с тем же видом и временем, что выбраны в фильтре
  const emptyWishKind = selectedCategory !== 'all' && selectedCategory !== 'kids' ? wishKinds.find((t) => t.category === selectedCategory) || null : null;
  const emptyWishWindow: WishWindow | null = eventWhen === 'all' ? null : eventWhen;
  // Выбранные режимы и фильтры — наглядными чипами под шапкой, крестик сбрасывает
  const activeChips = [
    onlyMine && { key: 'mine', label: '⭐ Мои сходки', onClear: () => setOnlyMine(false) },
    onlyLiked && { key: 'liked', label: '❤️ Избранные', onClear: () => setOnlyLiked(false) },
    onlyFree && { key: 'free', label: '💚 Бесплатно', onClear: () => setOnlyFree(false) },
    onlyThreads && { key: 'threads', label: `@ ${M.externalFilterChip}`, onClear: () => setOnlyThreads(false) },
    activeCategory && { key: 'cat', label: `${activeCategory[2]} ${activeCategory[1]}`.trim(), onClear: () => setSelectedCategory('all') }
  ].filter(Boolean) as { key: string; label: string; onClear: () => void }[];

  // Открыть создание сходки, при выбранном дне в календаре — сразу подставить этот день на 19:00
  const openCreateWithSelectedDate = (source: MeetupFormSource = 'feed') => {
    const presetCat = selectedCategory === 'all' || selectedCategory === 'kids' ? undefined : selectedCategory;
    handleOpenCreateModal(presetCat, undefined, source);
    if (selectedCategory === 'kids') setTags(['kids']);
    if (selectedDateKey) {
      const d = parseLocalDateKey(selectedDateKey);
      d.setHours(19, 0, 0, 0);
      if (d.getTime() > Date.now()) {
        setDateTime(toLocalInput(d));
      }
    }
  };

  const eventCardsCount = filteredEvents.length;
  const counterLabel = viewMode === 'cards' && eventCardsCount > 0
    ? `${Math.min(activeCardIndex + 1, eventCardsCount)} ${ui('из')} ${eventCardsCount}`
    : `${eventCardsCount} ${getLanguage() === 'be' ? plural(eventCardsCount, 'сустрэча', 'сустрэчы', 'сустрэч') : plural(eventCardsCount, 'сходка', 'сходки', 'сходок')}`;

  return (
    <div className="h-full w-full bg-zine-paper flex flex-col overflow-hidden">
      <div className="shrink-0 px-3 max-[379px]:px-2 pt-2.5 pb-2 text-zine-ink space-y-2">
        <div className="relative flex items-center gap-1">
          <NavDrawerSlot />
          <button
            type="button"
            onClick={() => openWish()}
            aria-label={totalWishes === null ? 'Хочу: твои планы для Ани и желания людей' : `Хочу: всего активных хотелок ${totalWishes}. Твои планы для Ани и желания людей`}
            className="flex-1 h-11 px-2.5 rounded-full bg-zine-mustard text-[#2B2623] flex items-center justify-center gap-1.5 max-[349px]:gap-1 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <div className="relative shrink-0">
              <img
                src="/anya-plaster/anya-avatar.webp"
                alt=""
                aria-hidden="true"
                className="w-6 h-6 rounded-full object-cover ring-1 ring-[#2B2623]/25"
              />
              {anyaUnseenCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-zine-terracotta ring-2 ring-zine-mustard"
                />
              )}
            </div>
            <span className="text-[16px] max-[349px]:text-[14px] font-bold">{WISH_TEXTS.barTitle}</span>
            {totalWishes !== null && (
              <span className="min-w-[20px] h-5 px-1.5 max-[349px]:px-1 max-[349px]:text-[14px] shrink-0 rounded-full bg-[#2B2623] text-white text-[12px] font-bold tabular-nums flex items-center justify-center">
                {totalWishes > 999 ? '999+' : totalWishes}
              </span>
            )}
          </button>

          <button
            type="button"
            data-analytics="meetup_create"
            onClick={() => openCreateWithSelectedDate('feed')}
            className="h-11 px-2 min-[380px]:px-3 max-[349px]:px-1 max-[349px]:text-[14px] shrink-0 rounded-full bg-zine-terracotta active:bg-zine-terracottaHover text-white text-sm2 font-bold flex items-center justify-center gap-1 active:scale-[0.98] transition-transform cursor-pointer shadow-zine-sm"
          >
            <span>{M.createButtonShort}</span>
          </button>

          {/* ⭐ Мои сходки (повторное нажатие возвращает во «Все») */}
          <button
            type="button"
            onClick={toggleMine}
            aria-label={M.mineFilter}
            aria-pressed={onlyMine}
            className={`relative shrink-0 w-[44px] h-[44px] rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
              onlyMine
                ? 'bg-zine-ink text-zine-paper shadow-zine-sm'
                : 'text-zine-mustard'
            } ${mineHint ? 'mine-pulse border-zine-mustard' : ''}`}
          >
            <Star aria-hidden size={20} fill="currentColor" />
            {!onlyMine && upcomingMineCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-zine-terracotta text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-zine-paper">
                {upcomingMineCount}
              </span>
            )}
          </button>

          {/* ❤️ Понравившиеся сходки (повторное нажатие возвращает во «Все») */}
          <button
            type="button"
            aria-label="Понравившиеся сходки"
            aria-pressed={onlyLiked}
            onClick={toggleLiked}
            className={`-ml-1 shrink-0 w-[44px] h-[44px] rounded-full flex items-center justify-center active:scale-95 transition-transform cursor-pointer ${
              onlyLiked
                ? 'bg-zine-terracotta border-zine-terracotta text-white shadow-zine-sm'
                : 'text-zine-terracotta'
            }`}
          >
            <Heart size={20} fill={onlyLiked ? 'currentColor' : 'none'} />
          </button>

          {/* Подсказка под звездой: нажатие ведёт в «Мои», сама исчезает через 8 секунд */}
          {mineHint && (
            <button
              type="button"
              onClick={openMine}
              className="fade-swap absolute right-14 top-full mt-2 z-20 max-w-[230px] px-3 py-2 rounded-zine-sm bg-zine-ink text-zine-paper text-sm2 font-semibold text-left shadow-zine-float cursor-pointer"
            >
              <span aria-hidden className="absolute -top-1.5 right-6 w-3 h-3 rotate-45 bg-zine-ink" />
              <span className="relative">{M.mineHint}</span>
            </button>
          )}
        </div>

        <WishPilotCard events={events} places={places} revision={myWishCount} onChanged={refreshWishes}
          onOpenMeetup={event => setDetailsEventId(event.id)}
          onDraft={templates?.some(t => t.key === 'boardgames') ? (draft, game, minPlayers, place) => {
            openRequest({ template: 'boardgames', source: 'feed', place: place ? {
              placeId: place.id, name: place.name, coordinates: place.coordinates, placeType: place.category
            } : undefined });
            if (formSession.current) formSession.current.boardgamePilot = true;
            setTitle('🎲 ' + game);
            setDescription('Встречу новичков у входа и объясню правила. Можно прийти без компании. ' +
              (minPlayers === 3 ? 'Если соберёмся втроём, тоже сыграем.' : 'Для игры нужны все четверо.'));
            setWelcome('Объясню правила на месте');
            setWelcomesSolo(true);
            setDateTime(toLocalInput(new Date(draft.at)));
            setMaxParticipants('4');
            setSmartGatherMode('basic');
            setIsTemplateTextOpen(true);
          } : undefined} />

        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center min-w-0">
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setIsCalendarOpen(true);
              }}
              aria-label={`Выбрать день: сейчас ${whenButtonLabel}, ${counterLabel}`}
              className="flex items-center gap-1.5 min-h-[44px] text-left transition-transform active:scale-[0.98] cursor-pointer"
            >
              {!hasDateFilter && <CalendarDays size={20} className="max-[349px]:hidden" aria-hidden />}
              <span>
                <span className="flex items-center gap-1 text-sm2 max-[349px]:text-cap font-bold whitespace-nowrap">
                  {whenButtonLabel}
                  {!hasDateFilter && <ChevronDown size={14} aria-hidden />}
                </span>
                <span className="block text-[12px] font-semibold text-zine-inkMuted tabular-nums">{counterLabel}</span>
              </span>
            </button>
            {hasDateFilter && (
              <button
                type="button"
                aria-label="Сбросить дату"
                onClick={() => {
                  telegramService.haptic('selection');
                  setSelectedDateKey(null);
                  setEventWhen('all');
                }}
                className="w-[44px] h-[44px] shrink-0 grid place-items-center active:scale-[0.98] transition-transform"
              >
                <X size={17} />
              </button>
            )}
          </div>
          <div className="shrink-0 flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setIsFiltersOpen(true);
              }}
              aria-label={activeFilters > 0 ? `Фильтры: активных ${activeFilters}` : 'Фильтры'}
              className={`relative w-[44px] h-[44px] shrink-0 rounded-full border flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                activeFilters > 0
                  ? 'bg-zine-ink border-zine-ink text-zine-paper'
                  : 'bg-zine-card border-zine-border text-zine-ink'
              }`}
            >
              <SlidersHorizontal size={19} />
              {activeFilters > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-zine-terracotta text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-zine-paper">
                  {activeFilters}
                </span>
              )}
            </button>
            {eventCardsCount > 0 && (
              <div
                role="group"
                aria-label="Режим отображения сходок"
                className="rounded-full bg-zine-card border border-zine-border flex items-center"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === 'cards'}
                  onClick={() => changeViewMode('cards')}
                  className={`relative min-h-[44px] px-2 max-[379px]:px-1.5 max-[349px]:px-1 max-[349px]:text-[12px] rounded-full text-cap font-bold active:scale-[0.98] transition-transform cursor-pointer ${
                    viewMode === 'cards' ? 'bg-zine-cardElevated text-zine-ink shadow-zine-sm' : 'text-zine-inkMuted'
                  }`}
                >
                  Карточки
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => changeViewMode('list')}
                  className={`relative min-h-[44px] px-2 max-[379px]:px-1.5 max-[349px]:px-1 max-[349px]:text-[12px] rounded-full text-cap font-bold active:scale-[0.98] transition-transform cursor-pointer ${
                    viewMode === 'list' ? 'bg-zine-cardElevated text-zine-ink shadow-zine-sm' : 'text-zine-inkMuted'
                  }`}
                >
                  По дням
                </button>
              </div>
            )}
          </div>
        </div>
        {/* Активные чипы быстрого сброса (если выбран фильтр или личный режим) */}
        {activeChips.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
            {activeChips.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => {
                  telegramService.haptic('selection');
                  c.onClear();
                }}
                className="h-8 pl-2.5 pr-2 shrink-0 rounded-full bg-zine-ink text-zine-paper text-cap font-semibold flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
              >
                <span className="whitespace-nowrap">{c.label}</span>
                <X size={14} className="opacity-70" />
              </button>
            ))}
            {(activeChips.length >= 2 || hasDateFilter) && (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  setOnlyMine(false);
                  setOnlyLiked(false);
                  setOnlyFree(false);
                  setOnlyThreads(false);
                  setSelectedCategory('all');
                  setSelectedDateKey(null);
                  setEventWhen('all');
                }}
                className="h-8 px-2.5 shrink-0 rounded-full bg-zine-card border border-zine-border text-cap font-semibold text-zine-inkMuted whitespace-nowrap cursor-pointer"
              >
                Сбросить всё
              </button>
            )}
          </div>
        )}
        {/* Уведомление от Ани в режиме «Карточки», когда появилась новая подходящая сходка под свободное время */}
        {viewMode === 'cards' && showAnyaWeekly && !anyaWeekly?.shouldShowCard && anyaUnseenCount > 0 && (
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              if (anyaUnseenMatches.length === 1) {
                const targetId = String(anyaUnseenMatches[0].id);
                markAnyaMatchesSeen([targetId]);
                setDetailsEventId(targetId);
              } else {
                openWish();
              }
            }}
            className="w-full min-h-[44px] px-3 py-1.5 rounded-zine-sm border border-zine-terracotta/55 bg-zine-terracotta/[0.08] flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform cursor-pointer"
          >
            <img
              src="/anya-plaster/anya-avatar.webp"
              alt=""
              aria-hidden="true"
              className="w-7 h-7 rounded-full object-cover border border-zine-terracotta/30 shrink-0"
            />
            <AnyaBannerText
              text={
                anyaUnseenCount === 1
                  ? `Аня нашла: ${anyaUnseenMatches[0]?.title || 'сходку для тебя'}`
                  : `Аня нашла ${anyaUnseenCount} ${anyaMeetupsWord(anyaUnseenCount)} для тебя`
              }
            />
            <span className="shrink-0 rounded-full bg-zine-terracotta px-2.5 py-0.5 text-[11px] font-bold text-white flex items-center gap-0.5">
              Открыть
              <ChevronRight size={13} aria-hidden="true" />
            </span>
          </button>
        )}
      </div>

      <div className="relative flex-1 min-h-0">
      {onlyLiked && likesLoading ? (
        <div className="h-full p-4 space-y-4" role="status" aria-label="Загружаем понравившиеся сходки">
          <div className="h-2/3 rounded-zine bg-zine-card animate-pulse" />
          <div className="h-6 w-3/4 rounded-full bg-zine-card animate-pulse" />
          <div className="h-12 rounded-full bg-zine-card animate-pulse" />
        </div>
      ) : onlyLiked && likesError ? (
        <div className="h-full flex flex-col items-center justify-center gap-4 px-6 text-center text-zine-ink">
          <p>Не удалось загрузить понравившиеся сходки</p>
          <button className="min-h-12 px-5 rounded-full bg-zine-terracotta text-white font-bold cursor-pointer" onClick={() => setLikesRetry(n => n + 1)}>Попробовать ещё раз</button>
        </div>
      ) : feedItems.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-center px-8 text-zine-ink">
          <div className="text-[48px] mb-3">{onlyLiked ? '❤️' : onlyThreads ? '🧵' : '🗓'}</div>
          <p className="font-serif font-bold text-title">
            {onlyLiked
              ? 'Здесь будет то, что нравится'
              : onlyThreads
                ? M.externalEmptyTitle
                : onlyMine
                  ? M.mineEmptyTitle
                  : selectedDateKey
                    ? `На ${whenButtonLabel.toLowerCase()} сходок пока нет`
                    : M.emptyTitle}
          </p>
          <p className="mt-2 text-body text-zine-inkMuted">
            {onlyLiked
              ? 'Нажми на сердечко у сходки, чтобы легко найти её потом'
              : onlyThreads
                ? M.externalEmptyText
                : onlyMine
                  ? M.mineEmptyText
                  : selectedDateKey
                    ? 'Зато можно первым предложить встречу на этот день или оставить желание в «Хочу»'
                    : M.emptyText}
          </p>
          <button
            type="button"
            onClick={() => {
              if (onlyLiked) { setOnlyLiked(false); return; }
              if (onlyThreads) { setOnlyThreads(false); setEventWhen('all'); setSelectedDateKey(null); setSelectedCategory('all'); return; }
              openCreateWithSelectedDate('empty');
            }}
            className="mt-5 h-12 px-6 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer active:scale-[0.98] transition-transform"
          >
            {onlyLiked
              ? 'Посмотреть сходки'
              : onlyThreads
                ? M.externalEmptyReset
                : selectedDateKey
                  ? 'Собрать на этот день'
                  : M.createButton}
          </button>
          {selectedDateKey && !onlyMine && !onlyLiked && !onlyThreads && (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                setSelectedDateKey(null);
                setEventWhen('all');
              }}
              className="mt-2.5 h-11 px-5 rounded-full bg-zine-card border border-zine-border text-zine-ink text-sm2 font-semibold cursor-pointer"
            >
              Показать все дни
            </button>
          )}
          {/* Фильтр пустой — желание с тем же видом и временем: осталось подтвердить */}
          {!onlyMine && !onlyLiked && !onlyThreads && (
            <button
              type="button"
              onClick={() => openWish(emptyWishKind || emptyWishWindow ? { kind: emptyWishKind?.key || null, window: emptyWishWindow } : undefined)}
              className="mt-2.5 h-11 px-5 rounded-full bg-zine-card text-zine-ink text-sm2 font-semibold cursor-pointer"
            >
              {emptyWishKind || emptyWishWindow
                ? WISH_TEXTS.emptyWantFor(emptyWishKind ? bareWishPhrase(emptyWishKind.wishPhrase) : 'сходить', emptyWishWindow ? WISH_TEXTS.whenPhrase[emptyWishWindow] : '')
                : WISH_TEXTS.emptyWant}
            </button>
          )}
        </div>
      ) : viewMode === 'list' && eventCardsCount > 0 ? (
        <EventsDayListView
          events={filteredEvents}
          templates={templates}
          currentUserId={currentUserId}
          viewerCityId={myCityId}
          alwaysShowCity={belarusView}
          joiningId={joiningId}
          anyaMatchesById={anyaMatchesById}
          topSlot={
            showAnyaWeekly && (anyaWeeklyLoading || anyaWeekly) ? (
              <AnyaWeeklyCard
                variant="banner"
                plan={anyaWeekly?.plan || null}
                shouldShowCard={Boolean(anyaWeekly?.shouldShowCard)}
                matchingEvents={anyaWeekly?.matchingEvents || []}
                unseenCount={anyaUnseenCount}
                loading={anyaWeeklyLoading}
                onSave={handleSaveAnyaWeeklyPlan}
                onToggleNotify={handleToggleAnyaWeeklyNotify}
                onMarkSeen={markAnyaMatchesSeen}
                onOpenEvent={(id) => {
                  markAnyaMatchesSeen([String(id)]);
                  setDetailsEventId(String(id));
                }}
              />
            ) : undefined
          }
          onOpenDetails={(ev) => {
            if (anyaMatchesById.has(String(ev.id))) markAnyaMatchesSeen([String(ev.id)]);
            setDetailsEventId(String(ev.id));
          }}
          onSuggestTime={(ev) => setTimeRequestEventId(String(ev.id))}
          onJoin={(ev) => (ev.myApproved ? setDetailsEventId(String(ev.id)) : setJoinEventId(String(ev.id)))}
          onLeave={async (ev) => {
            if (!(await telegramService.confirm(M.notGoingConfirm(ev.title), { okText: M.notGoingOk, destructive: true }))) return;
            handleJoin(ev, null);
          }}
          onEdit={(ev) => handleOpenEditModal(ev)}
          onRepeat={(ev) => handleOpenRepeatModal(ev)}
          onCreateNew={() => openCreateWithSelectedDate('feed')}
        />
      ) : (
        <div
          key={`${onlyLiked}-${onlyMine}-${onlyThreads}-${onlyFree}-${selectedCategory}-${eventWhen}-${selectedDateKey || ''}`}
          ref={listRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (!el.clientHeight) return;
            const rawIdx = Math.round(el.scrollTop / el.clientHeight);
            // Переводим индекс слайда в номер карточки сходки (с учётом вставок wish/hosts/draft)
            let eventOrd = 0;
            for (let i = 0; i <= Math.min(rawIdx, feedItems.length - 1); i++) {
              if (feedItems[i]?.type === 'event') eventOrd += 1;
            }
            const nextIdx = Math.max(0, eventOrd - 1);
            if (nextIdx !== activeCardIndex) setActiveCardIndex(nextIdx);
          }}
          className="h-full overflow-y-auto snap-y snap-mandatory no-scrollbar [overflow-anchor:none]"
        >
          {feedItems.map((item, index) => {
            if (item.type === 'anya_weekly') {
              if (!anyaWeekly) return null;
              return (
                <AnyaWeeklyCard
                  key="anya-weekly"
                  variant="reel"
                  plan={anyaWeekly.plan}
                  shouldShowCard={anyaWeekly.shouldShowCard}
                  matchingEvents={anyaWeekly.matchingEvents}
                  onSave={handleSaveAnyaWeeklyPlan}
                  onToggleNotify={handleToggleAnyaWeeklyNotify}
                  onOpenEvent={(id) => setDetailsEventId(String(id))}
                  onDismissUnsure={() => {
                    const list = listRef.current;
                    if (list) list.scrollTo({ top: list.clientHeight, behavior: 'smooth' });
                  }}
                  onScrollToMeetups={() => {
                    const list = listRef.current;
                    if (list) list.scrollTo({ top: list.clientHeight, behavior: 'smooth' });
                  }}
                />
              );
            }
            if (item.type === 'invitation') {
              return <InvitationReel screen="meetups" key={`invitation-${item.slot}`} slot={item.slot} seed={ideaSeed}
                viewer={currentUser || {}} wishes={reelWishes} places={places} onCreate={openRequest}
                onWho={onOpenWishPeople} onOpenMine={() => openWish(undefined, true)} onChanged={refreshWishes} />;
            }
            if (item.type === 'past') {
              return <PastReel key="past" events={pastMine} emojiOf={(e) => eventTemplateEmoji(e, templates) || eventCategoryOf(e).emoji} dateOf={formatEventDate} onRepeat={handleOpenRepeatModal} onSupport={()=>setHostDonateOpen(true)} />;
            }
            if (item.type === 'hosts') {
              return (
                <HostsReel
                  key="hosts"
                  hosts={monthHosts}
                  nextEventOf={nextEventOf}
                  onOpenUser={openUser}
                  onOpenEvent={(e) => setDetailsEventId(String(e.id))}
                  onCreate={() => handleOpenCreateModal(undefined, undefined, 'hosts')}
                  onOpenAll={() => setIsHostsOpen(true)}
                />
              );
            }
            const ev = item.ev;
            const isCreator = Boolean(
              currentUserId && (
                Number(ev.creator?.telegramId) === Number(currentUserId) ||
                (ev as any).creatorId === String(currentUserId)
              )
            );
            return (
              <EventReel
                key={ev.id}
                event={ev}
                emoji={eventTemplateEmoji(ev, templates)}
                viewerCityId={myCityId}
                alwaysShowCity={belarusView}
                isFirst={index === 0}
                isCreator={isCreator}
                isJoining={joiningId === String(ev.id)}
                isDeleting={deletingId === String(ev.id)}
                // «По записи»: подтверждённую запись не меняют — открываем подробности
                onJoin={() => (ev.myApproved ? setDetailsEventId(String(ev.id)) : setJoinEventId(String(ev.id)))}
                onLeave={async () => {
                  if (!(await telegramService.confirm(M.notGoingConfirm(ev.title), { okText: M.notGoingOk, destructive: true }))) return;
                  handleJoin(ev, null);
                }}
                onEdit={() => handleOpenEditModal(ev)}
                onRepeat={() => handleOpenRepeatModal(ev)}
                onDelete={() => handleDeleteEvent(ev)}
                onOpenDetails={() => {
                  if (anyaMatchesById.has(String(ev.id))) markAnyaMatchesSeen([String(ev.id)]);
                  setDetailsEventId(String(ev.id));
                }}
                onSuggestTime={() => setTimeRequestEventId(String(ev.id))}
                onSeen={() => {
                  markEventSeen(String(ev.id));
                  if (anyaMatchesById.has(String(ev.id))) markAnyaMatchesSeen([String(ev.id)]);
                }}
                anyaReason={!isCreator && !ev.isJoined ? anyaMatchesById.get(String(ev.id))?.reason : undefined}
                onNotInterested={() => {
                  notInterestedEvents.add(String(ev.id));
                  setHiddenVersion((v) => v + 1);
                  setJustHidden(ev);
                  api.hideEvent(String(ev.id)).catch(() => {});
                  api.sendForYouFeedback(String(ev.id), 'hide').catch(() => {});
                }}
              />
            );
          })}
        </div>
      )}

      {justHidden && (
        <UndoToast
          topClass="top-3"
          text={`Скрыто: ${justHidden.title}`}
          onDone={() => setJustHidden(null)}
          onUndo={() => {
            notInterestedEvents.delete(String(justHidden.id));
            api.hideEvent(String(justHidden.id), false).catch(() => {});
            api.sendForYouFeedback(String(justHidden.id), 'undo_hide').catch(() => {});
            setScrollToId(String(justHidden.id));
            setJustHidden(null);
            setHiddenVersion((v) => v + 1);
          }}
        />
      )}
      </div>

      {isCalendarOpen && (
        <EventsCalendarSheet
          events={calendarScopeEvents}
          eventWhen={eventWhen}
          selectedDateKey={selectedDateKey}
          onlyFree={onlyFree}
          freeCount={freeTotalCount}
          onSelectWhen={(when) => {
            setOnlyMine(false);
            setOnlyLiked(false);
            setSelectedDateKey(null);
            setEventWhen(when);
          }}
          onSelectDateKey={(key) => {
            setOnlyMine(false);
            setOnlyLiked(false);
            setEventWhen('all');
            setSelectedDateKey(key);
          }}
          onToggleFree={() => {
            setOnlyMine(false);
            setOnlyLiked(false);
            setOnlyFree((v) => !v);
          }}
          onClose={() => setIsCalendarOpen(false)}
        />
      )}

      {isFiltersOpen && (
        <BottomSheet title="Фильтры" onClose={() => setIsFiltersOpen(false)}>
          {monthHosts.length > 0 && (
            <button type="button" className="mb-4 w-full min-h-12 rounded-zine-sm bg-zine-mustard/20 font-bold text-zine-ink active:scale-[0.98] transition-transform"
              onClick={() => { telegramService.haptic('selection'); setIsFiltersOpen(false); setIsHostsOpen(true); }}>
              🏆 Организаторы месяца
            </button>
          )}
          <p className="mb-2.5 text-body font-bold text-zine-ink">Стоимость</p>
          <div className="mb-5 flex flex-wrap gap-2">
            <FilterChip active={!onlyFree} onClick={() => setOnlyFree(false)}>
              <span>Любая</span>
            </FilterChip>
            <FilterChip
              active={onlyFree}
              onClick={() => {
                setOnlyMine(false);
                setOnlyLiked(false);
                setOnlyFree((v) => !v);
              }}
            >
              <span>💚 Бесплатно{freeTotalCount > 0 ? ` (${freeTotalCount})` : ''}</span>
            </FilterChip>
          </div>
          <p className="mb-2.5 text-body font-bold text-zine-ink">{M.externalFilterTitle}</p>
          <div className="mb-5 flex flex-wrap gap-2">
            <FilterChip active={!onlyThreads} onClick={() => setOnlyThreads(false)}>
              <span>{M.externalFilterAll}</span>
            </FilterChip>
            <FilterChip
              active={onlyThreads}
              onClick={() => {
                setOnlyMine(false);
                setOnlyLiked(false);
                setOnlyThreads((v) => !v);
              }}
            >
              <span className="w-5 h-5 rounded-full bg-current/15 text-[12px] font-extrabold leading-none flex items-center justify-center" aria-hidden>@</span>
              <span>{M.externalFilterChip}{threadsTotalCount > 0 ? ` (${threadsTotalCount})` : ''}</span>
            </FilterChip>
          </div>
          <p className="mb-2.5 text-body font-bold text-zine-ink">Что за сходка</p>
          <div className="flex flex-wrap gap-2">
            {categoryItems.map(([id, label, emoji]) => {
              const catCount =
                id === 'all'
                  ? 0
                  : events.filter(
                      (e) =>
                        !notInterestedEvents.has(String(e.id)) &&
                        (!onlyThreads || Boolean(e.external)) &&
                        (!onlyFree || !e.isPaid) &&
                        matchesDateFilter(e.dateTime, eventWhen, selectedDateKey) &&
                        Number(e.creator?.telegramId) !== Number(currentUserId) &&
                        new Date(e.dateTime).getTime() > Date.now() - 30 * 60 * 1000 &&
                        (id === 'kids' ? e.tags?.includes('kids') : e.category === id)
                    ).length;
              return (
                <FilterChip key={id} active={selectedCategory === id} onClick={() => setSelectedCategory(id)}>
                  {emoji && <span className="text-[18px] leading-none">{emoji}</span>}
                  <span>{label}{catCount > 0 ? ` (${catCount})` : ''}</span>
                </FilterChip>
              );
            })}
          </div>
          <div className="mt-6 grid grid-cols-[auto_1fr] gap-2">
            <button
              onClick={() => {
                setSelectedCategory('all');
                setOnlyThreads(false);
                setOnlyFree(false);
              }}
              className="h-12 px-5 rounded-zine-sm bg-zine-card text-zine-ink text-body font-semibold cursor-pointer"
            >
              Сбросить
            </button>
            <button onClick={() => setIsFiltersOpen(false)} className="h-12 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold cursor-pointer">
              {filteredEvents.length > 0 ? `Показать (${filteredEvents.length})` : 'Ничего не нашлось'}
            </button>
          </div>
        </BottomSheet>
      )}

      {/* «Пойду!» — сколько вас и с детьми ли */}
      {joinEvent && (
        <JoinSheet
          event={joinEvent}
          onConfirm={(o) => handleJoin(joinEvent, o)}
          onLeave={() => handleJoin(joinEvent, null)}
          onClose={() => setJoinEventId(null)}
        />
      )}

      {/* Подробности сходки — открываются свайпом вправо; там же «Пойду!» */}
      {isHostsOpen && <HostsSheet hosts={monthHosts} nextEventOf={nextEventOf} onOpenEvent={(e) => setDetailsEventId(String(e.id))} onClose={() => setIsHostsOpen(false)} />}

      <MeetupDetailsSheet event={detailsEvent || null} onClose={() => setDetailsEventId(null)} onJoin={handleJoin} />

      {/* Создание / редактирование сходки: сначала выбор идеи, потом заполненная форма */}
      {isModalOpen && formStep === 'pick' && templates && (() => {
        const rawRegular = templatesForPlace(templates, pickPlaceType).filter((t) => t.key !== CUSTOM_TEMPLATE);
        // Если на сервере ещё прежний порядок (кофе, горнолыжка), сортируем по реальному спросу на клиенте
        const needsClientSort = rawRegular[0]?.key === 'coffee' && rawRegular[1]?.key === 'skiing';
        const regularTemplates = needsClientSort
          ? [...rawRegular].sort((a, b) => {
              const ia = DEMAND_TEMPLATE_ORDER.indexOf(a.key);
              const ib = DEMAND_TEMPLATE_ORDER.indexOf(b.key);
              return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
            })
          : rawRegular;
        regularTemplates.sort((a,b)=>wishKindCount(b.key)-wishKindCount(a.key));
        const count = Math.max(6,regularTemplates.filter(t=>wishKindCount(t.key)>0).length);
        const topTemplates = regularTemplates.slice(0,count);
        const extraTemplates = regularTemplates.slice(count);
        const customTpl = templates.find((t) => t.key === CUSTOM_TEMPLATE) || null;
        return (
          <BottomSheet key="create-pick" title={M.pickTitle} onClose={closeModal}>
            <div className="space-y-3.5">
              {placeLabel && <p className="text-sm2 font-semibold text-zine-ink truncate">📍 {M.pickForPlace(placeLabel)}</p>}

              {/* Карточка-герой «Своя идея» наверху (выбирают 36% организаторов) */}
              {customTpl && (
                <button
                  type="button"
                  onClick={() => applyTemplate(customTpl)}
                  className="w-full p-3 rounded-zine border-2 border-zine-terracotta/35 bg-zine-terracotta/10 flex items-center gap-3.5 text-left active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <span className="w-12 h-12 shrink-0 rounded-zine-sm bg-zine-terracotta text-white text-[26px] leading-none flex items-center justify-center shadow-zine-sm" aria-hidden>
                    ✨
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="font-serif font-bold text-lead text-zine-ink leading-tight">{customTpl.name}</span>
                    </span>
                    <span className="text-cap text-zine-inkMuted">Караоке, квиз или что угодно</span>
                  </span>
                  <ChevronRight size={20} className="shrink-0 text-zine-terracotta" />
                </button>
              )}

              {/* Топ-6 шаблонов по реальному спросу — помещаются на экран без скролла */}
              {topTemplates.length > 0 && (
                <div>
                  <p className="mb-2 px-0.5 text-cap font-bold text-zine-inkMuted">{topTemplates.some(t=>wishKindCount(t.key))?'Уже хотят · выбери повод':'Готовые идеи'}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {topTemplates.map((t,i) => {
                      const n=wishKindCount(t.key);
                      const shortMeta=n?n+' '+plural(n,'хочет','хотят','хотят'):'';
                      return (
                        <button
                          type="button"
                          key={t.key}
                          onClick={() => applyTemplate(t)}
                          className={tones[i%tones.length]+" min-h-[82px] p-3 rounded-zine-sm text-left flex flex-col justify-between gap-2 active:scale-[0.98] transition-transform cursor-pointer"}
                        >
                          <span className="w-full flex items-center justify-between gap-1">
                            <span className="text-[26px] leading-none">{t.emoji}</span>
                            {shortMeta && <span className="text-xs font-semibold text-zine-inkMuted">{shortMeta}</span>}
                          </span>
                          <span className="text-sm2 font-bold text-zine-ink leading-tight">{t.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  {extraTemplates.length > 0 && (
                    <>
                      <button
                        type="button"
                        aria-expanded={showMoreTemplates}
                        onClick={() => {
                          telegramService.haptic('selection');
                          setShowMoreTemplates((v) => !v);
                        }}
                        className="mt-2.5 w-full min-h-[44px] px-3 rounded-zine-sm border border-zine-border bg-zine-cardElevated text-cap font-bold text-zine-inkMuted flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
                      >
                        <span>{showMoreTemplates ? M.lessTemplates : M.moreTemplates(extraTemplates.length)}</span>
                        <span aria-hidden>{showMoreTemplates ? '▴' : '▾'}</span>
                      </button>

                      {showMoreTemplates && (
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {extraTemplates.map((t) => (
                            <button
                              type="button"
                              key={t.key}
                              onClick={() => applyTemplate(t)}
                              className="min-h-[56px] p-3 rounded-zine-sm bg-zine-card border border-zine-border text-left flex items-center gap-2.5 active:scale-[0.98] transition-transform cursor-pointer"
                            >
                              <span className="text-[22px] leading-none shrink-0">{t.emoji}</span>
                              <span className="text-sm2 font-bold text-zine-ink leading-tight">{t.name}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
            <details className="mt-2 text-sm2"><summary className="min-h-[44px] py-3 font-bold">Как это работает?</summary>
              {M.howItWorksSteps.map(step=><p key={step} className="pb-2">{step}</p>)}
            </details>
          </BottomSheet>
        );
      })()}

      {preview && <GatherPreview value={preview} photo={photos[0]?.url?photoSrc(photos[0].url):undefined} back={()=>{if(!isSubmitting){setPreview(null);setFormError(null);}}}
        submit={()=>void publish(preview)} busy={isSubmitting} error={formError} native={hasNativeSubmit}/>}
      {published && !hostDonateOpen && <GatherSuccess event={published} done={()=>setPublished(null)} support={()=>setHostDonateOpen(true)}
        open={()=>{setPublished(null);if(onOpenWishMeetup)onOpenWishMeetup(published);else setDetailsEventId(published.id);}}/>}
      {isModalOpen && !preview && formStep === 'form' && (() => {
        const hasPairSeatsHint = Boolean(template?.fields.some((f) => f.options?.some((o) => o.seatsHint && o.value === extras[f.key])));
        const quickSeatValues = hasPairSeatsHint ? ['2', '4', '6', '0'] : ['4', '6', '8', '0'];
        const isCustomSeatValue = !quickSeatValues.includes(maxParticipants);
        const visibleCustomCategories: EventCategory[] = [
          ...PRIMARY_CUSTOM_CATEGORIES,
          ...(!isCustomMoreCatsOpen && EXTRA_CUSTOM_CATEGORIES.includes(category) ? [category] : []),
          ...(isCustomMoreCatsOpen ? EXTRA_CUSTOM_CATEGORIES : [])
        ];
        const audSummary = audienceLabel({
          audienceGender,
          ageMin: ageMin ? Number(ageMin) : null,
          ageMax: ageMax ? Number(ageMax) : null
        });
        const advParts: string[] = [
          byRequest ? '📝 По записи' : 'Свободная запись',
          audSummary || 'Для всех'
        ];
        if (tags.length) advParts.push(tags.map((t) => `${EVENT_TAGS[t].emoji} ${EVENT_TAGS[t].label}`).join(', '));
        if (welcomesSolo) advParts.push('🤝 Встречу новичков');
        if (isWeekly) advParts.push('🔁 Каждую неделю');
        const advancedSummary = advParts.join(' · ');

        const sheetTitle = editingEventId
          ? M.editMeetup
          : isRepeat
            ? M.repeatMeetup
            : isTemplateForm
              ? M.templateMeetup
              : M.newMeetup;

        return (
          <BottomSheet
            key="create-form"
            title={sheetTitle}
            onClose={closeModal}
            footer={
              !hasNativeSubmit ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => formRef.current?.requestSubmit()}
                  className="w-full h-12 rounded-zine-sm bg-zine-terracotta active:bg-zine-terracottaHover text-white text-body font-bold flex items-center justify-center gap-2 shadow-zine-sm active:scale-[0.98] transition-transform cursor-pointer"
                >
                  {isSubmitting ? <Loader2 size={20} className="animate-spin" /> : editingEventId ? 'Сохранить' : isRepeat ? 'Опубликовать сходку' : 'Предпросмотр'}
                </button>
              ) : undefined
            }
          >
            {/* noValidate: вместо всплывашек браузера (в Telegram их часто не видно) — наша подсказка, что именно не заполнено */}
            <form ref={formRef} onSubmit={handleSubmitForm} noValidate className="space-y-4">
              {formError && (
                <div ref={formErrorRef} className="p-3 rounded-zine-sm bg-zine-danger/10 text-zine-danger text-sm2 font-semibold">{formError}</div>
              )}

              {isRepeat && !editingEventId && <p className="p-3 rounded-zine-sm bg-zine-sage/15 text-sm2 font-semibold text-zine-ink">🔁 {M.repeatHint}</p>}

              {/* «Позвать в компанию»: кого бот пригласит после публикации */}
              {!editingEventId && invite.length > 0 && (
                <div className="p-3 rounded-zine-sm bg-zine-terracotta/10 flex items-start gap-2">
                  <p className="flex-1 min-w-0 text-sm2 font-semibold text-zine-ink">{WISH_TEXTS.inviteLine(invite.map((p) => p.name).join(', '))}</p>
                  <button type="button" onClick={() => setInvite([])} className="shrink-0 min-h-[36px] px-2 text-sm2 font-bold text-zine-terracotta cursor-pointer">
                    {WISH_TEXTS.inviteRemove}
                  </button>
                </div>
              )}

              {/* «👯 Пойдём вместе»: кого бот позовёт после публикации */}
              {!editingEventId && buddy && (
                <div className="p-3 rounded-zine-sm bg-zine-terracotta/10 flex items-start gap-2">
                  <p className="flex-1 min-w-0 text-sm2 font-semibold text-zine-ink">{BUDDY_TEXTS.formLine(buddy.name)}</p>
                  <button type="button" onClick={() => setBuddy(null)} className="shrink-0 min-h-[36px] px-2 text-sm2 font-bold text-zine-terracotta cursor-pointer">
                    {BUDDY_TEXTS.formRemove}
                  </button>
                </div>
              )}

              {/* ================= БЛОК 1: ЧТО СОБИРАЕМ (с самого верха, без прыжков скролла) ================= */}
              {isTemplateForm && template ? (
                <div className="p-3.5 rounded-zine bg-zine-card border border-zine-border space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[28px] leading-none shrink-0">{template.emoji}</span>
                      <div className="min-w-0">
                        <p className="font-serif font-bold text-body text-zine-ink leading-tight truncate">{title || template.name}</p>
                        <p className="mt-0.5 text-xs font-semibold text-zine-inkMuted">
                          {[
                            maxParticipants !== '0' && Number(maxParticipants) > 0
                              ? `${maxParticipants} ${plural(Number(maxParticipants), 'место', 'места', 'мест')}`
                              : M.seatsUnlimited,
                            isPaid ? (payTo === 'host' ? M.priceHost : M.priceVenue) : M.priceFree
                          ].join(' · ')}
                        </p>
                      </div>
                    </div>
                    {!editingEventId && !isRepeat && templates && templates.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          telegramService.haptic('selection');
                          setFormStep('pick');
                        }}
                        className="min-h-[38px] px-3 shrink-0 rounded-full bg-zine-cardElevated border border-zine-border text-cap font-bold text-zine-terracotta active:scale-95 transition-transform cursor-pointer"
                      >
                        {M.changeTemplate}
                      </button>
                    )}
                  </div>

                  {!isTemplateTextOpen && description && (
                    <p className="text-cap text-zine-inkMuted leading-snug line-clamp-2">{description}</p>
                  )}

                  {/* Доп. поля шаблона: фильм, вид спорта, уровень, что взять */}
                  {template.fields.length > 0 && (
                    <div className="pt-1 space-y-3">
                      {template.fields.map((field) => (
                        <TemplateFieldInput key={field.key} field={field} extras={extras} onChange={updateExtra} />
                      ))}
                    </div>
                  )}

                  <div className="pt-0.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        telegramService.haptic('selection');
                        setIsTemplateTextOpen((v) => !v);
                      }}
                      className="min-h-[38px] px-3 rounded-full bg-zine-cardElevated border border-zine-border text-xs font-bold text-zine-terracotta active:scale-95 transition-transform cursor-pointer"
                    >
                      {isTemplateTextOpen ? M.hideTemplateText : M.editTemplateText}
                    </button>
                  </div>

                  {isTemplateTextOpen && (
                    <div className="pt-1 space-y-2.5">
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={M.customTitlePlaceholder}
                        className={`field ${formError && !title.trim() ? 'ring-2 ring-zine-danger/60' : ''}`}
                        required
                      />
                      <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={3}
                        placeholder={M.shortDescPlaceholder}
                        className={`field ${formError && !description.trim() ? 'ring-2 ring-zine-danger/60' : ''}`}
                        required
                      />
                    </div>
                  )}

                  <details open={photos.length>0}>
                    <summary className="min-h-[44px] py-3 text-cap font-bold text-zine-terracotta">Добавить фото</summary>
                  <PhotoPicker
                    value={photos}
                    onChange={setPhotos}
                    onBusyChange={setIsPhotoUploading}
                    compactEmptyLabel={M.addCoverBtnShort}
                    compactEmptySub={M.addCoverOptional}
                  />
                  </details>
                </div>
              ) : (
                <div className="space-y-3">
                  {!editingEventId && !isRepeat && templates && templates.length > 0 && (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-zine-sm bg-zine-terracotta/10 border border-zine-terracotta/30">
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="text-lg leading-none" aria-hidden>✨</span>
                        <span className="text-sm2 font-bold text-zine-ink truncate">{template?.name || 'Своя идея'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          telegramService.haptic('selection');
                          setFormStep('pick');
                        }}
                        className="min-h-[38px] px-3 shrink-0 rounded-full bg-zine-cardElevated text-cap font-bold text-zine-terracotta active:scale-95 transition-transform cursor-pointer"
                      >
                        {M.backToTemplates}
                      </button>
                    </div>
                  )}

                  <div className="p-3.5 rounded-zine bg-zine-card border border-zine-border space-y-3">
                    <div>
                      <label className="block mb-1.5 text-sm2 font-bold text-zine-ink">1. {M.customWhatTitle}</label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => {
                          const value=e.target.value;
                          const guess=(v:string)=>[/караоке/i,/квиз/i,/йог/i,/теннис/i,/спорт/i,/танц/i].map((r,i)=>r.test(v)?['Караоке','Квиз','Йога','Теннис','Спорт','Танцы'][i]:'').find(Boolean)||'';
                          if(!editingEventId && category==='other' && (!customCategory || customCategory===guess(title)))setCustomCategory(guess(value));
                          setTitle(value);
                        }}
                        placeholder={M.customTitlePlaceholder}
                        className={`field ${formError && !title.trim() ? 'ring-2 ring-zine-danger/60' : ''}`}
                        required
                      />
                    </div>

                    <details open={Boolean(formError && category==='other' && !customCategory.trim())}>
                      <summary className="min-h-[44px] py-3 text-sm2 font-semibold">{M.customTopicLabel} · {category==='other'?customCategory||'Указать тему':EVENT_CATEGORIES_CONFIG[category].label}</summary>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          aria-pressed={category === 'other'}
                          onClick={() => {
                            telegramService.haptic('selection');
                            setCategory('other');
                          }}
                          className={`min-h-[40px] px-3 rounded-full border-2 inline-flex items-center gap-1 text-cap font-bold transition-colors active:scale-[0.98] cursor-pointer ${
                            category === 'other'
                              ? 'border-zine-terracotta bg-zine-terracotta text-white'
                              : 'border-dashed border-zine-border bg-zine-cardElevated text-zine-ink'
                          }`}
                        >
                          {category === 'other' ? <Check size={16} strokeWidth={3} /> : <span aria-hidden>✨</span>}
                          <span>{M.customOwnChip}</span>
                        </button>

                        {visibleCustomCategories.map((cat) => {
                          const cfg = EVENT_CATEGORIES_CONFIG[cat];
                          const isSelected = category === cat;
                          return (
                            <button
                              type="button"
                              key={cat}
                              aria-pressed={isSelected}
                              onClick={() => {
                                telegramService.haptic('selection');
                                setCategory(cat);
                                if (cat === 'support' && (maxParticipants === '0' || !maxParticipants)) setMaxParticipants('6');
                              }}
                              className={`min-h-[40px] px-3 rounded-full border inline-flex items-center gap-1 text-cap font-semibold transition-colors active:scale-[0.98] cursor-pointer ${
                                isSelected
                                  ? 'border-2 border-zine-terracotta bg-zine-terracotta text-white font-bold'
                                  : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                              }`}
                            >
                              {isSelected ? <Check size={16} strokeWidth={3} /> : <span aria-hidden>{cfg.emoji}</span>}
                              <span>{cfg.label}</span>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          aria-expanded={isCustomMoreCatsOpen}
                          onClick={() => {
                            telegramService.haptic('selection');
                            setIsCustomMoreCatsOpen((v) => !v);
                          }}
                          className="min-h-[40px] px-3 rounded-full border border-zine-border bg-zine-cardElevated text-cap font-bold text-zine-inkMuted active:scale-[0.98] transition-transform cursor-pointer"
                        >
                          {isCustomMoreCatsOpen ? M.lessCategories : M.moreCategories}
                        </button>
                      </div>

                      {category === 'other' && (
                        <div className="mt-2 space-y-1.5">
                          <input
                            type="text"
                            value={customCategory}
                            onChange={(e) => setCustomCategory(e.target.value.slice(0, 30))}
                            placeholder={M.customBadgePlaceholder}
                            className={`field ${formError && !customCategory.trim() ? 'ring-2 ring-zine-danger/60' : ''}`}
                          />
                          <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                            {M.customQuickIdeas.map((idea) => (
                              <button
                                type="button"
                                key={idea.badge}
                                onClick={() => {
                                  telegramService.haptic('selection');
                                  setCustomCategory(idea.badge);
                                  if (!title.trim()) setTitle(idea.sampleTitle);
                                }}
                                className={`min-h-[36px] px-2.5 shrink-0 rounded-full border text-xs font-semibold flex items-center gap-1 whitespace-nowrap active:scale-95 transition-transform cursor-pointer ${
                                  customCategory === idea.badge
                                    ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-bold'
                                    : 'border-zine-border bg-zine-cardElevated text-zine-inkMuted'
                                }`}
                              >
                                <span aria-hidden>{idea.emoji}</span>
                                <span>{idea.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </details>

                    <div>
                      <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={2}
                        placeholder={M.shortDescPlaceholder}
                        className={`field ${formError && !description.trim() ? 'ring-2 ring-zine-danger/60' : ''}`}
                        required
                      />
                    </div>

                    <PhotoPicker
                      value={photos}
                      onChange={setPhotos}
                      onBusyChange={setIsPhotoUploading}
                      compactEmptyLabel={M.addCoverBtn}
                      compactEmptySub={M.addCoverOptional}
                    />
                  </div>
                </div>
              )}

              {/* «Поныть»: правила встречи и телефон доверия подключаются сами */}
              {category === 'support' && (
                <div className="p-3.5 rounded-zine bg-zine-blush/15 space-y-1.5">
                  <p className="text-sm2 font-bold text-zine-ink">{M.supportRulesTitle}</p>
                  <ul className="space-y-1">
                    {SUPPORT_RULES.map((r) => (
                      <li key={r} className="text-cap text-zine-ink">
                        • {r}
                      </li>
                    ))}
                  </ul>
                  <HelpLine className="mt-2" />
                </div>
              )}

              {/* ================= БЛОК 2: КОГДА ================= */}
              <div className="p-3.5 rounded-zine bg-zine-card border border-zine-border overflow-hidden space-y-2.5">
                <label className="block text-sm2 font-bold text-zine-ink">
                  {isTemplateForm ? '1.' : '2.'} {M.whenLabel}
                </label>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-3.5 px-3.5">
                  {quickTimes().map((q) => {
                    const value = toLocalInput(q.date);
                    return (
                      <button
                        type="button"
                        key={q.id}
                        onClick={() => {
                          telegramService.haptic('selection');
                          setDateTime(value);
                        }}
                        className={`min-h-[40px] px-3 shrink-0 rounded-full border-2 text-cap font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          dateTime === value ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-bold' : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                        }`}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>
                {templateKey && !DELICATE_KINDS.includes(templateKey) && <div className="flex flex-wrap gap-1">
                  {windows.filter(w=>w.kind===templateKey && (w.sport||'')===(extras.sport||'') && w.count>0).map(w=>
                    <span key={w.timeWindow} className="rounded-full bg-zine-sage/10 px-2 py-1 text-cap text-zine-sage">🙋 {w.count} {WISH_TEXTS.whenPhrase[w.timeWindow]}</span>)}
                </div>}
                <input
                  type="datetime-local"
                  value={dateTime}
                  onChange={(e) => setDateTime(e.target.value)}
                  className="field"
                  required
                />
                <Duration start={dateTime} minutes={durationMinutes} onChange={setDurationMinutes}/>
              </div>

              {/* ================= БЛОК 3: ГДЕ ВСТРЕЧАЕМСЯ ================= */}
              <div className="p-3.5 rounded-zine bg-zine-card border border-zine-border overflow-hidden space-y-2.5">
                <label className="block text-sm2 font-bold text-zine-ink">
                  {isTemplateForm ? '2.' : '3.'} Где встречаемся?
                </label>

                {placeChips.length > 0 && (
                  <>
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-3.5 px-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isMinskCity) {
                            handlePickCityCenterTogether();
                            return;
                          }
                          telegramService.haptic('selection');
                          setIsAreaPickerOpen((v) => !v);
                        }}
                        className={`min-h-[40px] px-3 shrink-0 rounded-full border-2 border-dashed text-cap whitespace-nowrap cursor-pointer transition-colors ${
                          isAreaPickerOpen || placeLabel === M.areaOnlyLabel
                            ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-bold'
                            : 'border-zine-terracotta/40 bg-zine-cardElevated text-zine-terracotta font-semibold'
                        }`}
                      >
                        {M.areaChip}
                      </button>
                      {placeChips.map((chip) => {
                        const active = chip.placeId ? placeId === chip.placeId : !placeId && locationName === chip.name;
                        return (
                          <button
                            type="button"
                            key={chip.key}
                            onClick={() => {
                              telegramService.haptic('selection');
                              setLocationName(chip.text);
                              setCustomCoords(chip.coords);
                              setPlaceLabel(chip.name);
                              setPlaceNotFound(false);
                              setIsPickedOnMap(Boolean(chip.placeId));
                              setPlaceId(chip.placeId);
                              setIsAreaPickerOpen(false);
                              setFormError(null);
                            }}
                            className={`min-h-[40px] px-3 shrink-0 rounded-full border-2 text-cap whitespace-nowrap cursor-pointer transition-colors ${
                              active ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-bold' : 'border-zine-border bg-zine-cardElevated text-zine-ink font-semibold'
                            }`}
                          >
                            {chip.placeId ? '📍 ' : ''}{chip.name}
                            {whereLine(chip.coords) && <span className={`font-normal ${active ? '' : 'text-zine-inkMuted'}`}> · {whereLine(chip.coords)}</span>}
                          </button>
                        );
                      })}
                    </div>
                    {areaPicker}
                  </>
                )}

                <details open={Boolean(placeNotFound || (formError && !locationName))}>
                  <summary className="min-h-[44px] py-3 font-semibold text-sm2 text-zine-terracotta truncate">{locationName||'Ввести адрес, карта или GPS'}</summary>
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => {
                    setLocationName(e.target.value);
                    if (isPickedOnMap) return;
                    setCustomCoords(null);
                    setPlaceLabel(null);
                    setPlaceNotFound(false);
                    setPlaceId(null);
                  }}
                  onBlur={() => {
                    if (locationName.trim() && !customCoords) {
                      handleGeocodeAddress(locationName.trim());
                    }
                  }}
                  placeholder={M.addressPlaceholder}
                  className={`field ${formError && !locationName.trim() ? 'ring-2 ring-zine-danger/60' : ''}`}
                  required
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      telegramService.haptic('selection');
                      setIsMapPickerOpen(true);
                    }}
                    className="min-h-[44px] rounded-zine-sm bg-zine-cardElevated border border-zine-border text-zine-ink text-cap font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    {isGeocoding ? <Loader2 size={16} className="animate-spin" /> : <MapPinned size={16} />}
                    <span>Указать на карте</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGetGPS}
                    disabled={isLocating}
                    className="min-h-[44px] rounded-zine-sm bg-zine-cardElevated border border-zine-border text-zine-ink text-cap font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    {isLocating ? <Loader2 size={16} className="animate-spin" /> : <Navigation size={16} />}
                    <span>Я сейчас здесь</span>
                  </button>
                </div>

                </details>
                {placeChips.length === 0 && !customCoords && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isMinskCity) {
                        handlePickCityCenterTogether();
                        return;
                      }
                      telegramService.haptic('selection');
                      setIsAreaPickerOpen((v) => !v);
                    }}
                    className="w-full min-h-[44px] rounded-zine-sm border-2 border-dashed border-zine-border text-cap font-semibold text-zine-ink cursor-pointer"
                  >
                    {isMinskCity ? M.areaOnlyBtn : `🤔 В центре (${myCityName}) · точное место решим вместе`}
                  </button>
                )}
                {placeChips.length === 0 && areaPicker}

                {customCoords && placeLabel && !isGeocoding && (
                  <div className="p-3 rounded-zine-sm bg-zine-sage/15 flex items-center gap-2.5 text-zine-ink">
                    <MapPinned size={18} className="text-zine-sage shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm2 font-bold truncate">{placeLabel}</span>
                      {((isMinskCity ? areaOf(customCoords) : myCityName) || me) && (
                        <span className="block text-xs text-zine-inkMuted">
                          {[isMinskCity ? areaOf(customCoords) : myCityName, me ? M.fromYou(formatDistance(distanceMeters(me, customCoords)) || '') : null].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        telegramService.haptic('selection');
                        setLocationName('');
                        setCustomCoords(null);
                        setPlaceLabel(null);
                        setPlaceId(null);
                        setIsPickedOnMap(false);
                      }}
                      className="min-h-[36px] px-3 shrink-0 rounded-full bg-zine-cardElevated text-cap font-bold text-zine-terracotta cursor-pointer"
                    >
                      {M.placeChange}
                    </button>
                  </div>
                )}
                {placeNotFound && !isGeocoding && (
                  <p className="p-3 rounded-zine-sm bg-zine-danger/10 text-cap text-zine-ink">
                    Не нашли такой адрес. Напиши улицу и дом или нажми «Указать на карте».
                  </p>
                )}
              </div>

              {/* ================= БЛОК 4: КОМПАНИЯ И УЧАСТИЕ (в одной компактной карточке) ================= */}
              <details open={Boolean(formError && payTo==='host')} className="px-4 py-1 rounded-zine bg-zine-card border border-zine-border space-y-3.5">
                <summary className="min-h-[48px] py-3 text-sm2 font-bold">{maxParticipants==='0'?'Без лимита мест':'Мест: '+maxParticipants} · {cost({isPaid,payTo,price:Number(price.replace(',','.')),donation})}</summary>
                <div>
                  <label className="block mb-2 text-sm2 font-bold text-zine-ink">{M.seatsLabel}</label>
                  <div className="flex items-center gap-1.5">
                    {quickSeatValues.map((val) => {
                      const active = !isCustomSeatsInput && maxParticipants === val;
                      const isZero = val === '0';
                      return (
                        <button
                          type="button"
                          key={val}
                          onClick={() => {
                            telegramService.haptic('selection');
                            setIsCustomSeatsInput(false);
                            setSeatsBumped(false);
                            setMaxParticipants(val);
                          }}
                          className={`min-h-[44px] ${isZero ? 'flex-1 px-2 whitespace-nowrap' : 'w-11 shrink-0'} rounded-zine-sm border text-xs font-bold leading-tight flex items-center justify-center transition-colors active:scale-[0.97] cursor-pointer ${
                            active
                              ? 'border-2 border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-extrabold'
                              : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                          }`}
                        >
                          {isZero ? M.seatsUnlimited : val}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        telegramService.haptic('selection');
                        setIsCustomSeatsInput((v) => !v);
                      }}
                      className={`min-h-[44px] px-2.5 shrink-0 whitespace-nowrap rounded-zine-sm border text-xs font-bold leading-tight flex items-center justify-center transition-colors active:scale-[0.97] cursor-pointer ${
                        isCustomSeatsInput || isCustomSeatValue
                          ? 'border-2 border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-extrabold'
                          : 'border-zine-border bg-zine-cardElevated text-zine-inkMuted'
                      }`}
                    >
                      {isCustomSeatValue && Number(maxParticipants) > 0 ? `${maxParticipants} ✎` : M.seatsCustom}
                    </button>
                  </div>

                  {isCustomSeatsInput && (
                    <input
                      type="number"
                      inputMode="numeric"
                      min={2}
                      value={maxParticipants === '0' ? '' : maxParticipants}
                      onChange={(e) => setMaxParticipants(String(Math.max(0, Math.floor(Number(e.target.value) || 0))))}
                      onBlur={() => maxParticipants === '1' && (setMaxParticipants('2'), setSeatsBumped(true))}
                      placeholder={M.seatsCustomPlaceholder}
                      className="field mt-2"
                    />
                  )}
                  {seatsBumped && <p className="mt-1.5 text-xs font-semibold text-zine-terracotta">{M.seatsMinTwo}</p>}
                  {hasPairSeatsHint && <p className="mt-1.5 text-xs font-semibold text-zine-inkMuted">💡 {M.seatsHintPair}</p>}
                </div>

                <div className="pt-3 border-t border-zine-border">
                  <label className="block mb-2 text-sm2 font-bold text-zine-ink">{M.priceLabel}</label>
                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={M.priceLabel}>
                    {([
                      ['free', M.priceFree],
                      ['venue', M.priceVenue],
                      ['host', M.priceHost]
                    ] as const).map(([kind, label]) => {
                      const active = kind === 'free' ? !isPaid : isPaid && payTo === kind;
                      const [emoji, ...words] = label.split(' ');
                      return (
                        <button
                          type="button"
                          key={kind}
                          aria-pressed={active}
                          onClick={() => {
                            telegramService.haptic('selection');
                            setIsPaid(kind !== 'free');
                            if(kind!=='host')setDonation(false);
                            if (kind !== 'free') setPayTo(kind);
                          }}
                          className={`min-h-[52px] py-1.5 px-1 rounded-zine-sm border flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-[0.98] cursor-pointer ${
                            active
                              ? 'border-2 border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta'
                              : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                          }`}
                        >
                          <span className="text-[19px] leading-none" aria-hidden>{emoji}</span>
                          <span className={`text-xs leading-tight text-center whitespace-nowrap ${active ? 'font-extrabold' : 'font-semibold'}`}>
                            {words.join(' ')}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {isPaid && payTo === 'host' && (
                    <div className="flex gap-2 mt-2">
                      {[false, true].map((don) => (
                        <button
                          type="button"
                          key={String(don)}
                          onClick={() => {
                            telegramService.haptic('selection');
                            setDonation(don);
                          }}
                          className={`min-h-[40px] px-4 rounded-full border-2 text-cap font-semibold cursor-pointer transition-colors ${
                            donation === don ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-bold' : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                          }`}
                        >
                          {don ? M.priceHostDonation : M.priceHostFixed}
                        </button>
                      ))}
                    </div>
                  )}
                  {isPaid && (
                    <>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={price}
                        onChange={(e) => setPrice(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7))}
                        placeholder={payTo === 'venue' ? M.priceAmountPlaceholder : donation ? M.priceDonationAmountPlaceholder : M.priceHostAmountPlaceholder}
                        className="field mt-2"
                      />
                      {payTo === 'host' && (
                        <input
                          type="text"
                          value={payFor}
                          onChange={(e) => setPayFor(e.target.value.slice(0, 60))}
                          placeholder={M.priceForPlaceholder}
                          className="field mt-2"
                        />
                      )}
                      <p className="mt-1.5 text-xs text-zine-inkMuted">
                        {payTo === 'venue' ? M.priceVenueHint : donation ? M.priceDonationHint : M.priceHostHint}
                      </p>
                    </>
                  )}
                </div>
                {isPaid && payTo==='host' && <p className="pb-3 text-cap text-zine-inkMuted">После публикации можно поддержать ГУЛЯЙ! частью взносов. Это по желанию.</p>}
              </details>
              <label className="block text-sm2 font-bold">Что сказать тем, кто идёт впервые?
                <select className="field mt-2" value={welcome} onChange={e=>setWelcome(e.target.value)}>
                  <option value="">Без приветствия</option>
                  {['Встречу у входа','Познакомлю со всеми','Объясню правила на месте','Можно прийти без компании'].map(v=><option key={v}>{v}</option>)}
                </select>
              </label>

              {/* ================= БЛОК 6: ДОПОЛНИТЕЛЬНЫЕ НАСТРОЙКИ (свёрнуты по умолчанию) ================= */}
              <div className="rounded-zine bg-zine-card border border-zine-border overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isAdvancedOpen}
                  onClick={() => {
                    telegramService.haptic('selection');
                    setIsAdvancedOpen((v) => !v);
                  }}
                  className="w-full min-h-[56px] p-3.5 flex items-center justify-between gap-3 text-left active:bg-zine-ink/5 transition-colors cursor-pointer"
                >
                  <span className="min-w-0">
                    <span className="block text-sm2 font-bold text-zine-ink">{M.advancedTitle}</span>
                    <span className="block mt-0.5 text-xs text-zine-inkMuted truncate">{advancedSummary}</span>
                  </span>
                  <ChevronRight
                    size={18}
                    className={`shrink-0 text-zine-inkMuted transition-transform ${isAdvancedOpen ? 'rotate-90' : ''}`}
                  />
                </button>

                {isAdvancedOpen && (
                  <div className="px-3.5 pb-3.5 pt-3 border-t border-zine-border space-y-4">
                    <div>
                      <p className="mb-2 text-cap font-bold text-zine-ink">{M.byRequestLabel}</p>
                      <div className="flex gap-2">
                        {[false, true].map((on) => (
                          <button
                            type="button"
                            key={String(on)}
                            onClick={() => {
                              telegramService.haptic('selection');
                              setByRequest(on);
                            }}
                            className={`min-h-[44px] px-4 rounded-full border-2 text-cap font-semibold cursor-pointer transition-colors ${
                              byRequest === on ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-bold' : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                            }`}
                          >
                            {on ? M.byRequestOn : M.byRequestOff}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1.5 text-xs text-zine-inkMuted">{byRequest ? (editingEventId ? M.byRequestEditHint : M.byRequestHint) : M.byRequestOffHint}</p>
                    </div>

                    <div>
                      <p className="mb-2 text-cap font-bold text-zine-ink">{M.audienceGenderLabel}</p>
                      <div className="flex flex-wrap gap-2">
                        {(['all', ...(myGender === 'female' || myGender === 'male' ? [myGender] : [])] as AudienceGender[]).map((g) => (
                          <button
                            type="button"
                            key={g}
                            onClick={() => {
                              telegramService.haptic('selection');
                              setAudienceGender(g);
                            }}
                            className={`min-h-[44px] px-4 rounded-full border-2 text-cap font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                              audienceGender === g ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-bold' : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                            }`}
                          >
                            {g === 'female' ? M.audienceFemale : g === 'male' ? M.audienceMale : M.audienceAll}
                          </button>
                        ))}
                      </div>
                      {myGender !== 'female' && myGender !== 'male' && <p className="mt-1.5 text-xs text-zine-inkMuted">{M.audienceNoGender}</p>}
                    </div>

                    <div>
                      <p className="mb-2 text-cap font-bold text-zine-ink">{M.audienceAgeLabel}</p>
                      <div className="flex items-center gap-2">
                        <input type="number" inputMode="numeric" min={18} max={99} value={ageMin} onChange={(e) => setAgeMin(e.target.value.slice(0, 2))} placeholder={M.audienceAgeFrom} className="field" />
                        <span className="text-zine-inkMuted">-</span>
                        <input type="number" inputMode="numeric" min={18} max={99} value={ageMax} onChange={(e) => setAgeMax(e.target.value.slice(0, 2))} placeholder={M.audienceAgeTo} className="field" />
                      </div>
                      <p className="mt-1.5 text-xs text-zine-inkMuted">{M.audienceHint}</p>
                    </div>

                    <div>
                      <p className="mb-2 text-cap font-bold text-zine-ink">Пометки для компании</p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            telegramService.haptic('selection');
                            setTags([]);
                          }}
                          className={`min-h-[42px] px-3.5 rounded-full border-2 text-cap font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                            tags.length === 0 ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-bold' : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                          }`}
                        >
                          🙌 Всех
                        </button>
                        {(Object.keys(EVENT_TAGS) as EventTag[]).map((t) => {
                          const isOn = tags.includes(t);
                          return (
                            <button
                              type="button"
                              key={t}
                              onClick={() => {
                                telegramService.haptic('selection');
                                setTags(isOn ? tags.filter((x) => x !== t) : [...tags, t]);
                              }}
                              className={`min-h-[42px] px-3.5 rounded-full border-2 text-cap font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                                isOn ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta font-bold' : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                              }`}
                            >
                              {EVENT_TAGS[t].emoji} {EVENT_TAGS[t].label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={welcomesSolo}
                        onClick={() => {
                          telegramService.haptic('selection');
                          setWelcomesSolo((v) => !v);
                        }}
                        className={`w-full min-h-[52px] p-3 rounded-zine-sm border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          welcomesSolo ? 'bg-zine-sage/12 border-zine-sage/50' : 'bg-zine-cardElevated border-zine-border'
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block text-cap font-bold text-zine-ink leading-snug">🤝 Встречу новичков на месте</span>
                          <span className="block mt-0.5 text-xs text-zine-inkMuted leading-snug">Помогу освоиться тем, кто придёт без компании</span>
                        </span>
                        <span
                          className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-extrabold ${
                            welcomesSolo ? 'bg-zine-sage text-white' : 'bg-zine-card border border-zine-border text-zine-inkMuted'
                          }`}
                        >
                          {welcomesSolo ? 'Вкл' : 'Выкл'}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={isWeekly}
                        onClick={() => {
                          telegramService.haptic('selection');
                          setIsWeekly((v) => !v);
                        }}
                        className={`w-full min-h-[52px] p-3 rounded-zine-sm border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          isWeekly ? 'bg-zine-sage/12 border-zine-sage/50' : 'bg-zine-cardElevated border-zine-border'
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block text-cap font-bold text-zine-ink leading-snug">🔁 Проводить каждую неделю</span>
                          <span className="block mt-0.5 text-xs text-zine-inkMuted leading-snug">
                            {(() => {
                              const d = dateTime ? new Date(dateTime) : null;
                              const days: Record<number, string> = {
                                0: 'Каждое воскресенье',
                                1: 'Каждый понедельник',
                                2: 'Каждый вторник',
                                3: 'Каждую среду',
                                4: 'Каждый четверг',
                                5: 'Каждую пятницу',
                                6: 'Каждую субботу'
                              };
                              const slot =
                                d && !Number.isNaN(d.getTime())
                                  ? `${days[d.getDay()] || 'Каждую неделю'} в ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
                                  : 'Каждую неделю в это же время';
                              return isWeekly ? `${slot} · подтверждение в 1 тап в боте` : slot;
                            })()}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-extrabold ${
                            isWeekly ? 'bg-zine-sage text-white' : 'bg-zine-card border border-zine-border text-zine-inkMuted'
                          }`}
                        >
                          {isWeekly ? 'Вкл' : 'Выкл'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Спокойный финал прямо перед кнопкой публикации */}
              <p className="px-1 text-xs text-zine-inkMuted text-center leading-relaxed">{M.legalVenueHint}</p>
            </form>
          </BottomSheet>
        );
      })()}

      {(() => {
        const timeRequestEvent = timeRequestEventId
          ? events.find((e) => String(e.id) === timeRequestEventId) || likedEvents.find((e) => String(e.id) === timeRequestEventId) || null
          : null;
        return timeRequestEvent ? (
          <TimeRequestSheet
            event={timeRequestEvent}
            onClose={() => setTimeRequestEventId(null)}
            onSaved={() => {}}
          />
        ) : null;
      })()}

      {isWishOpen && (
        <WishSheet
          places={places}
          presetPlace={wishPlace}
          presetKind={wishPreset?.kind}
          presetSport={wishPreset?.sport}
          presetWindow={wishPreset?.window}
          quick={wishPreset?.quick}
          focusMine={wishFocusMine}
          focusWishId={focusedWishId}
          onAnyaPlanChanged={setAnyaWeekly}
          onOpenEventById={(id) => {
            setIsWishOpen(false);
            setDetailsEventId(String(id));
          }}
          onClose={() => {
            setIsWishOpen(false);
            setWishPlace(null);
            setWishPreset(null);
            refreshWishes();
          }}
          onChanged={refreshWishes}
          onOpenMeetup={onOpenWishMeetup && (event => {
            setIsWishOpen(false);
            setWishPlace(null);
            setWishPreset(null);
            onOpenWishMeetup(event);
          })}
          onOpenPeople={
            onOpenWishPeople &&
            ((item) => {
              setIsWishOpen(false);
              setWishPlace(null);
              setWishPreset(null);
              onOpenWishPeople(item);
            })
          }
          onOpenKind={onOpenWishKind && ((kind, includesMe) => {
            setIsWishOpen(false);
            setWishPlace(null);
            setWishPreset(null);
            onOpenWishKind(kind, includesMe);
          })}
        />
      )}
      {hostDonateOpen && <HostDonateSheet onClose={() => setHostDonateOpen(false)} />}

      {isMapPickerOpen && (
        <MapPicker
          initial={customCoords || myCityCenterCoords}
          cityName={myCityName}
          onClose={() => setIsMapPickerOpen(false)}
          onPick={(coords, address) => {
            setIsMapPickerOpen(false);
            setCustomCoords(coords);
            setPlaceLabel(address || 'точка отмечена');
            setPlaceNotFound(false);
            setIsPickedOnMap(true);
            setPlaceId(null);
            setFormError(null);
            // Пустое поле заполняем найденным адресом; своё описание места не трогаем
            if (!locationName.trim() || !isPickedOnMap) setLocationName(address || 'Точка на карте');
          }}
        />
      )}
    </div>
  );
};

// Фон карточки по категории — у сходок нет фото
const REEL_BG: Record<EventCategory, string> = {
  walk: 'from-[#C2603F] to-[#3A2620]',
  cafe: 'from-[#C9973A] to-[#3B2C1A]',
  bar: 'from-[#8E4A5C] to-[#2B1C22]',
  restaurant: 'from-[#B0704A] to-[#33231A]',
  cafe_bar: 'from-[#C9973A] to-[#3B2C1A]',
  exhibition: 'from-[#7C4A6E] to-[#2A1D27]',
  museum: 'from-[#6A5A8A] to-[#211D2A]',
  cinema: 'from-[#5A3A5E] to-[#1F1620]',
  expo_cinema: 'from-[#7C4A6E] to-[#2A1D27]',
  trip_outdoors: 'from-[#5B7B68] to-[#1F2A23]',
  boardgames: 'from-[#4A7396] to-[#1C2732]',
  sport: 'from-[#3F8A8C] to-[#1A2B2C]',
  relax: 'from-[#5E8FA8] to-[#1B2830]',
  learn: 'from-[#8A6A3E] to-[#2B2218]',
  support: 'from-[#9A7BA8] to-[#2A2230]',
  other: 'from-[#C77D86] to-[#33222A]'
};

/**
 * Сходка: сверху чистая обложка (фото или цвет категории со значком), под ней текст на сплошном фоне и кнопки под большим пальцем
 */
// Дата на обложке: «Сегодня, 19:00», «Завтра, 17:00», дальше — «Вс, 22 ноября, 17:00»
const coverDate = (iso: string) => {
  const d = new Date(iso);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(new Date())) / 86400000);
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  if (diff === 0 || diff === 1) return coverTime(diff, time);
  const s = formatEventDate(iso);
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const EventReel: React.FC<{
  event: AppEvent;
  isFirst: boolean;
  isCreator: boolean;
  isJoining: boolean;
  isDeleting: boolean;
  onJoin: () => void;
  onLeave: () => void;
  onEdit: () => void;
  onRepeat?: () => void; // своя прошедшая сходка: вместо «Изменить» — «Повторить»
  onDelete: () => void;
  onOpenDetails: () => void;
  onSuggestTime?: () => void;
  onNotInterested: () => void;
  onSeen?: () => void;
  emoji?: string | null;
  viewerCityId?: string;
  alwaysShowCity?: boolean;
  anyaReason?: string;
  // Сходка в ленте «Людей»: тёмная карточка с подписью, кто из знакомых идёт, и толчок вибрацией при остановке
  spotlight?: { label: string; friendIds: Set<number> };
}> = ({ event: ev, isFirst, isCreator, isJoining, isDeleting, onJoin, onLeave, onEdit, onRepeat, onDelete, onOpenDetails, onSuggestTime, onNotInterested, onSeen, emoji, viewerCityId, alwaysShowCity, anyaReason, spotlight }) => {
  const [isConfirming, setIsConfirming] = useState(false);
  // Карточка видна больше секунды — считаем просмотренной
  const reelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = reelRef.current;
    if (!el || !onSeen) return;
    let timer: number | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) timer = window.setTimeout(onSeen, 1200);
        else window.clearTimeout(timer);
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // В «Людях»: карточка встала на экран — один лёгкий толчок, чтобы заметили, что это не анкета
  useEffect(() => {
    const el = reelRef.current;
    if (!el || !spotlight) return;
    let done = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !done) {
          done = true;
          telegramService.haptic('light');
          io.disconnect();
        }
      },
      { threshold: 0.8 }
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const cat = eventCategoryOf(ev);
  const unclaimedExt = isUnclaimedExternal(ev);
  const isFull = !ev.isJoined && Boolean(ev.maxParticipants) && (ev.participantsCount || 1) >= ev.maxParticipants;
  const notForMe = !ev.isJoined ? ev.notForMe : undefined;
  // Все, кто идёт; у внешней находки из Threads без записавшихся заглушку автора не рисуем
  const people = ev.participants?.length ? ev.participants : unclaimedExt ? [] : [ev.creator];
  // «Аня, Дима +3 идут»: сначала знакомые (на связи, кому передал 👋), потом остальные
  const isFriend = (p: (typeof people)[number]) => Boolean(p && spotlight?.friendIds.has(Number(p.telegramId)));
  const goingPeople = spotlight ? [...people.filter(isFriend), ...people.filter((p) => p && !isFriend(p))] : [];
  const goingNames = goingPeople.map((p) => p?.name).filter(Boolean) as string[];
  const goingTotal = ev.participantsCount || people.length;

  const isPending = ev.isJoined && (ev.myPending ?? (ev.byRequest && !ev.myApproved));
  const isStarted = new Date(ev.dateTime).getTime() <= Date.now();
  const hasOtherParticipants = ev.participants?.length
    ? ev.participants.some((p) => Number(p.telegramId) !== Number(ev.creator?.telegramId))
    : (ev.participantsCount || 0) > 1;
  const canSuggestTime = !isCreator && !ev.isJoined && !isStarted && !notForMe && !unclaimedExt && !hasOtherParticipants;

  return (
    <SwipeReel
      className={
        spotlight
          ? 'flex flex-col reel-night top-2 bottom-2 left-2 right-2 rounded-zine bg-zine-paper text-zine-ink shadow-zine-float'
          : unclaimedExt
            ? 'flex flex-col top-0.5 bottom-1.5 left-2.5 right-2.5 rounded-zine border-2 border-dashed border-zine-mustard/80 bg-zine-cardElevated text-zine-ink shadow-zine overflow-hidden'
            : 'flex flex-col'
      }
      rightLabel="Подробнее"
      rightBehavior="stay"
      leftLabel={isCreator || ev.isJoined ? undefined : 'Неинтересно'}
      leftBehavior="remove"
      onSwipe={(dir) => (dir === 'right' ? onOpenDetails() : onNotInterested())}
    >
      {spotlight && <p className="shrink-0 px-4 pt-3 pb-2 text-sm2 font-bold text-zine-terracotta">✨ {spotlight.label}</p>}
      {!spotlight && unclaimedExt && (
        <div
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest('button')) onOpenDetails();
          }}
          className="shrink-0 pl-3 pr-2 py-1 bg-zine-mustard/15 border-b border-dashed border-zine-mustard/50 flex items-center justify-between gap-2 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <span className="w-5 h-5 shrink-0 rounded-full bg-zine-ink text-zine-paper text-[12px] font-extrabold leading-none flex items-center justify-center" aria-hidden>
              @
            </span>
            <span className="text-cap font-extrabold tracking-tight text-zine-ink truncate">{M.externalRibbon}</span>
          </span>
          <span className="shrink-0 flex items-center -my-1.5 -mr-1">
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                telegramService.shareEvent(ev);
              }}
              aria-label="Позвать друзей"
              className="w-11 h-11 rounded-full text-zine-inkMuted hover:bg-zine-ink/10 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <Share2 size={17} />
            </button>
            {!ev.isJoined && (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('selection');
                  onNotInterested();
                }}
                aria-label="Скрыть"
                className="w-11 h-11 rounded-full text-zine-inkMuted hover:bg-zine-ink/10 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              >
                <EyeOff size={17} />
              </button>
            )}
          </span>
        </div>
      )}
      {/* Обложка: первое фото сходки, без фото — цвет категории и крупный значок (а у находок из Threads — широкая обложка с разведёнными по углам плашками) */}
      <div
        ref={reelRef}
        onClick={onOpenDetails}
        className={`relative ${unclaimedExt ? 'mx-2 mt-1.5 rounded-zine-sm min-h-[104px]' : 'mx-3 rounded-zine min-h-[30%]'} flex-1 overflow-hidden bg-gradient-to-br cursor-pointer ${
          unclaimedExt ? 'from-[#433220] via-[#2B221A] to-[#1A1512]' : REEL_BG[ev.category] || REEL_BG.walk
        }`}
      >
        {ev.photos?.length ? (
          <img src={photoSrc(ev.photos[0])} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" loading="lazy" />
        ) : unclaimedExt ? (
          <>
            <div
              aria-hidden
              className="absolute inset-0 pointer-events-none"
              style={{ background: 'radial-gradient(circle at 65% 50%, rgba(226, 160, 63, 0.28), transparent 65%)' }}
            />
            <span aria-hidden className="absolute -right-2 -bottom-7 text-[116px] font-sans font-black leading-none text-white/[0.07] select-none pointer-events-none">
              @
            </span>
            <span aria-hidden className="absolute right-[78px] top-1/2 -translate-y-1/2 text-[52px] leading-none opacity-35 select-none pointer-events-none">
              {emoji || cat.emoji}
            </span>
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[88px] leading-none select-none pointer-events-none">{emoji || cat.emoji}</div>
        )}
        {/* У находок из Threads правая колонка целиком отдана сердечку по центру — ничто сверху и снизу с ним не пересекается */}
        <div className={`absolute z-10 ${unclaimedExt ? 'right-2.5 top-1/2 -translate-y-1/2' : 'right-3 top-16'}`}>
          <EventLikeButton event={ev} />
        </div>
        {unclaimedExt ? (
          <div className="absolute left-2.5 top-2.5 right-[76px] flex items-center gap-1.5 pointer-events-none">
            <span className="h-8 px-2.5 rounded-full bg-black/55 backdrop-blur-sm text-white text-cap font-semibold flex items-center gap-1.5 min-w-0 truncate">
              <span aria-hidden>{cat.emoji}</span>
              <span className="truncate">{cat.label}</span>
            </span>
            {!spotlight && people.length > 0 && (
              <span className="shrink-0 h-8 pl-1 pr-2.5 rounded-full bg-zine-mustard text-[#2B2623] text-cap font-extrabold flex items-center gap-1.5 whitespace-nowrap shadow-zine-sm">
                <span className="flex -space-x-1.5">
                  {people.slice(0, 3).map((p, i) => (
                    <img
                      key={`${p?.telegramId}-${i}`}
                      src={thumb(p?.avatarUrl) || NO_PHOTO}
                      alt=""
                      loading="lazy"
                      className="w-5 h-5 rounded-full object-cover border border-[#2B2623]/30"
                    />
                  ))}
                </span>
                <span>🙋 {ev.participantsCount || people.length}</span>
              </span>
            )}
          </div>
        ) : (
          <span className="absolute left-3 top-3 max-w-[calc(100%-148px)] h-9 px-3 rounded-full bg-black/55 backdrop-blur-sm text-white text-sm2 font-semibold flex items-center gap-1.5 pointer-events-none truncate">
            {ev.isOfficial && <span className="text-zine-mustard">⭐</span>}
            <span aria-hidden>{cat.emoji}</span>
            <span className="truncate">{cat.label}</span>
          </span>
        )}
        {!spotlight && !unclaimedExt && canSuggestTime && onSuggestTime ? (
          <button
            type="button"
            data-no-swipe
            onClick={(e) => {
              e.stopPropagation();
              telegramService.haptic('light');
              onSuggestTime();
            }}
            aria-label={`${coverDate(ev.dateTime)}. ${
              ev.myTimeRequest
                ? `Твоё пожелание: ${timeRequestShort(ev.myTimeRequest.slot)}`
                : 'Хочется, но другое время?'
            }`}
            className="absolute left-3 bottom-3 z-10 max-w-[calc(100%-24px)] rounded-[20px] bg-black/70 backdrop-blur-md border border-white/15 px-3.5 py-2 text-left shadow-[0_8px_22px_rgba(0,0,0,0.32)] active:scale-[0.98] transition-transform cursor-pointer"
          >
            <span className="flex items-center whitespace-nowrap text-body font-bold text-white leading-tight truncate">
              <span className="truncate">{coverDate(ev.dateTime)}</span>
              {ev.durationMinutes ? <span className="ml-1 font-normal text-white/75 shrink-0">· {M.duration(ev.durationMinutes)}</span> : null}
            </span>
            <span
              className={`mt-1 flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold leading-none ${
                ev.myTimeRequest ? 'text-[#B4F0C7]' : 'text-[#FFD8A8]'
              }`}
            >
              {ev.myTimeRequest ? (
                <>
                  <Check size={12} strokeWidth={2.8} className="shrink-0 text-[#8FE3A8]" aria-hidden />
                  <span className="truncate">Твоё время: {timeRequestShort(ev.myTimeRequest.slot).toLowerCase()}</span>
                </>
              ) : (
                <>
                  <Clock size={11.5} strokeWidth={2.4} className="shrink-0 text-[#FFB66E]" aria-hidden />
                  <span className="truncate underline decoration-[#FFD8A8]/45 underline-offset-[3px]">
                    Хочется, но другое время?
                  </span>
                </>
              )}
              <ChevronRight size={13} strokeWidth={2.5} className="shrink-0 opacity-90 -ml-0.5" aria-hidden />
            </span>
          </button>
        ) : (
          <span
            className={`absolute ${
              spotlight
                ? 'left-3 top-14 max-w-[calc(100%-24px)] h-10 px-3.5 text-body'
                : unclaimedExt
                  ? 'left-2.5 bottom-2.5 max-w-[calc(100%-82px)] h-8 px-3 text-sm2'
                  : 'left-3 bottom-3 max-w-[calc(100%-24px)] h-10 px-3.5 text-body'
            } rounded-full bg-black/65 backdrop-blur-sm text-white font-bold flex items-center whitespace-nowrap pointer-events-none truncate`}
          >
            <span className="truncate">{coverDate(ev.dateTime)}</span>
            {ev.durationMinutes ? <span className="ml-1 font-normal text-white/75 shrink-0">· {M.duration(ev.durationMinutes)}</span> : null}
          </span>
        )}
        {!spotlight && !unclaimedExt && (
          <span className="absolute right-3 top-3 h-9 pl-1 pr-3 text-sm2 bg-black/65 rounded-full backdrop-blur-sm text-white font-bold flex items-center gap-1.5 whitespace-nowrap pointer-events-none">
            <span className="flex -space-x-2">
              {people.slice(0, 3).map((p, i) => (
                <img
                  key={`${p?.telegramId}-${i}`}
                  src={thumb(p?.avatarUrl) || NO_PHOTO}
                  alt=""
                  loading="lazy"
                  className="w-7 h-7 rounded-full object-cover border-2 border-black/40"
                />
              ))}
            </span>
            {ev.maxParticipants ? `${ev.participantsCount || 1} ${ui('из')} ${ev.maxParticipants}` : `${ev.participantsCount || people.length}`}
          </span>
        )}
        {spotlight && goingNames.length > 0 && (
          <div className="absolute left-3 bottom-3 max-w-[calc(100%-24px)] pl-2 pr-3 py-1.5 rounded-full bg-black/55 backdrop-blur-sm text-white text-cap font-semibold flex items-center gap-2 pointer-events-none">
            <span className="flex -space-x-2 shrink-0">
              {goingPeople.slice(0, 3).map((p, i) => (
                <img key={`${p?.telegramId}-${i}`} src={thumb(p?.avatarUrl) || NO_PHOTO} alt="" className="w-6 h-6 rounded-full object-cover border-2 border-black/40" />
              ))}
            </span>
            <span className="truncate">
              {goingNames.slice(0, 2).join(', ')}
              {goingTotal > 2 ? ` +${goingTotal - Math.min(2, goingNames.length)}` : ''} {goingTotal === 1 ? 'идёт' : 'идут'}
            </span>
          </div>
        )}
        {/* Подсказка про свайпы — только на первой карточке, внизу обложки */}
      </div>

      {/* Текст на сплошном фоне; нажатие мимо кнопок — подробности */}
      <div
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest('button')) onOpenDetails();
        }}
        className={`shrink-0 ${unclaimedExt ? 'px-3.5 pt-2' : 'px-4 pt-3'} text-zine-ink cursor-pointer`}
      >
        {/* Одна строка: пометки значками, цена и метки шаблона («💸 Платно»); категория — на обложке. Не влезает — листается */}
        <div data-no-swipe className="-mx-4 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar fade-right text-sm2 font-semibold text-zine-inkMuted whitespace-nowrap empty:hidden">
          {(ev.tags || []).length > 0 && (
            <span className="shrink-0" aria-label={(ev.tags || []).map((t) => EVENT_TAGS[t].label).join(', ')}>
              {(ev.tags || []).map((t) => EVENT_TAGS[t].emoji).join(' ')}
            </span>
          )}
          {anyaReason && (
            <span className="h-7 pl-1.5 pr-2.5 shrink-0 rounded-full bg-zine-terracotta/15 border border-zine-terracotta/45 text-cap font-bold text-zine-terracotta flex items-center gap-1.5">
              <img
                src="/anya-plaster/anya-avatar.webp"
                alt=""
                aria-hidden="true"
                className="w-4 h-4 rounded-full object-cover shrink-0"
              />
              <span>{anyaReason}</span>
            </span>
          )}
          {(ev.isFollowingHost || ev.smartReason) && (
            <span className="h-7 px-2.5 shrink-0 rounded-full bg-zine-mustard/20 border border-zine-mustard/45 text-cap font-bold text-zine-mustardInk flex items-center">
              {ev.isFollowingHost ? M.hostAuthorBadge : ev.smartReason}
            </span>
          )}
          {ev.weekly && (
            <span className="h-7 px-2.5 shrink-0 rounded-full bg-zine-sage/15 border border-zine-sage/40 text-cap font-bold text-zine-sage flex items-center gap-1">
              <span aria-hidden>🔁</span>
              <span>{ev.weeklyLabel || 'Каждую неделю'}</span>
            </span>
          )}
          {ev.welcomesSolo && (
            <span className="h-7 px-2.5 shrink-0 rounded-full bg-zine-sage/15 border border-zine-sage/40 text-cap font-bold text-zine-sage flex items-center gap-1">
              <span aria-hidden>🤝</span>
              <span>Встречу новичков</span>
            </span>
          )}
          {[ev.byRequest ? ui(M.byRequestBadge) : '', ui(audienceLabel(ev)), ui(priceLabel(ev)), ...(ev.badges || []).map(badge => eventBadge(badge, ev.extras))].filter(Boolean).map((b) => (
            <span key={b} className="h-7 px-2.5 shrink-0 rounded-full border border-zine-border bg-zine-card text-cap font-semibold text-zine-ink flex items-center">
              {b}
            </span>
          ))}
        </div>
        <h2 className="mt-1 font-serif font-bold text-title leading-tight line-clamp-2">{ev.title}</h2>
        {/* Только место: расстояние часто не сходится с жизнью */}
        <p className="mt-0.5 flex items-center gap-1.5 text-sm2 text-zine-inkMuted">
          <MapPin size={16} className="shrink-0" />
          <span className="truncate">{formatEventLocation(ev, { viewerCityId, alwaysShowCity })}</span>
        </p>
        {/* Организатор — одной строкой: «Собирает Даша · 5 сходок · 😍 2 🔥». Кто ещё идёт — лицами на обложке */}
        <div className="mt-1 flex items-center gap-1.5 text-sm2 text-zine-inkMuted">
          <span className="min-w-0 truncate">
            <span className="font-semibold text-zine-ink">
              {unclaimedExt
                ? M.externalSource(ev.external?.authorHandle, ev.external?.authorName)
                : isCreator
                  ? M.hostMine
                  : M.hostLine(ev.creator?.name || '')}
            </span>
            {!unclaimedExt && ev.host && ev.host.held > 0 && ` · ${ui(M.hostedShort(ev.host.held))}`}
            {!unclaimedExt && ev.host?.excellent ? ` · 😍 ${ev.host.excellent}` : ''}
          </span>
          {!unclaimedExt && ev.host && <HostBadges host={ev.host} compact />}
        </div>
      </div>

      {/* Кнопки под большим пальцем: у находок из Threads — «Позвать» и «Скрыть» уже в верхней плашке, а здесь «🙋 Пойти за компанию» и «@ В Threads ↗» */}
      <div className={`shrink-0 ${unclaimedExt ? 'px-2.5 pt-2 pb-2.5' : 'px-4 pt-3 pb-3'} text-zine-ink`}>
        {unclaimedExt && ev.external?.url && !isCreator ? (
          <>
            <div className="flex gap-1.5">
              <button
                type="button"
                data-analytics="meetup_join"
                data-analytics-meetup-id={ev.isJoined ? undefined : ev.id}
                onClick={ev.isJoined ? onLeave : onJoin}
                disabled={isJoining || Boolean(notForMe)}
                className={`flex-1 min-w-0 h-11 px-2.5 rounded-full text-[14px] font-bold flex items-center justify-center gap-1 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer ${
                  ev.isJoined
                    ? 'bg-zine-sage/20 border border-zine-sage/50 text-zine-sage'
                    : notForMe
                      ? 'bg-zine-card text-zine-inkMuted cursor-default'
                      : 'bg-zine-terracotta/12 border border-zine-terracotta/45 text-zine-terracotta'
                }`}
              >
                {isJoining ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : ev.isJoined ? (
                  <>
                    <Check size={16} strokeWidth={3} className="shrink-0" />
                    <span className="truncate">Я иду{ev.myGuests ? ` +${ev.myGuests}` : ' за компанию'}</span>
                  </>
                ) : (
                  <span className="truncate">{M.externalGoBtn}</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('medium');
                  telegramService.openLink(ev.external!.url);
                }}
                className="shrink-0 h-11 px-3 rounded-full bg-zine-ink text-zine-paper text-[14px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
              >
                <span className="w-4 h-4 shrink-0 rounded-full bg-zine-paper/15 text-[10px] font-extrabold leading-none flex items-center justify-center" aria-hidden>
                  @
                </span>
                <span>{M.externalOpenShort}</span>
              </button>
            </div>
          </>
        ) : (
        <div className="flex gap-2">
          <button
            onClick={() => {
              telegramService.haptic('selection');
              telegramService.shareEvent(ev);
            }}
            aria-label="Позвать друзей"
            className="w-12 h-12 shrink-0 rounded-full border border-zine-border flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            <Share2 size={20} />
          </button>
          {isCreator ? (
            // Своя сходка: организатор и так идёт — вместо «Пойду» управление
            <>
              <button
                onClick={isStarted && onRepeat ? onRepeat : onEdit}
                className="flex-1 h-12 rounded-full bg-zine-ink text-zine-paper text-body font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
              >
                {isStarted && onRepeat ? <Repeat2 size={19} /> : <Edit2 size={19} />}
                <span>{isStarted && onRepeat ? M.repeat : 'Изменить'}</span>
              </button>
              <button
                onClick={onDelete}
                disabled={isDeleting}
                aria-label="Удалить сходку"
                className="w-12 h-12 shrink-0 rounded-full border border-zine-border flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              >
                {isDeleting ? <Loader2 size={20} className="animate-spin" /> : <Trash2 size={20} />}
              </button>
            </>
          ) : (
            <>
              {!ev.isJoined && (
                <button
                  onClick={() => {
                    telegramService.haptic('selection');
                    onNotInterested();
                  }}
                  aria-label="Скрыть"
                  className="w-12 h-12 shrink-0 rounded-full border border-zine-border flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                >
                  <EyeOff size={20} />
                </button>
              )}
              <button
                data-analytics="meetup_join"
                data-analytics-meetup-id={ev.isJoined ? undefined : ev.id}
                onClick={isFull?onOpenDetails:onJoin}
                disabled={isJoining || Boolean(notForMe)}
                className={`flex-1 min-w-0 h-12 px-4 rounded-full text-body font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer ${
                  isPending ? 'bg-zine-card text-zine-ink' : ev.isJoined ? 'bg-zine-sage text-white' : isFull || notForMe ? 'bg-zine-card text-zine-inkMuted cursor-default' : 'bg-zine-terracotta text-white'
                }`}
              >
                {isFull ? (
                  'В очередь'
                ) : notForMe ? (
                  <span className="truncate">{M.notForMe}</span>
                ) : isJoining ? (
                  <Loader2 size={20} className="animate-spin" />
                ) : isPending ? (
                  <span>⏳ Заявка</span>
                ) : ev.isJoined ? (
                  <>
                    <Check size={20} strokeWidth={3} />
                    <span className="truncate">{ev.byRequest ? 'Записан(а)' : 'Я иду'}{ev.myGuests ? ` +${ev.myGuests}` : ''}{ev.myWithKids ? ' 👶' : ''}</span>
                  </>
                ) : ev.byRequest ? (
                  <span className="truncate">{M.requestJoin}</span>
                ) : (
                  'Пойду!'
                )}
              </button>
            </>
          )}
        </div>
        )}
        {/* Записан(а) — «Точно приду» и заметная отмена прямо на карточке */}
        {ev.isJoined && !isCreator && !unclaimedExt && (
          <div className="mt-2 flex items-center justify-center gap-5">
            {!ev.myConfirmed && (
              <button
                onClick={async () => {
                  setIsConfirming(true);
                  await confirmAttendance(ev);
                  setIsConfirming(false);
                }}
                disabled={isConfirming}
                className="h-9 px-4 rounded-full bg-zine-sage text-white text-sm2 font-bold flex items-center cursor-pointer active:scale-[0.98] transition-transform"
              >
                {isConfirming ? <Loader2 size={16} className="animate-spin" /> : M.confirmGo}
              </button>
            )}
            <button
              onClick={onLeave}
              disabled={isJoining}
              className="h-9 text-body font-bold text-zine-inkMuted underline underline-offset-4 decoration-zine-inkMuted cursor-pointer"
            >
              {M.notGoing}
            </button>
          </div>
        )}
      </div>
    </SwipeReel>
  );
};

// Доп. поле шаблона: выбор вариантов, текст или сумма
const TemplateFieldInput: React.FC<{ field: TemplateField; extras: Record<string, string>; onChange: (key: string, value: string) => void }> = ({
  field,
  extras,
  onChange
}) => {
  const value = extras[field.key] || '';
  const chip = (isOn: boolean) =>
    `h-10 px-3.5 rounded-full border-2 text-sm2 font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
      isOn ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta' : 'border-zine-border bg-zine-cardElevated text-zine-ink'
    }`;
  const pick = (v: string) => {
    telegramService.haptic('selection');
    onChange(field.key, v);
  };

  return (
    <Field label={field.label}>
      {field.type === 'select' && (
        <>
          <div className="flex flex-wrap gap-2">
            {field.options?.map((o) => (
              <button type="button" key={o.value} onClick={() => pick(o.value)} className={chip(value === o.value)}>
                {o.emoji && <span>{o.emoji}</span>}
                {o.label}
              </button>
            ))}
          </div>
          {value === 'other' && field.allowCustom && (
            <input
              type="text"
              value={extras[`${field.key}Custom`] || ''}
              onChange={(e) => onChange(`${field.key}Custom`, e.target.value.slice(0, 40))}
              placeholder={field.customLabel || M.customOptionPlaceholder}
              className="field mt-2"
              autoFocus
            />
          )}
        </>
      )}
      {field.type === 'text' && (
        <input type="text" value={value} onChange={(e) => onChange(field.key, e.target.value.slice(0, 80))} placeholder={field.placeholder} className="field" />
      )}
      {field.type === 'money' && (
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => pick(value === 'free' ? '' : 'free')} className={chip(value === 'free')}>
              {field.freeLabel || M.moneyFree}
            </button>
            <button type="button" onClick={() => pick(value && value !== 'free' ? '' : 'split')} className={chip(Boolean(value) && value !== 'free')}>
              {M.moneySplit}
            </button>
          </div>
          {value && value !== 'free' && (
            <input
              type="text"
              inputMode="decimal"
              value={value === 'split' ? '' : value}
              onChange={(e) => onChange(field.key, e.target.value.replace(/[^\d.,]/g, '').slice(0, 7) || 'split')}
              placeholder={M.moneyAmountPlaceholder}
              className="field mt-2"
              autoFocus
            />
          )}
          {value && value !== 'free' && value !== 'split' && field.amountLabel && (
            <p className="mt-1.5 text-cap text-zine-inkMuted">{field.amountLabel.replace('{сумма}', value)}</p>
          )}
        </>
      )}
    </Field>
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <label className="block mb-2 text-body font-bold text-zine-ink">{label}</label>
    {children}
  </div>
);

export default EventsScreen;

