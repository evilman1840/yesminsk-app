import { offerReminder } from './MeetupInterest';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, EyeOff, Heart, Plus, SlidersHorizontal, Star } from 'lucide-react';
import { toast } from 'sonner';
import { AppEvent, eventCategoryOf, ForYouItem, MeetupCreateRequest } from '../../types';
import type { Questionnaire } from '../../profile/questionnaire';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { useBackButton } from '../../hooks/useTelegram';
import { BottomSheet } from '../ui/BottomSheet';
import { photoSrc } from './PhotoPicker';
import { isOwnPhoto, thumb } from '../../utils/thumb';
import { priceShort } from '../../texts/meetups';
import { formatEventDate } from '../../screens/MapScreen';
import { formatEventLocation, getSavedUserCity } from '../../config/belarusCities';
import { EVENT_UPDATED } from '../../context/eventUpdates';
import { forgetNotInterestedEvent, markNotInterestedEvent } from '../../screens/EventsScreen';
import type { DraftCardUser } from './PersonalDraftNoteCard';
import { HolidayMoodToggle } from './HolidayMoodOverlay';

/**
 * Полноэкранная «Тёплая газета · ГУЛЯЙ! для тебя» (без верхнего меню и нижнего таббара).
 * Включается первым экраном в разделе Сходок, даёт персональный выпуск с каруселью главных находок,
 * быстрыми фильтрами «Бесплатно» и «@ Threads», двухколоночной сеткой и живой настройкой вкуса.
 */

// Колонка «От редактора 🤗 Миши Спасателя» (пока выключена до запуска видеообзоров)
export const EDITOR_COLUMN_ON = false;

type RubricId = 'all' | 'games' | 'talk' | 'culture' | 'active';

const RUBRICS: Array<{ id: RubricId; label: string; categories: string[] }> = [
  { id: 'all', label: 'Весь выпуск', categories: [] },
  { id: 'games', label: '🎲 Игры', categories: ['boardgames'] },
  { id: 'talk', label: '☕ Разговоры', categories: ['cafe', 'restaurant', 'bar', 'cafe_bar', 'support'] },
  { id: 'culture', label: '🎨 Руками и кино', categories: ['learn', 'relax', 'cinema', 'exhibition', 'museum', 'expo_cinema', 'other'] },
  { id: 'active', label: '🚶 Прогулки и спорт', categories: ['walk', 'sport', 'trip_outdoors'] }
];

const TASTE_BUDGETS: Array<{ value: string; short: string; label: string }> = [
  { value: 'Предпочитаю бесплатные встречи', short: 'Бесплатно', label: 'Бесплатно' },
  { value: 'До 15 BYN', short: 'До 15 BYN', label: 'До 15 BYN' },
  { value: 'Больше 15, но не больше 35 BYN', short: 'До 35 BYN', label: 'До 35 BYN' },
  { value: 'Зависит от события, обсужу заранее', short: 'Любой бюджет', label: 'Любой' }
];

const QUICK_WISH_CHIPS: Array<{ kind: string; emoji: string; label: string }> = [
  { kind: 'coffee', emoji: '☕', label: 'Кофе' },
  { kind: 'walk', emoji: '🚶', label: 'Прогулка' },
  { kind: 'cinema', emoji: '🎬', label: 'Кино' },
  { kind: 'boardgames', emoji: '🎲', label: 'Настолки' },
  { kind: 'expo', emoji: '🖼', label: 'Выставка' },
  { kind: 'sport', emoji: '🏓', label: 'Спорт' },
  { kind: 'skiing', emoji: '⛷', label: 'Горнолыжка' }
];

const QUICK_TOPICS: Array<{ value: string; short: string; emoji: string }> = [
  { value: 'Настольные игры', short: 'Игры', emoji: '🎲' },
  { value: 'Кофе и разговоры', short: 'Кофе', emoji: '☕' },
  { value: 'Творческие занятия и мастер-классы', short: 'Мастер-классы', emoji: '🎨' },
  { value: 'Прогулки по городу', short: 'Прогулки', emoji: '🚶' },
  { value: 'Кино', short: 'Кино', emoji: '🎬' },
  { value: 'Выставки и музеи', short: 'Выставки', emoji: '🖼' },
  { value: 'Спорт и тренировки', short: 'Спорт', emoji: '🏓' },
  { value: 'Кафе и рестораны', short: 'Ужины', emoji: '🍽' },
  { value: 'Походы и прогулки на природе', short: 'Природа', emoji: '🌲' },
  { value: 'Новые и необычные занятия', short: 'Необычное', emoji: '✨' }
];

function formatIssueDate(): string {
  try {
    const now = new Date();
    const weekday = now.toLocaleDateString('ru-RU', { weekday: 'short', timeZone: 'Europe/Minsk' });
    const dayMonth = now.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'Europe/Minsk' }).replace('.', '');
    return `${weekday}, ${dayMonth}`;
  } catch {
    return 'свежий выпуск';
  }
}

function heroGradientForCategory(category: string): string {
  if (category === 'boardgames') return 'linear-gradient(135deg, #3A261E 0%, #6E3B28 100%)';
  if (category === 'walk' || category === 'trip_outdoors' || category === 'sport') {
    return 'linear-gradient(135deg, #283A30 0%, #5B7B68 100%)';
  }
  if (category === 'cafe' || category === 'cafe_bar' || category === 'restaurant' || category === 'bar') {
    return 'linear-gradient(135deg, #3D3122 0%, #8E5B0E 100%)';
  }
  return 'linear-gradient(135deg, #342A3E 0%, #5E4973 100%)';
}

function formatPriceBadge(ev: AppEvent): { isFree: boolean; text: string } {
  if (!ev.isPaid && ev.external?.priceNote && !ev.external.claimed) {
    return { isFree: false, text: 'Условия в посте' };
  }
  if (!ev.isPaid) {
    return { isFree: true, text: ev.donation ? 'За донат' : 'Бесплатно' };
  }
  const short = priceShort(ev);
  return { isFree: false, text: short ? short.charAt(0).toUpperCase() + short.slice(1) : 'Платно' };
}

function formatCleanReason(reason: string, fallbackEmoji: string): string {
  const clean = (reason || '').replace(/—/g, '-').trim();
  if (!clean) return `${fallbackEmoji} Интересный повод выбраться`;
  return /^[\p{L}\p{N}]/u.test(clean) ? `${fallbackEmoji} ${clean}` : clean;
}

const HOUR_MS = 60 * 60 * 1000;
const AVATAR_TINTS = [
  'bg-zine-terracotta/20 text-zine-terracotta',
  'bg-zine-sage/25 text-zine-sage',
  'bg-zine-mustard/25 text-zine-mustardInk',
  'bg-zine-sky/20 text-zine-sky',
  'bg-zine-plum/20 text-zine-plum'
];

function eventCreatedMs(ev: AppEvent): number | null {
  if (ev.createdAt) {
    const ms = new Date(ev.createdAt).getTime();
    if (Number.isFinite(ms)) return ms;
  }
  const id = String(ev.id || '');
  if (/^[0-9a-f]{24}$/i.test(id)) {
    return parseInt(id.slice(0, 8), 16) * 1000;
  }
  return null;
}

function freshnessBadge(ev: AppEvent): string | null {
  const createdMs = eventCreatedMs(ev);
  if (!createdMs) return null;
  const ageMs = Date.now() - createdMs;
  if (ageMs < 0) return '✨ Новая';
  if (ageMs < 3 * HOUR_MS) return '✨ Только что';
  if (ageMs < 24 * HOUR_MS) return '✨ Новая';
  return null;
}

function goingPeopleOf(ev: AppEvent): Array<{ telegramId: number; name: string; avatarUrl?: string }> {
  if (ev.participants && ev.participants.length > 0) return ev.participants;
  if (!ev.external && ev.creator) return [ev.creator];
  return [];
}

const GoingAvatars: React.FC<{
  ev: AppEvent;
  max?: number;
  compact?: boolean;
}> = ({ ev, max = 3, compact = false }) => {
  const people = goingPeopleOf(ev);
  const total = Math.max(ev.participantsCount || 0, people.length);
  if (people.length === 0) {
    return compact ? <span className="truncate text-[11px] text-zine-inkMuted">Пока никого</span> : null;
  }

  const shown = people.slice(0, max);
  const extra = Math.max(0, total - shown.length);
  const sizeCls = compact ? 'w-5 h-5 text-[10px]' : 'w-6 h-6 text-[11px]';
  const overlapCls = compact ? '-space-x-2' : '-space-x-1.5';

  return (
    <div
      className={`flex items-center ${compact ? 'gap-1' : 'gap-1.5'} min-w-0`}
      aria-label={total === 1 ? 'Идёт 1 человек' : `Идут ${total}`}
    >
      <div className={`flex items-center ${overlapCls} shrink-0`}>
        {shown.map((p, i) => {
          const src = isOwnPhoto(p.avatarUrl) ? thumb(p.avatarUrl) : '';
          const tint = AVATAR_TINTS[Math.abs(p.telegramId || i) % AVATAR_TINTS.length];
          const letter = (p.name?.trim()[0] || '?').toUpperCase();
          return src ? (
            <img
              key={`${p.telegramId}-${i}`}
              src={src}
              alt={p.name || ''}
              loading="lazy"
              draggable={false}
              className={`${sizeCls} rounded-full object-cover ring-2 ring-zine-cardElevated bg-zine-card shrink-0`}
            />
          ) : (
            <span
              key={`${p.telegramId}-${i}`}
              aria-hidden
              className={`${sizeCls} rounded-full ring-2 ring-zine-cardElevated font-bold flex items-center justify-center shrink-0 ${tint}`}
            >
              {letter}
            </span>
          );
        })}
      </div>
      {compact ? (
        <span className="shrink-0 whitespace-nowrap text-[11px] font-bold text-zine-inkMuted tabular-nums">
          {extra > 0 ? `+${extra}` : total}
        </span>
      ) : (
        <span className="text-[11px] font-semibold text-zine-inkMuted truncate">
          {total === 1 ? 'Идёт 1' : `Идут ${total}`}
        </span>
      )}
    </div>
  );
};

export const WarmNewspaperScreen: React.FC<{
  forYouItems: ForYouItem[];
  allEvents: AppEvent[];
  currentUser?: DraftCardUser;
  currentUserId?: number;
  totalWishes?: number | null;
  loading: boolean;
  error?: boolean;
  questionnaire?: Questionnaire;
  onRetry: () => void;
  onSaveTaste: (payload: { activities?: string[]; budget?: string[] }) => Promise<void>;
  onOpenEvent: (ev: AppEvent) => void;
  onOpenWish?: (kind?: string) => void;
  onCreateFromDraft?: (req: MeetupCreateRequest) => void;
  onEventHidden?: (id: string) => void;
  onEventRestored?: (id: string) => void;
  myEventsCount?: number;
  meetupUnreadCount?: number;
  onOpenMyEvents?: () => void;
  onBrowseAll: () => void;
}> = ({
  forYouItems,
  allEvents,
  currentUser: _currentUser,
  currentUserId,
  totalWishes,
  loading,
  error,
  questionnaire,
  onRetry,
  onSaveTaste,
  onOpenEvent,
  onOpenWish,
  onCreateFromDraft,
  onEventHidden,
  onEventRestored,
  myEventsCount = 0,
  meetupUnreadCount = 0,
  onOpenMyEvents,
  onBrowseAll
}) => {
  const [onlyFree, setOnlyFree] = useState(false);
  const [onlyThreads, setOnlyThreads] = useState(false);
  const [rubric, setRubric] = useState<RubricId>('all');
  const [heroIdx, setHeroIdx] = useState(0);
  const [isTasteOpen, setIsTasteOpen] = useState(false);
  const [savingTaste, setSavingTaste] = useState(false);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});

  const heroTrackRef = useRef<HTMLDivElement>(null);
  const markedSeenRef = useRef(false);

  // Локальное состояние черновика вкуса (синхронизируется с questionnaire пользователя)
  const [draftActivities, setDraftActivities] = useState<string[]>(() => questionnaire?.activities || []);
  const [draftBudget, setDraftBudget] = useState<string>(() => questionnaire?.budget?.[0] || '');

  useEffect(() => {
    setDraftActivities(questionnaire?.activities || []);
    setDraftBudget(questionnaire?.budget?.[0] || '');
  }, [questionnaire]);

  // Нативная кнопка «Назад» в Telegram выходит из полноэкранной газеты в обычную ленту сходок с меню
  useBackButton(onBrowseAll);

  // Предстоящие живые сходки для счётчика «Все N сходок» и мягкого дополнения выпуска
  const upcomingEvents = useMemo(() => {
    const cut = Date.now() - 30 * 60 * 1000;
    return allEvents.filter((e) => new Date(e.dateTime).getTime() > cut);
  }, [allEvents]);

  // Собираем полный газетный выпуск: сначала персональные находки SmartGather, затем ВСЕ остальные живые сходки города
  // (чтобы фильтр «💚 Бесплатно» и «@ Threads» всегда находил все подходящие встречи города без обрезки)
  const { inCity } = getSavedUserCity();
  const newspaperItems = useMemo<ForYouItem[]>(() => {
    const map = new Map<string, ForYouItem>();
    for (const item of forYouItems) {
      if (!item?.event?.id) continue;
      map.set(String(item.event.id), item);
    }

    for (const ev of upcomingEvents) {
      const id = String(ev.id);
      if (map.has(id)) continue;
      if (currentUserId && Number(ev.creator?.telegramId) === Number(currentUserId)) continue;
      const cat = eventCategoryOf(ev);
      const fallbackReason = ev.external
        ? `Находка из Threads ${inCity}`
        : !ev.isPaid
          ? `💚 Бесплатная встреча ${inCity}`
          : ev.welcomesSolo
            ? '🤝 Рады новичкам, встретят на месте'
            : `${cat.emoji} Живая встреча ${inCity}`;
      map.set(id, {
        event: ev,
        reason: ev.smartReason || fallbackReason,
        seen: true
      });
    }

    return Array.from(map.values());
  }, [forYouItems, upcomingEvents, currentUserId, inCity]);

  // Отмечаем подборку просмотренной в приложении (анти-дубль для бота)
  useEffect(() => {
    if (!markedSeenRef.current && forYouItems.length > 0) {
      markedSeenRef.current = true;
      api.markForYouSeen();
    }
  }, [forYouItems.length]);

  const freeTotalCount = useMemo(
    () => newspaperItems.filter((x) => !x.event.isPaid).length,
    [newspaperItems]
  );

  const threadsTotalCount = useMemo(
    () => newspaperItems.filter((x) => Boolean(x.event.external)).length,
    [newspaperItems]
  );

  const filteredItems = useMemo(() => {
    const rubricCfg = RUBRICS.find((r) => r.id === rubric);
    return newspaperItems.filter(({ event }) => {
      if (hiddenIds[String(event.id)]) return false;
      if (onlyFree && event.isPaid) return false;
      if (onlyThreads && !event.external) return false;
      if (rubricCfg && rubricCfg.categories.length > 0 && !rubricCfg.categories.includes(event.category)) {
        return false;
      }
      return true;
    });
  }, [newspaperItems, hiddenIds, onlyFree, onlyThreads, rubric]);

  // Быстрая врезка «Хочу сходить» вместо шаблона создания своей сходки
  const showQuickWish = Boolean(onOpenWish);

  // Верхняя карусель главных тем (до 3-4 карточек), остальные уходят в двухколоночный разворот без дублей
  const hasActiveFilter = onlyFree || onlyThreads || rubric !== 'all';
  const heroCount = useMemo(() => {
    if (hasActiveFilter || filteredItems.length <= 1) return 0;
    if (filteredItems.length <= 3) return 1;
    if (filteredItems.length <= 5) return 2;
    return Math.min(4, filteredItems.length - 2);
  }, [filteredItems.length, hasActiveFilter]);

  const heroItems = useMemo(
    () => (heroCount > 0 ? filteredItems.slice(0, heroCount) : []),
    [filteredItems, heroCount]
  );

  const gridItems = useMemo(
    () => (heroCount > 0 ? filteredItems.slice(heroCount) : filteredItems),
    [filteredItems, heroCount]
  );

  const leftColumn = useMemo(() => gridItems.filter((_, i) => i % 2 === 0), [gridItems]);
  const rightColumn = useMemo(() => gridItems.filter((_, i) => i % 2 === 1), [gridItems]);

  const budgetShortLabel = useMemo(() => {
    const b = questionnaire?.budget?.[0];
    const found = TASTE_BUDGETS.find((x) => x.value === b);
    return found ? found.short : 'Любой бюджет';
  }, [questionnaire]);

  const topicsCount = questionnaire?.activities?.length || 0;

  const handleOpenCard = (item: ForYouItem) => {
    telegramService.haptic('light');
    api.markForYouOpened(String(item.event.id));
    onOpenEvent(item.event);
  };

  const handleToggleLike = (item: ForYouItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const id = String(item.event.id);
    const alreadyLiked = likedIds[id] ?? Boolean(item.event.isLiked);
    if (alreadyLiked) return;

    telegramService.haptic('success');
    setLikedIds((prev) => ({ ...prev, [id]: true }));
    toast.success('Сохранили встречу в ❤️ понравившиеся');

    api
      .sendForYouFeedback(id, 'like')
      .then((res) => {
        offerReminder(item.event);
        const likesCount = res.likesCount ?? (item.event.likesCount || 0) + 1;
        window.dispatchEvent(
          new CustomEvent(EVENT_UPDATED, {
            detail: { id, isLiked: true, likesCount }
          })
        );
      })
      .catch(() => {
        setLikedIds((prev) => ({ ...prev, [id]: false }));
        toast.error('Не получилось сохранить лайк, попробуй ещё раз');
      });
  };

  const handleHideCard = (item: ForYouItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const id = String(item.event.id);
    telegramService.haptic('light');
    markNotInterestedEvent(id);
    setHiddenIds((prev) => ({ ...prev, [id]: true }));
    onEventHidden?.(id);
    api.sendForYouFeedback(id, 'hide').catch(() => {});

    toast('Убрали из ленты · учтём в подборке', {
      duration: 3500,
      action: {
        label: 'Отменить',
        onClick: () => {
          telegramService.haptic('selection');
          forgetNotInterestedEvent(id);
          setHiddenIds((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
          onEventRestored?.(id);
          api.sendForYouFeedback(id, 'undo_hide').catch(() => {});
        }
      }
    });
  };

  const handleQuickToggleTopic = async (topicValue: string) => {
    telegramService.haptic('selection');
    const current = questionnaire?.activities || [];
    const exists = current.includes(topicValue);
    const nextActivities = exists ? current.filter((x) => x !== topicValue) : [...current, topicValue];
    setDraftActivities(nextActivities);
    try {
      await onSaveTaste({ activities: nextActivities });
      toast.success(exists ? 'Убрали рубрику из вкуса' : 'Добавили в твой выпуск!');
    } catch {
      toast.error('Не получилось сохранить настройку');
    }
  };

  const handleSaveSheetTaste = async () => {
    if (savingTaste) return;
    setSavingTaste(true);
    telegramService.haptic('medium');
    try {
      await onSaveTaste({
        activities: draftActivities,
        budget: draftBudget ? [draftBudget] : []
      });
      if (draftBudget === 'Предпочитаю бесплатные встречи') {
        setOnlyFree(true);
      }
      telegramService.haptic('success');
      toast.success('Выпуск обновлён под твой вкус!');
      setIsTasteOpen(false);
    } catch {
      telegramService.haptic('error');
      toast.error('Не получилось сохранить вкус, попробуй ещё раз');
    } finally {
      setSavingTaste(false);
    }
  };

  const scrollHeroTo = (nextIdx: number) => {
    if (!heroItems.length) return;
    const bounded = (nextIdx + heroItems.length) % heroItems.length;
    setHeroIdx(bounded);
    const el = heroTrackRef.current;
    if (el) {
      const cardWidth = 300;
      el.scrollTo({ left: bounded * cardWidth, behavior: 'smooth' });
    }
  };

  const renderThreadsPill = (darkBg = false) => (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
        darkBg ? 'bg-zine-mustard text-[#2B2623]' : 'bg-zine-mustard/20 text-zine-mustardInk'
      }`}
    >
      <span
        aria-hidden
        className="w-3.5 h-3.5 rounded-full bg-zine-ink text-zine-paper text-[9px] font-extrabold flex items-center justify-center leading-none"
      >
        @
      </span>
      <span>Threads</span>
    </span>
  );

  const renderMasonryCard = (item: ForYouItem, idx: number) => {
    const ev = item.event;
    const id = String(ev.id);
    const cat = eventCategoryOf(ev);
    const price = formatPriceBadge(ev);
    const isLiked = likedIds[id] ?? Boolean(ev.isLiked);
    const hasPhoto = Boolean(ev.photos?.length);
    const tall = idx % 3 === 0;
    const fresh = freshnessBadge(ev);

    return (
      <article
        key={id}
        role="button"
        tabIndex={0}
        onClick={() => handleOpenCard(item)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpenCard(item);
          }
        }}
        className="rounded-zine border border-zine-border bg-zine-cardElevated overflow-hidden flex flex-col text-left active:scale-[0.98] transition-transform cursor-pointer"
      >
        {hasPhoto ? (
          <div className={`relative w-full ${tall ? 'h-[118px]' : 'h-[92px]'} bg-zine-card overflow-hidden`}>
            <img
              src={photoSrc(ev.photos![0])}
              alt=""
              loading="lazy"
              draggable={false}
              className="w-full h-full object-cover pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20" />
            <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
              {ev.external ? (
                renderThreadsPill(true)
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-black/55 text-white text-[10px] font-bold truncate">
                  {cat.emoji} {cat.label}
                </span>
              )}
              {fresh && (
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-zine-terracotta text-white text-[10px] font-extrabold shadow-sm">
                  {fresh}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className={`p-2.5 ${tall ? 'min-h-[78px]' : 'min-h-[62px]'} bg-zine-card flex items-start justify-between gap-1.5`}>
            <div className="min-w-0 flex flex-wrap items-center gap-1">
              {fresh && (
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-zine-terracotta text-white text-[10px] font-extrabold">
                  {fresh}
                </span>
              )}
              {ev.external ? (
                renderThreadsPill(false)
              ) : (
                <span className="inline-block max-w-full px-2 py-0.5 rounded-full bg-zine-sage/15 text-zine-sage text-[10px] font-bold truncate">
                  {formatCleanReason(item.reason, cat.emoji)}
                </span>
              )}
            </div>
            <span className="text-[22px] leading-none shrink-0" aria-hidden>
              {cat.emoji}
            </span>
          </div>
        )}

        <div className="p-3 flex flex-col gap-1.5">
          <h3 className="font-serif font-bold text-[14px] leading-snug text-zine-ink line-clamp-3">{ev.title}</h3>

          {tall && ev.description && (
            <p className="text-[12px] leading-snug text-zine-inkMuted line-clamp-2">
              {ev.description.replace(/—/g, '-')}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-semibold text-zine-inkMuted">{formatEventDate(ev.dateTime)}</span>
            {price.isFree ? (
              <span className="px-2 py-0.5 rounded-md bg-zine-sage/20 text-zine-sage text-[10px] font-extrabold">
                {price.text}
              </span>
            ) : (
              <span className="text-[11px] font-bold text-zine-terracotta">· {price.text}</span>
            )}
          </div>

          <div className="pt-1 flex items-center justify-between gap-1.5 text-[11px] text-zine-inkMuted">
            <GoingAvatars ev={ev} max={3} compact />
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label="Скрыть встречу и учесть в подборе"
                onClick={(e) => handleHideCard(item, e)}
                className="w-8 h-8 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
              >
                <EyeOff size={14} />
              </button>
              <button
                type="button"
                aria-label={isLiked ? 'Сохранено в понравившиеся' : 'Сохранить в понравившиеся'}
                onClick={(e) => handleToggleLike(item, e)}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                  isLiked ? 'bg-zine-terracotta/15 text-zine-terracotta' : 'bg-zine-card text-zine-inkMuted'
                }`}
              >
                <Heart size={15} className={isLiked ? 'fill-current' : ''} />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div
      className="h-full w-full bg-zine-paper text-zine-ink flex flex-col relative overflow-hidden"
      style={{
        paddingTop: 'max(10px, var(--tg-safe-area-inset-top, env(safe-area-inset-top)))'
      }}
    >
      {/* Прокручиваемая полоса газеты от края до края */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar pb-24">
        {/* Компактная газетная шапка (Шапка А) */}
        <header className="px-4 pt-1 pb-1.5">
          <div className="flex items-center justify-between gap-2 pb-1.5">
            <div className="flex items-baseline gap-1 min-w-0">
              <h1 className="font-serif text-[22px] font-bold tracking-tight leading-none text-zine-ink shrink-0">ГУЛЯЙ!</h1>
              <span className="font-hand text-[20px] leading-none text-zine-terracotta truncate">для тебя</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenMyEvents && (
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    onOpenMyEvents();
                  }}
                  aria-label={
                    meetupUnreadCount > 0
                      ? `Мои сходки (${myEventsCount}), новых сообщений в чатах: ${meetupUnreadCount}`
                      : myEventsCount > 0
                        ? `Мои сходки: ${myEventsCount}`
                        : 'Мои сходки'
                  }
                  className={`relative shrink-0 min-h-[38px] ${
                    myEventsCount > 0 ? 'px-2.5' : 'w-[38px]'
                  } rounded-full bg-zine-card border border-zine-border text-[12px] font-bold flex items-center justify-center gap-1 active:scale-[0.96] transition-transform cursor-pointer ${
                    myEventsCount > 0 ? 'text-zine-mustardInk' : 'text-zine-inkMuted'
                  }`}
                >
                  <Star size={15} className={myEventsCount > 0 ? 'fill-zine-mustard/40 text-zine-mustardInk shrink-0' : 'shrink-0'} />
                  {myEventsCount > 0 && <span className="tabular-nums">{myEventsCount}</span>}
                  {meetupUnreadCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-zine-terracotta ring-2 ring-zine-paper"
                    />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('selection');
                  onBrowseAll();
                }}
                className="shrink-0 min-h-[38px] px-2.5 rounded-full bg-zine-card border border-zine-border text-[12px] font-bold text-zine-ink flex items-center gap-1 active:scale-[0.98] transition-transform cursor-pointer"
              >
                <span>Карточками{upcomingEvents.length > 0 ? ` · ${upcomingEvents.length}` : ''}</span>
                <span aria-hidden>→</span>
              </button>
            </div>
          </div>

          <div className="border-y border-zine-border py-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-zine-inkMuted">
            <span className="uppercase tracking-wider truncate">Тёплая газета · {formatIssueDate()}</span>
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                setIsTasteOpen(true);
              }}
              className="shrink-0 min-h-[28px] px-1.5 -my-1 rounded-lg text-zine-mustardInk flex items-center gap-1 active:opacity-75 cursor-pointer"
            >
              <SlidersHorizontal size={12} />
              <span>
                {budgetShortLabel}
                {topicsCount > 0 ? ` · ${topicsCount} темы` : ' · вкус'}
              </span>
              <span aria-hidden>▾</span>
            </button>
          </div>
        </header>

        {/* Состояние 1: Loading (скелетоны в цветах Тёплого зина) */}
        {loading && newspaperItems.length === 0 ? (
          <div className="px-4 pt-3 space-y-4" role="status" aria-label="Собираем свежий выпуск для тебя">
            <div className="h-[228px] rounded-zine bg-zine-card animate-pulse" />
            <div className="flex gap-2">
              <div className="h-8 w-28 rounded-full bg-zine-card animate-pulse" />
              <div className="h-8 w-28 rounded-full bg-zine-card animate-pulse" />
              <div className="h-8 w-24 rounded-full bg-zine-card animate-pulse" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="h-[190px] rounded-zine bg-zine-card animate-pulse" />
              <div className="h-[160px] rounded-zine bg-zine-card animate-pulse" />
              <div className="h-[160px] rounded-zine bg-zine-card animate-pulse" />
              <div className="h-[190px] rounded-zine bg-zine-card animate-pulse" />
            </div>
          </div>
        ) : error && newspaperItems.length === 0 ? (
          /* Состояние 3: Error */
          <div className="px-6 py-16 text-center space-y-3">
            <p className="font-serif text-title font-bold text-zine-ink">Не получилось загрузить свежий выпуск</p>
            <p className="text-sm2 text-zine-inkMuted">Проверь интернет и попробуй обновить страницу газеты.</p>
            <div className="pt-2 flex flex-col gap-2 max-w-[260px] mx-auto">
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  onRetry();
                }}
                className="min-h-[46px] px-5 rounded-full bg-zine-terracotta text-white text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer"
              >
                Попробовать ещё раз
              </button>
              <button
                type="button"
                onClick={onBrowseAll}
                className="min-h-[44px] px-5 rounded-full bg-zine-card border border-zine-border text-sm2 font-semibold text-zine-ink cursor-pointer"
              >
                Перейти ко всем сходкам
              </button>
            </div>
          </div>
        ) : newspaperItems.length === 0 ? (
          /* Состояние 2: Empty */
          <div className="px-6 py-16 text-center space-y-3">
            <div className="text-[44px] leading-none" aria-hidden>
              🗞
            </div>
            <p className="font-serif text-title font-bold text-zine-ink">Свежие сходки скоро появятся</p>
            <p className="text-sm2 text-zine-inkMuted">
              Настрой любимые рубрики, чтобы мы первыми положили подходящие встречи в твой выпуск, или собери свою компанию.
            </p>
            <div className="pt-2 flex flex-col gap-2 max-w-[260px] mx-auto">
              <button
                type="button"
                onClick={() => setIsTasteOpen(true)}
                className="min-h-[46px] px-5 rounded-full bg-zine-terracotta text-white text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer"
              >
                Настроить мой вкус
              </button>
              <button
                type="button"
                onClick={onBrowseAll}
                className="min-h-[44px] px-5 rounded-full bg-zine-card border border-zine-border text-sm2 font-semibold text-zine-ink cursor-pointer"
              >
                Открыть ленту сходок
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Главная горизонтальная карусель (peek carousel влево/вправо) */}
            {heroItems.length > 0 && (
              <section className="mt-2 space-y-2" aria-label="Главные находки выпуска">
                {heroItems.length > 1 && (
                  <div className="px-4 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 flex-1 max-w-[180px]">
                      {heroItems.map((h, i) => (
                        <span
                          key={h.event.id}
                          className={`h-1 flex-1 rounded-full transition-colors ${
                            i === heroIdx ? 'bg-zine-terracotta' : 'bg-zine-border'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] font-semibold text-zine-inkMuted mr-1">Главное</span>
                      <button
                        type="button"
                        aria-label="Предыдущая главная встреча"
                        onClick={() => scrollHeroTo(heroIdx - 1)}
                        className="w-7 h-7 rounded-full bg-zine-card border border-zine-border flex items-center justify-center text-zine-ink active:scale-95 cursor-pointer"
                      >
                        <ChevronLeft size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label="Следующая главная встреча"
                        onClick={() => scrollHeroTo(heroIdx + 1)}
                        className="w-7 h-7 rounded-full bg-zine-card border border-zine-border flex items-center justify-center text-zine-ink active:scale-95 cursor-pointer"
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                )}

                <div
                  ref={heroTrackRef}
                  onScroll={(e) => {
                    const idx = Math.round(e.currentTarget.scrollLeft / 296);
                    if (idx !== heroIdx && idx >= 0 && idx < heroItems.length) {
                      setHeroIdx(idx);
                    }
                  }}
                  className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory px-4 no-scrollbar"
                >
                  {EDITOR_COLUMN_ON && (
                    <article className="snap-center shrink-0 w-[292px] rounded-zine border-2 border-zine-terracotta bg-zine-cardElevated p-4">
                      <p className="font-hand text-lead text-zine-terracotta">От редактора 🤗 Миши Спасателя</p>
                    </article>
                  )}

                  {heroItems.map((item) => {
                    const ev = item.event;
                    const cat = eventCategoryOf(ev);
                    const price = formatPriceBadge(ev);
                    const hasPhoto = Boolean(ev.photos?.length);
                    const fresh = freshnessBadge(ev);

                    return (
                      <article
                        key={ev.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleOpenCard(item)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleOpenCard(item);
                          }
                        }}
                        className={`${
                          heroItems.length === 1 ? 'w-full' : 'w-[292px] sm:w-[312px]'
                        } snap-center shrink-0 rounded-zine overflow-hidden border border-zine-border bg-zine-cardElevated flex flex-col justify-between text-left active:scale-[0.99] transition-transform cursor-pointer`}
                      >
                        <div
                          className="relative h-[132px] p-3.5 text-[#FAF7F2] flex flex-col justify-between overflow-hidden"
                          style={hasPhoto ? undefined : { background: heroGradientForCategory(ev.category) }}
                        >
                          {hasPhoto && (
                            <>
                              <img
                                src={photoSrc(ev.photos![0])}
                                alt=""
                                loading="lazy"
                                draggable={false}
                                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/35" />
                            </>
                          )}

                          <div className="relative flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-[11px] font-bold truncate">
                                {formatCleanReason(item.reason, cat.emoji)}
                              </span>
                              {ev.external && renderThreadsPill(true)}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {fresh && (
                                <span className="px-2 py-0.5 rounded-full bg-zine-terracotta text-white text-[10px] font-extrabold shadow-sm">
                                  {fresh}
                                </span>
                              )}
                              {!hasPhoto && (
                                <span className="text-[22px] leading-none shrink-0" aria-hidden>
                                  {cat.emoji}
                                </span>
                              )}
                            </div>
                          </div>

                          <p className="relative text-[12px] text-white/90 line-clamp-2 leading-snug">
                            📍 {formatEventLocation(ev)}
                          </p>
                        </div>

                        <div className="p-3.5 space-y-1.5">
                          <h2 className="font-serif font-bold text-[16px] leading-snug text-zine-ink line-clamp-2">
                            {ev.title}
                          </h2>
                          {ev.description && (
                            <p className="text-[12px] text-zine-inkMuted line-clamp-2 leading-snug">
                              {ev.description.replace(/—/g, '-')}
                            </p>
                          )}
                          {goingPeopleOf(ev).length > 0 && (
                            <div className="pt-0.5">
                              <GoingAvatars ev={ev} max={4} />
                            </div>
                          )}
                          <div className="pt-1 flex items-center justify-between gap-2">
                            <span
                              className={`text-[12px] font-bold truncate ${
                                price.isFree ? 'text-zine-sage' : 'text-zine-terracotta'
                              }`}
                            >
                              {formatEventDate(ev.dateTime)} · {price.text}
                            </span>
                            <span className="shrink-0 px-3 py-1 rounded-full bg-zine-terracotta text-white text-[11px] font-bold">
                              Открыть
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Липкая полоса: раздел «Хочу» + фильтр «Бесплатно» + фирменный «@ Threads» + рубрики */}
            <div className="sticky top-0 z-20 mt-3 py-2 bg-zine-paper/95 backdrop-blur-sm border-y border-zine-border relative">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-3 pr-8">
                {onOpenWish && (
                  <button
                    type="button"
                    aria-label={
                      typeof totalWishes === 'number'
                        ? `Хочу: всего активных желаний ${totalWishes}. Открыть раздел желаний`
                        : 'Хочу: открыть раздел желаний'
                    }
                    onClick={() => {
                      telegramService.haptic('selection');
                      onOpenWish();
                    }}
                    className="shrink-0 min-h-[36px] pl-2.5 pr-2 rounded-full text-[12px] font-extrabold border bg-zine-terracotta/15 text-zine-terracotta border-zine-terracotta/45 flex items-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <span>🙋 Хочу</span>
                    {typeof totalWishes === 'number' && totalWishes > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-zine-terracotta text-white text-[11px] font-bold tabular-nums flex items-center justify-center">
                        {totalWishes.toLocaleString('ru-RU')}
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  aria-pressed={onlyFree}
                  onClick={() => {
                    telegramService.haptic('selection');
                    setOnlyFree((v) => !v);
                  }}
                  className={`shrink-0 min-h-[36px] px-3 rounded-full text-[12px] font-extrabold border flex items-center gap-1 transition-colors cursor-pointer ${
                    onlyFree
                      ? 'bg-zine-sage text-white border-zine-sage'
                      : 'bg-zine-sage/15 text-zine-sage border-zine-sage/45'
                  }`}
                >
                  <span>💚 Бесплатно{freeTotalCount > 0 ? ` · ${freeTotalCount}` : ''}</span>
                </button>

                {threadsTotalCount > 0 && (
                  <button
                    type="button"
                    aria-pressed={onlyThreads}
                    onClick={() => {
                      telegramService.haptic('selection');
                      setOnlyThreads((v) => !v);
                    }}
                    className={`shrink-0 min-h-[36px] px-3 rounded-full text-[12px] font-extrabold border flex items-center gap-1.5 transition-colors cursor-pointer ${
                      onlyThreads
                        ? 'bg-zine-mustard text-[#2B2623] border-zine-mustard'
                        : 'bg-zine-mustard/15 text-zine-mustardInk border-zine-mustard/50'
                    }`}
                  >
                    <span
                      aria-hidden
                      className="w-4 h-4 rounded-full bg-zine-ink text-zine-paper text-[10px] font-extrabold leading-none flex items-center justify-center"
                    >
                      @
                    </span>
                    <span>Threads · {threadsTotalCount}</span>
                  </button>
                )}

                <span aria-hidden className="h-4 w-px shrink-0 bg-zine-border mx-0.5" />

                {RUBRICS.map((r) => {
                  const active = rubric === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        telegramService.haptic('selection');
                        setRubric(r.id);
                      }}
                      className={`shrink-0 min-h-[36px] px-3 rounded-full text-[12px] font-bold transition-colors cursor-pointer ${
                        active ? 'bg-zine-ink text-zine-paper' : 'text-zine-inkMuted'
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-zine-paper to-transparent"
              />
            </div>

            {/* Двухколоночный разворот газеты */}
            {filteredItems.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-3">
                <p className="font-serif text-lead font-bold text-zine-ink">В таком сочетании фильтров пока пусто</p>
                <p className="text-sm2 text-zine-inkMuted">Сбрось фильтры выпуска или загляни во все сходки {inCity}.</p>
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    setOnlyFree(false);
                    setOnlyThreads(false);
                    setRubric('all');
                  }}
                  className="min-h-[44px] px-5 rounded-full bg-zine-terracotta text-white text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer"
                >
                  Сбросить фильтры
                </button>
              </div>
            ) : (
              <section className="px-3 pt-3 space-y-3" aria-label="Колонки сходок">
                {/* Верхняя пара карточек перед быстрой врезкой «Хочу сходить» */}
                {showQuickWish && gridItems.length >= 2 ? (
                  <>
                    <div className="grid grid-cols-2 gap-2.5 items-start">
                      {renderMasonryCard(gridItems[0], 0)}
                      {renderMasonryCard(gridItems[1], 1)}
                    </div>

                    <div className="p-4 rounded-zine border border-zine-terracotta/30 bg-zine-cardElevated shadow-zine-sm space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-hand text-[19px] leading-none text-zine-terracotta">🙋 Хочу сходить</p>
                          <p className="mt-1 font-serif text-[15px] font-bold leading-snug text-zine-ink">
                            Отметь, куда хочется - позовём, когда соберутся люди
                          </p>
                        </div>
                        {typeof totalWishes === 'number' && totalWishes > 0 && (
                          <span className="shrink-0 px-2 py-0.5 rounded-full bg-zine-terracotta/12 text-[11px] font-extrabold text-zine-terracotta tabular-nums">
                            {totalWishes.toLocaleString('ru-RU')} хотят
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_WISH_CHIPS.map((chip) => (
                          <button
                            key={chip.kind}
                            type="button"
                            onClick={() => {
                              telegramService.haptic('selection');
                              onOpenWish?.(chip.kind);
                            }}
                            className="min-h-[40px] px-3 rounded-full bg-zine-card border border-zine-border text-[13px] font-bold text-zine-ink inline-flex items-center gap-1.5 active:scale-[0.97] transition-transform cursor-pointer"
                          >
                            <span aria-hidden>{chip.emoji}</span>
                            <span>{chip.label}</span>
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            telegramService.haptic('light');
                            onOpenWish?.();
                          }}
                          className="min-h-[40px] px-3 rounded-full bg-zine-terracotta/10 border border-zine-terracotta/30 text-[13px] font-bold text-zine-terracotta inline-flex items-center gap-1 active:scale-[0.97] transition-transform cursor-pointer"
                        >
                          <span>Ещё варианты</span>
                          <span aria-hidden>→</span>
                        </button>
                      </div>
                    </div>

                    {gridItems.length > 2 && (
                      <div className="grid grid-cols-2 gap-2.5 items-start">
                        <div className="space-y-2.5">
                          {gridItems
                            .slice(2)
                            .filter((_, i) => i % 2 === 0)
                            .map((item, idx) => renderMasonryCard(item, (idx + 1) * 2))}
                        </div>
                        <div className="space-y-2.5">
                          <div className="p-3 rounded-zine border border-zine-mustard/60 bg-zine-mustard/15 space-y-2">
                            <div className="flex items-center justify-between gap-1">
                              <p className="font-hand text-[18px] leading-none text-zine-terracotta">Подкрути газету</p>
                              <button
                                type="button"
                                onClick={() => {
                                  telegramService.haptic('light');
                                  setIsTasteOpen(true);
                                }}
                                className="text-[11px] font-bold text-zine-mustardInk underline cursor-pointer"
                              >
                                Ещё
                              </button>
                            </div>
                            <p className="font-serif text-[13px] font-bold leading-snug text-zine-ink">
                              На что тебя звать чаще?
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {QUICK_TOPICS.slice(0, 5).map((t) => {
                                const active = (questionnaire?.activities || draftActivities).includes(t.value);
                                return (
                                  <button
                                    key={t.value}
                                    type="button"
                                    onClick={() => handleQuickToggleTopic(t.value)}
                                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                      active
                                        ? 'bg-zine-ink text-zine-paper border-zine-ink'
                                        : 'bg-zine-cardElevated text-zine-ink border-zine-border'
                                    }`}
                                  >
                                    {active ? '✓ ' : '+ '}
                                    {t.short}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {gridItems
                            .slice(2)
                            .filter((_, i) => i % 2 === 1)
                            .map((item, idx) => renderMasonryCard(item, (idx + 1) * 2 + 1))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 items-start">
                    <div className="space-y-2.5">
                      {leftColumn.map((item, idx) => renderMasonryCard(item, idx * 2))}
                    </div>

                    <div className="space-y-2.5">
                      {rightColumn.slice(0, 1).map((item) => renderMasonryCard(item, 1))}

                      {/* Газетная врезка быстрой калибровки вкуса */}
                      <div className="p-3 rounded-zine border border-zine-mustard/60 bg-zine-mustard/15 space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-hand text-[18px] leading-none text-zine-terracotta">Подкрути газету</p>
                          <button
                            type="button"
                            onClick={() => {
                              telegramService.haptic('light');
                              setIsTasteOpen(true);
                            }}
                            className="text-[11px] font-bold text-zine-mustardInk underline cursor-pointer"
                          >
                            Ещё
                          </button>
                        </div>
                        <p className="font-serif text-[13px] font-bold leading-snug text-zine-ink">
                          На что тебя звать чаще?
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {QUICK_TOPICS.slice(0, 5).map((t) => {
                            const active = (questionnaire?.activities || draftActivities).includes(t.value);
                            return (
                              <button
                                key={t.value}
                                type="button"
                                onClick={() => handleQuickToggleTopic(t.value)}
                                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-zine-ink text-zine-paper border-zine-ink'
                                    : 'bg-zine-cardElevated text-zine-ink border-zine-border'
                                }`}
                              >
                                {active ? '✓ ' : '+ '}
                                {t.short}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {rightColumn.slice(1).map((item, idx) => renderMasonryCard(item, (idx + 1) * 2 + 1))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Понятный финал выпуска: видно, что есть и привычная лента с меню, «Хочу» и «Собрать» */}
            <div className="px-3 pt-4">
              <div className="p-4 rounded-zine border border-zine-border bg-zine-card text-center space-y-2">
                <p className="font-serif text-[15px] font-bold text-zine-ink">
                  Хочешь листать сходки по одной или собрать свою?
                </p>
                <p className="text-[12px] text-zine-inkMuted">
                  В обычной ленте доступны фильтры по дням, «Хочу сходить» и кнопка «+ Собрать».
                </p>
                <div className="pt-1 flex flex-col gap-2 max-w-[280px] mx-auto">
                  {onOpenWish && (
                    <button
                      type="button"
                      onClick={() => {
                        telegramService.haptic('selection');
                        onOpenWish();
                      }}
                      className="min-h-[44px] px-5 rounded-full bg-zine-cardElevated border border-zine-terracotta/45 text-zine-ink text-sm2 font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
                    >
                      <span>🙋 Хочу сходить</span>
                      {typeof totalWishes === 'number' && totalWishes > 0 && (
                        <span className="min-w-[22px] h-5 px-1.5 rounded-full bg-zine-terracotta text-white text-[11px] font-bold tabular-nums flex items-center justify-center">
                          {totalWishes.toLocaleString('ru-RU')}
                        </span>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      telegramService.haptic('selection');
                      onBrowseAll();
                    }}
                    className="min-h-[44px] px-5 rounded-full bg-zine-terracotta text-white text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    Открыть ленту карточек ({upcomingEvents.length})
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Плавающая нижняя панель: главная кнопка «Собрать сходку» + переход в ленту по одной */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-center gap-2 px-3"
        style={{
          paddingBottom: 'max(12px, var(--tg-safe-area-inset-bottom, env(safe-area-inset-bottom)))'
        }}
      >
        {onCreateFromDraft && (
          <button
            type="button"
            data-analytics="newspaper_create_meetup"
            onClick={() => {
              telegramService.haptic('medium');
              onCreateFromDraft({});
            }}
            className="pointer-events-auto min-h-[44px] px-4 rounded-full bg-zine-terracotta text-white shadow-zine-float text-sm2 font-bold flex items-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
          >
            <Plus size={17} strokeWidth={2.5} aria-hidden />
            <span>Собрать сходку</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('selection');
            onBrowseAll();
          }}
          className={`pointer-events-auto min-h-[44px] rounded-full shadow-zine-float text-sm2 font-bold flex items-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer ${
            onCreateFromDraft
              ? 'px-3.5 bg-zine-cardElevated text-zine-ink border border-zine-border'
              : 'px-5 bg-zine-ink text-zine-paper border border-zine-border'
          }`}
        >
          <span>
            {onCreateFromDraft
              ? `🗓 Лента${upcomingEvents.length > 0 ? ` · ${upcomingEvents.length}` : ''}`
              : `🗓 Лента по одной${upcomingEvents.length > 0 ? ` · ${upcomingEvents.length}` : ''}`}
          </span>
        </button>
      </div>

      {/* Нижняя шторка тонкой настройки вкуса */}
      {isTasteOpen && (
        <BottomSheet title="🎛 Настроить твою газету" onClose={() => setIsTasteOpen(false)}>
          <div className="space-y-4 pb-2">
            <p className="text-sm2 text-zine-inkMuted">
              Сохраним выбор в анкете и сразу пересоберём выпуск под твои интересы и комфортный бюджет.
            </p>

            <div className="space-y-2">
              <p className="text-sm2 font-bold text-zine-ink">Комфортный бюджет встречи</p>
              <div className="grid grid-cols-2 gap-2">
                {TASTE_BUDGETS.map((b) => {
                  const selected = draftBudget === b.value;
                  return (
                    <button
                      key={b.value}
                      type="button"
                      onClick={() => {
                        telegramService.haptic('selection');
                        setDraftBudget(b.value);
                      }}
                      className={`min-h-[44px] px-3 rounded-zine-sm border text-sm2 font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-zine-ink text-zine-paper border-zine-ink'
                          : 'bg-zine-card text-zine-ink border-zine-border'
                      }`}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm2 font-bold text-zine-ink">На что тебя можно позвать?</p>
              <div className="flex flex-wrap gap-2">
                {QUICK_TOPICS.map((t) => {
                  const selected = draftActivities.includes(t.value);
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => {
                        telegramService.haptic('selection');
                        setDraftActivities((prev) =>
                          prev.includes(t.value) ? prev.filter((x) => x !== t.value) : [...prev, t.value]
                        );
                      }}
                      className={`min-h-[42px] px-3.5 rounded-full border text-sm2 font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-zine-terracotta text-white border-zine-terracotta'
                          : 'bg-zine-card text-zine-ink border-zine-border'
                      }`}
                    >
                      {t.emoji} {t.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1 border-t border-zine-border">
              <HolidayMoodToggle />
            </div>

            <button
              type="button"
              disabled={savingTaste}
              onClick={handleSaveSheetTaste}
              className="w-full min-h-[48px] rounded-full bg-zine-terracotta text-white text-body font-bold active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
            >
              {savingTaste ? 'Сохраняем вкус…' : 'Сохранить и обновить выпуск'}
            </button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
};
