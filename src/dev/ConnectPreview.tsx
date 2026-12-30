import type { PeopleScope } from '../components/people/PeopleCities';
import React, { useState } from 'react';
import { api } from '../services/api';
import { UserProfile } from '../types';
import { Questionnaire } from '../profile/questionnaire';
import { MatchModal } from '../components/common/Reactions';
import { HelloSheet, DuelSheet, UsernameSheet } from '../components/common/ConnectSheets';
import { GenderPrompt } from '../components/common/GenderPrompt';
import { FeedScreen } from '../screens/FeedScreen';
import { UserBottomSheet } from '../components/common/UserBottomSheet';
import { ResultCard } from '../screens/GamesScreen';
import { loadFilters } from '../components/people/PeopleFilters';
import { GameView } from '../games/types';
import { GoTogetherContext } from '../context/connect';
import { SerialTvProvider } from '../serial/SerialBits';
import { ActivityButton, ActivitySheet } from '../components/common/ActivityCenter';

/**
 * Только для разработки: ?preview=connect&screen=… — новые экраны вокруг «На связи» на выдуманных данных.
 * В сборку для людей не попадает (main.tsx подгружает файл только в dev)
 */

const avatar = (letter: string, bg: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="${bg}"/><circle cx="150" cy="118" r="58" fill="#fff" opacity=".85"/><rect x="62" y="196" width="176" height="120" rx="88" fill="#fff" opacity=".85"/><text x="150" y="138" font-size="62" font-family="Georgia" font-weight="700" text-anchor="middle" fill="${bg}">${letter}</text></svg>`
  )}`;
const ME_AVATAR = avatar('М', '#B5462A');

const friend: UserProfile = {
  id: '2',
  telegramId: 2002,
  username: 'anya_walks',
  firstName: 'Аня',
  avatarUrl: avatar('А', '#5E8C6A'),
  photos: [],
  bio: 'Люблю длинные прогулки и кофе с видом на реку',
  goal: 'walk',
  goals: ['walk', 'cafe_bar', 'boardgames'],
  age: 27,
  gender: 'female',
  preferredGender: 'all',
  preferredAgeRange: { min: 18, max: 99 },
  coordinates: [53.9, 27.56],
  areaName: 'Немига / Центр',
  isMatch: true,
  iLiked: true,
  likedMe: true
} as any;

const questionnaire: Questionnaire = {
  version: 1, intentions: ['Компанию для прогулок и сходок'],
  activities: ['Кофе и разговоры', 'Кино', 'Кафе и рестораны', 'Настольные игры', 'Прогулки по городу'],
  favouriteActivity: 'Прогулки по городу', companySizes: ['Втроём-вчетвером'],
  restStyles: ['Каждый раз по-разному'], availability: ['В будни днём', 'У меня плавающий график'],
  meetingAreas: ['Уручье', 'Немига / Центр'], budget: ['Больше 15, но не больше 35 BYN'],
  topics: ['Увлечения и творчество', 'Путешествия и новые места'],
  wants: ['Чаще выбираться из дома'], offers: ['Придумать маршрут прогулки'],
  personal: { humour: { values: ['Добрый и лёгкий'], visible: true }, alcohol: { values: ['НЕ ПОКАЗЫВАТЬ'], visible: false } }
};

// Монетку в превью показываем каждый раз
try {
  localStorage.removeItem('yesminsk_coin_seen');
} catch {}

// Ответы сервера — выдуманные
(api as any).getHello = async () => ({
  friend: { telegramId: 2002, firstName: 'Аня', username: 'anya_walks', avatarUrl: friend.avatarUrl },
  phrases: [
    'Привет! Вижу, ты тоже хочешь погулять по парку на выходных. Соберём компанию?',
    'Привет! Настолки — это серьёзно. В какую можешь разнести всех?',
    'Привет! Мы оба из района «Немига / Центр». Где тут нормальный кофе?'
  ],
  firstMove: new URLSearchParams(location.search).get('coin') === 'them' ? 'them' : 'me'
});
(api as any).checkUsername = async () => {
  await new Promise((r) => setTimeout(r, 600));
  return { username: null };
};
(api as any).waveGateEvent = () => {};
(api as any).pickHello = () => {};
(api as any).updateProfile = async () => ({});

const finishedGame = (winner: number): GameView => ({
  id: 'g1',
  game: 'five',
  mode: 'invite',
  source: 'match',
  status: 'finished',
  board: '.'.repeat(100),
  size: 10,
  turn: 0,
  me: 0,
  moves: 31,
  lastMove: 44,
  winner,
  reason: 'win',
  players: [
    { incognito: false, telegramId: 1001, name: 'Миша', avatar: ME_AVATAR, emoji: '', rematch: false, online: true },
    { incognito: false, telegramId: 2002, name: 'Аня', avatar: friend.avatarUrl, emoji: '', rematch: false, online: true, username: 'anya_walks' }
  ]
});

export const ConnectPreview: React.FC = () => {
  React.useEffect(() => {
    const theme = new URLSearchParams(location.search).get('theme');
    if (theme === 'light' || theme === 'dark') document.documentElement.classList.toggle('dark', theme === 'dark');
  }, []);
  const screen = new URLSearchParams(location.search).get('screen') || 'match-me';
  const countPreview = new URLSearchParams(location.search).get('counts') === 'large';
  const coin = new URLSearchParams(location.search).get('coin') === 'them' ? 'them' : 'me';
  const [scope, setScope] = useState<PeopleScope>('nearby');
  const [replay, setReplay] = useState(0);
  const [activityOpen, setActivityOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(true);
  const noop = () => {};

  return (
    <GoTogetherContext.Provider value={noop}>
      <SerialTvProvider value={countPreview ? <ActivityButton avatarUrl={ME_AVATAR} name="Миша" unread={3} onClick={() => setActivityOpen(true)} /> : null}>
      <div className="min-h-screen bg-zine-paper" key={replay} onDoubleClick={() => setReplay((n) => n + 1)}>
        {screen === 'questionnaire' && <>
          <button className="m-4 min-h-11 rounded-zine-sm bg-zine-terracotta text-zine-paper px-4" onClick={() => setProfileOpen(true)}>Открыть анкету</button>
          {profileOpen && <UserBottomSheet user={{ ...friend,
            firstName: new URLSearchParams(location.search).has('long') ? 'Александра-Екатерина 🌿' : 'Миша',
            age: 43, areaName: 'Уручье', avatarUrl: ME_AVATAR,
            bio: 'Люблю Раковское предместье, прогулки вокруг Немиги, парки. Смеяться. Эмпат!',
            questionnaire: new URLSearchParams(location.search).has('legacy') ? undefined : questionnaire,
          }} myGoals={[]} onClose={() => setProfileOpen(false)} onReact={noop} onReported={noop} />}
        </>}
        {screen === 'match' && <MatchModal user={friend} myAvatarUrl={ME_AVATAR} coin={coin} onClose={noop} onHello={noop} />}
        {screen === 'hello' && <HelloSheet friendId={2002 + replay} name="Аня" myAvatarUrl={ME_AVATAR} onClose={noop} />}
        {screen === 'duel' && <DuelSheet friendId={2002} name="Аня" onClose={noop} onStarted={noop} />}
        {screen === 'gender' && <GenderPrompt myAge={27} onSave={async () => {}} onSavePrefs={async () => {}} onChosen={noop} onClose={noop} />}
        {screen === 'username' && <UsernameSheet onDone={noop} onLater={noop} />}
        {screen === 'sheet' && (
          <UserBottomSheet user={friend} myGoals={['walk', 'boardgames']} onClose={noop} onReact={noop} onReported={noop} onGoTogether={noop} onHello={noop} onDuel={noop} />
        )}
        {screen === 'card' && (
          <div className="h-[100dvh] flex flex-col">
          <FeedScreen
            users={countPreview ? [friend] : []}
            likedMe={countPreview ? Array.from({ length: 1234 }, (_, i) => ({ ...friend, id: `preview-like-${i}`, telegramId: 10000 + i })) : []}
            matches={countPreview ? Array.from({ length: 987 }, (_, i) => ({ ...friend, id: `preview-match-${i}`, telegramId: 20000 + i })) : [friend]}
            openTab={{ tab: countPreview ? 'all' : 'matches', at: 1 }}
            wantNowSlot={countPreview ? <button type="button" aria-label="Хочу сейчас" className="w-11 h-11 shrink-0 rounded-full bg-zine-card text-[22px]">⚡</button> : undefined}
            onSelectUser={noop}
            onReact={noop}
            onUnmatch={async () => {}}
            onGoTogether={noop}
            onHello={noop}
            onDuel={noop}
            selectedGoal="all"
            onSelectGoal={noop}
            myPrefs={{ preferredGender: 'all', preferredAgeRange: { min: 18, max: 99 } }}
            peopleScope={scope} onScopeChange={setScope}
            peopleFilters={loadFilters()}
            onChangePeopleFilters={noop} onOpenProfilePreferences={noop}
            myGoals={['walk', 'boardgames']}
            myUsername="misha"
          />
          </div>
        )}
        {(screen === 'result-win' || screen === 'result-lose') && (
          <div className="p-4 max-w-[430px] mx-auto">
            <ResultCard
              game={finishedGame(screen === 'result-win' ? 0 : 1)}
              rematchGone={false}
              blockedDone={false}
              showMainFallback
              mainText="Ещё партию"
              mainDisabled={false}
              onAgain={noop}
              onOther={noop}
              onMenu={noop}
              onOpenProfile={noop}
              onBlock={noop}
            />
          </div>
        )}
        {activityOpen && <ActivitySheet likes={1234} matches={987} meetups={5} unreadNews={1}
          latestNews="Я обновил подсказки и сделал приглашения на сходки полезнее. Теперь здесь будут новости проекта. 🤗 Миша Спасатель"
          onClose={() => setActivityOpen(false)} onLikes={noop} onMatches={noop} onMeetups={noop} onNews={noop} />}
      </div>
      </SerialTvProvider>
    </GoTogetherContext.Provider>
  );
};
