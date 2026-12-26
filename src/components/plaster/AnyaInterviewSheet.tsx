import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { AnyaPlasterOwn, Gender } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { useBackButton } from '../../hooks/useTelegram';
import { PhoenixWingIcon } from './AnyaPlasterOverlay';

interface AnyaInterviewSheetProps {
  gender: Gender;
  initialOpenToSerious?: boolean;
  initialOpenToCasual?: boolean;
  onCompleted: (result: {
    anyaPlaster: AnyaPlasterOwn;
    openToSerious?: boolean;
    openToCasual?: boolean;
  }) => void;
  onClose: () => void;
}

const FRIEND_CHIPS = [
  'Сразу подхватываю живую идею и еду',
  'Сначала спокойно уточняю детали и план',
  'Пока друзей рядом нет и так не звали - как раз ищу своих людей'
];

const VIBE_CHIPS = [
  'Стесняюсь писать первым шагом, но вживую быстро оттаиваю',
  'Люблю камерные встречи вдвоём или втроём без шумных толп',
  'Легко собираю компанию, но хочется иногда просто прийти в готовый план'
];

export const AnyaInterviewSheet: React.FC<AnyaInterviewSheetProps> = ({
  gender,
  initialOpenToSerious = false,
  initialOpenToCasual = false,
  onCompleted,
  onClose
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [openToSerious, setOpenToSerious] = useState(Boolean(initialOpenToSerious));
  const [openToCasual, setOpenToCasual] = useState(Boolean(initialOpenToCasual));
  const [boundariesAck, setBoundariesAck] = useState(false);

  const [friendAnswer, setFriendAnswer] = useState('');
  const [vibeAnswer, setVibeAnswer] = useState('');
  const [seriousAnswer, setSeriousAnswer] = useState('');
  const [casualAnswer, setCasualAnswer] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [donePlaster, setDonePlaster] = useState<AnyaPlasterOwn | null>(null);

  useBackButton(onClose);

  const appendChip = (current: string, chip: string, setter: (v: string) => void) => {
    telegramService.haptic('light');
    if (current.includes(chip)) return;
    setter(current.trim() ? `${current.trim()}. ${chip}` : chip);
  };

  const handleSubmit = async () => {
    if (!friendAnswer.trim() && !vibeAnswer.trim()) {
      setError('Выбери хотя бы один вариант или напиши пару слов о себе');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.submitAnyaInterview({
        openToSerious,
        openToCasual,
        boundariesAck,
        friendAnswer: friendAnswer.trim(),
        vibeAnswer: vibeAnswer.trim(),
        seriousAnswer: openToSerious ? seriousAnswer.trim() : '',
        casualAnswer: openToCasual ? casualAnswer.trim() : ''
      });
      if (res.ok && res.anyaPlaster) {
        telegramService.haptic('success');
        setDonePlaster(res.anyaPlaster);
        setStep(4);
        onCompleted({
          anyaPlaster: res.anyaPlaster,
          openToSerious: res.openToSerious,
          openToCasual: res.openToCasual
        });
      } else {
        setError('Не удалось собрать пластырь, попробуй ещё раз');
      }
    } catch (e: any) {
      setError(e?.message || 'Аня не смогла ответить, попробуй ещё раз');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[88] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="2-минутное интервью с Аней"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border flex flex-col overflow-hidden shadow-2xl"
        style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="w-10 h-1 rounded-full bg-zine-border mx-auto mt-2.5 shrink-0" />
        <header className="px-4 pt-2 pb-2.5 flex items-center justify-between gap-2 shrink-0 border-b border-zine-border/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/anya-plaster/anya-avatar.webp"
              alt="Аня"
              className="w-9 h-9 rounded-full object-cover border border-zine-terracotta shrink-0"
            />
            <div className="min-w-0">
              <p className="text-cap font-extrabold uppercase tracking-wide text-zine-terracotta">
                {step < 4 ? `Интервью с Аней · Шаг ${step} из 3` : 'Готово!'}
              </p>
              <p className="text-sm2 font-bold text-zine-ink truncate">
                Пластырь и значок <PhoenixWingIcon size={15} /> с крылом
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="w-10 h-10 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
          {step === 1 && (
            <>
              <h3 className="font-serif font-bold text-[18px] leading-snug whitespace-nowrap truncate">
                Кого ты хочешь найти в ГУЛЯЙ! сейчас?
              </h3>
              <p className="text-sm2 text-zine-inkMuted">
                Уточним цели перед вопросами Ани, чтобы настроить твою анкету и приватность честно.
              </p>

              <div className="space-y-2.5">
                <div className="rounded-zine-sm bg-zine-cardElevated border-2 border-zine-sage p-3.5 flex items-start gap-3">
                  <span className="text-xl leading-none">🤝</span>
                  <div>
                    <p className="font-bold text-body">Дружба и живые компании</p>
                    <p className="text-cap text-zine-inkMuted mt-0.5">Основа ГУЛЯЙ! · включено всегда</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    setOpenToSerious((v) => !v);
                  }}
                  className={`w-full text-left rounded-zine-sm p-3.5 border-2 flex items-start gap-3 cursor-pointer transition-colors ${
                    openToSerious
                      ? 'bg-[#C77D86]/12 border-[#C77D86]'
                      : 'bg-zine-cardElevated border-zine-border'
                  }`}
                >
                  <span className="text-xl leading-none">❤️</span>
                  <div className="flex-1 min-w-0">
                    <span className="inline-block text-cap font-extrabold text-[#9A4A54] dark:text-[#EA9DA7] whitespace-nowrap">
                      ❤️ Серьёзные отношения · взаимно
                    </span>
                    <p className="text-cap text-zine-inkMuted mt-0.5">
                      Увидят только те люди, кто тоже выбрал серьёзные отношения.
                    </p>
                  </div>
                  <span className="text-sm2 font-extrabold">{openToSerious ? '✓' : '+'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    setOpenToCasual((v) => !v);
                  }}
                  className={`w-full text-left rounded-zine-sm p-3.5 border-2 flex items-start gap-3 cursor-pointer transition-colors ${
                    openToCasual
                      ? 'bg-zine-terracotta/10 border-zine-terracotta'
                      : 'bg-zine-cardElevated border-zine-border'
                  }`}
                >
                  <span className="text-xl leading-none">🔥</span>
                  <div className="flex-1 min-w-0">
                    <span className="inline-block text-cap font-extrabold text-zine-terracotta whitespace-nowrap">
                      🔥 Без обязательств · только в чате
                    </span>
                    <p className="text-cap text-zine-inkMuted mt-0.5">
                      Скрыто из анкеты и ленты: откроется только в личном чате при взаимном выборе.
                    </p>
                  </div>
                  <span className="text-sm2 font-extrabold">{openToCasual ? '✓' : '+'}</span>
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h3 className="font-serif font-bold text-[19px] leading-snug">
                Короткая договорённость о границах
              </h3>
              {gender === 'male' ? (
                <div className="rounded-zine bg-zine-cardElevated border border-zine-terracotta/35 p-4 space-y-2.5 text-sm2">
                  <p className="font-bold text-zine-ink">🛡 Важное правило для мужчин в ГУЛЯЙ!</p>
                  <p>
                    Пожалуйста, уважай границы девушек: не приставай и не предлагай отношения любого рода, если у вас нет взаимной отметки <b>❤️ Серьёзные отношения</b> или <b>🔥 Без обязательств</b> (напомним, что 🔥 видно лишь в чате при совпадении у обоих).
                  </p>
                  <p className="font-semibold text-zine-terracotta">
                    При жалобе от девушки на приставания, непристойности или грубость аккаунт получает бан.
                  </p>
                </div>
              ) : gender === 'female' ? (
                <div className="rounded-zine bg-zine-cardElevated border border-zine-sage/45 p-4 space-y-2.5 text-sm2">
                  <p className="font-bold text-zine-ink">🛡 Вместе делаем ГУЛЯЙ! спокойнее и безопаснее</p>
                  <p>
                    Пожалуйста, не терпи дискомфорт: если кто-то пишет непристойности, грубит или навязчиво пристаёт без взаимных отметок <b>❤️</b> / <b>🔥</b> - сразу нажимай <b>«⚠️ Пожаловаться»</b> в анкете или чате.
                  </p>
                  <p className="font-semibold text-zine-sage">
                    Мы оперативно блокируем нарушителей - только так мы вместе сохраним тёплую и безопасную атмосферу.
                  </p>
                </div>
              ) : (
                <div className="rounded-zine bg-zine-cardElevated border border-zine-border p-4 space-y-2.5 text-sm2">
                  <p className="font-bold text-zine-ink">🛡 Уважение чужих границ - основа ГУЛЯЙ!</p>
                  <p>
                    Не предлагай отношения без взаимной отметки <b>❤️</b> или <b>🔥</b> (видно только в чате при совпадении у обоих). На грубость и приставания всегда нажимай <b>«⚠️ Пожаловаться»</b> - за такие нарушения аккаунт получает бан.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  setBoundariesAck((v) => !v);
                }}
                className={`w-full min-h-[48px] px-4 rounded-zine-sm border-2 font-bold text-sm2 flex items-center gap-3 cursor-pointer ${
                  boundariesAck
                    ? 'bg-zine-sage/15 border-zine-sage text-zine-ink'
                    : 'bg-zine-cardElevated border-zine-border text-zine-ink'
                }`}
              >
                <span className="w-6 h-6 rounded-full border-2 border-zine-sage flex items-center justify-center shrink-0">
                  {boundariesAck ? '✓' : ''}
                </span>
                <span className="text-left">Понимаю и поддерживаю уважение границ</span>
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <p className="text-sm2 text-zine-inkMuted">Первые два ответа и интересы могут получить Google Gemini или Anthropic. Не указывай имена, контакты и адреса. Ответы об отношениях остаются в ГУЛЯЙ!</p>
              <div className="space-y-2">
                <label className="block font-serif font-bold text-[16px]">
                  1. Если позовут встретиться в последний момент, как обычно реагируешь?
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {FRIEND_CHIPS.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => appendChip(friendAnswer, ch, setFriendAnswer)}
                      className="px-3 py-1.5 rounded-full bg-zine-card border border-zine-border text-cap font-semibold text-left cursor-pointer active:scale-[0.98]"
                    >
                      + {ch}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={friendAnswer}
                  onChange={(e) => setFriendAnswer(e.target.value)}
                  placeholder="Напиши своими словами или нажми на вариант выше..."
                  className="w-full rounded-xl bg-zine-cardElevated border border-zine-border p-3 text-sm2 text-zine-ink"
                />
              </div>

              <div className="space-y-2">
                <label className="block font-serif font-bold text-[16px]">
                  2. Что тебе откликается в живом общении и людях?
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {VIBE_CHIPS.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => appendChip(vibeAnswer, ch, setVibeAnswer)}
                      className="px-3 py-1.5 rounded-full bg-zine-card border border-zine-border text-cap font-semibold text-left cursor-pointer active:scale-[0.98]"
                    >
                      + {ch}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={vibeAnswer}
                  onChange={(e) => setVibeAnswer(e.target.value)}
                  placeholder="Твоя пара честных мыслей о себе и темпе общения..."
                  className="w-full rounded-xl bg-zine-cardElevated border border-zine-border p-3 text-sm2 text-zine-ink"
                />
              </div>

              {openToSerious && (
                <div className="rounded-zine-sm bg-[#C77D86]/10 border border-[#C77D86]/30 p-3 space-y-2">
                  <span className="inline-block text-cap font-extrabold text-[#9A4A54] whitespace-nowrap">
                    ❤️ Серьёзные отношения · взаимно
                  </span>
                  <textarea
                    rows={2}
                    value={seriousAnswer}
                    onChange={(e) => setSeriousAnswer(e.target.value)}
                    placeholder="Что для тебя важнее всего в близком человеке? (Увидят только взаимные ❤️)"
                    className="w-full rounded-xl bg-zine-paper border border-[#C77D86]/35 p-2.5 text-sm2 text-zine-ink"
                  />
                </div>
              )}

              {openToCasual && (
                <div className="rounded-zine-sm bg-zine-terracotta/8 border border-zine-terracotta/25 p-3 space-y-2">
                  <span className="inline-block text-cap font-extrabold text-zine-terracotta whitespace-nowrap">
                    🔥 Без обязательств · только в чате
                  </span>
                  <textarea
                    rows={2}
                    value={casualAnswer}
                    onChange={(e) => setCasualAnswer(e.target.value)}
                    placeholder="Какой темп и формат тебе комфортны? (Не появится в анкете, только для чата при совпадении)"
                    className="w-full rounded-xl bg-zine-paper border border-zine-terracotta/30 p-2.5 text-sm2 text-zine-ink"
                  />
                </div>
              )}

              {error && <p className="text-sm2 font-bold text-zine-terracotta">{error}</p>}
            </>
          )}

          {step === 4 && donePlaster && (
            <div className="py-3 text-center space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-zine-terracotta/12 mx-auto flex items-center justify-center">
                <PhoenixWingIcon size={36} />
              </div>
              <h3 className="font-serif font-bold text-[20px]">
                Пластырь и значок <PhoenixWingIcon size={18} /> готовы!
              </h3>
              <p className="text-sm2 text-zine-inkMuted">
                Аня обновила твою фразу и закладки. Значок открытости с крылом теперь виден возле твоего имени.
              </p>
              <div className="rounded-zine bg-zine-cardElevated border border-zine-border p-4">
                <p className="font-serif font-bold italic text-[17px] text-zine-ink">
                  {donePlaster.plasterPhrase}
                </p>
              </div>
            </div>
          )}
        </div>

        <footer className="px-4 pt-2 border-t border-zine-border/60 shrink-0">
          {step === 1 && (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                setStep(2);
              }}
              className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body whitespace-nowrap active:scale-[0.98] cursor-pointer"
            >
              Дальше{'\u00A0'}→
            </button>
          )}
          {step === 2 && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[48px] px-4 rounded-zine-sm bg-zine-card font-bold text-sm2 cursor-pointer"
              >
                Назад
              </button>
              <button
                type="button"
                disabled={!boundariesAck}
                onClick={() => {
                  telegramService.haptic('light');
                  setStep(3);
                }}
                className="flex-1 min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body whitespace-nowrap disabled:opacity-45 active:scale-[0.98] cursor-pointer"
              >
                К вопросам Ани{'\u00A0'}→
              </button>
            </div>
          )}
          {step === 3 && (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep(2)}
                className="min-h-[48px] px-4 rounded-zine-sm bg-zine-card font-bold text-sm2 cursor-pointer"
              >
                Назад
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                className="flex-1 min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body whitespace-nowrap disabled:opacity-55 active:scale-[0.98] cursor-pointer"
              >
                {submitting ? 'Аня собирает пластырь...' : 'Собрать пластырь\u00A0→'}
              </button>
            </div>
          )}
          {step === 4 && (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body whitespace-nowrap active:scale-[0.98] cursor-pointer"
            >
              Отлично, в ленту{'\u00A0'}→
            </button>
          )}
        </footer>
      </div>
    </div>,
    document.body
  );
};
