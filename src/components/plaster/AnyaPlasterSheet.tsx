import React, { useEffect, useState } from 'react';
import { X, Send } from 'lucide-react';
import type { AnyaPlasterPublic, PlasterTabKey, UserProfile } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { PhoenixWingIcon } from './AnyaPlasterOverlay';

interface AnyaPlasterSheetProps {
  user: UserProfile;
  plaster: AnyaPlasterPublic;
  initialTab: PlasterTabKey;
  isOwnPreview?: boolean;
  onClose: () => void;
  onWave?: () => void;
  onOpenWingInfo?: () => void;
}

export const AnyaPlasterSheet: React.FC<AnyaPlasterSheetProps> = ({
  user,
  plaster,
  initialTab,
  isOwnPreview = false,
  onClose,
  onWave,
  onOpenWingInfo
}) => {
  const availableTabs: { key: PlasterTabKey; label: string; dot: string }[] = [];
  if (plaster.vibe && plaster.vibe.visible !== false) {
    availableTabs.push({ key: 'vibe', label: 'Мой вайб', dot: '#DF6440' });
  }
  if (plaster.unmasked?.include && plaster.unmasked.visible !== false) {
    availableTabs.push({ key: 'unmasked', label: 'Я без маски', dot: '#6E9475' });
  }
  if (plaster.key && plaster.key.visible !== false) {
    availableTabs.push({ key: 'key', label: 'Ключ ко мне', dot: '#E2A83E' });
  }

  const [tab, setTab] = useState<PlasterTabKey>(() =>
    availableTabs.some((t) => t.key === initialTab) ? initialTab : availableTabs[0]?.key || 'vibe'
  );
  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [anyaAnswer, setAnyaAnswer] = useState('');
  const [askError, setAskError] = useState('');

  useEffect(() => {
    setTab(availableTabs.some((t) => t.key === initialTab) ? initialTab : availableTabs[0]?.key || 'vibe');
  }, [initialTab]);

  const sendQuestion = async (qText?: string) => {
    const q = (qText ?? question).trim();
    if (!q || asking) return;
    telegramService.haptic('light');
    setAsking(true);
    setAskError('');
    try {
      const res = await api.askAnyaAboutUser(user.telegramId, q);
      setAnyaAnswer(res.answer);
      setQuestion('');
    } catch (e: any) {
      setAskError(e?.message || 'Аня сейчас занята, попробуй ещё раз');
    } finally {
      setAsking(false);
    }
  };

  const quickQuestions = [
    `Куда лучше позвать ${user.firstName}?`,
    'Комфортнее вдвоём или компанией?'
  ];

  return (
    <div
      className="fixed inset-0 z-[84] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Узнай мои ценности и границы"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[88vh] bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border flex flex-col overflow-hidden shadow-2xl"
        style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="w-10 h-1 rounded-full bg-zine-border mx-auto mt-2.5 shrink-0" />

        <header className="px-4 pt-2 pb-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="text-cap font-bold text-zine-inkMuted uppercase tracking-wide">
              {isOwnPreview ? 'Как видят гости' : 'Узнай ценности и границы'}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <h3 className="font-serif font-bold text-title truncate">
                {user.firstName}
                {user.age ? <span className="font-sans font-medium text-zine-inkMuted">, {user.age}</span> : null}
              </h3>
              {plaster.hasOpennessWing && (
                <button
                  type="button"
                  onClick={() => onOpenWingInfo?.()}
                  aria-label="Значок открытости с крылом"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-full hover:bg-zine-terracotta/10 cursor-pointer"
                >
                  <PhoenixWingIcon size={18} />
                </button>
              )}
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

        {/* Вкладки закладок */}
        {availableTabs.length > 1 && (
          <div className="px-4 pb-2.5 flex gap-1.5 shrink-0">
            {availableTabs.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    setTab(t.key);
                  }}
                  className={`flex-1 min-h-[40px] px-2 rounded-full text-sm2 font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    active
                      ? 'bg-zine-ink text-zine-paper border-zine-ink'
                      : 'bg-zine-cardElevated text-zine-ink border-zine-border'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: t.dot }} />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Содержимое выбранной закладки */}
        <div className="flex-1 overflow-y-auto px-4 pb-3 space-y-3">
          {tab === 'vibe' && plaster.vibe && (
            <div className="rounded-zine bg-zine-cardElevated border border-zine-border p-4 space-y-3">
              {plaster.vibe.ticketStamp && (
                <div
                  className="rounded-xl px-3.5 py-2.5 border border-dashed border-zine-terracotta/70 flex items-center justify-between gap-2"
                  style={{
                    backgroundImage: 'linear-gradient(90deg, rgba(255,253,249,0.92), rgba(243,237,226,0.86)), url(/anya-plaster/ticket-bg.webp)',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center'
                  }}
                >
                  <span className="text-cap font-extrabold uppercase tracking-wider text-zine-terracotta">
                    🎟 Мой вайб
                  </span>
                  <span className="font-hand text-[22px] leading-none text-zine-ink -rotate-1">
                    {plaster.vibe.ticketStamp}
                  </span>
                </div>
              )}
              <h4 className="font-serif font-bold text-[18px] leading-snug">{plaster.vibe.title}</h4>
              <p className="text-body text-zine-ink/90">{plaster.vibe.body}</p>
              {plaster.vibe.traits.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {plaster.vibe.traits.map((tr) => (
                    <div key={tr} className="rounded-xl bg-zine-card px-3 py-2 text-sm2 font-medium text-zine-ink">
                      {tr}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'unmasked' && plaster.unmasked?.include && (
            <div className="rounded-zine bg-zine-cardElevated border border-zine-border p-4 space-y-3">
              <div className="flex items-center gap-3">
                <img
                  src={user.avatarUrl}
                  alt={user.firstName}
                  className="w-12 h-12 rounded-full object-cover border-2 border-zine-sage shrink-0"
                />
                <div className="min-w-0">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-zine-sage/15 text-zine-sage text-cap font-bold">
                    🩹 Я без маски
                  </span>
                  <p className="text-cap text-zine-inkMuted mt-0.5">Честная грань без парадной витрины</p>
                </div>
              </div>
              <h4 className="font-serif font-bold text-[18px] leading-snug">{plaster.unmasked.title}</h4>
              {plaster.unmasked.facet1Text && (
                <div className="rounded-xl bg-zine-card border-l-[3px] border-zine-sage px-3 py-2.5 text-sm2">
                  {plaster.unmasked.facet1Label && <b className="block mb-0.5">{plaster.unmasked.facet1Label}</b>}
                  <span>{plaster.unmasked.facet1Text}</span>
                </div>
              )}
              {plaster.unmasked.facet2Text && (
                <div className="rounded-xl bg-zine-card border-l-[3px] border-zine-sage px-3 py-2.5 text-sm2">
                  {plaster.unmasked.facet2Label && <b className="block mb-0.5">{plaster.unmasked.facet2Label}</b>}
                  <span>{plaster.unmasked.facet2Text}</span>
                </div>
              )}
              {plaster.unmasked.warmTruth && (
                <p className="text-sm2 font-semibold text-zine-ink pt-0.5">🫶 {plaster.unmasked.warmTruth}</p>
              )}
            </div>
          )}

          {tab === 'key' && plaster.key && (
            <div className="rounded-zine bg-[#26201D] text-[#F5EDE4] border border-[#3D332E] overflow-hidden">
              <div className="w-full aspect-[16/9] bg-[#1A1512] overflow-hidden">
                <img
                  src={`/anya-plaster/postcards/${plaster.key.illustrationTheme || 'coffee_window'}.webp`}
                  alt=""
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 space-y-2.5">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F7D388]/15 text-[#F7D388] text-cap font-bold">
                  🗝 Ключ ко мне
                </span>
                <h4 className="font-serif font-bold text-[18px] leading-snug text-[#FFFDF9]">{plaster.key.title}</h4>
                <p className="text-body text-[#F5EDE4]/90">{plaster.key.body}</p>
                {plaster.key.starterTip && (
                  <div className="rounded-xl bg-white/10 px-3 py-2.5 text-sm2 text-[#FFFDF9]">
                    <b className="text-[#F7D388]">С чего начать: </b>
                    {plaster.key.starterTip}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Живой блок «Спросить Аню анонимно» */}
          {askOpen && !isOwnPreview && (
            <div className="rounded-zine bg-zine-card border border-zine-border p-3.5 space-y-2.5">
              <div className="flex items-center gap-2">
                <img
                  src="/anya-plaster/anya-avatar.webp"
                  alt="Аня"
                  className="w-7 h-7 rounded-full object-cover border border-zine-terracotta shrink-0"
                />
                <span className="text-sm2 font-bold">Аня ответит анонимно по анкете {user.firstName}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={asking}
                    onClick={() => sendQuestion(q)}
                    className="px-2.5 py-1.5 rounded-full bg-zine-cardElevated border border-zine-border text-cap font-semibold text-zine-ink cursor-pointer active:scale-[0.98]"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void sendQuestion();
                  }}
                  placeholder={`Спроси Аню о ${user.firstName}...`}
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-zine-cardElevated border border-zine-border text-sm2 text-zine-ink"
                />
                <button
                  type="button"
                  disabled={asking || !question.trim()}
                  onClick={() => void sendQuestion()}
                  aria-label="Отправить вопрос Ане"
                  className="w-11 min-h-[44px] rounded-xl bg-zine-terracotta text-white flex items-center justify-center disabled:opacity-45 cursor-pointer"
                >
                  <Send size={18} />
                </button>
              </div>
              {asking && <p className="text-cap text-zine-inkMuted animate-pulse">Аня смотрит анкету и формулирует ответ...</p>}
              {askError && <p className="text-cap text-zine-terracotta font-semibold">{askError}</p>}
              {anyaAnswer && (
                <div className="rounded-xl bg-zine-cardElevated border border-zine-terracotta/30 p-3 text-sm2 text-zine-ink">
                  {anyaAnswer}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Кнопки внизу */}
        {!isOwnPreview && (
          <footer className="px-4 pt-2 flex flex-col gap-2 shrink-0 border-t border-zine-border/70">
            {onWave && (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('medium');
                  onClose();
                  onWave();
                }}
                className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body active:scale-[0.98] transition-transform cursor-pointer"
              >
                👋 Пообщаться
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                setAskOpen((v) => !v);
              }}
              className="w-full min-h-[44px] px-3 rounded-zine-sm bg-zine-cardElevated border border-zine-border text-zine-ink font-bold text-sm2 flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
            >
              <img
                src="/anya-plaster/anya-avatar.webp"
                alt=""
                className="w-6 h-6 rounded-full object-cover border border-zine-terracotta/60 shrink-0"
              />
              <span>Спросить Аню о {user.firstName} анонимно</span>
            </button>
          </footer>
        )}
      </div>
    </div>
  );
};

export const OpennessWingSheet: React.FC<{
  hasOwnWing?: boolean;
  onStartInterview: () => void;
  onClose: () => void;
}> = ({ hasOwnWing = false, onStartInterview, onClose }) => (
  <div
    className="fixed inset-0 z-[85] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
    onClick={onClose}
    role="dialog"
    aria-modal="true"
    aria-label="Значок открытости с крылом"
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-md bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border px-5 pt-2.5 pb-6 space-y-3.5 shadow-2xl"
      style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="w-10 h-1 rounded-full bg-zine-border mx-auto" />
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-zine-terracotta/12 flex items-center justify-center shrink-0">
          <PhoenixWingIcon size={28} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-cap font-extrabold uppercase tracking-wide text-zine-terracotta">Знак доверия ГУЛЯЙ!</p>
          <h3 className="font-serif font-bold text-title leading-tight">Значок открытости с крылом</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="w-10 h-10 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center cursor-pointer"
        >
          <X size={20} />
        </button>
      </div>
      <p className="text-body text-zine-ink/90">
        Этот человек уделил 2 минуты разговору с помощницей Аней: честно приоткрыл свой характер в закладках под пластырем и подтвердил уважение к чужим границам.
      </p>
      <div className="rounded-xl bg-zine-card p-3 text-sm2 text-zine-inkMuted">
        💡 С такими людьми проще начать живой разговор без неловкости: в жёлтой закладке <b>«Ключ ко мне»</b> уже есть подсказка, куда их позвать.
      </div>
      {hasOwnWing ? (
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-zine-sm bg-zine-sage text-white font-bold text-body active:scale-[0.98] transition-transform cursor-pointer"
        >
          У тебя уже есть этот значок ✓
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('medium');
            onClose();
            onStartInterview();
          }}
          className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
        >
          Получить такой значок себе{'\u00A0'}→
        </button>
      )}
    </div>
  </div>
);
