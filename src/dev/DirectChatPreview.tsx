import React, { useState } from 'react';
import { api } from '../services/api';
import type { AnyaChatNoteView, AnyaVibeChoice, DirectChatData, DirectChatMessage } from '../types';
import { DirectChatSheet, DirectChatRulesSheet, DirectChatToast, DirectChatToastData, ChatComfortAnnouncementSheet } from '../components/common/DirectChatSheet';
import { BottomSheet } from '../components/ui/BottomSheet';
import { OpenUserContext } from '../context/openUser';

/**
 * Только для разработки: ?preview=direct-chat - проверка личного чата 1 на 1
 * (скелетоны загрузки, пустой чат с монеткой и 3 фразами, живая переписка с ответами и реакциями, ошибка).
 * В сборку для людей не попадает (main.tsx подгружает файл только в dev).
 */

const ME = 999001;
const PEER_EMPTY = 3001;
const PEER_ACTIVE = 3002;
const PEER_LOADING = 3003;
const PEER_ERROR = 3004;

const avatar = (letter: string, bg: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="${bg}"/><text x="150" y="190" font-size="130" font-family="Georgia" font-weight="700" text-anchor="middle" fill="#fff">${letter}</text></svg>`
  )}`;

const meAvatar = avatar('А', '#B5462A');
const peerAvatars: Record<number, { name: string; age: number; avatarUrl: string }> = {
  [PEER_EMPTY]: { name: 'Лера', age: 28, avatarUrl: avatar('Л', '#5E8C6A') },
  [PEER_ACTIVE]: { name: 'Дима', age: 30, avatarUrl: avatar('Д', '#B8892B') },
  [PEER_LOADING]: { name: 'Катя', age: 26, avatarUrl: avatar('К', '#C77D86') },
  [PEER_ERROR]: { name: 'Оля', age: 28, avatarUrl: avatar('О', '#6B7E9A') }
};

const nowIso = (minsAgo: number) => new Date(Date.now() - minsAgo * 60_000).toISOString();

const store: Record<number, DirectChatMessage[]> = {
  [PEER_EMPTY]: [],
  [PEER_ACTIVE]: [
    {
      id: 'd1',
      mine: false,
      senderId: PEER_ACTIVE,
      name: 'Дима',
      avatarUrl: peerAvatars[PEER_ACTIVE].avatarUrl,
      text: 'Привет! Монетка выбрала меня, так что пишу первым 🙂 Ты тоже любишь прогулки по набережной?',
      createdAt: nowIso(1440),
      reactions: [{ emoji: '👍', count: 1, mine: true }]
    },
    {
      id: 'd2',
      mine: true,
      senderId: ME,
      name: 'Ты',
      avatarUrl: meAvatar,
      text: 'Привет! Да, особенно вечером от Немиги в сторону парка Горького. Можно заодно зайти за кофе.',
      replyTo: { id: 'd1', senderName: 'Дима', text: 'Привет! Монетка выбрала меня, так что пишу первым 🙂 Ты тоже любишь прогулки по набережной?' },
      createdAt: nowIso(45),
      reactions: [{ emoji: '❤️', count: 1, mine: false }]
    },
    {
      id: 'd3',
      mine: false,
      senderId: PEER_ACTIVE,
      name: 'Дима',
      avatarUrl: peerAvatars[PEER_ACTIVE].avatarUrl,
      text: 'Супер! Давай выберем какую-нибудь сходку на выходных или просто пройдёмся компанией в субботу днём?',
      createdAt: nowIso(12)
    },
    {
      id: 'd4',
      mine: true,
      senderId: ME,
      name: 'Ты',
      avatarUrl: meAvatar,
      text: 'Давай в субботу днём, мне отлично подходит 👍',
      createdAt: nowIso(2)
    }
  ]
};

interface PreviewRound {
  question: string;
  options: [string, string];
  hookSame: string;
  hookDiff: string;
  meetupHint?: string;
  isRomantic?: boolean;
  myChoice: 0 | 1 | null;
  peerChoice: 0 | 1 | null;
}

const previewRounds: PreviewRound[] = [
  {
    question: 'Встретились на Немиге выпить кофе. Возьмём стаканчики с собой и пройдёмся вдоль Свислочи или сядем в тихой кофейне?',
    options: [
      '🚶 Взять фильтр с собой и погулять вдоль Свислочи',
      '☕ Занять уютный столик у окна и спокойно поболтать'
    ],
    hookSame: 'Оба за кофе и прогулку! А куда в Минске тебе приятнее всего ходить пешком?',
    hookDiff: 'Легко совместить: начать за столиком и пройтись пешком! Какая кофейня на Немиге у тебя любимая?',
    myChoice: null,
    peerChoice: null
  },
  {
    question: 'Гуляем по городу без спешки. Что тебе интереснее услышать по дороге?',
    options: [
      '💬 «О, у меня с этим местом такая смешная история связана…»',
      '👀 «Свернём во дворик - покажу кое-что классное!»'
    ],
    hookSame: 'Ну всё, теперь точно с кого-то смешная история 🙂 Расскажешь случай из недавних прогулок?',
    hookDiff: 'Лера ведёт в секретный дворик, а за тобой - история по дороге! Какой район Минска любишь больше всего?',
    myChoice: null,
    peerChoice: 1
  },
  {
    question: 'Если выбираться из чата в реальную жизнь на этой неделе - какой формат самый комфортный?',
    options: [
      '☕ Короткий кофе на 40 минут без долгих сборов',
      '🎉 Сходить вдвоём на готовую сходку, где будут и другие'
    ],
    hookSame: 'Когда темп совпадает, договориться проще простого! В какой день у тебя обычно свободный вечер?',
    hookDiff: 'Можно встретиться на кофе за полчаса до сходки - так совсем спокойно! Как у тебя с планами на выходные?',
    meetupHint: 'На карте ГУЛЯЙ! есть кофейни «Балкон» и Remarka со скидкой 10% для своих',
    myChoice: null,
    peerChoice: 0
  }
];

const romanticThirdRound: PreviewRound = {
  question: 'Погуляли по Немиге, пора в метро, а человек тебе явно понравился. Как тебе проще дать это понять?',
  options: [
    '💬 Скажу сразу при встрече: «Мне с тобой хорошо. Давай ещё погуляем?»',
    '📱 Напишу тёплое сообщение чуть позже, когда доберусь домой'
  ],
  hookSame: 'Оба чувствуете этот момент одинаково! А что на первой встрече быстрее всего помогает тебе расслабиться?',
  hookDiff: 'Зато теперь вы знаете секрет друг друга 🙂 Какой вечер для первого свидания тебе ближе всего?',
  meetupHint: 'На карте ГУЛЯЙ! есть уютные кофейни со скидкой 10% для своих - хороший повод не откладывать встречу',
  isRomantic: true,
  myChoice: null,
  peerChoice: 0
};

let previewActiveRound = 0;
let previewMyVibe: AnyaVibeChoice | null = null;

function buildPreviewAnyaView(forActiveChat = false): AnyaChatNoteView {
  if (forActiveChat) {
    return {
      introNote: 'Заглянула в ваши анкеты: оба за прогулки и кофе 🤗',
      pose: 'leave',
      activeRound: 0,
      totalRounds: 3,
      currentRound: {
        index: 0,
        total: 3,
        question: previewRounds[0].question,
        options: previewRounds[0].options,
        isRomantic: false,
        myChoice: 0,
        peerAnswered: true,
        revealed: true,
        peerChoice: 0,
        sameChoice: true,
        hook: previewRounds[0].hookSame,
        meetupHint: null
      },
      completedCount: 1,
      history: [],
      canNextRound: true,
      allRoundsDone: false,
      coinFirstMove: 'them',
      vibePrompt: { show: false, myAnswer: null, mutualMore: false }
    };
  }

  const formatted = previewRounds.slice(0, previewActiveRound + 1).map((r, idx) => {
    const revealed = r.myChoice !== null && r.peerChoice !== null;
    const sameChoice = revealed ? r.myChoice === r.peerChoice : null;
    return {
      index: idx,
      total: 3,
      question: r.question,
      options: r.options,
      isRomantic: Boolean(r.isRomantic),
      myChoice: r.myChoice,
      peerAnswered: r.peerChoice !== null,
      revealed,
      peerChoice: revealed ? r.peerChoice : null,
      sameChoice,
      hook: revealed ? (sameChoice ? r.hookSame : r.hookDiff) : null,
      meetupHint: revealed && r.meetupHint ? r.meetupHint : null
    };
  });

  const currentRound = formatted[previewActiveRound];
  const twoDone =
    previewRounds[0].myChoice !== null &&
    previewRounds[1].myChoice !== null;
  const mutualMore = previewMyVibe === 'more';

  return {
    introNote: 'Привет! Я Аня 🤗 Заглянула в ваши анкеты (кофе, смешные истории и прогулки по Минску). Ответьте в одно нажатие, и я открою оба варианта!',
    pose: currentRound.revealed ? 'leave' : 'envelope',
    activeRound: previewActiveRound,
    totalRounds: 3,
    currentRound,
    completedCount: formatted.filter((x) => x.revealed).length,
    history: formatted.slice(0, previewActiveRound).filter((x) => x.revealed),
    canNextRound: currentRound.revealed && previewActiveRound < 2,
    allRoundsDone: currentRound.revealed && previewActiveRound >= 2,
    coinFirstMove: 'me',
    vibePrompt: {
      show: twoDone,
      myAnswer: previewMyVibe,
      mutualMore
    }
  };
}

let seq = 10;

Object.assign(api, {
  getDirectChat: async (peerId: number): Promise<DirectChatData> => {
    if (peerId === PEER_LOADING) {
      return new Promise<DirectChatData>(() => {});
    }
    if (peerId === PEER_ERROR) {
      const err: any = new Error('Не получилось загрузить чат. Проверь соединение и попробуй ещё раз');
      err.status = 500;
      throw err;
    }
    const peer = peerAvatars[peerId] || peerAvatars[PEER_ACTIVE];
    const list = store[peerId] || [];
    return {
      peer: {
        telegramId: peerId,
        firstName: peer.name,
        age: peer.age,
        avatarUrl: peer.avatarUrl
      },
      firstMove: peerId === PEER_EMPTY ? 'me' : 'them',
      firstMoveAt: nowIso(10),
      phrases: [],
      anyaNote: buildPreviewAnyaView(peerId === PEER_ACTIVE),
      messages: [...list],
      peerReadAt: peerId === PEER_ACTIVE ? nowIso(10) : null,
      before: null,
      canSend: true,
      expiresInDays: 7,
      canPlay: true,
      comfort:
        peerId === PEER_ACTIVE
          ? { mutualSerious: false, mutualCasual: true, myCasualPace: 'coffee_first', peerCasualPace: 'chat_first' }
          : undefined
    };
  },
  answerDirectChatAnyaNote: async (_peerId: number, choice: 0 | 1) => {
    previewRounds[previewActiveRound].myChoice = choice;
    if (previewRounds[previewActiveRound].peerChoice === null) {
      previewRounds[previewActiveRound].peerChoice = 0;
    }
    return { anyaNote: buildPreviewAnyaView(false) };
  },
  nextDirectChatAnyaNote: async () => {
    if (previewActiveRound < 2) {
      previewActiveRound += 1;
      if (previewActiveRound === 2 && previewMyVibe === 'more') {
        previewRounds[2] = { ...romanticThirdRound };
      }
    }
    return { anyaNote: buildPreviewAnyaView(false) };
  },
  answerDirectChatAnyaVibe: async (_peerId: number, answer: AnyaVibeChoice) => {
    previewMyVibe = answer;
    if (answer === 'more' && previewRounds[2].myChoice === null) {
      previewRounds[2] = { ...romanticThirdRound };
    }
    return { anyaNote: buildPreviewAnyaView(false) };
  },
  sendDirectChatMessage: async (peerId: number, text: string, _clientId: string, replyToId?: string) => {
    if (!store[peerId]) store[peerId] = [];
    const target = replyToId ? store[peerId].find((m) => m.id === replyToId) : undefined;
    const msg: DirectChatMessage = {
      id: `dm-${++seq}`,
      mine: true,
      senderId: ME,
      name: 'Ты',
      avatarUrl: meAvatar,
      text,
      ...(target ? { replyTo: { id: target.id, senderName: target.mine ? 'Ты' : target.name, text: target.text } } : {}),
      reactions: [],
      createdAt: new Date().toISOString()
    };
    store[peerId].push(msg);
    return { message: msg };
  },
  toggleDirectChatReaction: async (peerId: number, messageId: string, emoji: string) => {
    const msg = (store[peerId] || []).find((m) => m.id === messageId);
    if (!msg) return { reactions: [] };
    const next = (msg.reactions || []).map((r) => ({ ...r }));
    const existing = next.find((r) => r.emoji === emoji);
    if (existing) {
      if (existing.mine) {
        existing.mine = false;
        existing.count = Math.max(0, existing.count - 1);
      } else {
        existing.mine = true;
        existing.count += 1;
      }
    } else {
      next.push({ emoji, count: 1, mine: true });
    }
    msg.reactions = next.filter((r) => r.count > 0);
    return { reactions: msg.reactions };
  },
  reportDirectChat: async () => ({ success: true }),
  reactToUser: async () => ({ success: true, isMatch: false })
});

type Mode = 'empty' | 'active' | 'loading' | 'error';

const MODES: { id: Mode; label: string; peerId: number }[] = [
  { id: 'empty', label: 'Пустой + Аня', peerId: PEER_EMPTY },
  { id: 'active', label: 'Переписка', peerId: PEER_ACTIVE },
  { id: 'loading', label: 'Загрузка', peerId: PEER_LOADING },
  { id: 'error', label: 'Ошибка', peerId: PEER_ERROR }
];

export const DirectChatPreview: React.FC = () => {
  const [mode, setMode] = useState<Mode>('empty');
  const [dark, setDark] = useState(false);
  const startSheet = new URLSearchParams(location.search).get('sheet');
  const [open, setOpen] = useState(startSheet !== 'announcement');
  const [announcementOpen, setAnnouncementOpen] = useState(startSheet === 'announcement');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [profileOpenId, setProfileOpenId] = useState<number | null>(null);
  const [toast, setToast] = useState<DirectChatToastData | null>(null);
  const [notice, setNotice] = useState('');

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
  };

  const current = MODES.find((m) => m.id === mode) || MODES[0];
  const peer = peerAvatars[current.peerId];

  const profilePeer = profileOpenId ? peerAvatars[profileOpenId] : null;

  return (
    <OpenUserContext.Provider value={(id) => setProfileOpenId(id)}>
      <div className="min-h-[100dvh] bg-zine-paper text-zine-ink">
        <DirectChatToast
          toast={toast}
          onDismiss={() => setToast(null)}
          onOpen={(t) => {
            setToast(null);
            setMode('active');
            setOpen(true);
            setNotice(`Открыт чат из уведомления: ${t.name}`);
          }}
        />
        <div className="sticky top-0 z-20 border-b border-zine-border bg-zine-cardElevated px-4 py-2.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-serif text-sm2 font-bold text-zine-ink">Превью личного чата</span>
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[36px] rounded-full bg-zine-card px-3 text-cap font-bold text-zine-ink cursor-pointer"
            >
              {dark ? 'Светлая' : 'Тёмная'}
            </button>
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setOpen(true);
                  setNotice('');
                }}
                className={`min-h-[40px] shrink-0 rounded-full px-3.5 text-sm2 font-bold transition-colors cursor-pointer ${
                  mode === m.id ? 'bg-zine-terracotta text-white' : 'bg-zine-card text-zine-ink'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mx-auto max-w-[400px] px-4 py-6">
          <div className="rounded-zine border border-zine-border bg-zine-card p-5 text-center">
            <p className="font-serif text-title font-bold text-zine-ink">Личный чат 1 на 1</p>
            <p className="mt-1.5 text-sm2 text-zine-inkMuted">
              Переключай режимы сверху, чтобы проверить все состояния экрана.
            </p>
            {notice && <p className="mt-3 rounded-zine-sm bg-zine-sage/15 px-3 py-2 text-sm2 font-semibold text-zine-ink">{notice}</p>}
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="mt-4 min-h-[48px] w-full rounded-full bg-zine-terracotta px-5 text-body font-bold text-white active:scale-[0.98] transition-transform cursor-pointer"
            >
              💬 Открыть чат ({peer.name})
            </button>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                className="min-h-[44px] flex-1 rounded-full border border-zine-border bg-zine-cardElevated px-3 text-sm2 font-bold text-zine-ink cursor-pointer"
              >
                ❓ Вопросик чата
              </button>
              <button
                type="button"
                onClick={() =>
                  setToast({
                    peerId: PEER_ACTIVE,
                    name: 'Дима',
                    avatarUrl: peerAvatars[PEER_ACTIVE].avatarUrl,
                    preview: 'Супер! Давай выберем какую-нибудь сходку на выходных?'
                  })
                }
                className="min-h-[44px] flex-1 rounded-full border border-zine-border bg-zine-cardElevated px-3 text-sm2 font-bold text-zine-ink cursor-pointer"
              >
                🔔 Показать тост
              </button>
            </div>
          </div>
        </div>

        {rulesOpen && <DirectChatRulesSheet onClose={() => setRulesOpen(false)} />}
        {announcementOpen && (
          <ChatComfortAnnouncementSheet
            onClose={() => setAnnouncementOpen(false)}
            onOpenProfile={() => {
              setAnnouncementOpen(false);
              setNotice('Переход в редактирование анкеты («Комфортно»)');
            }}
          />
        )}

        {open && (
          <DirectChatSheet
            key={`${mode}:${current.peerId}`}
            peerId={current.peerId}
            peerName={peer.name}
            peerAvatarUrl={peer.avatarUrl}
            myAvatarUrl={meAvatar}
            onClose={() => setOpen(false)}
            onGoTogether={(id) => setNotice(`Открыта шторка «На сходку» с #${id}`)}
            onDuel={(id, name) => setNotice(`Открыта шторка «Сыграть» с ${name} (#${id})`)}
            onBlockedOrReported={(id) => {
              setNotice(`Собеседник #${id} скрыт / жалоба отправлена`);
              setOpen(false);
            }}
          />
        )}

        {profilePeer && (
          <BottomSheet title={`${profilePeer.name}, ${profilePeer.age}`} onClose={() => setProfileOpenId(null)}>
            <div className="flex items-center gap-3 rounded-zine bg-zine-card p-4">
              <img src={profilePeer.avatarUrl} alt={profilePeer.name} className="h-16 w-16 rounded-full object-cover" />
              <div>
                <p className="font-serif text-title font-bold text-zine-ink">{profilePeer.name}, {profilePeer.age}</p>
                <p className="text-sm2 text-zine-inkMuted">Анкета открыта поверх чата. Закрой её, чтобы вернуться в переписку.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setProfileOpenId(null)}
              className="mt-4 min-h-[48px] w-full rounded-full bg-zine-terracotta text-body font-bold text-white cursor-pointer"
            >
              Вернуться в чат
            </button>
          </BottomSheet>
        )}
      </div>
    </OpenUserContext.Provider>
  );
};
