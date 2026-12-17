import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MapPin, RefreshCw, Users } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { AppEvent, audienceLabel, eventCategoryOf, isUnclaimedExternal } from '../../types';
import { eventCityOf } from '../../config/belarusCities';
import { formatEventDate } from '../../screens/MapScreen';
import { priceLabel } from '../../texts/meetups';
import { EVENT_UPDATED } from '../../context/eventUpdates';
import { EVENT_DELETED } from '../../context/admin';

type CityFilter = 'all' | 'regions' | string;
type SortMode = 'newest' | 'date';

// Безопасные примеры для локального превью в браузере (только в DEV, когда нет initData Telegram)
function buildDevMockEvents(): AppEvent[] {
  const now = Date.now();
  const h = 3600 * 1000;
  return [
    {
      id: 'dev-grodno-1',
      title: 'Вечерний кофе и настолки на Советской',
      description: 'Собираемся познакомиться и поиграть в лёгкие настолки в уютной кофейне.',
      category: 'boardgames',
      locationName: 'ул. Советская, 18',
      cityId: 'grodno',
      cityName: 'Гродно',
      coordinates: [53.6795, 23.8295],
      dateTime: new Date(now + 6 * h).toISOString(),
      createdAt: new Date(now - 1 * h).toISOString(),
      creator: { telegramId: 9101, name: 'Катя', username: 'katya_gr', avatarUrl: '/no-photo.svg' },
      participantsCount: 4,
      maxParticipants: 8,
      isJoined: false
    },
    {
      id: 'dev-brest-1',
      title: 'Прогулка к фонарщику и горячий чай',
      description: 'Пройдёмся по Советской к зажжению фонарей и зайдём погреться.',
      category: 'walk',
      locationName: 'ул. Советская, у часов',
      cityId: 'brest',
      cityName: 'Брест',
      coordinates: [52.0935, 23.6951],
      dateTime: new Date(now + 26 * h).toISOString(),
      createdAt: new Date(now - 3 * h).toISOString(),
      creator: { telegramId: 9102, name: 'Артём', username: 'artem_br', avatarUrl: '/no-photo.svg' },
      participantsCount: 3,
      maxParticipants: 6,
      isJoined: false
    },
    {
      id: 'dev-gomel-1',
      title: 'Утренний кофе в парке Румянцевых и Паскевичей',
      description: 'Берём кофе с собой и гуляем по набережной Сожа.',
      category: 'cafe',
      locationName: 'пл. Ленина, 4 (у входа в парк)',
      cityId: 'gomel',
      cityName: 'Гомель',
      coordinates: [52.4242, 31.0143],
      dateTime: new Date(now + 48 * h).toISOString(),
      createdAt: new Date(now - 5 * h).toISOString(),
      creator: { telegramId: 9103, name: 'Маша', avatarUrl: '/no-photo.svg' },
      participantsCount: 2,
      maxParticipants: 0,
      isJoined: false
    },
    {
      id: 'dev-minsk-1',
      title: 'Фильтр-кофе и разговоры в Осмоловке',
      description: 'Спокойная встреча для тех, кто хочет найти новых друзей в центре.',
      category: 'cafe',
      locationName: 'ул. Киселёва, 20',
      cityId: 'minsk',
      cityName: 'Минск',
      coordinates: [53.9115, 27.5612],
      dateTime: new Date(now + 5 * h).toISOString(),
      createdAt: new Date(now - 8 * h).toISOString(),
      creator: { telegramId: 9104, name: 'Дима', avatarUrl: '/no-photo.svg' },
      participantsCount: 5,
      maxParticipants: 6,
      isJoined: false
    }
  ];
}

export const AdminAllEventsSheet: React.FC<{
  open: boolean;
  suspended?: boolean;
  onClose: () => void;
  onOpenEvent: (event: AppEvent) => void;
}> = ({ open, suspended = false, onClose, onOpenEvent }) => {
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [cityFilter, setCityFilter] = useState<CityFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await api.getEvents({ scope: 'all', moderation: true });
      setEvents(Array.isArray(data) ? data : []);
    } catch {
      if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('devAdmin')) {
        setEvents(buildDevMockEvents());
      } else {
        setError(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load]);

  useEffect(() => {
    const onUpdated = (e: Event) => {
      const next = (e as CustomEvent<AppEvent>).detail;
      if (!next?.id) return;
      setEvents((prev) => prev.map((item) => (String(item.id) === String(next.id) ? { ...item, ...next } : item)));
    };
    const onDeleted = (e: Event) => {
      const deletedId = String((e as CustomEvent<string>).detail || '');
      if (!deletedId) return;
      setEvents((prev) => prev.filter((item) => String(item.id) !== deletedId));
    };
    window.addEventListener(EVENT_UPDATED, onUpdated);
    window.addEventListener(EVENT_DELETED, onDeleted);
    return () => {
      window.removeEventListener(EVENT_UPDATED, onUpdated);
      window.removeEventListener(EVENT_DELETED, onDeleted);
    };
  }, []);

  const enriched = useMemo(
    () =>
      events.map((ev) => {
        const city = eventCityOf(ev);
        return { ev, cityId: city.cityId, cityName: city.cityName };
      }),
    [events]
  );

  const citySummary = useMemo(() => {
    const counts = new Map<string, { cityId: string; cityName: string; count: number }>();
    let regionsCount = 0;
    for (const item of enriched) {
      if (item.cityId !== 'minsk') regionsCount += 1;
      const cur = counts.get(item.cityId);
      if (cur) cur.count += 1;
      else counts.set(item.cityId, { cityId: item.cityId, cityName: item.cityName, count: 1 });
    }
    // Сначала города регионов по убыванию числа сходок, затем Минск — чтобы регионы сразу были под рукой
    const cities = [...counts.values()].sort((a, b) => {
      if ((a.cityId === 'minsk') !== (b.cityId === 'minsk')) return a.cityId === 'minsk' ? 1 : -1;
      return b.count - a.count || a.cityName.localeCompare(b.cityName, 'ru');
    });
    return { cities, regionsCount };
  }, [enriched]);

  // Если выбранный город исчез после удаления последней сходки в нём, возвращаемся ко всем
  useEffect(() => {
    if (cityFilter === 'all' || cityFilter === 'regions') return;
    if (!loading && !citySummary.cities.some((c) => c.cityId === cityFilter)) {
      setCityFilter('all');
    }
  }, [cityFilter, citySummary.cities, loading]);

  const filtered = useMemo(() => {
    const base = enriched.filter((item) => {
      if (cityFilter === 'all') return true;
      if (cityFilter === 'regions') return item.cityId !== 'minsk';
      return item.cityId === cityFilter;
    });
    return [...base].sort((a, b) => {
      if (sortMode === 'newest') {
        const ca = a.ev.createdAt ? Date.parse(a.ev.createdAt) : 0;
        const cb = b.ev.createdAt ? Date.parse(b.ev.createdAt) : 0;
        if (cb !== ca) return cb - ca;
      }
      return Date.parse(a.ev.dateTime) - Date.parse(b.ev.dateTime);
    });
  }, [enriched, cityFilter, sortMode]);

  if (!open || suspended) return null;

  return (
    <BottomSheet
      title="Все сходки по Беларуси"
      onClose={onClose}
      headerAction={
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('light');
            void load();
          }}
          disabled={loading}
          aria-label="Обновить список всех сходок"
          className="w-11 h-11 rounded-full flex items-center justify-center text-zine-inkMuted active:bg-zine-card transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
        </button>
      }
    >
      {loading ? (
        <div className="space-y-3 py-1" role="status" aria-label="Загружаем сходки со всех городов">
          <div className="flex gap-2 overflow-hidden">
            <div className="h-11 w-24 rounded-full bg-zine-card animate-pulse" />
            <div className="h-11 w-32 rounded-full bg-zine-card animate-pulse" />
            <div className="h-11 w-24 rounded-full bg-zine-card animate-pulse" />
          </div>
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="p-4 rounded-zine border border-zine-border bg-zine-card space-y-2.5 animate-pulse">
              <div className="flex items-center gap-2">
                <div className="h-6 w-20 rounded-full bg-zine-border/60" />
                <div className="h-4 w-28 rounded-full bg-zine-border/50" />
              </div>
              <div className="h-5 w-4/5 rounded-full bg-zine-border/60" />
              <div className="h-4 w-3/5 rounded-full bg-zine-border/45" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="py-10 px-4 text-center space-y-4">
          <div className="text-[42px] leading-none" aria-hidden>
            🗺
          </div>
          <div className="space-y-1.5">
            <p className="font-serif font-bold text-title text-zine-ink">Не удалось загрузить сходки</p>
            <p className="text-sm2 text-zine-inkMuted">Проверь связь и попробуй загрузить список ещё раз.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              void load();
            }}
            className="min-h-[48px] px-6 rounded-full bg-zine-terracotta text-white text-body font-bold active:scale-[0.98] transition-transform cursor-pointer"
          >
            Попробовать ещё раз
          </button>
        </div>
      ) : (
        <div className="space-y-3.5 pb-2">
          {/* Фильтр по городам: Все / Регионы без Минска / конкретные города */}
          <div className="-mx-5 px-5 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setCityFilter('all');
              }}
              className={`shrink-0 min-h-[44px] px-3.5 rounded-full text-sm2 font-bold flex items-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer ${
                cityFilter === 'all'
                  ? 'bg-zine-ink text-zine-paper'
                  : 'bg-zine-card border border-zine-border text-zine-ink'
              }`}
            >
              <span>🇧🇾 Все</span>
              <span className="opacity-75 tabular-nums">{enriched.length}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setCityFilter('regions');
              }}
              className={`shrink-0 min-h-[44px] px-3.5 rounded-full text-sm2 font-bold flex items-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer ${
                cityFilter === 'regions'
                  ? 'bg-zine-terracotta text-white'
                  : 'bg-zine-terracotta/12 border border-zine-terracotta/30 text-zine-terracotta'
              }`}
            >
              <span>Регионы</span>
              <span className="tabular-nums">{citySummary.regionsCount}</span>
            </button>

            {citySummary.cities.map((c) => {
              const active = cityFilter === c.cityId;
              return (
                <button
                  key={c.cityId}
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    setCityFilter(c.cityId);
                  }}
                  className={`shrink-0 min-h-[44px] px-3.5 rounded-full text-sm2 font-semibold flex items-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer ${
                    active
                      ? 'bg-zine-ink text-zine-paper'
                      : 'bg-zine-card border border-zine-border text-zine-ink'
                  }`}
                >
                  <span>{c.cityName}</span>
                  <span className="text-xs font-bold opacity-70 tabular-nums">{c.count}</span>
                </button>
              );
            })}
          </div>

          {/* Переключатель порядка: свежие публикации сверху или по расписанию */}
          {enriched.length > 1 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zine-inkMuted">
                Показано: <b className="text-zine-ink tabular-nums">{filtered.length}</b>
              </span>
              <div className="inline-flex rounded-full bg-zine-card border border-zine-border p-1">
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    setSortMode('newest');
                  }}
                  className={`min-h-[36px] px-3 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    sortMode === 'newest' ? 'bg-zine-ink text-zine-paper' : 'text-zine-inkMuted'
                  }`}
                >
                  Сначала новые
                </button>
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    setSortMode('date');
                  }}
                  className={`min-h-[36px] px-3 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    sortMode === 'date' ? 'bg-zine-ink text-zine-paper' : 'text-zine-inkMuted'
                  }`}
                >
                  По дате встречи
                </button>
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="py-8 px-4 rounded-zine border border-zine-border bg-zine-card text-center space-y-3">
              <div className="text-[38px] leading-none" aria-hidden>
                🗓
              </div>
              <div className="space-y-1">
                <p className="font-serif font-bold text-lead text-zine-ink">
                  {cityFilter === 'regions'
                    ? 'В регионах активных сходок пока нет'
                    : cityFilter !== 'all'
                      ? 'В этом городе сходок сейчас нет'
                      : 'Активных сходок сейчас нет'}
                </p>
                <p className="text-sm2 text-zine-inkMuted">
                  {cityFilter !== 'all'
                    ? 'Попробуй переключиться на все города Беларуси.'
                    : 'Когда кто-то соберёт новую встречу, она сразу появится здесь.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  if (cityFilter !== 'all') setCityFilter('all');
                  else void load();
                }}
                className="min-h-[44px] px-5 rounded-full bg-zine-terracotta text-white text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer"
              >
                {cityFilter !== 'all' ? 'Показать все города' : 'Обновить список'}
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map(({ ev, cityId, cityName }) => {
                const cat = eventCategoryOf(ev);
                const unclaimedExt = isUnclaimedExternal(ev);
                const isRegion = cityId !== 'minsk';
                const aud = audienceLabel(ev);
                const hostLabel = unclaimedExt
                  ? `@ ${ev.external?.authorHandle || ev.external?.authorName || 'Threads'}`
                  : `${ev.creator?.name || 'Организатор'}${ev.creator?.username ? ` (@${ev.creator.username})` : ''}`;

                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      telegramService.haptic('light');
                      onOpenEvent(ev);
                    }}
                    className={`w-full p-4 rounded-zine text-left transition-transform active:scale-[0.98] cursor-pointer space-y-1.5 ${
                      ev.isHidden
                        ? 'border-2 border-zine-danger/45 bg-zine-danger/5'
                        : unclaimedExt
                          ? 'border-2 border-dashed border-zine-mustard/75 bg-zine-mustard/10'
                          : 'border border-zine-border bg-zine-cardElevated'
                    }`}
                  >
                    {/* Верхняя строка: город + дата + спец-бейджи */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold leading-tight ${
                          isRegion
                            ? 'bg-zine-terracotta/15 text-zine-terracotta border border-zine-terracotta/30'
                            : 'bg-zine-card text-zine-ink border border-zine-border'
                        }`}
                      >
                        {cityName}
                      </span>
                      <span className="text-xs font-bold text-zine-inkMuted">{formatEventDate(ev.dateTime)}</span>
                      {ev.isHidden && (
                        <span className="px-2 py-0.5 rounded-full bg-zine-danger/15 text-zine-danger text-xs font-extrabold leading-tight">
                          🙈 Скрыта
                        </span>
                      )}
                      {unclaimedExt && (
                        <span className="px-2 py-0.5 rounded-full bg-zine-mustard/25 text-zine-mustardInk text-xs font-bold leading-tight">
                          @ Threads
                        </span>
                      )}
                      {ev.isPaid && (
                        <span className="px-2 py-0.5 rounded-full bg-zine-card text-zine-ink text-xs font-semibold leading-tight">
                          {priceLabel(ev)}
                        </span>
                      )}
                    </div>

                    {/* Название с эмодзи категории */}
                    <p className="font-serif font-bold text-body text-zine-ink leading-snug line-clamp-2">
                      <span className="mr-1.5" aria-hidden>
                        {cat.emoji}
                      </span>
                      {ev.title}
                    </p>

                    {/* Точный адрес внутри города */}
                    <p className="flex items-center gap-1.5 text-sm2 text-zine-inkMuted">
                      <MapPin size={14} className="shrink-0 text-zine-terracotta" />
                      <span className="truncate">{ev.locationName}</span>
                    </p>

                    {/* Организатор, участники и ограничения аудитории */}
                    <div className="pt-0.5 flex items-center justify-between gap-2 text-xs text-zine-inkMuted">
                      <span className="truncate font-medium text-zine-ink">{hostLabel}</span>
                      <span className="shrink-0 flex items-center gap-2">
                        {aud && <span className="truncate max-w-[130px]">{aud}</span>}
                        <span className="inline-flex items-center gap-1 font-bold text-zine-ink tabular-nums">
                          <Users size={13} className="text-zine-inkMuted" />
                          {ev.maxParticipants ? `${ev.participantsCount || 1}/${ev.maxParticipants}` : ev.participantsCount || 1}
                        </span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
};
