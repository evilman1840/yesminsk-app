import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  PRIZE_ANSWER_MAX,
  PRIZE_QUESTION_MAX,
  PrizeQuestionItem,
  PrizeTopicKey,
  botPrizeAnswer,
  questionsForTopic,
  sliceThreeQuestions
} from '../../games/fivePrize';
import { GamePrizeTopic, GameView } from '../../games/types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { GAME_TEXTS as T } from '../../texts/games';
import { useOpenChat } from '../../context/openChat';
import { Avatar } from './GameBits';

interface FivePrizeCardProps {
  game: GameView;
  blockedDone: boolean;
  onGameUpdate: (next: GameView) => void;
  onPlayLive: () => void;
}

const TOPICS: { key: PrizeTopicKey; label: string }[] = [
  { key: 'casual', label: T.prizeTopicCasual },
  { key: 'personal', label: T.prizeTopicPersonal },
  { key: 'spicy', label: T.prizeTopicSpicy }
];

const topicBadgeLabel = (topic?: GamePrizeTopic) => {
  if (topic === 'personal') return T.prizeTopicPersonal;
  if (topic === 'spicy') return T.prizeTopicSpicy;
  if (topic === 'custom') return '✍️ Свой вопрос';
  return T.prizeTopicCasual;
};

export const FivePrizeCard: React.FC<FivePrizeCardProps> = ({ game, blockedDone, onGameUpdate, onPlayLive }) => {
  const openChat = useOpenChat();
  const prize = game.prize;
  const won = game.winner === game.me;
  const isBot = game.mode === 'bot';
  const mePlayer = game.players[game.me];
  const oppPlayer = game.players[1 - game.me];

  const [topic, setTopic] = useState<PrizeTopicKey>('casual');
  const [pages, setPages] = useState<Record<PrizeTopicKey, number>>({ casual: 0, personal: 0, spicy: 0 });
  const [customMode, setCustomMode] = useState(false);
  const [customText, setCustomText] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState('');
  const botTimerRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, []);

  // Сбрасываем локальные черновики при смене партии
  useEffect(() => {
    setCustomMode(false);
    setCustomText('');
    setAnswerText('');
    setErrMsg('');
    setBusy(null);
  }, [game.id]);

  // Мягкая прокрутка к карточке при появлении вопроса или ответа
  const stageKey = `${prize?.question || ''}|${prize?.answer || ''}|${prize?.rerollAsked ? '1' : '0'}|${prize?.chatReady ? '1' : '0'}`;
  useEffect(() => {
    if (!prize?.eligible) return;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => {
      rootRef.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });
    }, 180);
    return () => window.clearTimeout(t);
  }, [stageKey, prize?.eligible]);

  const topicPool = useMemo(
    () => questionsForTopic(topic, Boolean(prize?.mutualRomantic)),
    [topic, prize?.mutualRomantic]
  );
  const shownQuestions = useMemo(
    () => sliceThreeQuestions(topicPool, pages[topic] || 0),
    [topicPool, pages, topic]
  );

  if (!prize?.eligible || blockedDone) return null;

  const switchTopic = (nextTopic: PrizeTopicKey) => {
    telegramService.haptic('selection');
    setTopic(nextTopic);
    setCustomMode(false);
    setErrMsg('');
  };

  const rotateQuestions = () => {
    telegramService.haptic('selection');
    setPages((prev) => ({ ...prev, [topic]: (prev[topic] || 0) + 1 }));
    setErrMsg('');
  };

  const sendCardQuestion = async (item: PrizeQuestionItem) => {
    if (busy) return;
    telegramService.haptic('medium');
    setErrMsg('');

    if (isBot) {
      setBusy(item.id);
      const askedGame: GameView = {
        ...game,
        prize: {
          ...prize,
          topic: item.topic,
          questionId: item.id,
          question: item.text,
          askedAt: new Date().toISOString(),
          rerollAsked: false
        }
      };
      onGameUpdate(askedGame);
      setBusy(null);
      botTimerRef.current = window.setTimeout(() => {
        telegramService.haptic('success');
        onGameUpdate({
          ...askedGame,
          prize: {
            ...askedGame.prize!,
            answer: botPrizeAnswer(item.id, item.topic),
            answeredAt: new Date().toISOString()
          }
        });
      }, 950);
      return;
    }

    setBusy(item.id);
    try {
      const next = await api.gamePrizeAsk(game.id, { questionId: item.id });
      telegramService.haptic('success');
      onGameUpdate(next);
    } catch (e: any) {
      telegramService.haptic('error');
      const msg = e?.message || T.errorGeneric;
      setErrMsg(msg);
      if (e?.data?.game) onGameUpdate(e.data.game);
    } finally {
      setBusy(null);
    }
  };

  const sendCustomQuestion = async () => {
    const clean = customText.replace(/[\u2014\u2013]/g, '-').trim();
    if (busy || clean.length < 5) {
      setErrMsg('Напиши вопрос чуть подробнее (хотя бы 5 знаков)');
      telegramService.haptic('warning');
      return;
    }
    telegramService.haptic('medium');
    setErrMsg('');

    if (isBot) {
      const askedGame: GameView = {
        ...game,
        prize: {
          ...prize,
          topic: 'custom',
          question: clean,
          askedAt: new Date().toISOString(),
          rerollAsked: false
        }
      };
      onGameUpdate(askedGame);
      botTimerRef.current = window.setTimeout(() => {
        telegramService.haptic('success');
        onGameUpdate({
          ...askedGame,
          prize: {
            ...askedGame.prize!,
            answer: botPrizeAnswer(undefined, 'custom'),
            answeredAt: new Date().toISOString()
          }
        });
      }, 950);
      return;
    }

    setBusy('custom');
    try {
      const next = await api.gamePrizeAsk(game.id, { text: clean });
      telegramService.haptic('success');
      setCustomMode(false);
      setCustomText('');
      onGameUpdate(next);
    } catch (e: any) {
      telegramService.haptic('error');
      setErrMsg(e?.message || T.errorGeneric);
      if (e?.data?.game) onGameUpdate(e.data.game);
    } finally {
      setBusy(null);
    }
  };

  const handleReroll = async () => {
    if (busy || isBot) return;
    telegramService.haptic('light');
    setErrMsg('');
    setBusy('reroll');
    try {
      const next = await api.gamePrizeReroll(game.id);
      onGameUpdate(next);
    } catch (e: any) {
      telegramService.haptic('error');
      setErrMsg(e?.message || T.errorGeneric);
      if (e?.data?.game) onGameUpdate(e.data.game);
    } finally {
      setBusy(null);
    }
  };

  const handlePass = async () => {
    if (busy) return;
    telegramService.haptic('light');
    setErrMsg('');
    if (isBot) {
      onGameUpdate({ ...game, prize: { ...prize, passed: true } });
      return;
    }
    setBusy('pass');
    try {
      const next = await api.gamePrizePass(game.id);
      onGameUpdate(next);
    } catch (e: any) {
      telegramService.haptic('error');
      setErrMsg(e?.message || T.errorGeneric);
    } finally {
      setBusy(null);
    }
  };

  const handleSendAnswer = async () => {
    const clean = answerText.replace(/[\u2014\u2013]/g, '-').trim();
    if (busy || !clean) {
      setErrMsg('Напиши хотя бы пару слов в ответ 🙂');
      telegramService.haptic('warning');
      return;
    }
    telegramService.haptic('medium');
    setErrMsg('');

    if (isBot) {
      telegramService.haptic('success');
      onGameUpdate({
        ...game,
        prize: {
          ...prize,
          answer: clean,
          answeredAt: new Date().toISOString()
        }
      });
      return;
    }

    setBusy('answer');
    try {
      const next = await api.gamePrizeAnswer(game.id, clean);
      telegramService.haptic('success');
      setAnswerText('');
      onGameUpdate(next);
    } catch (e: any) {
      telegramService.haptic('error');
      setErrMsg(e?.message || T.errorGeneric);
      if (e?.data?.game) onGameUpdate(e.data.game);
    } finally {
      setBusy(null);
    }
  };

  const handleConnect = async () => {
    if (busy || isBot) return;
    if (prize.chatReady && prize.chatPeer) {
      telegramService.haptic('medium');
      openChat?.(prize.chatPeer);
      return;
    }
    telegramService.haptic('medium');
    setErrMsg('');
    setBusy('connect');
    try {
      const next = await api.gamePrizeConnect(game.id);
      onGameUpdate(next);
      if (next.prize?.chatReady && next.prize.chatPeer) {
        telegramService.haptic('success');
        openChat?.(next.prize.chatPeer);
      } else {
        telegramService.haptic('success');
        toast.success(prize.hasIncognito ? 'Предложение открыться отправлено!' : 'Привет отправлен сопернику!');
      }
    } catch (e: any) {
      telegramService.haptic('error');
      setErrMsg(e?.message || T.errorGeneric);
    } finally {
      setBusy(null);
    }
  };

  const openExistingChat = () => {
    if (!prize.chatPeer) return;
    telegramService.haptic('medium');
    if (game.source === 'match') api.gameWrote(game.id, 'five');
    openChat?.(prize.chatPeer);
  };

  const winnerPlayer = game.players[game.winner];
  const loserPlayer = game.players[1 - game.winner];

  return (
    <section
      ref={rootRef}
      className="mt-4 p-4 rounded-zine bg-zine-paper border-2 border-zine-terracotta/40 shadow-zine text-left fade-swap"
    >
      {/* 1. Проигравший нажал «Пас» */}
      {prize.passed && (
        <div className="text-center py-1">
          <p className="text-body font-semibold text-zine-ink">{won ? T.prizePassedWinner : T.prizePassedLoser}</p>
        </div>
      )}

      {/* 2. Вопрос ещё не задан: победитель выбирает вопрос */}
      {!prize.passed && !prize.question && won && (
        <div className="space-y-3">
          <div>
            <span className="font-hand text-[22px] leading-none text-zine-terracotta block">{T.prizeKicker}</span>
            <h3 className="mt-0.5 font-serif font-bold text-title text-zine-ink">{T.prizeAskTitle}</h3>
            <p className="mt-1 text-sm2 text-zine-inkMuted">
              {prize.allowCustom ? T.prizeAskSub : T.prizeAskSubIncognito}
            </p>
          </div>

          {prize.rerollAsked && (
            <div className="p-3 rounded-zine-sm bg-zine-mustard/20 border border-zine-mustard/50 text-sm2 font-semibold text-zine-ink">
              {T.prizeRerollBanner}
            </div>
          )}

          {/* Вкладки тем */}
          <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="Темы вопросов">
            {TOPICS.map((t) => {
              const active = !customMode && topic === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchTopic(t.key)}
                  className={`min-h-[44px] px-2 rounded-zine-sm text-sm2 font-bold border transition-all cursor-pointer active:scale-[0.98] ${
                    active
                      ? 'bg-zine-terracotta text-white border-zine-terracotta shadow-zine-sm'
                      : 'bg-zine-cardElevated text-zine-ink border-zine-border'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {!customMode && topic === 'spicy' && prize.mutualRomantic && (
            <p className="px-3 py-2 rounded-zine-sm bg-zine-blush/25 border border-zine-terracotta/25 text-cap font-semibold text-zine-ink">
              {T.prizeRomanticHint}
            </p>
          )}

          {!customMode ? (
            <>
              <div className="space-y-2">
                {shownQuestions.map((q) => {
                  const sending = busy === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => sendCardQuestion(q)}
                      className="w-full min-h-[54px] p-3.5 rounded-zine-sm bg-zine-cardElevated border border-zine-border hover:border-zine-terracotta/50 text-left flex items-start gap-2.5 cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-all shadow-zine-sm"
                    >
                      <span className="flex-1 min-w-0 text-sm2 font-semibold text-zine-ink leading-snug">
                        {q.romantic && <span className="mr-1.5" aria-hidden>✨</span>}
                        {q.text}
                      </span>
                      <span className="shrink-0 mt-0.5 px-2.5 py-1 rounded-full bg-zine-terracotta/12 text-zine-terracotta text-cap font-bold">
                        {sending ? '…' : 'Спросить'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={rotateQuestions}
                  className="min-h-[44px] flex-1 px-3.5 rounded-full bg-zine-card border border-zine-border text-sm2 font-semibold text-zine-ink cursor-pointer active:scale-[0.98] transition-transform"
                >
                  {T.prizeMoreBtn}
                </button>
                {prize.allowCustom && (
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => {
                      telegramService.haptic('light');
                      setCustomMode(true);
                      setErrMsg('');
                    }}
                    className="min-h-[44px] flex-1 px-3.5 rounded-full bg-zine-card border border-zine-border text-sm2 font-semibold text-zine-ink cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    {T.prizeCustomToggle}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              <div className="relative">
                <textarea
                  rows={3}
                  maxLength={PRIZE_QUESTION_MAX}
                  value={customText}
                  onChange={(e) => {
                    setCustomText(e.target.value);
                    if (errMsg) setErrMsg('');
                  }}
                  placeholder={T.prizeCustomPlaceholder}
                  className="w-full p-3.5 rounded-zine-sm bg-zine-cardElevated border border-zine-border focus:border-zine-terracotta outline-none text-body text-zine-ink resize-none"
                />
                <span className="block text-right text-cap text-zine-inkMuted mt-0.5">
                  {customText.trim().length}/{PRIZE_QUESTION_MAX}
                </span>
              </div>
              <button
                type="button"
                disabled={Boolean(busy) || customText.trim().length < 5}
                onClick={sendCustomQuestion}
                className="w-full h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer disabled:opacity-55 active:scale-[0.98] transition-transform"
              >
                {busy === 'custom' ? 'Отправляем…' : T.prizeSendQuestion}
              </button>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => {
                  telegramService.haptic('light');
                  setCustomMode(false);
                  setErrMsg('');
                }}
                className="w-full min-h-[44px] rounded-full text-sm2 font-semibold text-zine-inkMuted cursor-pointer"
              >
                {T.prizeCustomBack}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. Вопрос ещё не задан: проигравший ждёт вопрос */}
      {!prize.passed && !prize.question && !won && (
        <div className="space-y-2.5 py-1 text-center">
          <p className="font-serif font-bold text-lead text-zine-ink">{T.prizeWaitAskTitle}</p>
          <p className="text-sm2 text-zine-ink">
            {prize.rerollAsked ? T.prizeWaitAskReroll : T.prizeWaitAskText}
          </p>
          <div className="mx-auto max-w-[240px] space-y-2 py-1" aria-hidden>
            <div className="h-3 rounded-full bg-zine-mustard/25 animate-pulse" />
            <div className="h-3 w-3/4 mx-auto rounded-full bg-zine-terracotta/20 animate-pulse" />
          </div>
          <p className="text-cap text-zine-inkMuted">{T.prizeWaitAskCalm}</p>
        </div>
      )}

      {/* 4. Вопрос задан, ответа ещё нет */}
      {!prize.passed && prize.question && !prize.answer && (
        <div className="space-y-3">
          <div className="p-3.5 rounded-zine-sm bg-zine-cardElevated border border-zine-border shadow-zine-sm">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <Avatar player={winnerPlayer} size={26} />
                <span className="text-cap font-bold text-zine-ink truncate">
                  {won ? T.you : winnerPlayer?.name || 'Победитель'}
                </span>
              </div>
              <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-zine-mustard/20 text-zine-ink text-cap font-semibold">
                {topicBadgeLabel(prize.topic)}
              </span>
            </div>
            <p className="font-serif font-bold text-body text-zine-ink leading-snug">{prize.question}</p>
          </div>

          {won ? (
            <div className="p-3 rounded-zine-sm bg-zine-card text-sm2 text-zine-ink text-center">
              {isBot ? '🤖 Бот обдумывает честный ответ…' : T.prizeSentWait}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <span className="font-hand text-[21px] leading-none text-zine-terracotta block">
                  {T.prizeYourTurnKicker}
                </span>
              </div>
              <div>
                <textarea
                  rows={3}
                  maxLength={PRIZE_ANSWER_MAX}
                  value={answerText}
                  onChange={(e) => {
                    setAnswerText(e.target.value);
                    if (errMsg) setErrMsg('');
                  }}
                  placeholder={T.prizeAnswerPlaceholder}
                  className="w-full p-3.5 rounded-zine-sm bg-zine-cardElevated border border-zine-border focus:border-zine-terracotta outline-none text-body text-zine-ink resize-none"
                />
                <span className="block text-right text-cap text-zine-inkMuted mt-0.5">
                  {answerText.trim().length}/{PRIZE_ANSWER_MAX}
                </span>
              </div>

              <button
                type="button"
                disabled={Boolean(busy) || !answerText.trim()}
                onClick={handleSendAnswer}
                className="w-full h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer disabled:opacity-55 active:scale-[0.98] transition-transform"
              >
                {busy === 'answer' ? 'Отправляем…' : T.prizeSendAnswer}
              </button>

              <div className="flex flex-wrap gap-2 pt-0.5">
                {!isBot && prize.canReroll && (
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={handleReroll}
                    className="min-h-[44px] flex-1 px-3 rounded-full bg-zine-card border border-zine-border text-cap font-semibold text-zine-ink cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    {busy === 'reroll' ? 'Просим…' : T.prizeAskAnother}
                  </button>
                )}
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={handlePass}
                  className="min-h-[44px] px-3.5 rounded-full text-cap font-semibold text-zine-inkMuted cursor-pointer"
                >
                  {T.prizePass}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. Вопрос и ответ готовы: зародился диалог! */}
      {!prize.passed && prize.question && prize.answer && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-hand text-[22px] leading-none text-zine-terracotta">{T.prizeDialogKicker}</span>
            <span className="px-2.5 py-0.5 rounded-full bg-zine-sage/20 text-zine-sage text-cap font-bold">
              {topicBadgeLabel(prize.topic)}
            </span>
          </div>

          <div className="space-y-2">
            {/* Вопрос победителя */}
            <div className="p-3 rounded-zine-sm bg-zine-card border border-zine-border/80">
              <div className="flex items-center gap-2 mb-1">
                <Avatar player={winnerPlayer} size={24} />
                <span className="text-cap font-bold text-zine-inkMuted truncate">
                  {won ? `${T.you} · вопрос` : `${winnerPlayer?.name || 'Соперник'} · вопрос`}
                </span>
              </div>
              <p className="text-sm2 font-semibold text-zine-ink leading-snug">{prize.question}</p>
            </div>

            {/* Ответ проигравшего */}
            <div className="p-3.5 rounded-zine-sm bg-zine-cardElevated border border-zine-sage/45 shadow-zine-sm">
              <div className="flex items-center gap-2 mb-1">
                <Avatar player={loserPlayer || mePlayer} size={24} />
                <span className="text-cap font-bold text-zine-sage truncate">
                  {!won ? `${T.you} · ответ` : `${loserPlayer?.name || oppPlayer?.name || 'Соперник'} · ответ`}
                </span>
              </div>
              <p className="text-body text-zine-ink leading-snug whitespace-pre-line">{prize.answer}</p>
            </div>
          </div>

          {/* Мостик к живому общению */}
          {isBot ? (
            <div className="pt-1 space-y-2 text-center">
              <p className="text-sm2 text-zine-inkMuted">{T.prizeBotNote}</p>
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('medium');
                  onPlayLive();
                }}
                className="w-full h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer active:scale-[0.98] transition-transform"
              >
                {T.prizeBotPlayLive}
              </button>
            </div>
          ) : prize.chatReady && prize.chatPeer ? (
            <div className="pt-1 space-y-2 text-center">
              <p className="text-sm2 font-semibold text-zine-sage">{T.prizeChatReadyHint}</p>
              <button
                type="button"
                onClick={openExistingChat}
                className="w-full h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer active:scale-[0.98] transition-transform"
              >
                {T.prizeOpenChatBtn}
              </button>
            </div>
          ) : prize.myConnect ? (
            <div className="p-3 rounded-zine-sm bg-zine-sage/15 border border-zine-sage/35 text-sm2 text-zine-ink text-center">
              {prize.hasIncognito ? T.prizeRevealWaiting : T.prizeConnectWaiting}
            </div>
          ) : (
            <div className="pt-1 space-y-2 text-center">
              {prize.oppConnect && (
                <p className="p-2.5 rounded-zine-sm bg-zine-mustard/20 border border-zine-mustard/50 text-sm2 font-bold text-zine-ink">
                  {prize.hasIncognito ? T.prizeOppWantsReveal : T.prizeOppWantsChat}
                </p>
              )}
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={handleConnect}
                className="w-full h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-transform"
              >
                {busy === 'connect'
                  ? 'Открываем…'
                  : prize.hasIncognito
                    ? T.prizeRevealBtn
                    : T.prizeConnectBtn}
              </button>
            </div>
          )}
        </div>
      )}

      {errMsg && (
        <p role="alert" className="mt-2.5 p-2.5 rounded-zine-sm bg-zine-danger/10 border border-zine-danger/30 text-sm2 text-zine-danger text-center">
          {errMsg}
        </p>
      )}
    </section>
  );
};
