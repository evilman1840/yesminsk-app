import React, { useState } from 'react';
import { ResultCard, GamesScreen, SearchBanner } from '../screens/GamesScreen';
import { GameReel, GameReelKind } from '../components/people/GameReel';
import { FiveTopToasts, GlobalFiveSearchStrip } from '../components/games/FiveBeaconOverlay';
import { TabBar } from '../components/ui/TabBar';
import { GameView } from '../games/types';
import { FiveSearchContext } from '../context/fiveSearch';
import { NavDrawerButton, NavDrawerProvider } from '../components/common/AppNavOverlays';
import { OpenChatContext } from '../context/openChat';

type Tab = 'win-ask' | 'lose-answer' | 'dialog-ready' | 'incognito-reveal' | 'games-ui' | 'reel' | 'fast-match';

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
  const [toastKind, setToastKind] = useState<'beacon' | 'found'>('beacon');
  const [game, setGame] = useState<GameView>(() => makeGame('win-ask'));
  const [chatBanner, setChatBanner] = useState<string | null>(null);
  const [demoSearchOn, setDemoSearchOn] = useState(false);

  const demoSearchGame: GameView | null = demoSearchOn
    ? {
        ...makeGame('win-ask'),
        id: 'demo-search-table',
        status: 'searching',
        targetGender: 'female',
        standbyUntil: new Date(Date.now() + 30 * 60 * 1000).toISOString()
      }
    : null;

  const pickTab = (t: Tab) => {
    setTab(t);
    setChatBanner(null);
    if (t !== 'games-ui' && t !== 'reel') setGame(makeGame(t));
  };

  return (
    <OpenChatContext.Provider value={(peer) => setChatBanner(`Открыт личный чат с ${peer.name} (#${peer.id})`)}>
      <div className="h-[100dvh] overflow-hidden bg-zine-paper text-zine-ink font-sans flex flex-col max-w-[420px] mx-auto">
        <div className="p-2 flex flex-wrap gap-1.5 bg-zine-card border-b border-zine-border">
          {(
            [
              ['win-ask', '1. Победитель'],
              ['lose-answer', '2. Отвечающий'],
              ['dialog-ready', '3. Диалог'],
              ['incognito-reveal', '4. Инкогнито'],
              ['games-ui', '5. Меню игр'],
              ['reel', '6. В ленте'],
              ['fast-match', '7. Маячок']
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
          <NavDrawerProvider value={<NavDrawerButton unread={2} onClick={() => {}} />}>
            <FiveSearchContext.Provider
              value={{
                activeSearch: demoSearchGame,
                foundMatch: null,
                waitingBeacon: null,
                searchStartedAt: Date.now() - 28000,
                reportSearch: (g) => setDemoSearchOn(Boolean(g)),
                reportFound: () => {},
                cancelSearch: () => {
                  setDemoSearchOn(false);
                  setChatBanner('Поиск соперника отменён');
                },
                enableStandby: async () => demoSearchGame
              }}
            >
              <div className="px-3 py-1.5 bg-zine-card border-b border-zine-border flex items-center justify-between gap-2">
                <span className="text-cap font-semibold text-zine-inkMuted">Тест активного поиска:</span>
                <button
                  type="button"
                  onClick={() => {
                    setChatBanner(null);
                    setDemoSearchOn((v) => !v);
                  }}
                  className="min-h-[34px] px-3 rounded-full bg-zine-cardElevated border border-zine-border text-cap font-bold text-zine-ink cursor-pointer"
                >
                  {demoSearchOn ? 'Выключить тестовый поиск' : 'Включить тестовый поиск'}
                </button>
              </div>
              <div className="flex-1 min-h-0 flex flex-col">
                <GamesScreen onBack={() => pickTab('win-ask')} />
              </div>
            </FiveSearchContext.Provider>
          </NavDrawerProvider>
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
        ) : tab === 'fast-match' ? (
          <div className="flex-1 flex flex-col justify-between min-h-[680px] relative pt-24">
            <FiveTopToasts
              foundMatch={toastKind === 'found' ? makeGame('win-ask') : null}
              beacon={toastKind === 'beacon' ? { seekerKey: 'demo-1', sameCity: true, liveNow: true, count: 1 } : null}
              suppressedByOtherToast={false}
              onJoinFound={() => setChatBanner('Переход к найденной партии!')}
              onDismissFound={() => {}}
              onPlayBeacon={() => setChatBanner('Вход в ждущую партию!')}
              onDismissBeacon={() => {}}
            />
            <div className="px-4 space-y-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setToastKind('beacon')}
                  className={`flex-1 min-h-[44px] rounded-full text-sm2 font-bold border cursor-pointer ${
                    toastKind === 'beacon' ? 'bg-zine-terracotta text-white border-zine-terracotta' : 'bg-zine-card border-zine-border text-zine-ink'
                  }`}
                >
                  Тост: маячок онлайну
                </button>
                <button
                  type="button"
                  onClick={() => setToastKind('found')}
                  className={`flex-1 min-h-[44px] rounded-full text-sm2 font-bold border cursor-pointer ${
                    toastKind === 'found' ? 'bg-zine-terracotta text-white border-zine-terracotta' : 'bg-zine-card border-zine-border text-zine-ink'
                  }`}
                >
                  Тост: пара нашлась!
                </button>
              </div>
              <SearchBanner
                found={null}
                search={{ ...makeGame('win-ask'), status: 'searching', targetGender: 'female', standbyUntil: new Date(Date.now() + 1800000).toISOString() }}
                targetGender="female"
                elapsed={42000}
                left={null}
                onCancel={() => {}}
                onGo={() => {}}
              />
            </div>
            <div className="mt-auto">
              <GlobalFiveSearchStrip
                search={{ ...makeGame('win-ask'), status: 'searching', targetGender: 'female', standbyUntil: new Date(Date.now() + 1800000).toISOString() }}
                startedAt={Date.now() - 42000}
                onOpenGames={() => pickTab('games-ui')}
                onCancel={() => {}}
              />
              <TabBar current="feed" onNavigate={() => {}} badges={{ games: 1 }} highlight="games" nudge="games" />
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
