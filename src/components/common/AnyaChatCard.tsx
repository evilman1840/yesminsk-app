import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronDown, ChevronUp, Loader2, Sparkles } from 'lucide-react';
import type { AnyaChatNoteView, AnyaChatRoundView, AnyaVibeChoice } from '../../types';
import { telegramService } from '../../services/telegram';

export interface AnyaChatCardProps {
  note: AnyaChatNoteView;
  peerName: string;
  hasMessages: boolean;
  onSelectChoice: (choice: 0 | 1) => Promise<void>;
  onNextRound: () => Promise<void>;
  onAnswerVibe: (answer: AnyaVibeChoice) => Promise<void>;
}

const POSE_IMG: Record<'envelope' | 'leave', string> = {
  envelope: '/iskra/envelope.png',
  leave: '/iskra/leave.png'
};

const VIBE_OPTIONS: { id: AnyaVibeChoice; label: string }[] = [
  { id: 'friends', label: '👋 Хочу пообщаться по-дружески' },
  { id: 'more', label: '🙂 Интересно, может ли быть что-то большее' },
  { id: 'unsure', label: 'Пока не знаю' }
];

const RoundHistoryItem: React.FC<{ round: AnyaChatRoundView; peerName: string }> = ({ round, peerName }) => {
  const myText = round.myChoice !== null ? round.options[round.myChoice] : '';
  const peerText = round.peerChoice !== null ? round.options[round.peerChoice] : '';

  return (
    <div className="rounded-zine-sm border border-zine-border/70 bg-zine-cardElevated p-3 space-y-1.5">
      <p className="text-cap font-bold text-zine-inkMuted">
        Записка {round.index + 1} из {round.total}
      </p>
      <p className="font-serif text-sm2 font-bold text-zine-ink leading-snug">{round.question}</p>
      {round.sameChoice ? (
        <p className="text-cap font-semibold text-zine-sage">
          ✨ Оба выбрали: {myText}
        </p>
      ) : (
        <div className="space-y-1 text-cap text-zine-ink">
          <p>
            <span className="font-bold text-zine-sage">Ты:</span> {myText}
          </p>
          <p>
            <span className="font-bold text-zine-terracotta">{peerName}:</span> {peerText}
          </p>
        </div>
      )}
    </div>
  );
};

export const AnyaChatCard: React.FC<AnyaChatCardProps> = ({
  note,
  peerName,
  hasMessages,
  onSelectChoice,
  onNextRound,
  onAnswerVibe
}) => {
  const reducedMotion = useReducedMotion();
  const [busyChoice, setBusyChoice] = useState<0 | 1 | null>(null);
  const [busyNext, setBusyNext] = useState(false);
  const [busyVibe, setBusyVibe] = useState<AnyaVibeChoice | null>(null);
  const [editingVibe, setEditingVibe] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [expandedInChat, setExpandedInChat] = useState(false);

  const { currentRound, vibePrompt } = note;
  const anyInteraction =
    note.completedCount > 0 || currentRound.myChoice !== null || currentRound.peerAnswered;

  // Если люди сразу начали переписываться, даже не нажав ни разу на записку - тихо убираем карточку
  if (hasMessages && !anyInteraction) {
    return null;
  }

  // В активной переписке сворачиваем записку Ани в компактную тёплую закладку наверху чата
  if (hasMessages && !expandedInChat) {
    const badgeText = currentRound.revealed
      ? `${note.completedCount} из ${note.totalRounds}`
      : currentRound.myChoice !== null
        ? 'ждём ответ'
        : 'твой ход';

    return (
      <button
        type="button"
        onClick={() => {
          telegramService.haptic('light');
          setExpandedInChat(true);
        }}
        className="flex min-h-[48px] w-full items-center gap-2.5 rounded-zine border border-zine-border/80 bg-zine-card px-3.5 py-2 text-left transition-transform active:scale-[0.99] cursor-pointer"
      >
        <img
          src={POSE_IMG.leave}
          alt="Аня"
          className="h-10 w-8 shrink-0 object-contain drop-shadow-sm"
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm2 font-bold text-zine-ink">📝 Записка Ани</span>
            <span className="shrink-0 rounded-full bg-zine-terracotta/15 px-2 py-0.5 text-[11px] font-bold text-zine-terracotta">
              {badgeText}
            </span>
          </span>
          <span className="block truncate text-cap text-zine-inkMuted">
            {currentRound.question}
          </span>
        </span>
        <ChevronDown size={18} className="shrink-0 text-zine-inkMuted" />
      </button>
    );
  }

  const handleChoice = async (choice: 0 | 1) => {
    if (busyChoice !== null || currentRound.myChoice !== null) return;
    setBusyChoice(choice);
    telegramService.haptic('selection');
    try {
      await onSelectChoice(choice);
    } finally {
      setBusyChoice(null);
    }
  };

  const handleNext = async () => {
    if (busyNext || !note.canNextRound) return;
    setBusyNext(true);
    telegramService.haptic('light');
    try {
      await onNextRound();
    } finally {
      setBusyNext(false);
    }
  };

  const handleVibe = async (ans: AnyaVibeChoice) => {
    if (busyVibe !== null) return;
    setBusyVibe(ans);
    telegramService.haptic('selection');
    try {
      await onAnswerVibe(ans);
      setEditingVibe(false);
    } finally {
      setBusyVibe(null);
    }
  };

  const speechText = (() => {
    if (currentRound.revealed) {
      if (note.allRoundsDone) {
        return 'Три записки позади - вы уже немало узнали друг о друге! Дальше слово за вами, а я ухожу пить чай. Ловите обнимашки 🤗';
      }
      return 'Ответы открыла - отличная зацепка для старта! Я ухожу за чаем, пишите друг другу внизу 🤗';
    }
    if (currentRound.myChoice !== null) {
      return `Твой выбор в конверте! В боте уже ушло уведомление - как только ${peerName} ответит, сразу открою оба варианта ✨`;
    }
    if (currentRound.peerAnswered) {
      return `${peerName} уже с ответом внутри конверта! Нажми свой вариант, чтобы сразу открыть оба ✨`;
    }
    if (currentRound.index > 0) {
      return `Достала записку №${currentRound.index + 1}! Ответьте по одному нажатию, и сравним ваши варианты 🤗`;
    }
    return note.introNote;
  })();

  const pose = note.pose;

  return (
    <div className="space-y-2.5">
      {hasMessages && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              setExpandedInChat(false);
            }}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-zine-card px-3 text-cap font-bold text-zine-inkMuted active:scale-95 transition-transform cursor-pointer"
          >
            <span>Свернуть записку Ани</span>
            <ChevronUp size={15} />
          </button>
        </div>
      )}

      {/* Живая Аня БЕЗ фоновой коробки прямо на бумаге чата + её речевое облачко */}
      <div className="flex items-end gap-2 px-0.5 pt-1">
        <motion.div
          animate={reducedMotion ? undefined : { y: [0, -3.5, 0] }}
          transition={reducedMotion ? undefined : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          className="relative h-[136px] w-[104px] shrink-0 select-none pointer-events-none"
        >
          <img
            src={POSE_IMG.envelope}
            alt="Аня протягивает записку"
            aria-hidden={pose !== 'envelope'}
            className={`absolute inset-0 h-full w-full object-contain drop-shadow-[0_8px_16px_rgba(43,38,35,0.2)] transition-all duration-200 ${
              pose === 'envelope' ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
            }`}
          />
          <img
            src={POSE_IMG.leave}
            alt="Аня улыбается через плечо и уходит"
            aria-hidden={pose !== 'leave'}
            className={`absolute inset-0 h-full w-full object-contain drop-shadow-[0_8px_16px_rgba(43,38,35,0.2)] transition-all duration-200 ${
              pose === 'leave' ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
            }`}
          />
        </motion.div>

        <div className="relative mb-2 min-w-0 flex-1 rounded-2xl rounded-bl-md border border-zine-border bg-zine-cardElevated p-3 shadow-zine-sm">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-zine-terracotta/15 px-2.5 py-0.5 text-[12px] font-bold text-zine-terracotta">
              ✨ Аня · (НЕ)Сводник
            </span>
          </div>
          <p className="text-cap leading-snug text-zine-ink">{speechText}</p>
        </div>
      </div>

      {/* Свёрнутая история предыдущих сыгранных раундов */}
      {note.history.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              setHistoryOpen((v) => !v);
            }}
            className="flex min-h-[44px] w-full items-center justify-between rounded-zine-sm border border-zine-border/70 bg-zine-card px-3.5 text-cap font-bold text-zine-inkMuted transition-transform active:scale-[0.99] cursor-pointer"
          >
            <span>Предыдущие записки ({note.history.length})</span>
            {historyOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          {historyOpen && (
            <div className="mt-2 space-y-2">
              {note.history.map((r) => (
                <RoundHistoryItem key={r.index} round={r} peerName={peerName} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Основная бумажная карточка текущей записки */}
      <div className="rounded-zine border border-zine-border bg-zine-card p-4 shadow-zine-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-hand text-lead font-bold text-zine-terracotta">
            Записка {currentRound.index + 1} из {currentRound.total} · 50 на 50
          </span>
          {currentRound.isRomantic && (
            <span className="rounded-full bg-[#C77D86]/15 px-2.5 py-0.5 text-[12px] font-bold text-[#B35D68] dark:text-[#E5A3AC]">
              ❤️ Про симпатию
            </span>
          )}
        </div>

        <p className="font-serif text-body font-bold leading-snug text-zine-ink">
          {currentRound.question}
        </p>

        {/* Варианты ответа ДО раскрытия */}
        {!currentRound.revealed && (
          <div className="space-y-2 pt-0.5">
            {([0, 1] as const).map((idx) => {
              const label = currentRound.options[idx];
              const isMine = currentRound.myChoice === idx;
              const otherPicked = currentRound.myChoice !== null && !isMine;
              const loadingThis = busyChoice === idx;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={currentRound.myChoice !== null || busyChoice !== null}
                  onClick={() => void handleChoice(idx)}
                  className={`flex min-h-[52px] w-full items-center justify-between gap-2.5 rounded-zine-sm border px-3.5 py-3 text-left text-sm2 font-semibold leading-snug transition-transform active:scale-[0.98] ${
                    isMine
                      ? 'border-zine-sage bg-zine-sage/15 text-zine-ink'
                      : otherPicked
                        ? 'border-zine-border/60 bg-zine-cardElevated/50 text-zine-inkMuted opacity-65'
                        : 'border-zine-border bg-zine-cardElevated text-zine-ink cursor-pointer'
                  }`}
                >
                  <span className="flex-1">{label}</span>
                  {loadingThis ? (
                    <Loader2 size={18} className="shrink-0 animate-spin text-zine-terracotta" />
                  ) : isMine ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zine-sage/25 px-2 py-0.5 text-[11px] font-bold text-zine-ink">
                      <Check size={13} />
                      <span>Твой выбор</span>
                    </span>
                  ) : null}
                </button>
              );
            })}

            <p className="pt-0.5 text-center text-cap text-zine-inkMuted">
              {currentRound.myChoice !== null
                ? `Оба ответа откроются, как только ответит ${peerName}`
                : currentRound.peerAnswered
                  ? `${peerName} уже ждёт твой вариант, чтобы открыть ответы`
                  : `${peerName} получит уведомление в боте, как только ты выберешь вариант`}
            </p>
          </div>
        )}

        {/* Результат ПОСЛЕ ответа обоих участников */}
        {currentRound.revealed && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 350, damping: 30 }}
            className="space-y-2.5 pt-0.5"
          >
            {currentRound.sameChoice && currentRound.myChoice !== null ? (
              <div className="rounded-zine-sm border border-zine-sage/45 bg-zine-sage/15 p-3">
                <p className="text-cap font-bold text-zine-sage">✨ Вы оба выбрали одно и то же:</p>
                <p className="mt-1 text-sm2 font-bold leading-snug text-zine-ink">
                  {currentRound.options[currentRound.myChoice]}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {currentRound.myChoice !== null && (
                  <div className="rounded-zine-sm border border-zine-sage/40 bg-zine-sage/15 px-3 py-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-zine-sage">Ты:</p>
                    <p className="mt-0.5 text-sm2 font-semibold leading-snug text-zine-ink">
                      {currentRound.options[currentRound.myChoice]}
                    </p>
                  </div>
                )}
                {currentRound.peerChoice !== null && (
                  <div className="rounded-zine-sm border border-zine-terracotta/35 bg-zine-terracotta/10 px-3 py-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-zine-terracotta">
                      {peerName}:
                    </p>
                    <p className="mt-0.5 text-sm2 font-semibold leading-snug text-zine-ink">
                      {currentRound.options[currentRound.peerChoice]}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Зацепка для разговора + Монетка Ани */}
            <div className="rounded-zine-sm border border-zine-border bg-zine-cardElevated p-3 space-y-1.5">
              {currentRound.hook && (
                <p className="text-sm2 font-semibold leading-snug text-zine-ink">
                  💬 {currentRound.hook}
                </p>
              )}
              {note.coinFirstMove && (
                <p className="text-cap text-zine-inkMuted leading-snug">
                  {note.coinFirstMove === 'me'
                    ? '🪙 Монетка Ани: первый вопрос в чате за тобой!'
                    : '🪙 Монетка Ани: первый ход за собеседником, но можешь смело написать раньше 🙂'}
                </p>
              )}
            </div>

            {currentRound.meetupHint && (
              <div className="rounded-zine-sm border border-zine-mustard/35 bg-zine-mustard/15 px-3 py-2.5 text-cap font-semibold leading-snug text-zine-ink">
                ☕ {currentRound.meetupHint}
              </div>
            )}

            {/* Кнопка «Ещё вопрос» (до 3 раундов, не конкурирует с полем ввода внизу) */}
            {note.canNextRound && (
              <button
                type="button"
                disabled={busyNext}
                onClick={() => void handleNext()}
                className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-full border border-zine-terracotta/40 bg-zine-cardElevated px-4 text-sm2 font-bold text-zine-terracotta transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-60"
              >
                {busyNext ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <>
                    <Sparkles size={16} />
                    <span>
                      Ещё вопрос от Ани ({note.activeRound + 2} из {note.totalRounds})
                    </span>
                  </>
                )}
              </button>
            )}
          </motion.div>
        )}
      </div>

      {/* Бережный тайный вопрос про симпатию после 2-го завершённого раунда */}
      {vibePrompt.show && (
        <div className="rounded-zine border border-[#C77D86]/40 bg-[#C77D86]/10 p-3.5 space-y-2.5">
          {vibePrompt.mutualMore ? (
            <div className="space-y-1">
              <p className="text-sm2 font-bold text-zine-ink leading-snug">
                ❤️ Секрет от Ани: вы оба отметили, что открыты к чему-то большему!
              </p>
              <p className="text-cap text-zine-inkMuted leading-snug">
                Эту подсказку видите только вы вдвоём. В 3-й записке я припасла тёплый вопрос про свидание 🤗
              </p>
            </div>
          ) : vibePrompt.myAnswer && !editingVibe ? (
            <div className="flex items-center justify-between gap-2">
              <p className="text-cap text-zine-ink leading-snug">
                🤫 Твой ответ сохранён у Ани в секрете. Вопросы про отношения появятся, только если вам обоим это интересно.
              </p>
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  setEditingVibe(true);
                }}
                className="min-h-[40px] shrink-0 rounded-full px-2.5 text-cap font-bold text-zine-terracotta underline underline-offset-4 active:scale-95 cursor-pointer"
              >
                Изменить
              </button>
            </div>
          ) : (
            <>
              <p className="text-sm2 font-bold leading-snug text-zine-ink">
                Тебе хочется пока просто пообщаться по-дружески или интересно, может ли между вами появиться симпатия?
              </p>
              <div className="space-y-1.5">
                {VIBE_OPTIONS.map((opt) => {
                  const selected = vibePrompt.myAnswer === opt.id;
                  const loading = busyVibe === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={busyVibe !== null}
                      onClick={() => void handleVibe(opt.id)}
                      className={`flex min-h-[46px] w-full items-center justify-between rounded-zine-sm border px-3.5 py-2 text-left text-sm2 font-semibold transition-transform active:scale-[0.98] cursor-pointer ${
                        selected
                          ? 'border-zine-terracotta bg-zine-terracotta/15 text-zine-ink'
                          : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {loading ? <Loader2 size={16} className="shrink-0 animate-spin text-zine-terracotta" /> : null}
                    </button>
                  );
                })}
              </div>
              <p className="text-[12px] leading-snug text-zine-inkMuted">
                {peerName} тоже ответит только за себя. Ответы строго в секрете - вопросы про отношения появятся, только если вам обоим это интересно.
              </p>
            </>
          )}
        </div>
      )}

      {!hasMessages && (
        <p className="pt-0.5 text-center text-cap text-zine-inkMuted">
          Личный Telegram скрыт - можно в любой момент просто написать своими словами ниже
        </p>
      )}
    </div>
  );
};
