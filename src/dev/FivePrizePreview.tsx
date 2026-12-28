import React, { useState } from 'react';
import { ResultCard, GamesScreen } from '../screens/GamesScreen';
import { GameReel, GameReelKind } from '../components/people/GameReel';
import { GameView } from '../games/types';
import { OpenChatContext } from '../context/openChat';

type Tab = 'win-ask' | 'lose-answer' | 'dialog-ready' | 'incognito-reveal' | 'games-ui' | 'reel';

const baseBoard = '.'.repeat(42) + 'xxxxx' + '.'.repeat(53);

const makeGame = (tab: Tab): GameView => {
  const isIncognito = tab === 'incognito-reveal';
  const meWin = tab !== 'lose-answer';
  return {
    id: `preview-${tab}`,
    game: 'five',
    mode: 'random',
    status: 'finished',
    board: baseBoard,
    size: 10,
    turn: 1,
    me: 0,
    moves: 15,
    lastMove: 46,
    winner: meWin ? 0 : 1,
    winLine: [42, 43, 44, 45, 46],
    reason: 'win',
    players: [
      {
        incognito: isIncognito,
        telegramId: 1001,
        name: isIncognito ? 'Лиса' : 'Миша · Минск',
        avatar: '',
        emoji: isIncognito ? '🦊' : '',
        rematch: false,
        online: true
      },
      {
        incognito: isIncognito,
        telegramId: isIncognito ? undefined : 2002,
        name: isIncognito ? 'Панда' : 'Алина · Минск',
        avatar: '',
        emoji: isIncognito ? '🐼' : '',
        rematch: false,
        online: true
      }
    ],
    prize:
      tab === 'win-ask'
        ? {
            eligible: true,
            mutualRomantic: true,
            allowCustom: true,
            hasIncognito: false,
            canReroll: true,
            rerollAsked: false,
            passed: false,
            myConnect: false,
            oppConnect: false,
            chatReady: false
          }
        : tab === 'lose-answer'
          ? {
              eligible: true,
              mutualRomantic: false,
              allowCustom: true,
              hasIncognito: false,
              topic: 'personal',
              questionId: 'p2',
              question: 'О чём ты сейчас больше всего мечтаешь, если убрать слово «надо»?',
              askedAt: new Date().toISOString(),
              canReroll: true,
              rerollAsked: false,
              passed: false,
              myConnect: false,
              oppConnect: false,
              chatReady: false
            }
          : tab === 'dialog-ready'
            ? {
                eligible: true,
                mutualRomantic: false,
                allowCustom: true,
                hasIncognito: false,
                topic: 'spicy',
                questionId: 's2',
                question: 'Какая самая безумная или спонтанная выходка была в твоей жизни?',
                answer: 'В пятницу вечером купила билет на поезд за 40 минут до отправления и уехала на выходные в Брест с одним рюкзаком!',
                askedAt: new Date().toISOString(),
                answeredAt: new Date().toISOString(),
                canReroll: false,
                rerollAsked: false,
                passed: false,
                myConnect: false,
                oppConnect: true,
                chatReady: false
              }
            : {
                eligible: true,
                mutualRomantic: false,
                allowCustom: false,
                hasIncognito: true,
                topic: 'casual',
                questionId: 'c1',
                question: 'Какое место в твоём городе для тебя как перезагрузка, куда хочется возвращаться?',
                answer: 'Осмоловка ранним утром с кофе навынос, когда улицы совсем тихие.',
                askedAt: new Date().toISOString(),
                answeredAt: new Date().toISOString(),
                canReroll: false,
                rerollAsked: false,
                passed: false,
                myConnect: false,
                oppConnect: true,
                chatReady: false
              }
  };
};

export const FivePrizePreview: React.FC = () => {
  const [tab, setTab] = useState<Tab>('win-ask');
  const [reelKind, setReelKind] = useState<GameReelKind>('prize');
  const [game, setGame] = useState<GameView>(() => makeGame('win-ask'));
  const [chatBanner, setChatBanner] = useState<string | null>(null);

  const pickTab = (t: Tab) => {
    setTab(t);
    setChatBanner(null);
    if (t !== 'games-ui' && t !== 'reel') setGame(makeGame(t));
  };

  return (
    <OpenChatContext.Provider value={(peer) => setChatBanner(`Открыт личный чат с ${peer.name} (#${peer.id})`)}>
      <div className="min-h-[100dvh] bg-zine-paper text-zine-ink font-sans flex flex-col max-w-[420px] mx-auto">
        <div className="p-2 flex flex-wrap gap-1.5 bg-zine-card border-b border-zine-border">
          {(
            [
              ['win-ask', '1. Победитель'],
              ['lose-answer', '2. Отвечающий'],
              ['dialog-ready', '3. Диалог'],
              ['incognito-reveal', '4. Инкогнито'],
              ['games-ui', '5. Меню игр'],
              ['reel', '6. В ленте']
            ] as [Tab, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => pickTab(k)}
              className={`min-h-[36px] px-2.5 rounded-full text-cap font-bold cursor-pointer ${
                tab === k ? 'bg-zine-terracotta text-white' : 'bg-zine-cardElevated text-zine-ink border border-zine-border'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {chatBanner && (
          <div className="m-3 p-3 rounded-zine-sm bg-zine-sage/20 border border-zine-sage text-sm2 font-bold text-zine-ink text-center">
            {chatBanner}
          </div>
        )}

        {tab === 'games-ui' ? (
          <div className="flex-1 min-h-0 flex flex-col">
            <GamesScreen onBack={() => pickTab('win-ask')} />
          </div>
        ) : tab === 'reel' ? (
          <div className="flex flex-col">
            <div className="px-3 pt-2 flex gap-1.5 justify-center">
              {(
                [
                  ['prize', 'Новинка: на вопрос'],
                  ['move', 'Первый ход'],
                  ['draw', 'Нарисуй!']
                ] as [GameReelKind, string][]
              ).map(([rk, rl]) => (
                <button
                  key={rk}
                  type="button"
                  onClick={() => setReelKind(rk)}
                  className={`min-h-[34px] px-2.5 rounded-full text-cap font-semibold cursor-pointer ${
                    reelKind === rk ? 'bg-zine-ink text-zine-paper' : 'bg-zine-card border border-zine-border text-zine-ink'
                  }`}
                >
                  {rl}
                </button>
              ))}
            </div>
            <div className="h-[660px]">
              <GameReel key={reelKind} kind={reelKind} onPlay={() => pickTab('games-ui')} onHide={() => {}} />
            </div>
          </div>
        ) : (
          <div className="p-3 pb-8">
            <ResultCard
              game={game}
              rematchGone={false}
              blockedDone={false}
              prizeHoldsMain
              showMainFallback
              mainText="Ещё партию"
              mainDisabled={false}
              onGameUpdate={setGame}
              onAgain={() => {}}
              onOther={() => {}}
              onMenu={() => {}}
              onOpenProfile={() => {}}
              onBlock={() => {}}
            />
          </div>
        )}
      </div>
    </OpenChatContext.Provider>
  );
};
