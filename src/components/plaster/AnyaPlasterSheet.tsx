import React, { useEffect, useState } from 'react';
import { X, Send } from 'lucide-react';
import {
  type ActivityGoal,
  type AnyaPlasterPublic,
  type PlasterTabKey,
  type UserProfile,
  commonGoalIds,
  goalsOf
} from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { PhoenixWingIcon } from './AnyaPlasterOverlay';

/**
 * Естественная живая фраза для капсулы «Ты ✦ Фото» (до 7 простых разговорных слов,
 * с лёгким дружеским теплом и без ИИ-штампов вроде «выдох / драйв / ресурс»).
 */
export function buildQuickSynergyPreview(
  user: UserProfile,
  myGoals?: ActivityGoal[]
): { line: string; youGive: string; theyGive: string } {
  const name = user.firstName || 'собеседник';
  const commonIds = new Set(commonGoalIds(user, myGoals));
  const sharedGoals = goalsOf(user).filter((g) => commonIds.has(g.id));
  const acts = user.questionnaire?.activities || [];
  const fav = (user.questionnaire?.favouriteActivity || acts[0] || '').toLowerCase();
  const stamp = (user.anyaPlaster?.vibe?.ticketStamp || '').trim();
  const area =
    user.areaName && user.areaName !== user.cityName
      ? user.areaName
      : user.cityName || 'городу';

  if (sharedGoals.some((g) => g.id === 'boardgames') || fav.includes('настол')) {
    return {
      line: 'За настолками разговоритесь за пять минут',
      youGive: 'Живой интерес к партии без скучных формальностей.',
      theyGive: `${name} охотно подхватит игру и разрядит обстановку шуткой.`
    };
  }
  if (sharedGoals.some((g) => g.id === 'cafe_bar') || fav.includes('кофе') || fav.includes('кафе')) {
    return {
      line: 'С тебя повод, кофе уже по пути',
      youGive: 'Лёгкое предложение выбраться на чашку кофе без долгих сборов.',
      theyGive: `${name} поддержит живой разговор без неловких пауз.`
    };
  }
  if (sharedGoals.some((g) => g.id === 'walk') || fav.includes('прогул')) {
    return {
      line: 'С тебя куда идём, маршрут найдётся',
      youGive: 'Готовность просто выйти пройтись в комфортном темпе.',
      theyGive: `${name} с радостью составит компанию по ${area}.`
    };
  }
  if (
    sharedGoals.some((g) => g.id === 'expo_cinema') ||
    fav.includes('кино') ||
    fav.includes('выстав') ||
    fav.includes('театр')
  ) {
    return {
      line: 'Сходите вместе и обсудите по дороге',
      youGive: 'Компанию на интересный вечер без похода в одиночку.',
      theyGive: `${name} любит делиться живыми впечатлениями после сеанса.`
    };
  }
  if (sharedGoals.some((g) => g.id === 'sport') || fav.includes('спорт') || fav.includes('каток') || fav.includes('вело')) {
    return {
      line: 'Вдвоём выбраться в движение куда проще',
      youGive: 'Конкретный день и компанию, чтобы точно не отложить.',
      theyGive: `${name} легко включается в активные вылазки.`
    };
  }
  if (user.sharedAnswers?.topics?.length) {
    return {
      line: 'Темы совпали - неловкой паузы не будет',
      youGive: 'Открытый первый шаг и близкие темы для беседы.',
      theyGive: `${name} ценит такой же живой формат разговора.`
    };
  }
  if (stamp && stamp.split(/\s+/).length <= 3) {
    return {
      line: `С тебя привет, дальше - ${stamp.toLowerCase()}`,
      youGive: 'Простой дружеский отклик вместо дежурного «как дела».',
      theyGive: `${name} уже оставил(а) подсказку, куда лучше выбраться.`
    };
  }
  return {
    line: 'Простой повод выйти вместо сухого «привет»',
    youGive: 'Короткое живое приглашение на кофе или прогулку.',
    theyGive: `${name} ценит простоту и тепло откликается на конкретную идею.`
  };
}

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
  const availableTabs: {
    key: PlasterTabKey;
    label: string;
    dot: string;
    glyph: string;
    activeBg: string;
    activeText: string;
    activeBorder: string;
    activeShadow: string;
  }[] = [];

  if (plaster.vibe && plaster.vibe.visible !== false) {
    availableTabs.push({
      key: 'vibe',
      label: 'Мой вайб',
      dot: '#EF7E5A',
      glyph: '✦',
      activeBg: 'linear-gradient(160deg, #EC7754 0%, #CC4B2A 100%)',
      activeText: '#FFFDF9',
      activeBorder: 'rgba(255,240,226,0.35)',
      activeShadow: '0 3px 10px rgba(217,92,60,0.30)'
    });
  }
  if (plaster.unmasked?.include && plaster.unmasked.visible !== false) {
    availableTabs.push({
      key: 'unmasked',
      label: 'Я без маски',
      dot: '#8EB693',
      glyph: '🩹',
      activeBg: 'linear-gradient(160deg, #84AD89 0%, #58815E 100%)',
      activeText: '#FFFDF9',
      activeBorder: 'rgba(240,255,242,0.32)',
      activeShadow: '0 3px 10px rgba(91,123,104,0.30)'
    });
  }
  if (plaster.key && plaster.key.visible !== false) {
    availableTabs.push({
      key: 'key',
      label: 'Ключ ко мне',
      dot: '#F9CE69',
      glyph: '🗝',
      activeBg: 'linear-gradient(160deg, #F8CB64 0%, #DD9E27 100%)',
      activeText: '#24170B',
      activeBorder: 'rgba(255,251,228,0.55)',
      activeShadow: '0 3px 10px rgba(226,160,63,0.28)'
    });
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
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-zine-terracotta/10 cursor-pointer"
                >
                  <PhoenixWingIcon size={21} className="align-middle" />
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

        {/* Единый стильный переключатель глав строго в ОДНУ строку (white-space: nowrap) */}
        {availableTabs.length > 1 && (
          <div
            role="tablist"
            className="mx-4 mb-2.5 p-1 rounded-2xl bg-zine-card border border-zine-border flex items-center gap-1 shrink-0"
          >
            {availableTabs.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    telegramService.haptic('light');
                    setTab(t.key);
                  }}
                  className="flex-[1_1_auto] min-w-0 h-[38px] px-1.5 rounded-xl text-[12.3px] font-extrabold tracking-[-0.015em] whitespace-nowrap flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] transition-all"
                  style={
                    active
                      ? {
                          background: t.activeBg,
                          color: t.activeText,
                          border: `1px solid ${t.activeBorder}`,
                          boxShadow: t.activeShadow
                        }
                      : {
                          background: 'transparent',
                          border: '1px solid transparent'
                        }
                  }
                >
                  {active ? (
                    <span aria-hidden="true" className="text-[11.5px] leading-none shrink-0">
                      {t.glyph}
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-[6.5px] h-[6.5px] rounded-full shrink-0"
                      style={{ background: t.dot }}
                    />
                  )}
                  <span className={active ? '' : 'text-zine-inkMuted'}>{t.label}</span>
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
                <div className="rounded-xl px-3.5 py-2 border border-dashed border-zine-terracotta/65 bg-zine-terracotta/10 flex items-center justify-between gap-2">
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
                    onClick={() => void sendQuestion(q)}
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

/**
 * Шторка капсулы «Ты ✦ Фото»: показывает живой прогноз, чем вы совпадёте,
 * позволяет сразу нажать «👋 Пообщаться» или анонимно спросить Аню.
 */
export const AnyaSynergySheet: React.FC<{
  user: UserProfile;
  viewerAvatarUrl?: string;
  myGoals?: ActivityGoal[];
  onClose: () => void;
  onWave?: () => void;
}> = ({ user, viewerAvatarUrl, myGoals, onClose, onWave }) => {
  const initial = buildQuickSynergyPreview(user, myGoals);
  const [synergy, setSynergy] = useState(initial);
  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [anyaAnswer, setAnyaAnswer] = useState('');
  const [askError, setAskError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setSynergy(buildQuickSynergyPreview(user, myGoals));
    api
      .getAnyaSynergy(user.telegramId)
      .then((res) => {
        if (!cancelled && res?.ok && res.youGive && res.theyGive) {
          setSynergy((prev) => ({
            line: prev.line,
            youGive: res.youGive,
            theyGive: res.theyGive
          }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user.telegramId]);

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
      setAskError(e?.message || 'Аня сейчас занята, попробуй чуть позже');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[84] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Ты и ${user.firstName}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[86vh] bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border flex flex-col overflow-hidden shadow-2xl"
        style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="w-10 h-1 rounded-full bg-zine-border mx-auto mt-2.5 shrink-0" />
        <header className="px-4 pt-2.5 pb-2 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-12 h-8 shrink-0">
              {viewerAvatarUrl ? (
                <img
                  src={viewerAvatarUrl}
                  alt="Ты"
                  className="absolute left-0 top-0 w-8 h-8 rounded-full object-cover border-2 border-zine-cardElevated"
                />
              ) : (
                <span className="absolute left-0 top-0 w-8 h-8 rounded-full bg-[#E8CFAF] text-[#3D2718] text-[10.5px] font-extrabold flex items-center justify-center border-2 border-zine-cardElevated">
                  Ты
                </span>
              )}
              <img
                src={user.avatarUrl}
                alt={user.firstName}
                className="absolute left-[18px] top-0 w-8 h-8 rounded-full object-cover border-2 border-zine-cardElevated"
              />
              <span className="absolute left-[14px] -bottom-0.5 w-4 h-4 rounded-full bg-zine-terracotta text-white text-[9px] flex items-center justify-center border border-zine-cardElevated">
                ✦
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-cap font-extrabold uppercase tracking-wide text-zine-terracotta">
                Ты и {user.firstName}
              </p>
              <h3 className="font-serif font-bold text-[17.5px] leading-snug truncate">
                Чем вы можете совпасть
              </h3>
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

        <div className="flex-1 overflow-y-auto px-4 pb-3 space-y-3">
          <div className="rounded-zine bg-zine-cardElevated border border-zine-terracotta/30 p-3.5 space-y-2.5">
            <p className="font-serif font-bold text-[16.5px] leading-snug text-zine-ink">
              {synergy.line}
            </p>
            <div className="rounded-xl bg-zine-card p-3 space-y-2 text-sm2">
              <p>
                <b className="text-zine-terracotta">Что дашь ты:</b> {synergy.youGive}
              </p>
              <p>
                <b className="text-zine-sage">Чем ответит {user.firstName}:</b> {synergy.theyGive}
              </p>
            </div>
            {user.anyaPlaster?.key?.starterTip && (
              <p className="text-sm2 text-zine-inkMuted">
                💡 <b className="text-zine-ink">Идея первого шага:</b> {user.anyaPlaster.key.starterTip}
              </p>
            )}
          </div>

          {askOpen && (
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
                {[`Куда лучше позвать ${user.firstName}?`, 'Легко ли начать разговор?'].map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={asking}
                    onClick={() => void sendQuestion(q)}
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
              {asking && <p className="text-cap text-zine-inkMuted animate-pulse">Аня смотрит анкету...</p>}
              {askError && <p className="text-cap text-zine-terracotta font-semibold">{askError}</p>}
              {anyaAnswer && (
                <div className="rounded-xl bg-zine-cardElevated border border-zine-terracotta/30 p-3 text-sm2 text-zine-ink">
                  {anyaAnswer}
                </div>
              )}
            </div>
          )}
        </div>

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
          <PhoenixWingIcon size={34} className="align-middle" />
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
