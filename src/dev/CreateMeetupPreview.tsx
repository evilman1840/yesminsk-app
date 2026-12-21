import React, { useState } from 'react';
import { api } from '../services/api';
import { AppEvent, EventTemplate, PlaceItem } from '../types';
import { EventsScreen } from '../screens/EventsScreen';
import { OpenUserContext } from '../context/openUser';

/**
 * Только для локальной проверки UI/UX (?preview=create-meetup):
 * экран «Сходки» с живыми шаблонами по спросу, местами и «Картой спроса» без запуска боевого сервера.
 */

const ME = 999001;
const DAY = 24 * 60 * 60 * 1000;

const avatar = (letter: string, bg: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="${bg}"/><text x="150" y="190" font-size="130" font-family="Georgia" font-weight="700" text-anchor="middle" fill="#fff">${letter}</text></svg>`
  )}`;

const TEMPLATES: EventTemplate[] = [
  {
    key: 'walk',
    emoji: '🚶',
    name: 'Погулять и поболтать',
    category: 'walk',
    title: 'Погулять и поболтать',
    fallbackTitle: 'Погулять и поболтать',
    description: 'Без маршрута и экскурсий, просто гуляем и разговариваем.',
    seats: 5,
    durationMinutes: 90,
    placeTypes: ['Парк', 'Сквер'],
    tags: [],
    paid: false,
    wishPhrase: 'погулять',
    fields: []
  },
  {
    key: 'coffee',
    emoji: '☕',
    name: 'Кофе и поболтать',
    category: 'cafe',
    title: 'Кофе и поболтать',
    fallbackTitle: 'Кофе и поболтать',
    description: 'Без темы и без программы. Просто посидим, поговорим о чём угодно, посмеёмся. Можно уйти, когда захочется 🙂',
    seats: 4,
    durationMinutes: 90,
    placeTypes: ['Кофейня', 'Кафе'],
    tags: [],
    paid: false,
    wishPhrase: 'на кофе',
    fields: []
  },
  {
    key: 'boardgames',
    emoji: '🎲',
    name: 'Настолки',
    category: 'boardgames',
    title: 'Настолки и чай',
    fallbackTitle: 'Настолки и чай',
    description: 'Играем в простые настолки, правила объясним. Опыт не нужен.',
    seats: 6,
    durationMinutes: 150,
    placeTypes: ['Антикафе', 'Кафе'],
    tags: [],
    paid: false,
    wishPhrase: 'в настолки',
    fields: []
  },
  {
    key: 'cinema',
    emoji: '🎬',
    name: 'Кино',
    category: 'cinema',
    title: 'Идём в кино: {фильм}',
    fallbackTitle: 'Идём в кино',
    description: 'Смотрим фильм вместе. После, если захочется, кофе рядом и обсудим. Билеты каждый покупает себе.',
    seats: 5,
    durationMinutes: 180,
    placeTypes: ['Кинотеатр'],
    tags: [],
    paid: true,
    wishPhrase: 'в кино',
    fields: [{ key: 'movie', token: 'фильм', label: 'Какой фильм?', type: 'text', placeholder: 'Например: «Дюна»' }]
  },
  {
    key: 'sport',
    emoji: '🏓',
    name: 'Поиграем?',
    category: 'sport',
    title: '{спорт}: кто со мной?',
    fallbackTitle: 'Поиграем вместе',
    description: 'Играем в удовольствие, без счёта на результат. {уровень} Аренду корта или стола делим поровну.',
    seats: 4,
    durationMinutes: 90,
    placeTypes: ['Спорт', 'Парк'],
    tags: [],
    paid: true,
    wishPhrase: 'поиграть в {спорт}',
    fields: [
      {
        key: 'sport',
        token: 'спорт',
        label: 'Во что играем?',
        type: 'select',
        required: true,
        allowCustom: true,
        customLabel: 'Во что именно?',
        options: [
          { value: 'tabletennis', label: 'Настольный теннис', emoji: '🏓', seatsHint: true },
          { value: 'badminton', label: 'Бадминтон', emoji: '🏸', seatsHint: true },
          { value: 'bowling', label: 'Боулинг', emoji: '🎳' },
          { value: 'other', label: 'Другое', emoji: '🏅' }
        ]
      }
    ]
  },
  {
    key: 'learn',
    emoji: '🧭',
    name: 'Просвещение',
    category: 'learn',
    title: 'Экскурсия: {куда}',
    fallbackTitle: 'Экскурсия с гидом',
    description: 'Идём узнавать новое: интересное место или производство изнутри.',
    seats: 8,
    durationMinutes: 120,
    placeTypes: ['Музей', 'Достопримечательность'],
    tags: [],
    paid: false,
    wishPhrase: 'на экскурсию',
    fields: [{ key: 'spot', token: 'куда', label: 'Куда идём?', type: 'text', placeholder: 'Например: обсерватория, старый город' }]
  },
  {
    key: 'relax',
    emoji: '🧖',
    name: 'Релакс',
    category: 'relax',
    title: 'Отдых компанией: баня, бассейн',
    fallbackTitle: 'Отдых компанией: баня, бассейн',
    description: 'Отдыхаем без спешки и разговоров о работе. Каждый платит за себя.',
    seats: 4,
    durationMinutes: 150,
    placeTypes: [],
    tags: [],
    paid: true,
    wishPhrase: 'в баню или бассейн',
    fields: []
  },
  {
    key: 'support',
    emoji: '🫂',
    name: 'Поныть',
    category: 'support',
    title: 'Поныть за чаем',
    fallbackTitle: 'Поныть за чаем',
    description: 'Можно рассказать, что накопилось. Не осуждаем и не даём советов, если не просят.',
    seats: 4,
    durationMinutes: 90,
    placeTypes: ['Кафе', 'Кофейня'],
    tags: ['empaths'],
    paid: false,
    wishPhrase: 'поныть',
    fields: []
  },
  {
    key: 'expo',
    emoji: '🖼',
    name: 'Выставка',
    category: 'exhibition',
    title: 'Сходим на выставку',
    fallbackTitle: 'Сходим на выставку',
    description: 'Идём смотреть выставку, потом можно обсудить за кофе.',
    seats: 5,
    durationMinutes: 120,
    placeTypes: ['Музей', 'Галерея'],
    tags: [],
    paid: false,
    wishPhrase: 'на выставку',
    fields: []
  },
  {
    key: 'skiing',
    emoji: '⛷️',
    name: 'Горнолыжка',
    category: 'sport',
    title: 'Едем на горнолыжку',
    fallbackTitle: 'Едем на горнолыжку',
    description: 'Собираем компанию покататься на лыжах или сноуборде.',
    seats: 5,
    durationMinutes: 180,
    placeTypes: ['Горнолыжка'],
    tags: [],
    paid: true,
    wishPhrase: 'на горнолыжку',
    fields: []
  },
  {
    key: 'custom',
    emoji: '✨',
    name: 'Своя идея',
    category: null,
    title: '',
    fallbackTitle: '',
    description: '',
    seats: 0,
    durationMinutes: 0,
    placeTypes: [],
    tags: [],
    paid: false,
    wishPhrase: '',
    fields: []
  }
];

const PLACES: PlaceItem[] = [
  {
    id: 'pl1',
    name: 'Зерно',
    category: 'Кофейня',
    description: 'Уютная кофейня в центре',
    moods: ['tosku'],
    photos: [],
    address: 'пр-т Независимости 46',
    coordinates: [53.9145, 27.5835],
    mishaTip: '',
    blogUrl: '',
    mapUrl: '',
    isSaved: false,
    price: 'cheap',
    rainOk: true,
    evening: true,
    oneDay: false,
    tipsCount: 2
  },
  {
    id: 'pl2',
    name: 'Парк Горького',
    category: 'Парк',
    description: 'Набережная Свислочи',
    moods: ['love'],
    photos: [],
    address: 'ул. Фрунзе 2',
    coordinates: [53.903, 27.576],
    mishaTip: '',
    blogUrl: '',
    mapUrl: '',
    isSaved: false,
    price: 'free',
    rainOk: false,
    evening: true,
    oneDay: false,
    tipsCount: 1
  }
];

const INITIAL_EVENTS: AppEvent[] = [
  {
    id: 'ev1',
    title: 'Прогулка по Осмоловке с кофе',
    description: 'Неспешно гуляем по тихим дворикам и берём фильтр-кофе.',
    category: 'walk',
    locationName: 'Осмоловка / Киселёва',
    coordinates: [53.9115, 27.5612],
    dateTime: new Date(Date.now() + 2 * DAY).toISOString(),
    creator: { telegramId: 2001, name: 'Маша', avatarUrl: avatar('М', '#5E8C6A') },
    participants: [{ telegramId: 2001, name: 'Маша', avatarUrl: avatar('М', '#5E8C6A') }],
    participantsCount: 2,
    maxParticipants: 6,
    isJoined: false,
    durationMinutes: 90
  }
];

Object.assign(api, {
  getEventTemplates: async () => TEMPLATES,
  getMonthHosts: async () => [],
  getPastMine: async () => [],
  getWishes: async () => ({ summary: [], kindCounts: {}, mine: [], totalActive: 48, proposeAt: 3, stats: null }),
  trackMeetupForm: async () => {},
  getDemandPreview: async () => ({
    active7d: 29,
    active14d: 13,
    total: 42,
    followersCount: 3,
    topAreas: [
      { area: 'Немига / Центр', count: 18 },
      { area: 'Восток / Уручье', count: 9 },
      { area: 'Грушевка / Малиновка', count: 7 }
    ],
    freeTrialsTotal: 2,
    freeTrialsUsed: 0,
    freeTrialsLeft: 2
  })
});

export const CreateMeetupPreview: React.FC = () => {
  const [events, setEvents] = useState<AppEvent[]>(INITIAL_EVENTS);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
  };

  return (
    <OpenUserContext.Provider value={() => {}}>
      <div className="h-[100dvh] flex flex-col bg-zine-paper relative">
        <button
          type="button"
          onClick={toggleTheme}
          className="fixed bottom-4 left-3 z-40 h-9 px-3 rounded-full bg-zine-ink text-zine-paper text-xs font-bold shadow-zine cursor-pointer"
        >
          {dark ? '🌙 Тёмная' : '☀️ Светлая'}
        </button>
        <EventsScreen
          events={events}
          currentUserId={ME}
          places={PLACES}
          myCoords={[53.9045, 27.552]}
          myGender="female"
          myHostedCount={0}
          onCreateEvent={async (payload) => {
            const created: AppEvent = {
              id: `new-${Date.now()}`,
              title: payload.title,
              description: payload.description,
              category: payload.category as any,
              customCategory: payload.customCategory,
              tags: payload.tags,
              locationName: payload.locationName,
              coordinates: payload.coordinates,
              dateTime: payload.dateTime,
              creator: { telegramId: ME, name: 'Алексей', avatarUrl: avatar('А', '#B5462A') },
              participantsCount: 1,
              maxParticipants: payload.maxParticipants || 0,
              isJoined: true,
              isPaid: payload.isPaid,
              price: payload.price,
              payTo: payload.payTo,
              donation: payload.donation,
              payFor: payload.payFor,
              byRequest: payload.byRequest,
              welcomesSolo: payload.welcomesSolo,
              weekly: payload.weekly
            };
            setEvents((prev) => [created, ...prev]);
            return created;
          }}
        />
      </div>
    </OpenUserContext.Provider>
  );
};
