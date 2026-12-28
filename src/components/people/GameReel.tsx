import React, { useEffect, useState } from 'react';
import { telegramService } from '../../services/telegram';
import { api } from '../../services/api';
import { GAME_TEXTS as T } from '../../texts/games';
import { GameLobby, GameTargetGender } from '../../games/types';
import { DrawLobby } from '../../games/drawTypes';
import { DRAW_TEXTS as DT } from '../../texts/draw';
import { DrawArt } from '../games/DrawGame';
import { Cross, Nought } from '../map/GamesMascot';
import { PrizeTopicKey } from '../../games/fivePrize';

/**
 * Промо-карточки игр между анкетами в «Людях».
 * Первым слотом показываем новинку «Крестики-Нолики: сыграй на вопрос!» с живыми примерами тем
 * и быстрым выбором пола соперника, дальше — живой онлайн / ход на поле и «Нарисуй!».
 * «Не показывать» скрывает карточки игр на 3 дня.
 */

const HOUR = 60 * 60 * 1000;
const HIDE_KEY = 'yesminsk_game_reel_hidden_v2';

const read = (key: string) => {
  try {
    return Number(localStorage.getItem(key) || 0);
  } catch {
    return 0;
  }
};
const write = (key: string) => {
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch {
    /* приватный режим */
  }
};

const readSavedTargetGender = (): GameTargetGender => {
  try {
    const v = localStorage.getItem('yesminsk_game_target_gender');
    return v === 'female' || v === 'male' ? v : 'any';
  } catch {
    return 'any';
  }
};

export const gameReelAllowed = () => Date.now() - read(HIDE_KEY) > 72 * HOUR;

// Как открыть игры из карточки
export type GameLaunch = {
  id?: string;
  code?: string;
  botCell?: number;
  search?: boolean;
  fiveMenu?: boolean;
  targetGender?: GameTargetGender;
  tractor?: boolean;
  sea?: { id?: string; code?: string };
  draw?: { id?: string };
};

// «Сделай ход»: кусочек 5×5 из середины поля 10×10, бот уже поставил крестик в центр
const MINI = 5;
const OFFSET = 2;
export const FEED_BOT_CELL = (OFFSET + 2) * 10 + (OFFSET + 2); // 44
const toCell = (i: number) => (Math.floor(i / MINI) + OFFSET) * 10 + (i % MINI) + OFFSET;

export type GameReelKind = 'prize' | 'mascots' | 'move' | 'waiting' | 'draw';
type Kind = GameReelKind;

const REEL_EXAMPLES: Record<PrizeTopicKey, { label: string; question: string; answer: string }> = {
  casual: {
    label: T.prizeTopicCasual,
    question: 'Какое место в городе для тебя как перезагрузка?',
    answer: 'Осмоловка утром с кофе навынос, пока улицы тихие ☕'
  },
  personal: {
    label: T.prizeTopicPersonal,
    question: 'О чём сейчас мечтаешь, если убрать слово «надо»?',
    answer: 'Уехать на выходные в новый город без единого плана!'
  },
  spicy: {
    label: T.prizeTopicSpicy,
    question: 'Самая безумная спонтанная выходка в твоей жизни?',
    answer: 'Билет на поезд за 40 минут до отправления с одним рюкзаком 😅'
  }
};

// Порядок карточек на ленту: сначала новинка «Крестики-Нолики на вопрос», затем онлайн/первый ход, затем «Нарисуй!»
export const gameReelOrder = (): Kind[] => {
  return ['prize', 'waiting', 'draw'];
};

export const GameReel: React.FC<{ kind?: Kind; fallback?: Kind; onPlay: (launch: GameLaunch) => void; onHide: () => void }> = ({
  kind,
  fallback: fallbackKind,
  onPlay,
  onHide
}) => {
  const [lobby, setLobby] = useState<GameLobby | null>(null);
  const [drawLobby, setDrawLobby] = useState<DrawLobby | null>(null);
  const [demoTopic, setDemoTopic] = useState<PrizeTopicKey>('spicy');
  const [targetGender, setTargetGender] = useState<GameTargetGender>(readSavedTargetGender);

  useEffect(() => {
    api.gameLobby().then(setLobby).catch(() => {});
    api.drawLobby().then(setDrawLobby).catch(() => {});
  }, []);

  // «Кто-то ищет» показываем только когда в очереди правда ждут, иначе даём интерактивное поле «Сделай первый ход!»
  const [pick] = useState<Kind>(() => (kind === 'mascots' ? 'prize' : kind || 'prize'));
  const [fallback] = useState<Kind>(() => (fallbackKind === 'mascots' ? 'move' : fallbackKind || 'move'));
  const shown: Kind = pick === 'waiting' && !(lobby && lobby.searching > 0) ? fallback : pick;

  const chooseGender = (g: GameTargetGender) => {
    telegramService.haptic('selection');
    setTargetGender(g);
    try {
      localStorage.setItem('yesminsk_game_target_gender', g);
      if (g !== 'any') localStorage.setItem('yesminsk_game_incognito', '0');
    } catch {
      /* приватный режим */
    }
  };

  const play = (launch: GameLaunch) => {
    telegramService.haptic('medium');
    onPlay(launch);
  };
  const hide = () => {
    telegramService.haptic('selection');
    write(HIDE_KEY);
    onHide();
  };

  const waiting = shown === 'waiting';
  const example = REEL_EXAMPLES[demoTopic];

  return (
    <section className="h-full w-full snap-start snap-always p-3">
      <div
        className={`h-full rounded-zine border flex flex-col items-center text-center px-4 py-3 text-zine-ink overflow-y-auto ${
          waiting
            ? 'bg-zine-sage/15 border-zine-sage/40'
            : shown === 'draw'
              ? 'bg-zine-mustard/10 border-zine-mustard/40'
              : shown === 'prize'
                ? 'bg-zine-cardElevated border-zine-terracotta/35 shadow-zine-sm'
                : 'bg-zine-card border-zine-border'
        }`}
      >
        <div className="my-auto w-full flex flex-col items-center">
        {shown === 'prize' && (
          <div className="w-full max-w-[336px] flex flex-col items-center">
            <span className="px-3 py-1 rounded-full bg-zine-terracotta text-white text-cap font-bold">
              {T.reelBadgeNew}
            </span>

            <span className="mt-1.5 font-hand text-[22px] leading-none text-zine-terracotta">
              {T.reelKicker}
            </span>
            <h2 className="mt-0.5 font-serif font-bold text-[25px] leading-7 text-zine-ink">
              {T.reelPrizeTitle}
            </h2>
            <p className="mt-1 text-[14px] text-zine-inkMuted leading-5">
              {T.reelPrizeHint}
            </p>

            {/* Интерактивный пример приза-вопроса по 3 темам */}
            <div className="mt-2.5 w-full p-2.5 rounded-zine bg-zine-paper border border-zine-border shadow-zine-sm text-left">
              <div className="flex gap-1.5" role="tablist" aria-label="Примеры тем вопросов">
                {(['casual', 'personal', 'spicy'] as PrizeTopicKey[]).map((key) => {
                  const active = demoTopic === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        telegramService.haptic('selection');
                        setDemoTopic(key);
                      }}
                      className={`flex-1 min-h-[44px] px-2 rounded-zine-sm text-[13px] font-bold border whitespace-nowrap transition-colors cursor-pointer active:scale-95 ${
                        active
                          ? 'bg-zine-terracotta text-white border-zine-terracotta'
                          : 'bg-zine-cardElevated text-zine-ink border-zine-border'
                      }`}
                    >
                      {REEL_EXAMPLES[key].label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 p-2 rounded-zine-sm bg-zine-card border border-zine-border/70">
                <span className="block text-[12px] font-bold text-zine-terracotta">🏆 Вопрос победителя</span>
                <p className="mt-0.5 text-[14px] font-semibold text-zine-ink leading-snug">{example.question}</p>
              </div>

              <div className="mt-1.5 p-2 rounded-zine-sm bg-zine-sage/12 border border-zine-sage/35">
                <span className="block text-[12px] font-bold text-zine-sage">💬 Ответ проигравшего</span>
                <p className="mt-0.5 text-[14px] text-zine-ink leading-snug">{example.answer}</p>
              </div>

              <p className="mt-1.5 text-[12px] font-semibold text-zine-inkMuted text-center">
                {T.reelBridgeHint}
              </p>
            </div>

            {/* Быстрый выбор пола соперника прямо в ленте */}
            <div className="mt-2.5 w-full">
              <div className="flex gap-1.5" role="radiogroup" aria-label={T.targetGenderLabel}>
                {(
                  [
                    ['any', T.targetAny],
                    ['female', T.targetFemale],
                    ['male', T.targetMale]
                  ] as [GameTargetGender, string][]
                ).map(([val, label]) => {
                  const active = targetGender === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => chooseGender(val)}
                      className={`flex-1 min-h-[44px] px-2 rounded-full text-[14px] leading-5 font-semibold border whitespace-nowrap inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${
                        active
                          ? 'bg-zine-ink text-zine-paper border-zine-ink'
                          : 'bg-zine-paper text-zine-ink border-zine-border'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {lobby && lobby.searching > 0 && <LiveChip n={lobby.searching} />}

            <button
              type="button"
              onClick={() => play({ search: true, targetGender })}
              className="mt-2.5 w-full h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer active:scale-[0.98] transition-transform shadow-zine-sm"
            >
              {T.reelPlayWithGender(targetGender)}
            </button>
          </div>
        )}

        {shown === 'draw' && (
          <>
            <span className="px-3 py-1 rounded-full bg-zine-terracotta text-white text-cap font-bold">
              {DT.badgeNew} · {DT.heroTag}
            </span>
            <DrawArt className="mt-3 w-[176px]" />
            <h2 className="mt-2 font-serif font-bold text-display">{DT.title}</h2>
            <p className="mt-1.5 text-body text-zine-inkMuted max-w-[290px]">
              Сломанный телефон с рисунками! Один ход за 25 сек, без ожидания, а потом все смеются над общим комиксом
            </p>
            {drawLobby && drawLobby.activeChains > 0 && (
              <LiveChip n={drawLobby.activeChains} label={DT.liveInWay(drawLobby.activeChains)} />
            )}
            <button
              onClick={() => play({ draw: {} })}
              className="mt-5 w-full max-w-[280px] h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer active:scale-[0.98] transition-transform"
            >
              {DT.takeTurn}
            </button>
          </>
        )}

        {shown === 'move' && (
          <div className="w-full max-w-[320px] flex flex-col items-center">
            <span className="px-3 py-1 rounded-full bg-zine-mustard/25 border border-zine-mustard/50 text-zine-ink text-cap font-bold">
              {T.reelMoveBadge}
            </span>
            <h2 className="mt-2 font-serif font-bold text-display">{T.reelMoveTitle}</h2>
            <p className="mt-1 text-sm2 text-zine-inkMuted leading-5">{T.reelMoveHint}</p>
            <div className="relative mt-4">
              <div className="grid grid-cols-5 gap-px p-px rounded-zine-sm bg-zine-border" role="group" aria-label={T.reelMoveTitle}>
                {Array.from({ length: MINI * MINI }, (_, i) => {
                  const cell = toCell(i);
                  const isBot = cell === FEED_BOT_CELL;
                  const hint = !isBot && Math.abs(cell - FEED_BOT_CELL) === 1;
                  return (
                    <button
                      key={i}
                      onClick={() => !isBot && play({ botCell: cell })}
                      disabled={isBot}
                      aria-label={isBot ? 'Крестик бота' : 'Поставить нолик'}
                      className={`w-12 h-12 flex items-center justify-center cursor-pointer active:bg-zine-terracotta/20 ${
                        isBot ? 'bg-zine-terracotta/15' : hint ? 'bg-zine-cardElevated game-cell-hint' : 'bg-zine-cardElevated'
                      }`}
                    >
                      {isBot && (
                        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
                          <path d="M4 4 L18 18 M18 4 L4 18" stroke="rgb(var(--c-terracotta))" strokeWidth="3.5" strokeLinecap="round" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
              <span className="absolute -right-9 -bottom-4 pointer-events-none">
                <Nought size={40} className="game-hop game-hop-fast" />
              </span>
            </div>
            <button
              type="button"
              onClick={() => play({ fiveMenu: true })}
              className="mt-5 min-h-[44px] px-4 rounded-full bg-zine-terracotta/12 text-sm2 font-bold text-zine-terracotta cursor-pointer active:scale-[0.98] transition-transform"
            >
              {T.reelMoveHuman}
            </button>
          </div>
        )}

        {waiting && lobby && (
          <div className="w-full max-w-[320px] flex flex-col items-center">
            <span className="flex items-end gap-2">
              <Cross size={56} className="game-hop game-hop-fast" />
              <span className="mb-3 w-14 h-14 rounded-full border-2 border-dashed border-zine-sage flex items-center justify-center text-[26px] font-bold text-zine-sage">?</span>
            </span>
            <LiveChip n={lobby.searching} label={`${lobby.searching} ${T.reelWaitingNow}`} />
            <h2 className="mt-3 font-serif font-bold text-display">{T.reelWaitingTitle}</h2>
            <p className="mt-1 text-sm2 text-zine-inkMuted leading-5">{T.reelWaitingHint}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              <span className="px-2.5 py-1 rounded-full bg-zine-paper border border-zine-border text-cap font-semibold text-zine-ink">{T.prizeTopicCasual}</span>
              <span className="px-2.5 py-1 rounded-full bg-zine-paper border border-zine-border text-cap font-semibold text-zine-ink">{T.prizeTopicPersonal}</span>
              <span className="px-2.5 py-1 rounded-full bg-zine-paper border border-zine-border text-cap font-semibold text-zine-ink">{T.prizeTopicSpicy}</span>
            </div>
            <button
              type="button"
              onClick={() => play({ search: true, targetGender })}
              className="mt-4 w-full max-w-[280px] h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer active:scale-[0.98] transition-transform"
            >
              {T.reelWaitingPlay}
            </button>
          </div>
        )}

        <button onClick={hide} className="mt-1 min-h-[44px] px-4 text-cap font-semibold text-zine-inkMuted cursor-pointer">
          {T.reelHide}
        </button>
        </div>
      </div>
    </section>
  );
};

const LiveChip: React.FC<{ n: number; label?: string }> = ({ n, label }) => (
  <span className="mt-2.5 inline-flex items-center gap-2 h-7 px-3 rounded-full bg-zine-sage/20 text-sm2 font-semibold text-zine-ink">
    <span className="relative w-2 h-2 rounded-full bg-zine-sage game-live-dot" aria-hidden />
    {label || T.liveSearching(n)}
  </span>
);
