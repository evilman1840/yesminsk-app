import { offerReminder } from './MeetupInterest';
import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronDown, ChevronRight, EyeOff, Heart, Loader2, MapPin, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { getSavedUserCity } from '../../config/belarusCities';
import { AppEvent, DemandPreviewData, eventCategoryOf, ForYouItem, PayTo } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { BottomSheet } from '../ui/BottomSheet';
import { priceShort } from '../../texts/meetups';
import { formatEventDate } from '../../screens/MapScreen';
import { EVENT_UPDATED } from '../../context/eventUpdates';
import { forgetNotInterestedEvent, markNotInterestedEvent } from '../../screens/EventsScreen';

/**
 * 1. DemandMapBox - блок «Карта спроса + Умный сбор от бота» в форме создания любой новой сходки (первые 2 раза бесплатно по умолчанию).
 * 2. HostSmartStatsCard - блок статуса Умного сбора и 1-клик подключения на карточке самого организатора.
 * 3. ForYouSheet - персональная шторка «🎯 Подобрано под твои интересы» для участников (с анти-дублем уведомлений бота).
 */

export const DemandMapBox: React.FC<{
  category: string;
  isPaid: boolean;
  payTo: PayTo;
  donation: boolean;
  price: string;
  dateTime: string;
  mode: 'smart' | 'basic';
  scope: 'city' | 'area';
  onChangeMode: (m: 'smart' | 'basic') => void;
  onChangeScope: (s: 'city' | 'area') => void;
  onPickArea?: (area: string) => void;
}> = ({ category, isPaid, payTo, donation, price, dateTime, mode, scope, onChangeMode, onChangeScope, onPickArea }) => {
  const [data, setData] = useState<DemandPreviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const userTouchedMode = useRef(false);
  const isCommercialFixed = Boolean(isPaid && payTo === 'host' && !donation);
  const isOpen = expanded || isCommercialFixed;

  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      api
        .getDemandPreview({
          category,
          price: isPaid ? price : undefined,
          isPaid,
          donation: isPaid && payTo === 'host' && donation,
          dateTime
        })
        .then((res) => {
          if (!active) return;
          setData(res);
          // Когда 2 бесплатные пробы уже израсходованы, на обычной дружеской сходке по умолчанию ставим бесплатное размещение,
          // чтобы запрос Мише уходил только если автор сам нажал «Запросить Умный сбор»
          if (res.freeTrialsLeft === 0 && !isCommercialFixed && !userTouchedMode.current && mode === 'smart') {
            onChangeMode('basic');
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [category, isPaid, payTo, donation, price, dateTime, isCommercialFixed]);

  const trialsLeft = data?.freeTrialsLeft ?? 2;
  const subSummary =
    mode === 'basic'
      ? isCommercialFixed
        ? 'Размещение в ленте и на Карте (0 р.)'
        : 'Обычный сбор по району (0 р.)'
      : trialsLeft > 0
        ? `Умный сбор включён бесплатно (${trialsLeft} из 2)`
        : 'Запрос на Умный сбор уйдёт Мише';

  return (
    <div className="p-3.5 rounded-zine border border-dashed border-zine-mustard/80 bg-zine-mustard/10 space-y-3">
      <div className="flex items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          {loading && !data ? (
            <div className="space-y-1.5 py-0.5">
              <div className="h-4 w-4/5 rounded-full bg-zine-card animate-pulse" />
              <div className="h-3.5 w-3/5 rounded-full bg-zine-card animate-pulse" />
            </div>
          ) : (
            <>
              <p className="text-sm2 font-bold text-zine-ink leading-snug">
                🎯{' '}
                {data && data.total > 0 ? (
                  <>
                    Позовём ~<span className="text-zine-terracotta tabular-nums">{data.total}</span> чел. по интересам
                  </>
                ) : (
                  'Бережно позовём людей по интересам'
                )}
              </p>
              <p className="mt-0.5 text-xs text-zine-inkMuted leading-snug">{subSummary}</p>
            </>
          )}
        </div>
        {!isCommercialFixed && (
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('selection');
              setExpanded((v) => !v);
            }}
            className="shrink-0 min-h-[38px] px-3 rounded-full bg-zine-cardElevated border border-zine-border text-xs font-bold text-zine-ink active:scale-95 transition-transform cursor-pointer"
          >
            {isOpen ? 'Свернуть ▴' : 'Настроить ▾'}
          </button>
        )}
      </div>

      {isOpen && (
        <div className="pt-2.5 border-t border-zine-border/70 space-y-3">
          {data && (
            <>
              <p className="text-cap text-zine-inkMuted">
                🔥 Активны за 7 дней: {data.active7d} · 🌤 за 8-14 дней: {data.active14d}
                {data.followersCount > 0 ? ` · 🔔 Подписчики: ${data.followersCount}` : ''}
              </p>

              {data.topAreas.length > 0 && (
                <div>
                  <p className="text-cap font-semibold text-zine-inkMuted mb-1.5">📍 Где им удобнее собираться:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.topAreas.map((a) => (
                      <button
                        type="button"
                        key={a.area}
                        onClick={() => {
                          if (!onPickArea) return;
                          telegramService.haptic('selection');
                          onPickArea(a.area);
                        }}
                        className={`h-8 px-2.5 rounded-full bg-zine-cardElevated border border-zine-border text-cap font-semibold text-zine-ink flex items-center gap-1 ${
                          onPickArea ? 'active:scale-95 transition-transform cursor-pointer' : ''
                        }`}
                      >
                        <span>{a.area}</span>
                        <span className="text-zine-terracotta font-bold tabular-nums">{a.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                userTouchedMode.current = true;
                telegramService.haptic('selection');
                onChangeMode('smart');
              }}
              className={`w-full p-3 rounded-zine-sm border-2 text-left transition-colors cursor-pointer ${
                mode === 'smart' ? 'border-zine-terracotta bg-zine-terracotta/10' : 'border-zine-border bg-zine-cardElevated'
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm2 font-bold text-zine-ink">
                  {trialsLeft > 0 ? `🎁 Умный сбор от бота (бесплатно, ${trialsLeft} из 2)` : '🎯 Запросить Умный сбор от бота'}
                </span>
                {mode === 'smart' && <Check size={18} strokeWidth={3} className="shrink-0 text-zine-terracotta" />}
              </span>
              <span className="block mt-0.5 text-cap text-zine-inkMuted">
                {trialsLeft > 0
                  ? 'Добавим встречу в подборки и раздел «Для тебя» ребятам под твою тему.'
                  : 'Сходка сразу появится в ленте, а запрос подключить Умный сбор уйдёт Мише.'}
              </span>
            </button>

            {mode === 'smart' && (
              <div className="flex gap-2">
                {(
                  [
                    ['city', getSavedUserCity().isMinsk ? '🏙 Весь Минск' : '🏙 Весь город'],
                    ['area', '📍 Только рядом']
                  ] as const
                ).map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    onClick={() => {
                      telegramService.haptic('selection');
                      onChangeScope(id);
                    }}
                    className={`flex-1 min-h-[42px] px-2.5 rounded-full border text-cap font-bold cursor-pointer transition-colors ${
                      scope === id ? 'border-zine-ink bg-zine-ink text-zine-paper' : 'border-zine-border bg-zine-cardElevated text-zine-inkMuted'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                userTouchedMode.current = true;
                telegramService.haptic('selection');
                onChangeMode('basic');
              }}
              className={`w-full p-3 rounded-zine-sm border-2 text-left transition-colors cursor-pointer ${
                mode === 'basic' ? 'border-zine-ink bg-zine-card' : 'border-zine-border bg-zine-cardElevated'
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm2 font-bold text-zine-ink">
                  {isCommercialFixed ? 'Бесплатно в ленте и на Карте (0 р.)' : 'Обычный сбор по району (0 р.)'}
                </span>
                {mode === 'basic' && <Check size={18} strokeWidth={3} className="shrink-0 text-zine-ink" />}
              </span>
              <span className="block mt-0.5 text-cap text-zine-inkMuted">
                {isCommercialFixed
                  ? 'Карточка, запись и чат участников без рассылки по базе'
                  : 'Карточка в ленте и приглашения соседям рядом (не тратит пробный сбор)'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const HostSmartStatsCard: React.FC<{
  event: AppEvent;
  onUpdated: (ev: AppEvent) => void;
}> = ({ event, onUpdated }) => {
  const [demand, setDemand] = useState<DemandPreviewData | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    setExpanded(false);
  }, [event.id]);

  const isUpcoming = new Date(event.dateTime).getTime() > Date.now();
  const sg = event.smartGather;

  useEffect(() => {
    if (!isUpcoming || (sg?.mode === 'smart' && sg.approved)) return;
    let active = true;
    api
      .getDemandPreview({
        category: event.category,
        price: event.isPaid ? event.price : undefined,
        isPaid: Boolean(event.isPaid),
        donation: Boolean(event.donation),
        dateTime: event.dateTime
      })
      .then((d) => {
        if (active) setDemand(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isUpcoming, event.category, event.isPaid, event.price, event.donation, event.dateTime, sg?.mode, sg?.approved]);

  if (sg?.mode === 'smart' && sg.approved) {
    return (
      <div className="mt-4 rounded-zine border border-zine-sage/40 bg-zine-sage/10">
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('selection');
            setExpanded((v) => !v);
          }}
          aria-expanded={expanded}
          className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
        >
          <span className="text-body font-bold text-zine-ink flex items-center gap-1.5 min-w-0">
            <Sparkles size={18} className="text-zine-sage shrink-0" />
            <span>Умный сбор включён{sg.freeTrial ? ' (пробный)' : ''}</span>
          </span>
          <ChevronDown size={20} className={`shrink-0 text-zine-inkMuted transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
        <div className={`grid transition-all duration-200 ${expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
          <div className="overflow-hidden">
            <p className="px-4 pb-4 text-sm2 text-zine-inkMuted">
              {sg.matchedCount
                ? `Подобрано активных участников: ${sg.matchedCount} · уже доставлено в подборках и приложении: ${sg.deliveredCount || 0}`
                : `Подбираем активных ребят ${getSavedUserCity().inCity} под твою тему - сводка обновится через несколько минут.`}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!isUpcoming) return null;

  return (
    <div className="mt-4 rounded-zine border-2 border-dashed border-zine-mustard/75 bg-zine-mustard/10">
      <button
        type="button"
        onClick={() => {
          telegramService.haptic('selection');
          setExpanded((v) => !v);
        }}
        aria-expanded={expanded}
        className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
      >
        <span className="text-body font-bold text-zine-ink">🎯 Позвать людей через Умный сбор?</span>
        <ChevronDown size={20} className={`shrink-0 text-zine-inkMuted transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>
      <div className={`grid transition-all duration-200 ${expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <div className="px-4 pb-4">
            <p className="text-sm2 text-zine-inkMuted">
              {demand && demand.total > 0
                ? `Сейчас в ГУЛЯЙ активны ${demand.total} чел., которым близка твоя тема. Бережно добавим встречу в их персональные подборки и в раздел «Для тебя».`
                : `Бережно добавим твою встречу в персональные подборки активным ребятам ${getSavedUserCity().inCity}, которым близка эта тема.`}
            </p>
            {sg?.requested ? (
              <p className="mt-3 p-3 rounded-zine-sm bg-zine-cardElevated text-sm2 font-semibold text-zine-ink">
                ⏳ Запрос на Умный сбор отправлен - напишем в бот сразу после подключения!
              </p>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  telegramService.haptic('medium');
                  try {
                    const r = await api.requestSmartGather(event.id);
                    onUpdated(r.event);
                    telegramService.haptic('success');
                    toast.success(r.activated ? 'Умный сбор включён!' : 'Запрос отправлен Мише!');
                  } catch (e: any) {
                    telegramService.haptic('error');
                    toast.error(e?.message || 'Не получилось отправить запрос');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="mt-3 w-full min-h-[48px] px-4 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
              >
                {busy ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <span>
                    {demand && demand.freeTrialsLeft > 0
                      ? `🎁 Включить Умный сбор бесплатно (${demand.freeTrialsLeft} из 2)`
                      : '🎯 Запросить Умный сбор по базе'}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const SWIPE_THRESHOLD = 76;

function compactPriceLabel(ev: AppEvent): string {
  if (!ev.isPaid && ev.external?.priceNote && !ev.external.claimed) return '💬 Условия в посте';
  if (!ev.isPaid) return '💚 Бесплатно';
  const short = priceShort(ev);
  const text = short.charAt(0).toUpperCase() + short.slice(1);
  return `${ev.payTo !== 'host' ? '🎟 ' : '🙋 '}${text}`;
}

function formatForYouReason(reason: string, fallbackEmoji: string): string {
  const trimmed = reason.trim();
  if (!trimmed) return fallbackEmoji;
  // Если причина уже начинается с эмодзи/иконки, не дублируем эмодзи категории рядом
  return /^[\p{L}\p{N}]/u.test(trimmed) ? `${fallbackEmoji} ${trimmed}` : trimmed;
}

const AutoRevealTitle: React.FC<{ text: string }> = ({ text }) => {
  const reducedMotion = useReducedMotion();
  const boxRef = useRef<HTMLSpanElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const [overflowY, setOverflowY] = useState(0);

  useEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner || reducedMotion) {
      setOverflowY(0);
      return;
    }
    const measure = () => {
      const diff = Math.ceil(inner.scrollHeight - box.clientHeight);
      setOverflowY(diff > 3 ? diff : 0);
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(box);
    return () => ro?.disconnect();
  }, [text, reducedMotion]);

  if (reducedMotion) {
    return <h3 className="font-serif font-bold text-[17px] text-zine-ink leading-[1.32] line-clamp-2">{text}</h3>;
  }

  return (
    <h3 className="font-serif font-bold text-[17px] text-zine-ink leading-[1.32]">
      <span
        ref={boxRef}
        className="block overflow-hidden"
        style={{ maxHeight: 'calc(17px * 1.32 * 2 + 2px)' }}
      >
        {overflowY > 0 ? (
          <motion.span
            ref={innerRef}
            className="block will-change-transform"
            animate={{ y: [0, 0, -overflowY, -overflowY, 0] }}
            transition={{
              duration: Math.max(6.4, 4.4 + overflowY / 18),
              times: [0, 0.34, 0.56, 0.88, 1],
              ease: 'easeInOut',
              repeat: Infinity,
              repeatDelay: 0.4
            }}
          >
            {text}
          </motion.span>
        ) : (
          <span ref={innerRef} className="block">
            {text}
          </span>
        )}
      </span>
    </h3>
  );
};

const ForYouSwipeCard: React.FC<{
  item: ForYouItem;
  onOpen: () => void;
  onLike: () => void;
  onHide: () => void;
}> = ({ item, onOpen, onLike, onHide }) => {
  const { event, reason } = item;
  const cat = eventCategoryOf(event);
  const startRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const draggingRef = useRef(false);
  const justDraggedRef = useRef(false);
  const exitingRef = useRef(false);
  const [dx, setDx] = useState(0);
  const [animated, setAnimated] = useState(true);

  const triggerExit = (dir: 'left' | 'right') => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    telegramService.haptic(dir === 'right' ? 'success' : 'light');
    setAnimated(true);
    setDx((dir === 'right' ? 1 : -1) * Math.max(window.innerWidth, 420));
    window.setTimeout(() => {
      if (dir === 'right') onLike();
      else onHide();
    }, 190);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (exitingRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-no-swipe]')) return;
    startRef.current = { x: e.clientX, y: e.clientY, at: Date.now() };
    draggingRef.current = false;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!startRef.current || exitingRef.current) return;
    const moveX = e.clientX - startRef.current.x;
    const moveY = e.clientY - startRef.current.y;
    if (!draggingRef.current) {
      if (Math.abs(moveX) > 10 && Math.abs(moveX) > Math.abs(moveY) * 1.25) {
        draggingRef.current = true;
        setAnimated(false);
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      } else if (Math.abs(moveY) > 12) {
        startRef.current = null;
      }
      return;
    }
    setDx(moveX);
  };

  const onPointerEnd = () => {
    const started = startRef.current;
    startRef.current = null;
    if (!draggingRef.current || exitingRef.current) return;
    draggingRef.current = false;
    justDraggedRef.current = true;
    window.setTimeout(() => {
      justDraggedRef.current = false;
    }, 80);

    const elapsed = started ? Date.now() - started.at : 999;
    const isFlick = Math.abs(dx) > 46 && elapsed < 240;
    if (Math.abs(dx) >= SWIPE_THRESHOLD || isFlick) {
      triggerExit(dx > 0 ? 'right' : 'left');
    } else {
      setAnimated(true);
      setDx(0);
    }
  };

  return (
    <div className="relative rounded-zine overflow-hidden">
      {/* Подложка направления свайпа */}
      {dx !== 0 && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 rounded-zine flex items-center justify-between px-4 text-sm2 font-extrabold ${
            dx > 0
              ? 'bg-zine-terracotta/15 border border-zine-terracotta/40 text-zine-terracotta'
              : 'bg-zine-card border border-zine-border text-zine-inkMuted'
          }`}
        >
          <span className={dx > 0 ? 'opacity-100 flex items-center gap-1.5' : 'opacity-0'}>
            <Heart size={18} className="fill-current" />
            <span>В лайки</span>
          </span>
          <span className={dx < 0 ? 'opacity-100 flex items-center gap-1.5' : 'opacity-0'}>
            <EyeOff size={18} />
            <span>Скрыть</span>
          </span>
        </div>
      )}

      <div
        role="button"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClick={(e) => {
          if (justDraggedRef.current || exitingRef.current) return;
          if ((e.target as HTMLElement).closest('[data-no-swipe]')) return;
          onOpen();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
          }
        }}
        style={{
          transform: `translate3d(${dx}px, 0, 0) rotate(${dx / 32}deg)`,
          transition: animated ? 'transform 0.22s ease-out' : 'none'
        }}
        className="relative w-full p-4 rounded-zine bg-zine-cardElevated border border-zine-border text-left flex flex-col gap-2 touch-pan-y select-none cursor-pointer"
      >
        <span className="self-start max-w-full px-2.5 py-1 rounded-full bg-zine-mustard/20 text-zine-mustardInk text-[12px] font-bold leading-snug">
          {formatForYouReason(reason, cat.emoji)}
        </span>

        <AutoRevealTitle text={event.title} />

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-cap">
          <span className="font-semibold text-zine-terracotta">{formatEventDate(event.dateTime)}</span>
          <span aria-hidden className="text-zine-border">·</span>
          <span className="font-semibold text-zine-inkMuted">{compactPriceLabel(event)}</span>
        </div>

        <p className="flex items-start gap-1.5 text-sm2 text-zine-inkMuted leading-snug">
          <MapPin size={15} className="shrink-0 mt-0.5" />
          <span className="min-w-0 line-clamp-2">{event.locationName}</span>
        </p>

        {/* Нижняя панель действий: заметные кнопки для тех, кто не свайпает, и переход к встрече */}
        <div data-no-swipe className="pt-2.5 mt-0.5 border-t border-zine-border/70 flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Скрыть встречу из подборки"
            onClick={(e) => {
              e.stopPropagation();
              triggerExit('left');
            }}
            className="min-h-[44px] px-3 shrink-0 rounded-full bg-zine-card border border-zine-border text-xs font-bold text-zine-inkMuted inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.97] transition-transform cursor-pointer"
          >
            <EyeOff size={15} />
            <span>Скрыть</span>
          </button>
          <button
            type="button"
            aria-label="Сохранить встречу в лайки"
            onClick={(e) => {
              e.stopPropagation();
              triggerExit('right');
            }}
            className="min-h-[44px] px-3 shrink-0 rounded-full bg-zine-terracotta/12 border border-zine-terracotta/35 text-xs font-bold text-zine-terracotta inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.97] transition-transform cursor-pointer"
          >
            <Heart size={15} />
            <span>В лайки</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="ml-auto min-h-[44px] px-0.5 shrink-0 text-xs font-bold text-zine-inkMuted inline-flex items-center gap-0.5 whitespace-nowrap active:opacity-75 cursor-pointer"
          >
            <span>Подробнее</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

export const ForYouSheet: React.FC<{
  items: ForYouItem[];
  loading: boolean;
  onItemsChange?: (items: ForYouItem[]) => void;
  onOpenEvent: (event: AppEvent) => void;
  onOpenLikedEvents?: () => void;
  onEventHidden?: (eventId: string) => void;
  onEventRestored?: (eventId?: string) => void;
  onBrowseAll: () => void;
  onClose: () => void;
}> = ({
  items,
  loading,
  onItemsChange,
  onOpenEvent,
  onOpenLikedEvents,
  onEventHidden,
  onEventRestored,
  onBrowseAll,
  onClose
}) => {
  const [localItems, setLocalItems] = useState<ForYouItem[]>(items);
  const [loadingMore, setLoadingMore] = useState(false);
  const [noMoreLeft, setNoMoreLeft] = useState(false);
  const [likedBanner, setLikedBanner] = useState<string | null>(null);
  const [undoState, setUndoState] = useState<{ item: ForYouItem; index: number; secondsLeft: number } | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set(items.map((x) => String(x.event.id))));
  const undoTimerRef = useRef<number | null>(null);
  const undoTickRef = useRef<number | null>(null);
  const likedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setLocalItems(items);
    for (const x of items) seenIdsRef.current.add(String(x.event.id));
  }, [items]);

  useEffect(() => {
    if (localItems.length > 0) api.markForYouSeen();
  }, [localItems.length]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      if (undoTickRef.current) window.clearInterval(undoTickRef.current);
      if (likedTimerRef.current) window.clearTimeout(likedTimerRef.current);
    };
  }, []);

  const updateList = (next: ForYouItem[]) => {
    setLocalItems(next);
    onItemsChange?.(next);
  };

  const clearUndoTimers = () => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    if (undoTickRef.current) {
      window.clearInterval(undoTickRef.current);
      undoTickRef.current = null;
    }
  };

  const handleLikeCard = (item: ForYouItem) => {
    const id = String(item.event.id);
    seenIdsRef.current.add(id);
    const next = localItems.filter((x) => String(x.event.id) !== id);
    updateList(next);

    setLikedBanner(item.event.title);
    if (likedTimerRef.current) window.clearTimeout(likedTimerRef.current);
    likedTimerRef.current = window.setTimeout(() => setLikedBanner(null), 5000);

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
        toast.error('Не получилось сохранить лайк, попробуй ещё раз');
      });
  };

  const handleHideCard = (item: ForYouItem, index: number) => {
    const id = String(item.event.id);
    seenIdsRef.current.add(id);
    const next = localItems.filter((x) => String(x.event.id) !== id);
    updateList(next);
    markNotInterestedEvent(id);
    onEventHidden?.(id);

    clearUndoTimers();
    setUndoState({ item, index, secondsLeft: 3 });
    undoTickRef.current = window.setInterval(() => {
      setUndoState((prev) => (prev && prev.secondsLeft > 1 ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : prev));
    }, 1000);
    undoTimerRef.current = window.setTimeout(() => {
      clearUndoTimers();
      setUndoState(null);
    }, 3300);

    api.sendForYouFeedback(id, 'hide').catch(() => {});
  };

  const handleUndoHide = () => {
    if (!undoState) return;
    const { item, index } = undoState;
    const id = String(item.event.id);
    clearUndoTimers();
    setUndoState(null);
    telegramService.haptic('success');

    forgetNotInterestedEvent(id);
    const restored = [...localItems];
    restored.splice(Math.min(index, restored.length), 0, item);
    updateList(restored);
    onEventRestored?.(id);

    api.sendForYouFeedback(id, 'undo_hide').catch(() => {});
  };

  const handleLoadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    setNoMoreLeft(false);
    telegramService.haptic('selection');
    try {
      const res = await api.getForYouEvents({
        more: true,
        excludeIds: [...seenIdsRef.current]
      });
      if (res.items.length > 0) {
        for (const x of res.items) seenIdsRef.current.add(String(x.event.id));
        const existingIds = new Set(localItems.map((x) => String(x.event.id)));
        const fresh = res.items.filter((x) => !existingIds.has(String(x.event.id)));
        updateList([...localItems, ...fresh]);
        telegramService.haptic('success');
      } else {
        setNoMoreLeft(true);
      }
    } catch {
      toast.error('Не получилось загрузить ещё встречи');
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <BottomSheet title="Подобрано для тебя" onClose={onClose}>
      <p className="text-sm2 text-zine-inkMuted">
        Встречи {getSavedUserCity().inCity} под твои интересы, любимых ведущих и комфортный бюджет. Твои лайки и скрытия делают следующие подборки точнее.
      </p>

      {/* Понятная подсказка про свайпы и кнопки */}
      <div className="mt-2.5 px-3 py-2 rounded-zine-sm bg-zine-card border border-zine-border flex items-center justify-between gap-2 text-xs font-semibold text-zine-inkMuted">
        <span className="flex items-center gap-1">
          <EyeOff size={14} className="shrink-0" />
          <span>Влево - скрыть</span>
        </span>
        <span className="text-zine-border">·</span>
        <span className="flex items-center gap-1 text-zine-terracotta">
          <Heart size={14} className="shrink-0" />
          <span>Вправо - в лайки</span>
        </span>
      </div>

      {/* Плашка отмены случайного скрытия (3 секунды) */}
      {undoState && (
        <div
          role="status"
          className="mt-3 p-3 rounded-zine-sm bg-zine-ink text-zine-paper flex items-center justify-between gap-2.5"
        >
          <span className="min-w-0 text-xs font-semibold truncate">
            🙈 Скрыто: {undoState.item.event.title}
          </span>
          <button
            type="button"
            onClick={handleUndoHide}
            className="shrink-0 min-h-[36px] px-3 rounded-full bg-zine-terracotta text-white text-xs font-extrabold inline-flex items-center gap-1 active:scale-95 transition-transform cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Отменить ({undoState.secondsLeft}с)</span>
          </button>
        </div>
      )}

      {/* Сообщение после свайпа вправо / лайка */}
      {likedBanner && !undoState && (
        <div
          role="status"
          className="mt-3 p-3 rounded-zine-sm bg-zine-sage/15 border border-zine-sage/40 flex items-center justify-between gap-2.5"
        >
          <span className="min-w-0 text-xs font-bold text-zine-ink leading-snug">
            ❤️ Добавили в твой раздел лайков сходок!
          </span>
          {onOpenLikedEvents && (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                onClose();
                onOpenLikedEvents();
              }}
              className="shrink-0 min-h-[36px] px-3 rounded-full bg-zine-cardElevated border border-zine-border text-xs font-extrabold text-zine-terracotta inline-flex items-center gap-1 active:scale-95 transition-transform cursor-pointer"
            >
              <span>К лайкам ❤️</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="mt-4 space-y-3" role="status" aria-label="Загружаем персональную подборку">
          <div className="h-24 rounded-zine bg-zine-card animate-pulse" />
          <div className="h-24 rounded-zine bg-zine-card animate-pulse" />
        </div>
      ) : localItems.length === 0 ? (
        <div className="py-7 text-center">
          <div className="text-[42px] mb-2">🎯</div>
          <p className="font-serif font-bold text-lead text-zine-ink">
            {noMoreLeft ? 'Все подходящие встречи на ближайшие дни просмотрены' : 'Эту порцию встреч ты уже разобрал'}
          </p>
          <p className="mt-1.5 text-sm2 text-zine-inkMuted">
            {noMoreLeft
              ? 'Загляни в общую ленту сходок или в сохранённые лайки ❤️ - как только появятся новые встречи, подберём ещё.'
              : `Нажми кнопку ниже, чтобы подобрать ещё подходящих встреч ${getSavedUserCity().inCity}, или открой всю ленту.`}
          </p>
          <div className="mt-4 flex flex-col gap-2.5">
            {!noMoreLeft && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="w-full min-h-[48px] px-5 rounded-full bg-zine-terracotta text-white text-body font-bold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
              >
                {loadingMore ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
                <span>Подобрать мне ещё</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                onClose();
                onBrowseAll();
              }}
              className="w-full min-h-[48px] px-5 rounded-full bg-zine-card border border-zine-border text-body font-bold text-zine-ink cursor-pointer active:scale-[0.98] transition-transform"
            >
              Посмотреть все сходки
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3.5 space-y-2.5">
          {localItems.map((item, idx) => (
            <ForYouSwipeCard
              key={item.event.id}
              item={item}
              onOpen={() => {
                telegramService.haptic('selection');
                api.markForYouOpened(item.event.id);
                onClose();
                onOpenEvent(item.event);
              }}
              onLike={() => handleLikeCard(item)}
              onHide={() => handleHideCard(item, idx)}
            />
          ))}

          <div className="pt-2 space-y-2">
            {noMoreLeft && (
              <p className="text-center text-xs text-zine-inkMuted">
                Пока показали все самые подходящие встречи на ближайшие дни 🤗
              </p>
            )}
            <button
              type="button"
              disabled={loadingMore}
              onClick={handleLoadMore}
              className="w-full min-h-[48px] px-4 rounded-zine-sm bg-zine-card border-2 border-zine-border text-sm2 font-bold text-zine-ink flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
            >
              {loadingMore ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={17} className="text-zine-terracotta" />}
              <span>Подобрать мне ещё</span>
            </button>
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                onClose();
                onBrowseAll();
              }}
              className="w-full min-h-[44px] px-4 rounded-zine-sm bg-zine-paper border border-zine-border text-sm2 font-bold text-zine-inkMuted active:scale-[0.98] transition-transform cursor-pointer"
            >
              Посмотреть все сходки
            </button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
};
