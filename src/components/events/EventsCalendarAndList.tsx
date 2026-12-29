import { getLanguage, useLanguage } from '../../i18n/language';
import { dateLocale, ui } from '../../i18n/translate';
import React, { useMemo } from 'react';
import { Calendar, Check, ChevronRight, Edit2, Heart, Loader2, MapPin, Plus, Repeat2 } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import {
  AppEvent,
  audienceLabel,
  eventCategoryOf,
  EventTemplate,
  EventWhen,
  formatTime,
  isUnclaimedExternal,
  matchesWhen
} from '../../types';
import { telegramService } from '../../services/telegram';
import { thumb, NO_PHOTO } from '../../utils/thumb';
import { photoSrc } from '../common/PhotoPicker';
import { MEETUP_TEXTS as M, priceLabel } from '../../texts/meetups';
import { eventTemplateEmoji } from '../../utils/meetupTemplates';
import { formatEventLocation } from '../../config/belarusCities';
import { HostBadges } from '../common/HostBadges';
import { timeRequestShort } from '../common/TimeRequestSheet';

/** Локальный ключ даты YYYY-MM-DD в часовом поясе устройства */
export const toLocalDateKey = (dateOrIso: Date | string): string => {
  const d = typeof dateOrIso === 'string' ? new Date(dateOrIso) : dateOrIso;
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const parseLocalDateKey = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/** Проверка сходки по выбранной конкретной дате или быстрому периоду */
export const matchesDateFilter = (iso: string, when: EventWhen, selectedDateKey: string | null): boolean => {
  if (selectedDateKey) {
    return toLocalDateKey(iso) === selectedDateKey;
  }
  return matchesWhen(iso, when);
};

const beDays = ['Нд', 'Пн', 'Аў', 'Ср', 'Чц', 'Пт', 'Сб'];
const beShort = ['сту', 'лют', 'сак', 'кра', 'мая', 'чэр', 'ліп', 'жні', 'вер', 'кас', 'ліс', 'сне'];
const beMonths = ['Студзень', 'Люты', 'Сакавік', 'Красавік', 'Май', 'Чэрвень', 'Ліпень', 'Жнівень', 'Верасень', 'Кастрычнік', 'Лістапад', 'Снежань'];
const SHORT_WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const SHORT_MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const FULL_MONTHS_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

/** Короткая подпись для кнопки в шапке и чипа сброса: «Все дни», «Сегодня», «Сб, 26 дек» */
export const formatWhenButtonLabel = (when: EventWhen, selectedDateKey: string | null): string => {
  const be = getLanguage() === 'be';
  if (selectedDateKey) {
    const todayKey = toLocalDateKey(new Date());
    const tmr = new Date();
    tmr.setDate(tmr.getDate() + 1);
    if (selectedDateKey === todayKey) return ui('Сегодня');
    if (selectedDateKey === toLocalDateKey(tmr)) return ui('Завтра');
    const d = parseLocalDateKey(selectedDateKey);
    return `${(be ? beDays : SHORT_WEEKDAYS)[d.getDay()]}, ${d.getDate()} ${(be ? beShort : SHORT_MONTHS)[d.getMonth()]}`;
  }
  if (when === 'today') return ui('Сегодня');
  if (when === 'tomorrow') return ui('Завтра');
  if (when === 'weekend') return ui('Выходные');
  return ui('Все дни');
};

/** Заголовок дня в компактном списке «По дням» */
export const formatDaySectionTitle = (dateKey: string): { primary: string; secondary?: string } => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = toLocalDateKey(today);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowKey = toLocalDateKey(tomorrow);

  const d = parseLocalDateKey(dateKey);
  const dayMonth = d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' });
  const weekday = d.toLocaleDateString(dateLocale(), { weekday: 'long' });
  const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);

  if (dateKey === todayKey) {
    return { primary: 'Сегодня', secondary: `${weekday}, ${dayMonth}` };
  }
  if (dateKey === tomorrowKey) {
    return { primary: 'Завтра', secondary: `${weekday}, ${dayMonth}` };
  }
  return { primary: `${capWeekday}, ${dayMonth}` };
};

const pluralMeetups = (n: number): string => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} сходка`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} сходки`;
  return `${n} сходок`;
};

const REEL_THUMB_BG: Record<string, string> = {
  walk: 'from-[#3B6A4C] to-[#213E2C]',
  cafe: 'from-[#8A4F32] to-[#4A2818]',
  boardgames: 'from-[#7A3E65] to-[#3F1E34]',
  sport: 'from-[#2F5D7C] to-[#1A3548]',
  cinema: 'from-[#4A3B6B] to-[#251D38]',
  learn: 'from-[#6B5B2E] to-[#3A3118]',
  relax: 'from-[#3E6B6B] to-[#1F3838]',
  support: 'from-[#7C4B4B] to-[#422626]',
  exhibition: 'from-[#6B4257] to-[#38212D]',
  trip_outdoors: 'from-[#35634A] to-[#1C3628]',
  bar: 'from-[#703C2E] to-[#3A1E16]',
  restaurant: 'from-[#7A4B2A] to-[#402614]',
  museum: 'from-[#524866] to-[#2B2536]',
  other: 'from-[#5C534A] to-[#302B26]'
};

// ── Шторка-календарик «Когда пойдём?» ────────────────────────────────────────
export const EventsCalendarSheet: React.FC<{
  events: AppEvent[];
  eventWhen: EventWhen;
  selectedDateKey: string | null;
  onlyFree: boolean;
  freeCount: number;
  onSelectWhen: (when: EventWhen) => void;
  onSelectDateKey: (key: string | null) => void;
  onToggleFree: () => void;
  onClose: () => void;
}> = ({
  events,
  eventWhen,
  selectedDateKey,
  onlyFree,
  freeCount,
  onSelectWhen,
  onSelectDateKey,
  onToggleFree,
  onClose
}) => {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const todayKey = useMemo(() => toLocalDateKey(today), [today]);

  // Считаем количество актуальных сходок по дням и быстрым периодам
  const language = useLanguage();
  const months = language === 'be' ? beMonths : FULL_MONTHS_NOM;
  const { countsByDate, quickCounts, calendarWeeks, monthHeader } = useMemo(() => {
    const byDate: Record<string, number> = {};
    let all = 0;
    let td = 0;
    let tm = 0;
    let wk = 0;

    for (const ev of events) {
      all += 1;
      const k = toLocalDateKey(ev.dateTime);
      if (k) byDate[k] = (byDate[k] || 0) + 1;
      if (matchesWhen(ev.dateTime, 'today')) td += 1;
      if (matchesWhen(ev.dateTime, 'tomorrow')) tm += 1;
      if (matchesWhen(ev.dateTime, 'weekend')) wk += 1;
    }

    // Строим сетку на 4 недели (28 дней), начиная с понедельника текущей недели
    const dow = today.getDay(); // 0 = Вс, 1 = Пн ...
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    const startMonday = new Date(today);
    startMonday.setDate(today.getDate() + mondayOffset);

    const days: Array<{
      key: string;
      dayNum: number;
      isPast: boolean;
      isToday: boolean;
      isWeekend: boolean;
      count: number;
      month: number;
    }> = [];

    for (let i = 0; i < 28; i++) {
      const d = new Date(startMonday);
      d.setDate(startMonday.getDate() + i);
      const key = toLocalDateKey(d);
      const wd = d.getDay();
      days.push({
        key,
        dayNum: d.getDate(),
        isPast: d.getTime() < today.getTime(),
        isToday: key === todayKey,
        isWeekend: wd === 0 || wd === 6,
        count: byDate[key] || 0,
        month: d.getMonth()
      });
    }

    const weeks: (typeof days)[] = [];
    for (let w = 0; w < 4; w++) {
      weeks.push(days.slice(w * 7, w * 7 + 7));
    }

    const firstMonth = months[today.getMonth()];
    const lastDay = days[days.length - 1];
    const lastMonth = months[lastDay.month];
    const header = firstMonth === lastMonth ? firstMonth : `${firstMonth} · ${lastMonth}`;

    return {
      countsByDate: byDate,
      quickCounts: { all, today: td, tomorrow: tm, weekend: wk },
      calendarWeeks: weeks,
      monthHeader: header
    };
  }, [events, today, todayKey, months]);

  const quickPresets: Array<{ id: EventWhen; label: string; count: number }> = [
    { id: 'all', label: 'Все дни', count: quickCounts.all },
    { id: 'today', label: 'Сегодня', count: quickCounts.today },
    { id: 'tomorrow', label: 'Завтра', count: quickCounts.tomorrow },
    { id: 'weekend', label: 'Выходные', count: quickCounts.weekend }
  ];

  return (
    <BottomSheet title="Когда пойдём?" onClose={onClose}>
      <div className="space-y-4">
        {/* Быстрые ссылки-периоды в один тап */}
        <div className="grid grid-cols-2 gap-2">
          {quickPresets.map((p) => {
            const active = !selectedDateKey && eventWhen === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  telegramService.haptic('selection');
                  onSelectWhen(p.id);
                  onClose();
                }}
                className={`min-h-[46px] px-3 rounded-zine-sm border flex items-center justify-between gap-1.5 text-left transition-transform active:scale-[0.98] cursor-pointer ${
                  active
                    ? 'bg-zine-ink border-zine-ink text-zine-paper font-bold shadow-zine-sm'
                    : 'bg-zine-card border-zine-border text-zine-ink font-semibold'
                }`}
              >
                <span className="text-sm2 truncate">{p.label}</span>
                <span
                  className={`min-w-[24px] h-6 px-1.5 rounded-full text-cap font-bold tabular-nums flex items-center justify-center ${
                    active
                      ? 'bg-zine-paper/20 text-zine-paper'
                      : p.count > 0
                        ? 'bg-zine-terracotta/15 text-zine-terracotta'
                        : 'bg-zine-cardElevated text-zine-inkMuted'
                  }`}
                >
                  {p.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Календарик на 4 недели с отметками сходок */}
        <div className="p-3.5 rounded-zine bg-zine-card border border-zine-border">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="font-serif font-bold text-body text-zine-ink">{monthHeader}</span>
            <span className="flex items-center gap-1.5 text-cap text-zine-inkMuted">
              <span className="w-2 h-2 rounded-full bg-zine-terracotta inline-block" aria-hidden />
              <span>есть сходки</span>
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1 text-center">
            {(language === 'be' ? [...beDays.slice(1), beDays[0]] : ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']).map((wd, idx) => (
              <span
                key={wd}
                className={`text-cap font-bold py-1 ${idx >= 5 ? 'text-zine-terracotta' : 'text-zine-inkMuted'}`}
              >
                {wd}
              </span>
            ))}
          </div>

          <div className="space-y-1">
            {calendarWeeks.map((week, wi) => (
              <div key={wi} className="grid grid-cols-7 gap-1">
                {week.map((day) => {
                  const isSelected = selectedDateKey === day.key;
                  const hasEvents = day.count > 0 && !day.isPast;
                  return (
                    <button
                      key={day.key}
                      type="button"
                      disabled={day.isPast}
                      aria-label={`${day.dayNum} ${(language === 'be' ? beShort : SHORT_MONTHS)[day.month]}${day.count > 0 ? `, сходок: ${day.count}` : ', пока нет сходок'}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        telegramService.haptic('selection');
                        onSelectDateKey(isSelected ? null : day.key);
                        onClose();
                      }}
                      className={`relative min-h-[46px] rounded-zine-sm flex flex-col items-center justify-center transition-transform active:scale-95 ${
                        day.isPast
                          ? 'opacity-30 cursor-default text-zine-inkMuted'
                          : isSelected
                            ? 'bg-zine-terracotta text-white font-extrabold shadow-zine-sm cursor-pointer'
                            : hasEvents
                              ? 'bg-zine-cardElevated border border-zine-terracotta/35 text-zine-ink font-bold cursor-pointer'
                              : 'bg-zine-paper/60 text-zine-inkMuted font-medium cursor-pointer'
                      } ${day.isToday && !isSelected ? 'ring-1 ring-zine-ink/50' : ''}`}
                    >
                      <span className="text-sm2 leading-none">{day.dayNum}</span>
                      <span className="mt-1 h-2.5 flex items-center justify-center">
                        {!day.isPast && day.count > 0 ? (
                          day.count <= 2 ? (
                            <span className="flex items-center gap-0.5" aria-hidden>
                              {Array.from({ length: day.count }).map((_, di) => (
                                <span
                                  key={di}
                                  className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-zine-terracotta'}`}
                                />
                              ))}
                            </span>
                          ) : (
                            <span
                              className={`text-[10px] font-extrabold leading-none tabular-nums ${
                                isSelected ? 'text-white/95' : 'text-zine-terracotta'
                              }`}
                            >
                              {day.count}
                            </span>
                          )
                        ) : day.isToday ? (
                          <span className={`text-[9px] font-bold leading-none ${isSelected ? 'text-white/85' : 'text-zine-inkMuted'}`}>
                            сег
                          </span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Быстрый переключатель «Только бесплатные» прямо в календарике */}
        <button
          type="button"
          aria-pressed={onlyFree}
          onClick={() => {
            telegramService.haptic('selection');
            onToggleFree();
          }}
          className={`w-full min-h-[46px] px-4 rounded-zine-sm border flex items-center justify-between gap-2 transition-transform active:scale-[0.99] cursor-pointer ${
            onlyFree
              ? 'bg-zine-sage border-zine-sage text-white font-bold'
              : 'bg-zine-card border-zine-border text-zine-ink font-semibold'
          }`}
        >
          <span className="text-sm2">💚 Показывать только бесплатные</span>
          <span
            className={`min-w-[26px] h-6 px-2 rounded-full text-cap font-bold tabular-nums flex items-center justify-center ${
              onlyFree ? 'bg-white/20 text-white' : 'bg-zine-sage/15 text-zine-sage'
            }`}
          >
            {onlyFree ? 'Вкл' : freeCount}
          </span>
        </button>

        {selectedDateKey && (countsByDate[selectedDateKey] || 0) >= 0 && (
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              onSelectDateKey(null);
              onSelectWhen('all');
              onClose();
            }}
            className="w-full min-h-[44px] rounded-zine-sm bg-zine-card text-sm2 font-semibold text-zine-inkMuted cursor-pointer"
          >
            Сбросить выбранную дату
          </button>
        )}
      </div>
    </BottomSheet>
  );
};

// ── Компактный режим «По дням» (городская афиша-зин) ─────────────────────────
export const EventsDayListView: React.FC<{
  events: AppEvent[];
  templates: EventTemplate[] | null;
  currentUserId?: number;
  viewerCityId?: string;
  alwaysShowCity?: boolean;
  joiningId: string | null;
  onOpenDetails: (ev: AppEvent) => void;
  onJoin: (ev: AppEvent) => void;
  onLeave: (ev: AppEvent) => void;
  onEdit: (ev: AppEvent) => void;
  onRepeat: (ev: AppEvent) => void;
  onCreateNew: () => void;
  onToggleLike?: (ev: AppEvent) => void;
  onSuggestTime?: (ev: AppEvent) => void;
  topSlot?: React.ReactNode;
  anyaMatchesById?: Map<string, { reason: string; isNew?: boolean }>;
}> = ({
  events,
  templates,
  currentUserId,
  viewerCityId,
  alwaysShowCity,
  joiningId,
  onOpenDetails,
  onJoin,
  onLeave,
  onEdit,
  onRepeat,
  onCreateNew,
  onSuggestTime,
  topSlot,
  anyaMatchesById
}) => {
  // Группируем по локальному дню в хронологическом порядке, чтобы удобно планировать неделю
  const language = useLanguage();
  const sections = useMemo(() => {
    const sorted = [...events].sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
    const map = new Map<string, AppEvent[]>();
    for (const ev of sorted) {
      const key = toLocalDateKey(ev.dateTime) || 'unknown';
      const arr = map.get(key);
      if (arr) arr.push(ev);
      else map.set(key, [ev]);
    }
    return Array.from(map.entries()).map(([dateKey, items]) => ({
      dateKey,
      heading: formatDaySectionTitle(dateKey),
      items
    }));
  }, [events, language]);

  return (
    <div className="h-full overflow-y-auto overscroll-contain px-3 pb-6 pt-1 space-y-5">
      {topSlot}
      {sections.map((section) => (
        <section key={section.dateKey} className="space-y-2.5">
          {/* Редакционный заголовок дня */}
          <div className="sticky top-0 z-10 -mx-3 px-3 py-1.5 bg-zine-paper/95 backdrop-blur-sm border-b border-zine-border/60 flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2 min-w-0">
              <h3 className="font-serif font-bold text-lead text-zine-ink truncate">{ui(section.heading.primary)}</h3>
              {section.heading.secondary && (
                <span className="text-cap font-medium text-zine-inkMuted truncate">{section.heading.secondary}</span>
              )}
            </div>
            <span className="shrink-0 text-cap font-bold text-zine-inkMuted tabular-nums">
              {pluralMeetups(section.items.length)}
            </span>
          </div>

          <div className="space-y-2.5">
            {section.items.map((ev) => {
              const isCreator = Boolean(
                currentUserId &&
                  (Number(ev.creator?.telegramId) === Number(currentUserId) || (ev as any).creatorId === String(currentUserId))
              );
              const cat = eventCategoryOf(ev);
              const emoji = eventTemplateEmoji(ev, templates) || cat.emoji;
              const unclaimedExt = isUnclaimedExternal(ev);
              const isFull = !ev.isJoined && Boolean(ev.maxParticipants) && (ev.participantsCount || 1) >= ev.maxParticipants;
              const notForMe = !ev.isJoined ? ev.notForMe : undefined;
              const isPending = ev.isJoined && (ev.myPending ?? (ev.byRequest && !ev.myApproved));
              const isStarted = new Date(ev.dateTime).getTime() <= Date.now();
              const isJoining = joiningId === String(ev.id);
              const people = ev.participants?.length ? ev.participants : unclaimedExt ? [] : [ev.creator];
              const hasOtherParticipants = ev.participants?.length
                ? ev.participants.some((p) => Number(p.telegramId) !== Number(ev.creator?.telegramId))
                : (ev.participantsCount || 0) > 1;
              const canSuggestTime = !isCreator && !ev.isJoined && !isStarted && !notForMe && !unclaimedExt && !hasOtherParticipants;
              const priceText = priceLabel(ev);
              const audText = audienceLabel(ev);
              const anyaMatch = !isCreator && !ev.isJoined ? anyaMatchesById?.get(String(ev.id)) : undefined;

              return (
                <article
                  key={ev.id}
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest('button')) {
                      telegramService.haptic('light');
                      onOpenDetails(ev);
                    }
                  }}
                  className={`p-3.5 rounded-zine transition-transform active:scale-[0.99] cursor-pointer ${
                    unclaimedExt
                      ? 'border-2 border-dashed border-zine-mustard/75 bg-zine-cardElevated shadow-zine-sm'
                      : anyaMatch
                        ? 'border border-zine-terracotta/45 bg-zine-cardElevated shadow-zine-sm'
                        : 'border border-zine-border bg-zine-cardElevated shadow-zine-sm'
                  }`}
                >
                  {anyaMatch && (
                    <div className="mb-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-zine-terracotta/12 px-2.5 py-1 text-[11px] font-bold text-zine-terracotta">
                      <img
                        src="/anya-plaster/anya-avatar.webp"
                        alt=""
                        aria-hidden="true"
                        className="w-4 h-4 rounded-full object-cover shrink-0"
                      />
                      <span className="truncate">{anyaMatch.reason}</span>
                      {anyaMatch.isNew && (
                        <span className="shrink-0 rounded-full bg-zine-terracotta px-1.5 py-0.2 text-[9px] font-extrabold uppercase text-white">
                          новое
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex items-start gap-3">
                    {/* Время + мини-обложка категории */}
                    <div className="shrink-0 w-[56px] flex flex-col items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-zine-ink text-zine-paper text-cap font-extrabold tabular-nums leading-tight">
                        {formatTime(ev.dateTime)}
                      </span>
                      <div
                        className={`relative w-12 h-12 rounded-zine-sm overflow-hidden bg-gradient-to-br flex items-center justify-center text-[24px] select-none ${
                          unclaimedExt ? 'from-[#433220] to-[#1A1512]' : REEL_THUMB_BG[ev.category] || REEL_THUMB_BG.walk
                        }`}
                      >
                        {ev.photos?.length ? (
                          <img src={photoSrc(ev.photos[0])} alt="" className="w-full h-full object-cover" loading="lazy" />
                        ) : (
                          <span aria-hidden>{emoji}</span>
                        )}
                      </div>
                    </div>

                    {/* Основная суть: что, где, сколько стоит и кто собирает */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-serif font-bold text-body text-zine-ink leading-snug line-clamp-2">{ev.title}</h4>
                        <ChevronRight size={18} className="shrink-0 mt-0.5 text-zine-inkMuted" aria-hidden />
                      </div>

                      <p className="mt-1 flex items-center gap-1 text-cap text-zine-inkMuted">
                        <MapPin size={13} className="shrink-0" aria-hidden />
                        <span className="truncate">{formatEventLocation(ev, { viewerCityId, alwaysShowCity })}</span>
                      </p>

                      {/* Бейджи цены, формата и организатора */}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {unclaimedExt ? (
                          <span className="px-2 py-0.5 rounded-full bg-zine-mustard/20 text-zine-mustardInk text-[11px] font-bold">
                            @ Из Threads
                          </span>
                        ) : (
                          <span className="text-cap text-zine-inkMuted truncate max-w-[180px]">
                            <span className="font-semibold text-zine-ink">
                              {isCreator ? M.hostMine : M.hostLine(ev.creator?.name || '')}
                            </span>
                          </span>
                        )}
                        {!unclaimedExt && ev.host && <HostBadges host={ev.host} compact />}
                        {priceText && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              !ev.isPaid ? 'bg-zine-sage/15 text-zine-sage' : 'bg-zine-card border border-zine-border text-zine-ink'
                            }`}
                          >
                            {priceText}
                          </span>
                        )}
                        {ev.welcomesSolo && (
                          <span className="px-2 py-0.5 rounded-full bg-zine-sage/15 text-zine-sage text-[11px] font-bold">
                            🤝 Новичкам рады
                          </span>
                        )}
                        {audText && (
                          <span className="px-2 py-0.5 rounded-full bg-zine-card border border-zine-border text-[11px] font-semibold text-zine-ink">
                            {audText}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {canSuggestTime && onSuggestTime && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        telegramService.haptic('light');
                        onSuggestTime(ev);
                      }}
                      className={`mt-2.5 w-full min-h-[44px] px-3 rounded-zine-sm border flex items-center justify-between gap-2 text-left active:scale-[0.99] transition-transform cursor-pointer ${
                        ev.myTimeRequest
                          ? 'bg-zine-sage/10 border-zine-sage/35 text-zine-sage'
                          : 'bg-zine-card border-zine-border text-zine-terracotta'
                      }`}
                    >
                      <span className="min-w-0 text-cap font-bold truncate">
                        {ev.myTimeRequest
                          ? `🕒 Твоё пожелание: ${timeRequestShort(ev.myTimeRequest.slot)}`
                          : '🕒 Хочется, но время не подходит?'}
                      </span>
                      <ChevronRight size={15} className="shrink-0 opacity-80" aria-hidden />
                    </button>
                  )}

                  {/* Нижняя полоса карточки: кто идёт + кнопка действия ≥ 44px */}
                  <div className="mt-3 pt-2.5 border-t border-zine-border/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {people.length > 0 && (
                        <span className="flex -space-x-1.5 shrink-0">
                          {people.slice(0, 4).map((p, idx) => (
                            <img
                              key={`${p?.telegramId}-${idx}`}
                              src={thumb(p?.avatarUrl) || NO_PHOTO}
                              alt=""
                              loading="lazy"
                              className="w-6 h-6 rounded-full object-cover border-2 border-zine-cardElevated"
                            />
                          ))}
                        </span>
                      )}
                      <span className="text-cap font-semibold text-zine-inkMuted truncate">
                        {ev.maxParticipants
                          ? `${ev.participantsCount || 1} из ${ev.maxParticipants} мест`
                          : people.length > 0
                            ? `${ev.participantsCount || people.length} ${(ev.participantsCount || people.length) === 1 ? 'идёт' : 'идут'}`
                            : 'Будь первым за компанию'}
                      </span>
                    </div>

                    {isCreator ? (
                      <button
                        type="button"
                        onClick={() => (isStarted ? onRepeat(ev) : onEdit(ev))}
                        className="min-h-[44px] px-3.5 shrink-0 rounded-full bg-zine-ink text-zine-paper text-cap font-bold flex items-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
                      >
                        {isStarted ? <Repeat2 size={15} /> : <Edit2 size={15} />}
                        <span>{isStarted ? M.repeat : 'Изменить'}</span>
                      </button>
                    ) : unclaimedExt && ev.external?.url ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-analytics="meetup_join"
                          data-analytics-meetup-id={ev.isJoined ? undefined : ev.id}
                          disabled={isJoining || Boolean(notForMe)}
                          onClick={() => (ev.isJoined ? onLeave(ev) : onJoin(ev))}
                          className={`min-h-[44px] px-3 rounded-full text-cap font-bold flex items-center gap-1 active:scale-[0.98] transition-transform cursor-pointer ${
                            ev.isJoined
                              ? 'bg-zine-sage/20 border border-zine-sage/50 text-zine-sage'
                              : 'bg-zine-terracotta/12 border border-zine-terracotta/40 text-zine-terracotta'
                          }`}
                        >
                          {isJoining ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : ev.isJoined ? (
                            <>
                              <Check size={14} strokeWidth={3} />
                              <span>Я иду</span>
                            </>
                          ) : (
                            <span>За компанию</span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            telegramService.haptic('medium');
                            telegramService.openLink(ev.external!.url);
                          }}
                          aria-label="Открыть пост в Threads"
                          className="min-h-[44px] px-2.5 rounded-full bg-zine-ink text-zine-paper text-cap font-bold flex items-center gap-1 active:scale-[0.98] transition-transform cursor-pointer"
                        >
                          <span>@</span>
                          <span>Пост ↗</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-analytics="meetup_join"
                        data-analytics-meetup-id={ev.isJoined ? undefined : ev.id}
                        disabled={isJoining || Boolean(notForMe)}
                        onClick={() => (ev.myApproved || isFull ? onOpenDetails(ev) : onJoin(ev))}
                        className={`min-h-[44px] px-4 shrink-0 rounded-full text-sm2 font-bold flex items-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer ${
                          isPending
                            ? 'bg-zine-card border border-zine-border text-zine-ink'
                            : ev.isJoined
                              ? 'bg-zine-sage text-white'
                              : isFull || notForMe
                                ? 'bg-zine-card text-zine-inkMuted cursor-default'
                                : 'bg-zine-terracotta text-white'
                        }`}
                      >
                        {isFull ? (
                          'В очередь'
                        ) : notForMe ? (
                          <span className="truncate max-w-[110px]">{M.notForMe}</span>
                        ) : isJoining ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : isPending ? (
                          <span>⏳ Заявка</span>
                        ) : ev.isJoined ? (
                          <>
                            <Check size={16} strokeWidth={3} />
                            <span>Я иду{ev.myGuests ? ` +${ev.myGuests}` : ''}</span>
                          </>
                        ) : ev.byRequest ? (
                          <span>Записаться</span>
                        ) : (
                          <span>Пойду!</span>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}

      {/* Тёплая концовка списка — приглашение собрать свою встречу */}
      <div className="p-4 rounded-zine bg-zine-card border border-zine-border text-center space-y-2.5">
        <p className="font-serif font-bold text-body text-zine-ink">Не нашлось удобного времени?</p>
        <p className="text-cap text-zine-inkMuted">Предложи кофе, прогулку или настолки на свой час, люди подтянутся.</p>
        <button
          type="button"
          onClick={onCreateNew}
          className="min-h-[44px] px-5 rounded-full bg-zine-terracotta text-white text-sm2 font-bold inline-flex items-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <Plus size={17} strokeWidth={2.5} />
          <span>Собрать свою сходку</span>
        </button>
      </div>
    </div>
  );
};
