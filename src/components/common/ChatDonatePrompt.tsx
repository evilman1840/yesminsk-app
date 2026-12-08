import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Loader2 } from 'lucide-react';
import { track } from '../../analytics/runtime';
import { CARD_URL, CARD_URL_BY_RUB, DONATE_COPY, STAR_AMOUNTS } from '../../config/donate';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import {
  type ChatDonateKind,
  type ChatDonateVariant,
  snoozeChatDonateDone,
  snoozeChatDonateLater
} from '../../utils/chatDonate';
import { BottomSheet } from '../ui/BottomSheet';
import { SUPPORT_MESSAGE, ThanksSheet } from './DonateSheet';
import { useFund } from './FundBar';

const FEEDBACK_REASONS = ['Сейчас нет возможности', 'Неудобно переводить', 'Хочу понять, куда идут деньги', 'Просьба появилась не вовремя'];
const sourceFor = (kind: ChatDonateKind) => kind === 'direct' ? 'direct_chat' as const : 'meetup_chat' as const;

const MISHA_AVATAR = '/misha-questionnaire-v1.jpg';

const TIERS = [
  { name: 'Пончик', rub: 1 },
  { name: 'Тарелка', rub: 5 },
  { name: 'Коробка', rub: 10 },
  { name: 'Гора', rub: 30 }
] as const;

const num = (n: number) => (Math.round(n * 100) / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 });

const copyText = (kind: ChatDonateKind) =>
  kind === 'direct'
    ? {
        cue: 'Класс, разговор завязался!',
        envelopeSub: 'Класс, разговор завязался! У меня есть просьба к тебе'
      }
    : {
        cue: 'Класс, компания собирается!',
        envelopeSub: 'Класс, компания собирается! У меня есть просьба к тебе'
      };

/**
 * Деликатная строка-конверт внутри чата (вариант 1 в ленте или вариант 3 над полем ввода).
 * Фиксирует показ в PostHog один раз за открытие чата.
 */
export const ChatDonateEnvelope: React.FC<{
  kind: ChatDonateKind;
  variant: ChatDonateVariant;
  compact?: boolean;
  onOpen: () => void;
  onLater: () => void;
}> = ({ kind, variant, compact = false, onOpen, onLater }) => {
  const shownRef = useRef(false);
  const text = copyText(kind);

  useEffect(() => {
    if (shownRef.current) return;
    shownRef.current = true;
    track('gulyai_chat_donate_shown', {
      chat_donate_variant: variant,
      donation_source: sourceFor(kind), chat_donate_kind: kind
    });
  }, [kind, variant]);

  const handleOpen = () => {
    telegramService.haptic('light');
    track('gulyai_chat_donate_opened', {
      chat_donate_variant: variant,
      donation_source: sourceFor(kind), chat_donate_kind: kind
    });
    onOpen();
  };

  const handleLater = () => {
    telegramService.haptic('light');
    track('gulyai_chat_donate_later', {
      chat_donate_variant: variant,
      donation_source: sourceFor(kind), chat_donate_kind: kind
    });
    snoozeChatDonateLater();
    onLater();
  };

  return (
    <aside
      aria-label="Записка от автора ГУЛЯЙ Миши"
      className={`rounded-2xl border border-zine-mustard/50 bg-zine-cardElevated shadow-sm ${
        compact ? 'p-2.5' : 'my-2 p-3'
      }`}
      style={{
        backgroundImage: 'linear-gradient(125deg, rgb(var(--c-mustard) / 0.16), transparent 65%)'
      }}
    >
      <div className="flex items-center gap-2.5">
        <div className="relative h-10 w-10 shrink-0">
          <img
            src={MISHA_AVATAR}
            alt="Миша Спасатель"
            className="h-10 w-10 rounded-full border-2 border-zine-mustard/75 object-cover bg-zine-card"
            loading="lazy"
          />
          <span
            aria-hidden="true"
            className="absolute -right-1 -bottom-0.5 grid h-[18px] w-[18px] place-items-center rounded-full border border-zine-border bg-zine-cardElevated text-[10px] leading-none"
          >
            💛
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-serif text-[13.5px] font-bold leading-tight text-zine-ink">
            Записка от автора ГУЛЯЙ Миши
          </p>
          <p className="mt-0.5 text-cap leading-snug text-zine-inkMuted">{text.envelopeSub}</p>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={handleOpen}
          className="min-h-[44px] flex-1 rounded-zine-sm bg-zine-terracotta px-3 text-sm2 font-bold text-white transition-transform active:scale-[0.98] cursor-pointer"
        >
          Как поддержать ГУЛЯЙ!
        </button>
        <button
          type="button"
          onClick={handleLater}
          className="min-h-[44px] rounded-zine-sm border border-zine-border bg-zine-card px-3.5 text-sm2 font-semibold text-zine-inkMuted transition-transform active:scale-[0.98] cursor-pointer"
        >
          Позже
        </button>
      </div>
    </aside>
  );
};

/**
 * Нижняя шторка записки о донате по клику «Открыть».
 * Повторяет живую оплату из DonateSheet, трекает A/B вариант и тип чата.
 */
export const ChatDonateSheet: React.FC<{
  kind: ChatDonateKind;
  variant: ChatDonateVariant;
  onClose: () => void;
  onSnoozed: () => void;
}> = ({ kind, variant, onClose, onSnoozed }) => {
  const [tier, setTier] = useState(1); // 5 р. по умолчанию
  const [showOther, setShowOther] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [busyStars, setBusyStars] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(false);
  const [answer, setAnswer] = useState('');
  const [feedbackState, setFeedbackState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const submitFeedback = async () => {
    if (!answer.trim() || feedbackState === 'sending') return;
    setFeedbackState('sending');
    try {
      await api.sendSupportFeedback(answer);
      track('gulyai_donation_feedback_sent', { donation_source: sourceFor(kind) });
      setFeedbackState('sent');
    } catch {
      setFeedbackState('error');
    }
  };
  const [paidClicked, setPaidClicked] = useState(false);
  const [thanks, setThanks] = useState(false);
  const fund = useFund();
  const text = copyText(kind);

  const selected = TIERS[tier];
  const month = fund?.month;
  const filled = month ? Math.min(100, Math.round((month.raised / Math.max(1, month.goal)) * 100)) : null;

  const handleLater = () => {
    telegramService.haptic('light');
    track('gulyai_chat_donate_later', {
      chat_donate_variant: variant,
      donation_source: sourceFor(kind), chat_donate_kind: kind
    });
    snoozeChatDonateLater();
    onSnoozed();
    onClose();
  };

  const handleDone = () => {
    telegramService.haptic('success');
    track('gulyai_chat_donate_done', {
      chat_donate_variant: variant,
      donation_source: sourceFor(kind), chat_donate_kind: kind
    });
    track('gulyai_donation_self_reported', { donation_source: sourceFor(kind) });
    snoozeChatDonateDone();
    onSnoozed();
    setThanks(true);
  };

  const handleCardPay = (url: string, rub?: number) => {
    telegramService.haptic('medium');
    track('gulyai_chat_donate_checkout', {
      chat_donate_variant: variant,
      donation_source: sourceFor(kind), chat_donate_kind: kind,
      donation_method: 'card',
      ...(rub ? { donation_rub: rub } : {})
    });
    track('gulyai_donation_checkout', { donation_source: sourceFor(kind), donation_method: 'card' });
    setPaidClicked(true);
    telegramService.openLink(url);
  };

  const copyValue = async (value: string, method: 'erip' | 'phone') => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement('textarea');
      area.value = value;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    telegramService.haptic('success');
    track('gulyai_chat_donate_checkout', {
      chat_donate_variant: variant,
      donation_source: sourceFor(kind), chat_donate_kind: kind,
      donation_method: method
    });
    track('gulyai_donation_details_clicked', { donation_source: sourceFor(kind), donation_method: method });
    setPaidClicked(true);
    setCopied(value);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const donateStars = async (stars: number) => {
    track('gulyai_chat_donate_checkout', {
      chat_donate_variant: variant,
      donation_source: sourceFor(kind), chat_donate_kind: kind,
      donation_method: 'stars'
    });
    track('gulyai_donation_checkout', { donation_source: sourceFor(kind), donation_method: 'stars' });
    setPaidClicked(true);
    setError(null);
    setBusyStars(stars);
    try {
      const { url } = await api.createDonateInvoice(stars);
      const status = await telegramService.openInvoice(url);
      if (status === 'paid') {
        handleDone();
      }
    } catch (err: any) {
      setError(err?.message || 'Не получилось открыть оплату');
    } finally {
      setBusyStars(null);
    }
  };

  if (thanks) {
    return <ThanksSheet onClose={onClose} source={sourceFor(kind)} markSupporting />;
  }

  if (feedback) return (
    <BottomSheet title="Что мешает поддержать?" onClose={onClose}>
      {feedbackState === 'sent' ? (
        <p className="p-3 text-zine-ink">Спасибо за ответ 💛 Я прочту его и подумаю, что улучшить. 🤗 Миша</p>
      ) : (
        <div className="space-y-2">
          <p className="text-sm2 text-zine-ink">Мне придёт только твой ответ, без имени. Собеседник его не увидит. 🤗 Миша</p>
          {FEEDBACK_REASONS.map(reason => (
            <button key={reason} type="button" aria-pressed={answer === reason} onClick={() => setAnswer(reason)} className="block w-full min-h-11 px-3 text-left rounded-zine-sm border border-zine-border aria-pressed:border-zine-terracotta">
              {reason}
            </button>
          ))}
          <textarea aria-label="Твой ответ" placeholder="Или напиши своими словами" value={answer} onChange={event => setAnswer(event.target.value)} maxLength={500} className="w-full p-3 rounded-zine-sm border border-zine-border bg-zine-card" />
          {feedbackState === 'error' && <p role="alert" className="text-sm2 text-zine-danger">Ответ не отправился. Попробуй ещё раз.</p>}
          <button onClick={submitFeedback} disabled={!answer.trim() || feedbackState === 'sending'} className="w-full min-h-11 rounded-zine-sm bg-zine-terracotta text-white font-bold disabled:opacity-50">
            {feedbackState === 'sending' ? 'Отправляю…' : 'Отправить анонимно'}
          </button>
          <button onClick={onClose} className="w-full min-h-11 text-sm2 text-zine-inkMuted">Пропустить</button>
        </div>
      )}
    </BottomSheet>
  );

  return (
    <BottomSheet title="Записка от Миши 💛" onClose={handleLater}>
      <div className="space-y-3">
        {/* Шапка с портретом Миши и живым контекстом */}
        <div className="flex items-center gap-3">
          <div className="relative h-12 w-12 shrink-0">
            <img
              src={MISHA_AVATAR}
              alt="Миша Спасатель"
              className="h-12 w-12 rounded-full border-2 border-zine-mustard/80 object-cover bg-zine-card"
            />
            <span
              aria-hidden="true"
              className="absolute -right-1 -bottom-0.5 grid h-5 w-5 place-items-center rounded-full border border-zine-border bg-zine-cardElevated text-[11px] leading-none"
            >
              🍩
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-hand text-[22px] font-bold leading-none text-zine-terracotta">{text.cue}</p>
            <p className="mt-1 text-cap font-semibold text-zine-inkMuted">Делаю ГУЛЯЙ один, но давай ВМЕСТЕ?</p>
          </div>
        </div>

        {/* Основная просьба */}
        <div className="rounded-zine border border-zine-mustard/35 bg-zine-card/65 p-3.5">
          <p className="font-serif text-[16px] font-semibold leading-snug text-zine-ink">
            {SUPPORT_MESSAGE}
          </p>
          <p className="mt-1 font-hand text-[22px] font-bold leading-none text-zine-inkMuted">
            🤗 Миша Спасатель
          </p>
        </div>

        {/* Живая шкала Печки */}
        <div className="rounded-zine-sm bg-zine-card px-3 py-2.5">
          {month && filled !== null ? (
            <>
              <div className="flex items-baseline justify-between gap-2 text-cap">
                <b className="text-zine-ink">Печка сыта на {filled}%</b>
                <span className="text-zine-inkMuted">
                  {num(month.raised)} из {num(month.goal)} р.
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zine-border" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-zine-mustard to-zine-terracotta transition-all"
                  style={{ width: `${filled}%` }}
                />
              </div>
            </>
          ) : (
            <div className="h-6 animate-pulse rounded bg-zine-border/60" aria-label="Загружаю цель месяца" />
          )}
          <p className="mt-1.5 text-[11.5px] text-zine-inkMuted">
            ГУЛЯЙ! уже поддержали больше 80 человек. Многие помогают каждую неделю.
          </p>
        </div>

        {/* Быстрые суммы в 1 тап */}
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Выбор суммы доната">
          {TIERS.map((t, i) => (
            <button
              key={t.rub}
              type="button"
              aria-pressed={tier === i}
              onClick={() => {
                telegramService.haptic('selection');
                setTier(i);
              }}
              className={`min-h-[48px] rounded-zine-sm border-2 px-1 py-1.5 flex flex-col items-center justify-center transition-colors active:scale-[0.98] cursor-pointer ${
                tier === i
                  ? 'border-zine-terracotta bg-zine-terracotta/12 text-zine-terracotta'
                  : 'border-zine-border bg-zine-card text-zine-ink'
              }`}
            >
              <span className="text-sm2 font-extrabold leading-tight">{t.rub} р.</span>
              <span className="text-[11px] leading-tight text-zine-inkMuted">{t.name}</span>
            </button>
          ))}
        </div>

        {/* Главная кнопка оплаты */}
        <button
          type="button"
          onClick={() => handleCardPay(CARD_URL_BY_RUB[selected.rub] || CARD_URL, selected.rub)}
          className="w-full min-h-[52px] rounded-zine-sm bg-zine-terracotta py-2 text-white transition-transform active:scale-[0.98] cursor-pointer"
        >
          <span className="block text-body font-bold">Поддержать картой · {selected.rub} р.</span>
          <span className="block text-[11.5px] font-medium opacity-90">онлайн на карту</span>
        </button>

        <button
        type="button"
        onClick={() => {
          const erip = DONATE_COPY.find(item => item.method === 'erip');
          if (erip) void copyValue(erip.copy, 'erip');
        }}
        className="w-full min-h-14 rounded-zine-sm border border-zine-terracotta text-zine-terracotta font-bold active:scale-[0.98] transition-transform"
      >
        {copied && DONATE_COPY.some(item => item.method === 'erip' && item.copy === copied) ? 'Реквизиты ЕРИП скопированы ✓' : 'Поддержать через ЕРИП'}
      </button>
        {copied && DONATE_COPY.some(item => item.method === 'erip' && item.copy === copied) && (
          <p className="text-cap text-zine-inkMuted">Открой ЕРИП в своём банке и вставь скопированные реквизиты.</p>
        )}
        {/* Другие способы: своя сумма, ЕРИП, телефон, звёзды */}
        <div>
          <button
            type="button"
            aria-expanded={showOther}
            onClick={() => {
              telegramService.haptic('light');
              if (!showOther) track('gulyai_donation_methods_opened', { donation_source: sourceFor(kind) });
              setShowOther((v) => !v);
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-1 text-sm2 font-semibold text-zine-inkMuted cursor-pointer"
          >
            <span>Другая сумма, телефон, звёзды</span>
            <ChevronDown size={17} className={`transition-transform ${showOther ? 'rotate-180' : ''}`} />
          </button>

          {showOther && (
            <div className="mt-1.5 space-y-2">
              <button
                type="button"
                onClick={() => handleCardPay(CARD_URL)}
                className="flex min-h-[46px] w-full items-center justify-between rounded-zine-sm border border-zine-border bg-zine-card px-3.5 text-left text-sm2 font-bold text-zine-terracotta active:scale-[0.99] transition-transform cursor-pointer"
              >
                <span>💳 Ввести свою сумму картой</span>
                <span>→</span>
              </button>

              {DONATE_COPY.filter(item => item.method !== "erip").map((item) => {
                const isCopied = copied === item.copy;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => void copyValue(item.copy, item.method)}
                    className="flex w-full items-center gap-3 rounded-zine-sm bg-zine-card p-3 text-left transition-transform active:scale-[0.99] cursor-pointer"
                  >
                    <span className="text-[22px] leading-none">{item.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm2 font-bold text-zine-ink">{item.title}</span>
                      <span className="block break-all text-cap text-zine-inkMuted">
                        {isCopied ? 'Скопировано ✓' : item.shown}
                      </span>
                    </span>
                    {isCopied ? (
                      <Check size={19} strokeWidth={3} className="shrink-0 text-zine-sage" />
                    ) : (
                      <Copy size={19} className="shrink-0 text-zine-inkMuted" />
                    )}
                  </button>
                );
              })}

              <div className="rounded-zine-sm bg-zine-card p-3">
                <p className="text-sm2 font-bold text-zine-ink">⭐ Звёзды Telegram</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {STAR_AMOUNTS.map((stars) => (
                    <button
                      key={stars}
                      type="button"
                      disabled={busyStars !== null}
                      onClick={() => void donateStars(stars)}
                      className="flex min-h-[44px] items-center justify-center rounded-zine-sm border border-zine-mustard/35 bg-zine-mustard/15 text-sm2 font-bold text-zine-ink transition-transform active:scale-[0.98] cursor-pointer"
                    >
                      {busyStars === stars ? <Loader2 size={18} className="animate-spin" /> : stars}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-zine-sm bg-zine-danger/10 p-3 text-sm2 text-zine-danger">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Подтверждение перевода или пауза на 1 час */}
        {paidClicked ? (
          <button
            type="button"
            onClick={handleDone}
            className="min-h-[48px] w-full rounded-zine-sm border-2 border-zine-terracotta text-body font-bold text-zine-terracotta transition-transform active:scale-[0.98] cursor-pointer"
          >
            Готово, перевод сделан ✓
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleLater}
              className="min-h-[44px] px-2 text-sm2 font-semibold text-zine-inkMuted cursor-pointer"
            >
              Позже
            </button>
            <button
              type="button"
              onClick={handleDone}
              className="min-h-[44px] px-2 text-cap font-semibold text-zine-inkMuted underline underline-offset-2 cursor-pointer"
            >
              Я уже поддерживаю 🍩
            </button>
          </div>
        )}
        {kind === 'direct' && !paidClicked && (
          <button className="w-full min-h-11 text-sm2 text-zine-inkMuted underline" onClick={() => {
            track('gulyai_donation_feedback_opened', { donation_source: sourceFor(kind) });
            setFeedback(true);
          }}>Что мешает поддержать? Ответить анонимно</button>
        )}
      </div>
    </BottomSheet>
  );
};
