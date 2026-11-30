import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Loader2, MapPin, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { AppEvent, DemandPreviewData, eventCategoryOf, ForYouItem, PayTo } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { BottomSheet } from '../ui/BottomSheet';
import { priceLabel } from '../../texts/meetups';
import { formatEventDate } from '../../screens/MapScreen';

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
  const userTouchedMode = useRef(false);
  const isCommercialFixed = Boolean(isPaid && payTo === 'host' && !donation);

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

  return (
    <div className="p-4 rounded-zine border-2 border-dashed border-zine-mustard/75 bg-zine-mustard/10 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-body font-bold text-zine-ink flex items-center gap-1.5">
            <span aria-hidden>🎯</span>
            <span>Карта спроса и Умный сбор</span>
          </p>
          <p className="mt-0.5 text-cap text-zine-inkMuted">
            {isPaid
              ? 'Живые люди в ГУЛЯЙ за последние 7-14 дней, которым подходят твоя тема и цена'
              : 'Живые люди в ГУЛЯЙ за последние 7-14 дней, которым интересна твоя тема'}
          </p>
        </div>
      </div>

      {loading && !data ? (
        <div className="space-y-2 py-1">
          <div className="h-9 rounded-zine-sm bg-zine-card animate-pulse" />
          <div className="h-7 w-3/4 rounded-full bg-zine-card animate-pulse" />
        </div>
      ) : data ? (
        <>
          <div className="p-3 rounded-zine-sm bg-zine-cardElevated border border-zine-border flex items-center justify-between gap-2">
            <div>
              <p className="text-sm2 font-bold text-zine-ink">
                Подходят сейчас: <span className="text-zine-terracotta tabular-nums">{data.total}</span> чел.
              </p>
              <p className="text-cap text-zine-inkMuted">
                🔥 За 7 дней: {data.active7d} · 🌤 За 8-14 дней: {data.active14d}
                {data.followersCount > 0 ? ` · 🔔 Твои подписчики: ${data.followersCount}` : ''}
              </p>
            </div>
          </div>

          {data.topAreas.length > 0 && (
            <div>
              <p className="text-cap font-semibold text-zine-inkMuted mb-1.5">📍 Где им удобнее всего собираться:</p>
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
      ) : null}

      <div className="pt-1 space-y-2">
        <p className="text-cap font-bold text-zine-ink">Как позвать участников:</p>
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
          <span className="block mt-1 text-cap text-zine-inkMuted">
            {trialsLeft > 0
              ? 'Подберём активных ребят по Минску под твою тему и бережно добавим встречу в их подборки и раздел «Для тебя».'
              : 'Две бесплатные пробы уже использованы. Сходка сразу появится в приложении, а запрос подключить Умный сбор уйдёт Мише.'}
          </span>
        </button>

        {mode === 'smart' && (
          <div className="flex gap-2">
            {(
              [
                ['city', '🏙 Весь Минск по интересам'],
                ['area', '📍 Только рядом с местом']
              ] as const
            ).map(([id, label]) => (
              <button
                type="button"
                key={id}
                onClick={() => {
                  telegramService.haptic('selection');
                  onChangeScope(id);
                }}
                className={`flex-1 min-h-[40px] px-2.5 rounded-full border text-cap font-bold cursor-pointer transition-colors ${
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
              ? 'Карточка, запись, чат участников и прямая ссылка без рассылки приглашений по базе'
              : 'Карточка в ленте и на Карте + обычные приглашения соседям рядом (не тратит пробный Умный сбор)'}
          </span>
        </button>
      </div>
    </div>
  );
};

export const HostSmartStatsCard: React.FC<{
  event: AppEvent;
  onUpdated: (ev: AppEvent) => void;
}> = ({ event, onUpdated }) => {
  const [demand, setDemand] = useState<DemandPreviewData | null>(null);
  const [busy, setBusy] = useState(false);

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
      <div className="mt-4 p-4 rounded-zine border border-zine-sage/40 bg-zine-sage/10">
        <p className="text-body font-bold text-zine-ink flex items-center gap-1.5">
          <Sparkles size={18} className="text-zine-sage shrink-0" />
          <span>Умный сбор включён{sg.freeTrial ? ' (пробный)' : ''}</span>
        </p>
        <p className="mt-1 text-sm2 text-zine-inkMuted">
          {sg.matchedCount
            ? `Подобрано активных минчан: ${sg.matchedCount} · уже доставлено в подборках и приложении: ${sg.deliveredCount || 0}`
            : 'Подбираем активных ребят по Минску под твою тему - сводка обновится через несколько минут.'}
        </p>
      </div>
    );
  }

  if (!isUpcoming) return null;

  return (
    <div className="mt-4 p-4 rounded-zine border-2 border-dashed border-zine-mustard/75 bg-zine-mustard/10">
      <p className="text-body font-bold text-zine-ink">🎯 Позвать людей через Умный сбор?</p>
      <p className="mt-1 text-sm2 text-zine-inkMuted">
        {demand && demand.total > 0
          ? `Сейчас в ГУЛЯЙ активны ${demand.total} чел., которым близка твоя тема. Бережно добавим встречу в их персональные подборки и в раздел «Для тебя».`
          : 'Бережно добавим твою встречу в персональные подборки активным ребятам по всему Минску, которым близка эта тема.'}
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
  );
};

export const ForYouSheet: React.FC<{
  items: ForYouItem[];
  loading: boolean;
  onOpenEvent: (event: AppEvent) => void;
  onBrowseAll: () => void;
  onClose: () => void;
}> = ({ items, loading, onOpenEvent, onBrowseAll, onClose }) => {
  useEffect(() => {
    if (items.length > 0) api.markForYouSeen();
  }, [items.length]);

  return (
    <BottomSheet title="Подобрано для тебя" onClose={onClose}>
      <p className="text-sm2 text-zine-inkMuted">
        Встречи по Минску под твои интересы, любимых ведущих и комфортный бюджет из анкеты.
      </p>

      {loading ? (
        <div className="mt-4 space-y-3" role="status" aria-label="Загружаем персональную подборку">
          <div className="h-24 rounded-zine bg-zine-card animate-pulse" />
          <div className="h-24 rounded-zine bg-zine-card animate-pulse" />
        </div>
      ) : items.length === 0 ? (
        <div className="py-8 text-center">
          <div className="text-[42px] mb-2">🎯</div>
          <p className="font-serif font-bold text-lead text-zine-ink">Пока новых персональных находок нет</p>
          <p className="mt-1.5 text-sm2 text-zine-inkMuted">
            Как только появится встреча точно под твою анкету или от любимого автора, она сразу появится здесь.
          </p>
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('selection');
              onClose();
              onBrowseAll();
            }}
            className="mt-4 min-h-[48px] px-6 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer active:scale-[0.98] transition-transform"
          >
            Посмотреть все сходки
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {items.map(({ event, reason }) => {
            const cat = eventCategoryOf(event);
            return (
              <button
                key={event.id}
                type="button"
                onClick={() => {
                  telegramService.haptic('selection');
                  api.markForYouOpened(event.id);
                  onClose();
                  onOpenEvent(event);
                }}
                className="w-full p-3.5 rounded-zine bg-zine-cardElevated border border-zine-border text-left flex items-start gap-3 active:scale-[0.99] transition-transform cursor-pointer"
              >
                <span className="w-12 h-12 shrink-0 rounded-zine-sm bg-zine-card flex items-center justify-center text-[25px] leading-none" aria-hidden>
                  {cat.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-zine-mustard/20 text-zine-mustardInk text-[12px] font-bold">
                    {reason}
                  </span>
                  <span className="mt-1 block font-serif font-bold text-body text-zine-ink leading-snug line-clamp-2">{event.title}</span>
                  <span className="mt-0.5 block text-cap font-semibold text-zine-terracotta">{formatEventDate(event.dateTime)}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-cap text-zine-inkMuted">
                    <MapPin size={13} className="shrink-0" />
                    <span className="truncate">{event.locationName}</span>
                    <span className="shrink-0">· {priceLabel(event)}</span>
                  </span>
                </span>
                <ChevronRight size={18} className="mt-3 shrink-0 text-zine-inkMuted" />
              </button>
            );
          })}
        </div>
      )}
    </BottomSheet>
  );
};
