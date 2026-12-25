import React, { useEffect, useState } from 'react';
import { Bell, Check, ChevronDown, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import {
  AnyaWeeklyComfort,
  AnyaWeeklyMood,
  AnyaWeeklyPlan,
  AnyaWeeklyPlanMatch,
  AnyaWeeklyWhen
} from '../../services/api';
import { telegramService } from '../../services/telegram';
import { askBotAccess } from '../../services/botAccess';

const WHEN_OPTIONS: Array<{ value: AnyaWeeklyWhen; label: string; short: string }> = [
  { value: 'today', label: 'Сегодня вечером', short: 'сегодня вечером' },
  { value: 'tomorrow', label: 'Завтра', short: 'завтра' },
  { value: 'weekend', label: 'На выходных', short: 'на выходных' },
  { value: 'unsure', label: 'Пока не знаю', short: 'пока не знаю' }
];

const MOOD_OPTIONS: Array<{ value: AnyaWeeklyMood; emoji: string; label: string; short: string }> = [
  { value: 'coffee', emoji: '☕', label: 'Посидеть за кофе', short: 'кофе' },
  { value: 'walk', emoji: '🚶', label: 'Прогуляться', short: 'прогулка' },
  { value: 'games', emoji: '🎲', label: 'Во что-нибудь поиграть', short: 'игры' },
  { value: 'people', emoji: '🫂', label: 'Познакомиться с новыми людьми', short: 'новые люди' },
  { value: 'anything', emoji: '🎉', label: 'Куда-нибудь выбраться, всё равно куда', short: 'выбраться куда-нибудь' }
];

const COMFORT_OPTIONS: Array<{ value: AnyaWeeklyComfort; emoji: string; label: string; short: string }> = [
  { value: 'duo', emoji: '🤝', label: 'Пойти с кем-то вдвоём заранее', short: 'вдвоём заранее' },
  { value: 'small', emoji: '☕', label: 'В маленькой компании', short: 'маленькая компания' },
  { value: 'big', emoji: '🎉', label: 'В большой компании', short: 'большая компания' },
  { value: 'meet_at_door', emoji: '🚪', label: 'Главное, чтобы кто-нибудь встретил', short: 'чтобы встретили' }
];

const shortDateFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Minsk',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit'
});

function formatMatchPrice(ev: AnyaWeeklyPlanMatch): string {
  if (ev.priceNote) return ev.priceNote;
  if (typeof ev.price === 'number' && ev.price > 0) return `${ev.price} BYN`;
  return 'бесплатно';
}

function planSummaryText(plan: AnyaWeeklyPlan, includeComfort = false): string {
  const whenShort = WHEN_OPTIONS.find((w) => w.value === plan.when)?.short || '';
  const moodShort = plan.mood ? MOOD_OPTIONS.find((m) => m.value === plan.mood)?.short : '';
  const comfortShort =
    includeComfort && plan.comfort ? COMFORT_OPTIONS.find((c) => c.value === plan.comfort)?.short : '';
  return [whenShort, moodShort, comfortShort].filter(Boolean).join(' · ');
}

export interface AnyaWeeklyCardProps {
  variant: 'banner' | 'reel';
  plan: AnyaWeeklyPlan | null;
  shouldShowCard: boolean;
  matchingEvents: AnyaWeeklyPlanMatch[];
  loading?: boolean;
  onSave: (payload: {
    when: AnyaWeeklyWhen;
    mood?: AnyaWeeklyMood;
    comfort?: AnyaWeeklyComfort;
  }) => Promise<void>;
  onToggleNotify?: (enabled: boolean) => Promise<void>;
  onOpenEvent: (eventId: string) => void;
  onDismissUnsure?: () => void;
  onScrollToMeetups?: () => void;
}

type Step = 'when' | 'mood' | 'comfort' | 'done';

export const AnyaWeeklyCard: React.FC<AnyaWeeklyCardProps> = ({
  variant,
  plan,
  shouldShowCard,
  matchingEvents,
  loading = false,
  onSave,
  onToggleNotify,
  onOpenEvent,
  onDismissUnsure,
  onScrollToMeetups
}) => {
  const [expanded, setExpanded] = useState(shouldShowCard);
  const [step, setStep] = useState<Step>(shouldShowCard ? 'when' : 'done');
  const [pickedWhen, setPickedWhen] = useState<AnyaWeeklyWhen | null>(plan?.when || null);
  const [pickedMood, setPickedMood] = useState<AnyaWeeklyMood | null>(plan?.mood || null);
  const [saving, setSaving] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [error, setError] = useState('');
  const [lastPayload, setLastPayload] = useState<{
    when: AnyaWeeklyWhen;
    mood?: AnyaWeeklyMood;
    comfort?: AnyaWeeklyComfort;
  } | null>(null);

  // Синхронизируем начальное состояние, когда ответ сервера пришёл уже после монтирования
  const [initialized, setInitialized] = useState(!loading);
  useEffect(() => {
    if (!loading && !initialized) {
      setInitialized(true);
      setExpanded(shouldShowCard);
      setStep(shouldShowCard ? 'when' : 'done');
      setPickedWhen(plan?.when || null);
      setPickedMood(plan?.mood || null);
    }
  }, [loading, initialized, shouldShowCard, plan?.when, plan?.mood]);

  if (loading) {
    if (variant === 'reel') return null;
    return (
      <div
        className="rounded-zine border border-zine-border bg-zine-card p-4 animate-pulse space-y-3"
        role="status"
        aria-label="Загружаем карточку Ани"
      >
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-full bg-zine-border/60 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-32 rounded-full bg-zine-border/60" />
            <div className="h-5 w-4/5 rounded-full bg-zine-border/60" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="h-11 rounded-zine-sm bg-zine-border/50" />
          <div className="h-11 rounded-zine-sm bg-zine-border/50" />
        </div>
      </div>
    );
  }

  // Если человек выбрал «Пока не знаю» и неделя ещё не прошла — тихо прячемся
  if (!shouldShowCard && plan?.when === 'unsure' && !expanded) {
    return null;
  }

  const submit = async (payload: {
    when: AnyaWeeklyWhen;
    mood?: AnyaWeeklyMood;
    comfort?: AnyaWeeklyComfort;
  }) => {
    if (saving) return;
    setSaving(true);
    setError('');
    setLastPayload(payload);
    try {
      await onSave(payload);
      telegramService.haptic('success');
      if (payload.when === 'unsure') {
        setExpanded(false);
        onDismissUnsure?.();
      } else {
        setStep('done');
        setExpanded(true);
      }
    } catch (err: any) {
      telegramService.haptic('error');
      setError(err?.message || 'Не получилось сохранить ответ. Попробуй ещё раз');
    } finally {
      setSaving(false);
    }
  };

  const handleWhenClick = (when: AnyaWeeklyWhen) => {
    telegramService.haptic('light');
    setError('');
    setPickedWhen(when);
    if (when === 'unsure') {
      void submit({ when: 'unsure' });
      return;
    }
    setStep('mood');
  };

  const handleMoodClick = (mood: AnyaWeeklyMood) => {
    telegramService.haptic('light');
    setError('');
    setPickedMood(mood);
    setStep('comfort');
  };

  const handleComfortClick = (comfort?: AnyaWeeklyComfort) => {
    telegramService.haptic('light');
    if (!pickedWhen || pickedWhen === 'unsure') return;
    void submit({
      when: pickedWhen,
      ...(pickedMood ? { mood: pickedMood } : {}),
      ...(comfort ? { comfort } : {})
    });
  };

  const startEdit = () => {
    telegramService.haptic('selection');
    setError('');
    setStep('when');
    setExpanded(true);
  };

  // Свёрнутая строчка в режиме «По дням», когда план на неделю уже сохранён
  if (variant === 'banner' && !expanded && plan && plan.when !== 'unsure') {
    return (
      <button
        type="button"
        onClick={() => {
          telegramService.haptic('selection');
          setStep('done');
          setExpanded(true);
        }}
        className="w-full min-h-[52px] rounded-zine border border-zine-terracotta/30 bg-zine-cardElevated px-3.5 py-2.5 flex items-center gap-3 text-left shadow-zine-sm active:scale-[0.98] transition-transform cursor-pointer"
      >
        <img
          src="/anya-plaster/anya-avatar.webp"
          alt="Аня"
          className="w-9 h-9 rounded-full object-cover border border-zine-terracotta/30 shrink-0"
        />
        <span className="min-w-0 flex-1">
          <span className="block font-hand text-[17px] leading-none text-zine-terracotta">
            Аня запомнила планы
          </span>
          <span className="mt-0.5 block text-sm2 font-semibold text-zine-ink truncate">
            {planSummaryText(plan)}
          </span>
        </span>
        {matchingEvents.length > 0 ? (
          <span className="shrink-0 rounded-full bg-zine-terracotta/12 px-2.5 py-1 text-cap font-bold text-zine-terracotta flex items-center gap-0.5">
            {matchingEvents.length} сходки
            <ChevronRight size={15} aria-hidden="true" />
          </span>
        ) : (
          <span className="shrink-0 text-cap font-bold text-zine-terracotta flex items-center gap-0.5">
            Открыть
            <ChevronRight size={16} aria-hidden="true" />
          </span>
        )}
      </button>
    );
  }

  const anyaPose = step === 'done' ? '/iskra/wink.png' : step === 'when' ? '/iskra/wave.png' : '/iskra/explain.png';
  const stepIndex = step === 'when' ? 1 : step === 'mood' ? 2 : step === 'comfort' ? 3 : 3;

  const cardInner = (
    <div className="relative overflow-hidden rounded-zine border-2 border-zine-terracotta/35 bg-zine-cardElevated p-4 sm:p-5 shadow-zine">
      {/* Тёплая декоративная полоска в духе зина */}
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-zine-mustard/20 blur-2xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-8 -bottom-10 h-28 w-28 rounded-full bg-zine-terracotta/10 blur-2xl"
        aria-hidden="true"
      />

      <div className="relative z-10">
        {/* Шапка с Аней и прогрессом */}
        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <div className="w-[62px] h-[62px] rounded-2xl bg-zine-mustard/20 border border-zine-terracotta/25 overflow-hidden flex items-end justify-center">
              <img
                src={anyaPose}
                alt="Аня, помощница ГУЛЯЙ!"
                className="w-[58px] h-[58px] object-contain"
              />
            </div>
            <span
              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-zine-terracotta text-white flex items-center justify-center shadow-sm"
              aria-hidden="true"
            >
              <Sparkles size={13} />
            </span>
          </div>

          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-hand text-[20px] leading-none text-zine-terracotta">
                {step === 'done' ? 'Аня запомнила на неделю' : 'Аня спрашивает раз в неделю'}
              </span>
              {step !== 'done' && (
                <span className="shrink-0 text-cap font-bold text-zine-inkMuted tabular-nums">
                  {stepIndex} из 3
                </span>
              )}
            </div>
            <h2 className="mt-1 font-serif font-bold text-[19px] leading-snug text-zine-ink">
              {step === 'when' && 'Когда тебя можно позвать погулять? 🤗'}
              {step === 'mood' && 'А чего сейчас хочется?'}
              {step === 'comfort' && 'Как тебе будет комфортнее?'}
              {step === 'done' &&
                (matchingEvents.length > 0
                  ? 'Вот что уже подходит под твоё время!'
                  : 'Запомнила! Буду иметь в виду на эту неделю')}
            </h2>
          </div>
        </div>

        {/* Шаг 1: Когда */}
        {step === 'when' && (
          <div className="mt-4 space-y-2.5">
            <p className="text-sm2 text-zine-inkMuted">
              Три коротких тапа, и я сразу покажу подходящие сходки без лишнего шума.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {WHEN_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={saving}
                  onClick={() => handleWhenClick(opt.value)}
                  className={`min-h-[50px] px-2.5 py-2 rounded-zine-sm border text-[14px] leading-tight font-bold text-center flex items-center justify-center active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60 ${
                    opt.value === 'unsure'
                      ? 'bg-zine-card border-zine-border text-zine-inkMuted'
                      : 'bg-zine-paper border-zine-terracotta/30 text-zine-ink hover:border-zine-terracotta'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Шаг 2: Чего хочется */}
        {step === 'mood' && (
          <div className="mt-4 space-y-2">
            {MOOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={saving}
                onClick={() => handleMoodClick(opt.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-zine-sm border border-zine-border bg-zine-paper text-left text-sm2 font-semibold text-zine-ink flex items-center gap-2.5 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
              >
                <span className="text-[19px] leading-none shrink-0" aria-hidden="true">
                  {opt.emoji}
                </span>
                <span className="flex-1 leading-snug">{opt.label}</span>
                <ChevronRight size={16} className="shrink-0 text-zine-inkMuted" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                telegramService.haptic('selection');
                setStep('when');
              }}
              className="min-h-[44px] px-1 inline-flex items-center gap-1 text-sm2 font-bold text-zine-inkMuted active:scale-[0.98] transition-transform cursor-pointer"
            >
              <ChevronLeft size={16} aria-hidden="true" />
              Назад
            </button>
          </div>
        )}

        {/* Шаг 3: Как комфортнее (необязательный) */}
        {step === 'comfort' && (
          <div className="mt-4 space-y-2">
            <p className="text-sm2 text-zine-inkMuted">
              Необязательно, но так мне проще подобрать спокойную компанию.
            </p>
            {COMFORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={saving}
                onClick={() => handleComfortClick(opt.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-zine-sm border border-zine-border bg-zine-paper text-left text-sm2 font-semibold text-zine-ink flex items-center gap-2.5 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
              >
                <span className="text-[18px] leading-none shrink-0" aria-hidden="true">
                  {opt.emoji}
                </span>
                <span className="flex-1 leading-snug">{opt.label}</span>
              </button>
            ))}
            <div className="pt-1 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  telegramService.haptic('selection');
                  setStep('mood');
                }}
                className="min-h-[44px] px-1 inline-flex items-center gap-1 text-sm2 font-bold text-zine-inkMuted active:scale-[0.98] transition-transform cursor-pointer"
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Назад
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleComfortClick(undefined)}
                className="min-h-[44px] px-4 rounded-full bg-zine-terracotta/12 text-sm2 font-bold text-zine-terracotta active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Сохраняю...' : 'Пропустить'}
              </button>
            </div>
          </div>
        )}

        {/* Итог + подходящие сходки прямо сейчас */}
        {step === 'done' && (
          <div className="mt-3.5 space-y-3">
            {plan && plan.when !== 'unsure' && (
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl bg-zine-sage/15 px-3 py-1 text-cap font-bold text-zine-ink">
                <span>Твой выбор: {planSummaryText(plan, true)}</span>
              </div>
            )}

            {matchingEvents.length > 0 ? (
              <div className="space-y-2">
                {matchingEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      telegramService.haptic('light');
                      onOpenEvent(ev.id);
                    }}
                    className="w-full min-h-[54px] rounded-zine-sm border border-zine-border bg-zine-paper px-3.5 py-2.5 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-serif text-body font-bold text-zine-ink leading-snug line-clamp-2">
                        {ev.title}
                      </span>
                      <span className="mt-1 block text-cap text-zine-inkMuted">
                        {shortDateFmt.format(new Date(ev.dateTime))} · {formatMatchPrice(ev)}
                      </span>
                      {ev.locationName && (
                        <span className="mt-0.5 block text-cap text-zine-inkMuted truncate">
                          {ev.locationName}
                        </span>
                      )}
                      {ev.reason && (
                        <span className="mt-0.5 block text-cap font-semibold text-zine-sage">
                          {ev.reason}
                        </span>
                      )}
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-zine-terracotta" aria-hidden="true" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-sm2 text-zine-inkMuted leading-relaxed">
                  На это время пока тихо, но если появится подходящая сходка, я могу написать тебе один раз в Telegram. Позвать?
                </p>
                {plan?.notifyWhenFound ? (
                  <div className="rounded-zine-sm border border-zine-sage/35 bg-zine-sage/12 px-3.5 py-2.5 flex items-center gap-2 text-sm2 font-semibold text-zine-ink">
                    <Check size={17} className="shrink-0 text-zine-sage" aria-hidden="true" />
                    <span>Договорились! Напишу в Telegram, как только появится подходящая сходка</span>
                  </div>
                ) : (
                  onToggleNotify && (
                    <button
                      type="button"
                      disabled={notifying}
                      onClick={async () => {
                        if (notifying) return;
                        telegramService.haptic('light');
                        setNotifying(true);
                        setError('');
                        try {
                          await askBotAccess().catch(() => {});
                          await onToggleNotify(true);
                          telegramService.haptic('success');
                        } catch (err: any) {
                          telegramService.haptic('error');
                          setError(err?.message || 'Не получилось включить уведомление. Попробуй ещё раз');
                        } finally {
                          setNotifying(false);
                        }
                      }}
                      className="w-full min-h-[48px] px-4 rounded-zine-sm bg-zine-terracotta text-white text-sm2 font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
                    >
                      <Bell size={17} aria-hidden="true" />
                      <span>{notifying ? 'Сохраняю...' : 'Да, напиши мне'}</span>
                    </button>
                  )
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={startEdit}
                className="min-h-[44px] px-3 rounded-full bg-zine-card border border-zine-border text-sm2 font-bold text-zine-ink active:scale-[0.98] transition-transform cursor-pointer"
              >
                Изменить планы
              </button>
              {variant === 'banner' ? (
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    setExpanded(false);
                  }}
                  className="min-h-[44px] px-4 rounded-full bg-zine-terracotta text-white text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer"
                >
                  Свернуть
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    onScrollToMeetups?.();
                  }}
                  className="min-h-[44px] px-4 rounded-full bg-zine-terracotta text-white text-sm2 font-bold inline-flex items-center gap-1 active:scale-[0.98] transition-transform cursor-pointer"
                >
                  К сходкам
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Ошибка сохранения */}
        {error && (
          <div className="mt-3 rounded-zine-sm border border-zine-terracotta/40 bg-zine-terracotta/10 px-3 py-2.5 flex items-center justify-between gap-2">
            <span className="text-cap font-semibold text-zine-ink">{error}</span>
            {lastPayload && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void submit(lastPayload)}
                className="shrink-0 min-h-[36px] px-3 rounded-full bg-zine-terracotta text-white text-cap font-bold cursor-pointer"
              >
                Ещё раз
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (variant === 'reel') {
    return (
      <div className="h-full snap-start px-3 pt-2 pb-4 flex flex-col justify-between overflow-y-auto no-scrollbar">
        <div className="my-auto">{cardInner}</div>
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('selection');
            onScrollToMeetups?.();
          }}
          className="mt-3 mx-auto min-h-[44px] px-4 inline-flex items-center gap-1.5 text-cap font-bold text-zine-inkMuted active:scale-[0.98] transition-transform cursor-pointer"
        >
          <span>Листай вниз к сходкам</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return cardInner;
};
