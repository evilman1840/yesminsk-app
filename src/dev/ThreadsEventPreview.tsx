import React, { useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { EventsScreen } from '../screens/EventsScreen';
import { ForYouSheet } from '../components/common/SmartGatherBlock';
import { WarmNewspaperScreen } from '../components/common/WarmNewspaperScreen';
import { HolidayMoodOverlay } from '../components/common/HolidayMoodOverlay';
import type { Questionnaire } from '../profile/questionnaire';
import { QUESTIONNAIRE_VERSION } from '../profile/questionnaire';
import { AppEvent, JoinOptions } from '../types';
import { api } from '../services/api';
import { EVENT_UPDATED } from '../context/eventUpdates';

// Локальное превью карточек находок из Threads без обращений к реальному серверу
window.fetch = async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });

const initialEvents: AppEvent[] = [
  {
    id: 'threads-preview-1',
    external: {
      platform: 'threads',
      url: 'https://www.threads.com/@technosreda/post/DgSer3fCOYo',
      authorName: '«ТехноСреда» Комьюнити',
      authorHandle: 'technosreda',
      priceNote: 'Условия в посте',
      claimed: false,
      myClaimPending: false
    },
    title: 'Вечер тишины и Digital Detox под камином',
    description:
      'В эту среду откладываем телефоны в сторону, читаем книги под спокойную музыку, а в конце тепло общаемся в узком кругу у камина.',
    category: 'relax',
    badges: [],
    locationName: 'Хостел Урбан, ул. Заборского 3',
    coordinates: [53.912, 27.558],
    dateTime: new Date(Date.now() + 3 * 86400000).toISOString(),
    createdAt: new Date(Date.now() - 30 * 60_000).toISOString(),
    creator: { telegramId: 0, name: '@technosreda', avatarUrl: '' },
    participants: [],
    participantsCount: 0,
    maxParticipants: 0,
    isJoined: false,
    likesCount: 4,
    isLiked: false
  },
  {
    id: 'threads-preview-2',
    external: {
      platform: 'threads',
      url: 'https://www.threads.com/@nakrayuzemli34/post/DgSAvZbkc2v',
      authorName: 'Кофейня На краю земли',
      authorHandle: 'nakrayuzemli34',
      claimed: false,
      myClaimPending: false
    },
    title: 'Вечер живых знакомств за настольной игрой',
    description:
      'Тёплый вечер в кофейне на Грушевке: ведущие проводят авторскую настольную игру, которая помогает легко познакомиться без неловких пауз.',
    category: 'boardgames',
    badges: [],
    isPaid: true,
    payTo: 'host',
    price: 25,
    payFor: 'игра и ведущие',
    locationName: 'Кофейня «На краю земли», Грушевка',
    coordinates: [53.887, 27.518],
    dateTime: new Date(Date.now() + 5 * 86400000).toISOString(),
    createdAt: new Date(Date.now() - 10 * 3600_000).toISOString(),
    creator: { telegramId: 0, name: '@nakrayuzemli34', avatarUrl: '' },
    participants: [
      { telegramId: 101, name: 'Катя', avatarUrl: '' },
      { telegramId: 102, name: 'Дима', avatarUrl: '' }
    ],
    participantsCount: 2,
    maxParticipants: 0,
    isJoined: false,
    likesCount: 7,
    isLiked: true
  },
  {
    id: 'regular-preview-3',
    title: 'Кофе и прогулка по Осмоловке',
    description: 'Берём фильтр-кофе на Киселёва и неспешно гуляем по тихим дворикам Осмоловки.',
    category: 'cafe',
    badges: [],
    locationName: 'Осмоловка / Киселёва',
    coordinates: [53.9115, 27.5612],
    dateTime: new Date(Date.now() + 2 * 86400000).toISOString(),
    createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
    creator: { telegramId: 501, name: 'Назар', avatarUrl: '' },
    host: { held: 4, active: true, excellent: 11, followers: 7 },
    smartReason: '☕ Твоё любимое: кофе и разговоры',
    participants: [
      { telegramId: 501, name: 'Назар', avatarUrl: '' },
      { telegramId: 502, name: 'Маша', avatarUrl: '' },
      { telegramId: 503, name: 'Олег', avatarUrl: '' },
      { telegramId: 504, name: 'Лена', avatarUrl: '' }
    ],
    participantsCount: 4,
    maxParticipants: 6,
    isJoined: false,
    likesCount: 3,
    isLiked: false
  }
];

Object.assign(api, {
  getMonthHosts: async () => [{ telegramId: 501, firstName: 'Назар', avatarUrl: '', held: 3, went: 8 }],
  getPastMine: async () => [],
  getEventTemplates: async () => [],
  getWishes: async () => ({
    mine: [{ id: 'w1', kind: 'coffee', timeWindow: 'week', createdAt: new Date().toISOString() }],
    summary: [{ kind: 'boardgames', timeWindow: 'weekend', count: 10, includesMe: true }],
    kindCounts: { boardgames: 9 },
    totalActive: 26,
    maxActive: 5
  }),
  getLikedEvents: async () => initialEvents.filter((e) => e.isLiked),
  setEventLike: async (_id: string, liked: boolean) => ({ isLiked: liked, likesCount: liked ? 5 : 4 }),
  toggleHostFollow: async (_hostId: number, on?: boolean) => ({
    following: Boolean(on),
    followers: on ? 8 : 7
  }),
  getDemandPreview: async () => ({
    active7d: 62,
    active14d: 24,
    total: 86,
    followersCount: 7,
    topAreas: [
      { area: 'Немига / Центр', count: 38 },
      { area: 'Грушевка', count: 19 },
      { area: 'Осмоловка', count: 15 },
      { area: 'Восток / Маяк Минска', count: 11 }
    ],
    freeTrialsTotal: 2,
    freeTrialsUsed: 0,
    freeTrialsLeft: 2
  }),
  markForYouSeen: () => {},
  markForYouOpened: () => {},
  sendForYouFeedback: async () => ({ ok: true, isLiked: true }),
  saveSmartTaste: async (payload: { activities?: string[]; budget?: string[] }) => ({
    ok: true,
    saved: true,
    questionnaire: {
      version: QUESTIONNAIRE_VERSION,
      activities: payload.activities || ['Настольные игры', 'Кофе и разговоры'],
      budget: payload.budget || ['Больше 15, но не больше 35 BYN']
    }
  }),
  claimExternalEvent: async (eventId: string, handle?: string) => {
    await new Promise((r) => setTimeout(r, 250));
    const target = initialEvents.find((e) => e.id === eventId) || initialEvents[0];
    return {
      ok: true,
      event: {
        ...target,
        external: { ...target.external!, authorHandle: handle || target.external?.authorHandle, myClaimPending: true }
      }
    };
  }
});

export function ThreadsEventPreview() {
  const [events, setEvents] = useState<AppEvent[]>(initialEvents);
  const [width, setWidth] = useState(375);
  const [forYouOpen, setForYouOpen] = useState(false);
  const [newspaperMode, setNewspaperMode] = useState(
    () => new URLSearchParams(window.location.search).get('newspaper') === '1'
  );
  const [questionnaire, setQuestionnaire] = useState<Questionnaire>({
    version: QUESTIONNAIRE_VERSION,
    activities: ['Настольные игры', 'Кофе и разговоры'],
    budget: ['Больше 15, но не больше 35 BYN']
  });

  useEffect(() => {
    const update = (message: Event) => {
      const next = (message as CustomEvent<Partial<AppEvent> & { id: string }>).detail;
      setEvents((prev) => prev.map((e) => (e.id === next.id ? { ...e, ...next } : e)));
    };
    window.addEventListener(EVENT_UPDATED, update);
    return () => window.removeEventListener(EVENT_UPDATED, update);
  }, []);

  const handleJoin = async (ev: AppEvent, options: JoinOptions | null): Promise<AppEvent | null> => {
    const updated: AppEvent = options
      ? {
          ...ev,
          isJoined: true,
          myGuests: options.guests,
          myWithKids: options.withKids,
          participantsCount: (ev.participantsCount || 0) + 1 + options.guests,
          participants: [...(ev.participants || []), { telegramId: 999001, name: 'Алексей', avatarUrl: '', guests: options.guests, withKids: options.withKids }]
        }
      : {
          ...ev,
          isJoined: false,
          myGuests: 0,
          myWithKids: false,
          participantsCount: Math.max(0, (ev.participantsCount || 1) - 1),
          participants: (ev.participants || []).filter((p) => p.telegramId !== 999001)
        };
    setEvents((prev) => prev.map((item) => (item.id === ev.id ? updated : item)));
    return updated;
  };

  return (
    <main className="bg-zine-paper text-zine-ink min-h-screen">
      <div className="flex flex-wrap items-center gap-2 p-2 border-b border-zine-border">
        <button
          type="button"
          className="min-h-11 px-3 rounded-zine-sm bg-zine-card text-sm2 font-semibold cursor-pointer"
          onClick={() => document.documentElement.classList.toggle('dark')}
        >
          Светлая / тёмная
        </button>
        <button
          type="button"
          className={`min-h-11 px-3 rounded-zine-sm text-sm2 font-bold cursor-pointer ${
            newspaperMode ? 'bg-zine-terracotta text-white' : 'bg-zine-terracotta/15 text-zine-terracotta'
          }`}
          onClick={() => setNewspaperMode((v) => !v)}
        >
          {newspaperMode ? '🗓 К ленте Сходок' : '🗞 Тёплая газета'}
        </button>
        <button
          type="button"
          className="min-h-11 px-3 rounded-zine-sm bg-zine-mustard/20 text-zine-mustardInk text-sm2 font-bold cursor-pointer"
          onClick={() => setForYouOpen(true)}
        >
          🎯 Подобрано для тебя (2)
        </button>
        <select
          aria-label="Ширина экрана"
          value={width}
          onChange={(e) => setWidth(Number(e.target.value))}
          className="min-h-11 px-3 rounded-zine-sm bg-zine-card text-sm2 font-semibold"
        >
          {[360, 375, 390, 430].map((w) => (
            <option key={w} value={w}>
              {w} px
            </option>
          ))}
        </select>
      </div>
      {/* В режиме «Тёплая газета» — полный экран 690px без меню и таббара */}
      <div
        style={{ width, maxWidth: '100%', height: newspaperMode ? 690 : 565 }}
        className="relative mx-auto border border-zine-border overflow-hidden"
      >
        <HolidayMoodOverlay />
        {newspaperMode ? (
          <WarmNewspaperScreen
            forYouItems={[
              { event: events[0], reason: '🎲 Находка из Threads под твои интересы', seen: false },
              { event: events[1], reason: '🎲 Тебе близки настольные игры', seen: false },
              { event: events[2], reason: '☕ Уютный повод познакомиться', seen: false }
            ]}
            allEvents={events}
            currentUser={{ name: 'Аня', gender: 'female', questionnaire }}
            currentUserId={999001}
            totalWishes={60}
            loading={false}
            questionnaire={questionnaire}
            onRetry={() => {}}
            onSaveTaste={async (payload) => {
              setQuestionnaire((prev) => ({
                ...prev,
                ...(payload.activities ? { activities: payload.activities } : {}),
                ...(payload.budget ? { budget: payload.budget } : {})
              }));
            }}
            onOpenEvent={() => {}}
            onOpenWish={() => setNewspaperMode(false)}
            onCreateFromDraft={() => setNewspaperMode(false)}
            myEventsCount={2}
            meetupUnreadCount={1}
            onOpenMyEvents={() => setNewspaperMode(false)}
            onBrowseAll={() => setNewspaperMode(false)}
          />
        ) : (
          <EventsScreen
            events={events}
            currentUser={{ name: 'Аня', gender: 'female', questionnaire }}
            currentUserId={999001}
            onJoin={handleJoin}
            onOpenNewspaper={() => setNewspaperMode(true)}
            forYouUnseenCount={2}
          />
        )}
      </div>
      {forYouOpen && (
        <ForYouSheet
          items={[
            { event: events[2], reason: '🔔 Новая встреча у твоего автора', seen: false },
            { event: events[1], reason: '🎲 Тебе близки настольные игры', seen: false }
          ]}
          loading={false}
          onOpenEvent={() => setForYouOpen(false)}
          onBrowseAll={() => setForYouOpen(false)}
          onClose={() => setForYouOpen(false)}
        />
      )}
      <Toaster />
    </main>
  );
}
