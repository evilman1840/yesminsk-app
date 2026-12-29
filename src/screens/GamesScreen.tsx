import { ui } from '../i18n/translate';
import { SerialTvSlot } from '../serial/SerialBits';
import { NavDrawerSlot } from '../components/common/AppNavOverlays';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, Shuffle, UserPlus, ChevronRight, HelpCircle, X } from 'lucide-react';
import { BottomSheet } from '../components/ui/BottomSheet';
import { api } from '../services/api';
import { telegramService } from '../services/telegram';
import { useBackButton, useMainButton } from '../hooks/useTelegram';
import { shrinkGamesMascot } from '../components/map/GamesMascot';
import { GameLaunch, FEED_BOT_CELL } from '../components/people/GameReel';
import { useOpenUser } from '../context/openUser';
import { useFiveSearch } from '../context/fiveSearch';
import { GAME_TEXTS as T } from '../texts/games';
import { GameView, GamePlayer, GameLobby, GameSummary, GameTargetGender } from '../games/types';
import { askBotAccess } from '../services/botAccess';
import { TractorGame } from '../components/games/TractorGame';
import { TractorHome } from '../components/games/TractorHome';
import { GamesHub } from '../components/games/GamesHub';
import { SeaGame, SeaArt } from '../components/games/SeaGame';
import { DrawGame, DrawArt } from '../components/games/DrawGame';
import { SeaLobby } from '../games/types';
import { DrawLobby } from '../games/drawTypes';
import { Celebration } from '../components/games/Celebration';
import { FivePrizeCard } from '../components/games/FivePrizeCard';
import { formatElapsed, Toggle, PickRow, Avatar, SayBar, DuelAfter } from '../components/games/GameBits';
import { SIZE, emptyBoard, place, winLineAt, botMove, BotLevel } from '../games/five';
import { pickBotWinningQuestion } from '../games/fivePrize';

/**
 * Мини-игра «Крестики-Нолики»: с ботом (целиком в приложении), со случайным игроком (вживую) или со знакомым по ссылке.
 * Партии с людьми ведёт сервер; приложение спрашивает о новых ходах раз в 1–4 секунды
 */

const SEARCH_BOT_OFFER_MS = 20 * 1000; // через 20 секунд поиска предлагаем бота

const store = {
  get(key: string, fallback: string) {
    try {
      return localStorage.getItem(key) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* приватный режим */
    }
  }
};

// hub — меню из двух игр; menu — меню Крестиков-Ноликов;
// tractorHome и tractor — первый экран и сама игра «Трактор в Минске»
type Phase = 'hub' | 'menu' | 'search' | 'game' | 'tractorHome' | 'tractor' | 'sea' | 'draw';
type Pick = 'random' | 'bot' | 'friend';

// ---------- Партия с ботом: та же форма, что у сервера ----------

function newBotGame(prev: GameView | null, level: BotLevel): GameView {
  const me = prev ? 1 - prev.me : 0; // по очереди: то ты первым, то бот
  const user = telegramService.getUser();
  const mePlayer: GamePlayer = { incognito: false, name: user?.first_name || T.you, avatar: user?.photo_url || '', emoji: '', rematch: false, online: true };
  const botPlayer: GamePlayer = { incognito: false, name: T.bot, level: level === 'easy' ? 'полегче' : 'посложнее', avatar: '', emoji: '🤖', rematch: false, online: true, isBot: true };
  return {
    id: `bot-${Date.now()}`,
    game: 'five',
    mode: 'bot',
    status: 'active',
    board: emptyBoard(),
    size: SIZE,
    turn: 0,
    me,
    moves: 0,
    lastMove: -1,
    winner: -1,
    players: me === 0 ? [mePlayer, botPlayer] : [botPlayer, mePlayer]
  };
}

function applyMove(g: GameView, cell: number): GameView {
  const mark = g.turn === 0 ? 'x' : 'o';
  const board = place(g.board, cell, mark);
  const line = winLineAt(board, cell);
  const full = !board.includes('.');
  const botQuestion = line && g.mode === 'bot' && g.turn !== g.me ? pickBotWinningQuestion() : null;
  return {
    ...g,
    board,
    lastMove: cell,
    moves: g.moves + 1,
    turn: 1 - g.turn,
    ...(line
      ? {
          status: 'finished',
          winner: g.turn,
          winLine: line,
          reason: 'win',
          ...(g.mode === 'bot'
            ? {
                prize: {
                  eligible: true,
                  mutualRomantic: false,
                  allowCustom: true,
                  hasIncognito: false,
                  canReroll: false,
                  rerollAsked: false,
                  passed: false,
                  myConnect: false,
                  oppConnect: false,
                  chatReady: false,
                  ...(botQuestion
                    ? {
                        topic: botQuestion.topic,
                        questionId: botQuestion.id,
                        question: botQuestion.text,
                        askedAt: new Date().toISOString()
                      }
                    : {})
                }
              }
            : {})
        }
      : full
        ? { status: 'finished', winner: -1, reason: 'draw' }
        : {})
  };
}

// ---------- Экран ----------

export const GamesScreen: React.FC<{
  initial?: GameLaunch;
  onBack: () => void;
  onPhaseChange?: (phase: 'menu' | 'search' | 'game') => void; // в меню видно нижнее меню, в партии — нет
}> = ({ initial, onBack, onPhaseChange }) => {
  const openUser = useOpenUser();
  const fiveSearch = useFiveSearch();
  const home: Phase = 'hub'; // раздел начинается с меню из двух игр
  const [phase, setPhase] = useState<Phase>(
    initial?.draw
      ? 'draw'
      : initial?.sea
        ? 'sea'
        : initial?.tractor
          ? 'tractorHome'
          : initial?.fiveMenu
            ? 'menu'
            : initial?.id || initial?.code || initial?.botCell !== undefined || initial?.search
              ? 'game'
              : home
  );
  const [summary, setSummary] = useState<GameSummary | null>(null);

  // Нажали вкладку «Игры», уже будучи в разделе (приложение присылает новый пустой initial) — в меню из двух игр
  const firstInitial = useRef(true);
  useEffect(() => {
    if (firstInitial.current) {
      firstInitial.current = false;
      return;
    }
    const empty = initial && !initial.id && !initial.code && initial.botCell === undefined && !initial.search && !initial.fiveMenu && !initial.tractor && !initial.sea && !initial.draw;
    if (empty) setPhase((p) => (p === 'menu' ? home : p));
    if (initial?.fiveMenu) {
      setPhase('menu');
    }
    if (initial?.id) {
      fiveSearch?.reportFound(null);
      fiveSearch?.reportSearch(null);
      api.gameGet(initial.id).then(receive).catch((e) => { fail(e); setPhase('menu'); });
    }
    if (initial?.search) {
      startSearch(initial.targetGender);
    }
    if (initial?.draw) {
      setDrawLaunch(initial.draw);
      setPhase('draw');
    }
    if (initial?.sea) {
      setSeaLaunch(initial.sea);
      setPhase('sea');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);
  const [game, setGame] = useState<GameView | null>(null);
  // «Морской бой»: с чем открыли (приглашение, партия) и счётчик для карточки в меню
  const [seaLaunch, setSeaLaunch] = useState<{ id?: string; code?: string } | undefined>(initial?.sea);
  const [seaLobby, setSeaLobby] = useState<SeaLobby | null>(null);
  const [drawLaunch, setDrawLaunch] = useState<{ id?: string } | undefined>(initial?.draw);
  const [drawLobby, setDrawLobby] = useState<DrawLobby | null>(null);
  const [incognito, setIncognitoState] = useState(() =>
    initial?.targetGender && initial.targetGender !== 'any' ? false : store.get('yesminsk_game_incognito', '0') === '1'
  );
  const [targetGender, setTargetGenderState] = useState<GameTargetGender>(() => {
    if (initial?.targetGender === 'female' || initial?.targetGender === 'male' || initial?.targetGender === 'any') {
      return initial.targetGender;
    }
    const v = store.get('yesminsk_game_target_gender', 'any');
    return v === 'female' || v === 'male' ? v : 'any';
  });
  const [myGenderOpen, setMyGenderOpen] = useState(false);
  const [savingGender, setSavingGender] = useState(false);
  const [level, setLevelState] = useState<BotLevel>(() => (store.get('yesminsk_game_level', 'easy') === 'normal' ? 'normal' : 'easy'));
  const [mine, setMine] = useState<GameView[]>([]);
  // С кем играем: выбор в меню запоминаем
  const [pick, setPickState] = useState<Pick>(() => {
    const v = store.get('yesminsk_game_pick', 'random');
    return v === 'bot' || v === 'friend' ? v : 'random';
  });
  const [lobby, setLobby] = useState<GameLobby | null>(null);
  // Ищем живого соперника, пока идёт партия с ботом; нашёлся — предлагаем перейти
  const [bgSearch, setBgSearch] = useState<GameView | null>(() => fiveSearch?.activeSearch ?? null);
  const [found, setFound] = useState<GameView | null>(() => fiveSearch?.foundMatch ?? null);
  const [foundLeft, setFoundLeft] = useState<number | null>(null);
  const foundRef = useRef<GameView | null>(null);
  foundRef.current = found;
  const userCancelledIdsRef = useRef<Set<string>>(new Set());
  const incognitoRef = useRef(false);
  const targetGenderRef = useRef<GameTargetGender>('any');
  const [searchStarted, setSearchStarted] = useState(() => fiveSearch?.searchStartedAt || Date.now());
  const [sampleTopic, setSampleTopic] = useState<'casual' | 'personal' | 'spicy'>('casual');
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [rematchAsked410, setRematchGone] = useState(false);
  const [bubble, setBubble] = useState<{ from: number; text: string; key: string } | null>(null);
  // «Тебе прислали 🔥. Ответь 👇» — когда соперник написал первым, а не в ответ тебе
  const [reply, setReply] = useState<{ text: string; key: string } | null>(null);
  const mySayAt = useRef(0);
  const botSayAt = useRef(0);
  const [blockedDone, setBlockedDone] = useState(false);
  // «Как играть»: сам открывается перед первой партией, потом — по кнопке
  const [rulesOpen, setRulesOpen] = useState(false);
  // Конец партии: конфетти или падающие эмодзи, один раз на партию
  const [celebrate, setCelebrate] = useState<{ kind: 'win' | 'lose' | 'draw'; key: string } | null>(null);
  const celebrated = useRef('');
  const rulesSeen = useRef(store.get('yesminsk_game_rules_seen', '0') === '1');
  const openRules = () => {
    telegramService.haptic('light');
    setRulesOpen(true);
  };
  const closeRules = () => {
    setRulesOpen(false);
    rulesSeen.current = true;
    store.set('yesminsk_game_rules_seen', '1');
  };
  const lastSayAt = useRef('');
  const gameRef = useRef<GameView | null>(null);
  gameRef.current = game;
  // Реванша не будет: соперник ушёл, отказался ждать или его заблокировали — предлагаем другого
  const rematchGone =
    rematchAsked410 || Boolean(game && game.mode !== 'bot' && game.status === 'finished' && (game.reason === 'left' || game.reason === 'resign'));

  incognitoRef.current = incognito;
  targetGenderRef.current = incognito ? 'any' : targetGender;
  const setPick = (v: Pick) => {
    telegramService.haptic('selection');
    setPickState(v);
    store.set('yesminsk_game_pick', v);
  };
  const setIncognito = (v: boolean) => {
    telegramService.haptic('selection');
    setIncognitoState(v);
    store.set('yesminsk_game_incognito', v ? '1' : '0');
    if (v && targetGender !== 'any') {
      setTargetGenderState('any');
      store.set('yesminsk_game_target_gender', 'any');
    }
  };
  const setTargetGender = (v: GameTargetGender) => {
    telegramService.haptic('selection');
    setTargetGenderState(v);
    store.set('yesminsk_game_target_gender', v);
    if (v !== 'any' && incognito) {
      setIncognitoState(false);
      store.set('yesminsk_game_incognito', '0');
    }
  };
  const setLevel = (v: BotLevel) => {
    telegramService.haptic('selection');
    setLevelState(v);
    store.set('yesminsk_game_level', v);
  };

  const fail = (err: any) => {
    telegramService.alert(err?.message || T.errorGeneric);
  };

  // Ответ сервера: та же партия, новая (подобрали соперника, реванш) или эмодзи от соперника
  const movePending = useRef(false);
  const receive = useCallback((next: GameView) => {
    const prev = gameRef.current;
    // Устаревший ответ (опрос ответил раньше, чем дошёл наш ход) — не затираем доску
    if (prev && prev.id === next.id && prev.mode !== 'bot') {
      const pv = prev.v ?? 0, nv = next.v ?? 0;
      if (nv < pv || (movePending.current && nv === pv)) return;
    }
    if (next.say && next.say.at !== lastSayAt.current) {
      lastSayAt.current = next.say.at;
      if (next.say.from !== next.me) {
        setBubble({ from: next.say.from, text: next.say.text, key: next.say.at });
        if (Date.now() - mySayAt.current > 8000) setReply({ text: next.say.text, key: next.say.at });
        telegramService.haptic('light');
      }
    }
    if (prev && prev.id === next.id) {
      if (next.status === 'active' && next.moves > prev.moves && next.turn === next.me) telegramService.haptic('light'); // соперник сходил
      if (prev.status !== 'finished' && next.status === 'finished') telegramService.haptic(next.winner === next.me ? 'success' : next.winner === -1 ? 'medium' : 'warning');
    }
    if (prev?.status === 'searching' && next.status === 'active') telegramService.haptic('success');
    if (prev?.id !== next.id) {
      setRematchGone(false);
      setBlockedDone(false);
    }
    setGame(next);
    if (next.mode !== 'bot' && next.status === 'active') {
      fiveSearch?.reportSearch(null);
      fiveSearch?.reportFound(null);
    }
    if (next.status === 'searching') setPhase('search');
    else if (next.status !== 'cancelled') setPhase('game');
  }, [fiveSearch]);

  // Открыли по ссылке: «Твой ход» от бота или приглашение знакомого.
  // Только один раз: второй поиск или вход перехватил бы уже найденную пару
  const launched = useRef(false);
  useEffect(() => {
    if (launched.current) return;
    launched.current = true;
    if (initial?.id) api.gameGet(initial.id).then(receive).catch((e) => { fail(e); setPhase('menu'); });
    else if (initial?.code) api.gameJoin(initial.code, incognito).then(receive).catch((e) => { fail(e); setPhase('menu'); });
    // Из ленты «Твой ход!»: бот уже поставил крестик, человек — нолик в выбранную клетку, дальше ходит бот
    else if (initial?.botCell !== undefined) {
      const g = newBotGame({ me: 0 } as GameView, level); // ты — нолики, бот ходит первым
      setGame(applyMove(applyMove(g, FEED_BOT_CELL), initial.botCell));
    }
    // Из ленты «Кто-то ищет» или «с живым соперником»
    else if (initial?.search) startSearch(initial.targetGender);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Синхронизируем локальную плашку поиска с глобальным контроллером (после перезахода в мини-апп или отмены на другой вкладке)
  useEffect(() => {
    if (!fiveSearch) return;
    const ext = fiveSearch.activeSearch;
    if (ext) {
      if (!userCancelledIdsRef.current.has(ext.id)) {
        setBgSearch((prev) => (prev?.id === ext.id ? prev : ext));
        setSearchStarted(fiveSearch.searchStartedAt);
      }
    } else {
      setBgSearch(null);
    }
  }, [fiveSearch?.activeSearch, fiveSearch?.searchStartedAt]);

  useEffect(() => {
    if (!fiveSearch?.foundMatch) return;
    const ext = fiveSearch.foundMatch;
    setFound((prev) => (prev?.id === ext.id ? prev : ext));
  }, [fiveSearch?.foundMatch]);

  // Мои партии со знакомыми — в меню
  useEffect(() => {
    if (phase !== 'menu' && phase !== 'hub') return;
    api.gameMine().then(setMine).catch(() => {});
  }, [phase]);

  useEffect(() => {
    if (phase !== 'hub') return;
    api.seaLobby().then(setSeaLobby).catch(() => {});
  }, [phase]);

  // Мои победы, рекорды и рейтинг дня — для меню из двух игр и первого экрана трактора
  useEffect(() => {
    if (phase !== 'hub' && phase !== 'tractorHome') return;
    api.gameSummary().then(setSummary).catch(() => {});
  }, [phase]);

  // Счётчик «сейчас ищут / играют»: обновляем раз в 15 секунд, пока меню на экране
  useEffect(() => {
    if (phase !== 'menu' && phase !== 'hub') return;
    const load = () => {
      if (!document.hidden) api.gameLobby().then(setLobby).catch(() => {});
    };
    load();
    const t = window.setInterval(load, 15000);
    document.addEventListener('visibilitychange', load);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', load);
    };
  }, [phase]);

  const toggleNotify = async () => {
    const on = !lobby?.notify;
    telegramService.haptic('selection');
    if (on && !(await askBotAccess(true))) {
      telegramService.alert(T.notifyNeedBot);
      return;
    }
    setLobby((l) => (l ? { ...l, notify: on } : l));
    try {
      await api.gameNotify(on);
      if (on) {
        telegramService.haptic('success');
        telegramService.alert(T.notifyOn);
      }
    } catch (e) {
      setLobby((l) => (l ? { ...l, notify: !on } : l));
      fail(e);
    }
  };

  // Опрос сервера «долгим запросом»: сервер отвечает, как только соперник сходил, подобрался соперник или
  // кто-то нажал «Ещё партию». Пока приложение свёрнуто — не спрашиваем (в живой партии соперник через 45 секунд
  // получит победу, как и раньше). Опрашиваем, пока партия может поменяться
  const pollKey = (() => {
    if (!game || game.mode === 'bot' || game.status === 'cancelled') return null;
    if (game.status === 'finished') {
      if (game.nextId) return null;
      const prizeActive = Boolean(game.prize?.eligible && !game.prize.passed && !game.prize.chatReady);
      if (rematchGone && !prizeActive) return null;
      if (game.mode === 'invite' && !prizeActive && !game.players[game.me]?.rematch && !game.players[1 - game.me]?.rematch) return null;
      return `${game.id}:finished`;
    }
    return game.id;
  })();
  useEffect(() => {
    if (!pollKey) return;
    const id = pollKey.split(':')[0];
    const ctrl = new AbortController();
    let stop = false;
    const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
    const visible = () =>
      new Promise<void>((resolve) => {
        if (!document.hidden) return resolve();
        const on = () => {
          if (document.hidden && !stop) return;
          document.removeEventListener('visibilitychange', on);
          ctrl.signal.removeEventListener('abort', on);
          resolve();
        };
        document.addEventListener('visibilitychange', on);
        ctrl.signal.addEventListener('abort', on);
      });
    const finishedSince = Date.now();
    (async () => {
      while (!stop) {
        await visible();
        const g = gameRef.current;
        if (stop || !g || g.id !== id) break;
        const pollWindowMs = g.prize?.eligible && !g.prize.passed ? 10 * 60 * 1000 : 70 * 1000;
        if (g.status === 'finished' && Date.now() - finishedSince > pollWindowMs) break;
        const started = Date.now();
        try {
          const next = await api.gameGet(id, { since: g.v ?? 0, wait: true, signal: ctrl.signal });
          if (stop) break;
          receive(next);
          // Сервер ответил сразу и без новостей (например, их стало несколько) — не частим
          if (Date.now() - started < 1000 && (next.v ?? 0) === (g.v ?? 0)) await sleep(1500);
        } catch {
          if (stop) break;
          await sleep(3000); // нет сети — попробуем снова
        }
      }
    })();
    return () => {
      stop = true;
      ctrl.abort();
    };
  }, [pollKey, receive]);

  // Закрыл приложение — партия завершается сразу, свернул — сервер подождёт 15 секунд.
  // Поиск при закрытии тоже отменяем. Приглашение оставляем: знакомый может открыть ссылку позже
  // Фоновый поиск во время партии с ботом — так же: закрыл — поиск отменён, нашёлся и свернул — пауза
  const liveId = game && game.mode !== 'bot' && (game.status === 'active' || game.status === 'searching') ? game.id : null;
  const bgId = found?.id || bgSearch?.id || null;
  useEffect(() => {
    if (!liveId && !bgId) return;
    const onHide = () => {
      if (!document.hidden) return;
      const g = gameRef.current;
      if (liveId && g?.id === liveId && g.status === 'active') api.gameAway(liveId).catch(() => {});
      if (bgId && foundRef.current?.id === bgId) api.gameAway(bgId).catch(() => {});
    };
    const onClose = () => {
      const g = gameRef.current;
      // Живую партию при закрытии приложения завершаем, а открытый 30-минутный столик (standbyUntil) оставляем жить!
      if (liveId && g?.id === liveId) {
        if (g.status === 'active' || (g.status === 'searching' && !g.standbyUntil)) {
          api.gameLeave(liveId, true).catch(() => {});
        }
      }
      if (bgId) {
        if (foundRef.current?.id === bgId) {
          api.gameLeave(bgId, true).catch(() => {});
        } else if (bgSearch?.id === bgId && !bgSearch.standbyUntil) {
          api.gameLeave(bgId, true).catch(() => {});
        }
      }
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onClose);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onClose);
    };
  }, [liveId, bgId]);

  // Фоновый поиск: долгий опрос своей заявки. Пока приложение свёрнуто — не спрашиваем; заявка за это время
  // устаревает, и, вернувшись, ищем заново
  useEffect(() => {
    if (!bgId) return;
    const ctrl = new AbortController();
    let stop = false;
    const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
    (async () => {
      let v = (foundRef.current?.id === bgId ? foundRef.current?.v : undefined) ?? 0;
      while (!stop) {
        if (document.hidden) {
          await sleep(1000);
          continue;
        }
        try {
          const next = await api.gameGet(bgId, { since: v, wait: true, signal: ctrl.signal });
          if (stop) break;
          v = next.v ?? v;
          if (next.status === 'active') {
            if (!foundRef.current) telegramService.haptic('success');
            setFound(next);
            setBgSearch(null);
            fiveSearch?.reportSearch(null);
          } else if (next.status !== 'searching') {
            if (userCancelledIdsRef.current.has(bgId)) {
              setBgSearch(null);
              break;
            }
            // Только если соперник нашёлся и тут же вышел до первого хода — переподбираем; отменённый/истёкший столик сам не перезапускаем
            if (foundRef.current?.id === bgId) {
              const again = await api.gameSearch(incognitoRef.current, targetGenderRef.current).catch(() => null);
              if (stop) break;
              setFound(again?.status === 'active' ? again : null);
              const nextSearch = again?.status === 'searching' ? again : null;
              setBgSearch(nextSearch);
              fiveSearch?.reportSearch(nextSearch);
            } else {
              setBgSearch(null);
              fiveSearch?.reportSearch(null);
            }
            break;
          } else {
            setBgSearch(next);
            fiveSearch?.reportSearch(next);
          }
        } catch {
          if (stop) break;
          await sleep(3000);
        }
      }
    })();
    return () => {
      stop = true;
      ctrl.abort();
    };
  }, [bgId]);

  // Соперник нашёлся: партия с ботом не начата или уже кончилась — переходим сразу, иначе через 10 секунд
  const switchToFound = useCallback(() => {
    const f = foundRef.current;
    if (!f) return;
    setFound(null);
    setBgSearch(null);
    setFoundLeft(null);
    fiveSearch?.reportSearch(null);
    fiveSearch?.reportFound(null);
    telegramService.haptic('medium');
    receive(f);
  }, [receive, fiveSearch]);
  useEffect(() => {
    if (!found) return;
    const g = gameRef.current;
    if (!g || g.mode !== 'bot' || g.status !== 'active' || g.moves === 0) {
      switchToFound();
      return;
    }
    setFoundLeft(10);
    const t = window.setInterval(() => setFoundLeft((s) => (s === null ? s : s - 1)), 1000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found?.id]);
  useEffect(() => {
    if (foundLeft !== null && foundLeft <= 0) switchToFound();
  }, [foundLeft, switchToFound]);

  // Хватит искать: явно отменяем заявку (или найденную партию — соперник увидит «вышел из игры»)
  const stopBg = (silent = false) => {
    const id = foundRef.current?.id || bgSearch?.id;
    if (id) {
      userCancelledIdsRef.current.add(id);
      api.gameLeave(id).catch(() => {});
    }
    fiveSearch?.cancelSearch(id, silent);
    setFound(null);
    setBgSearch(null);
    setFoundLeft(null);
  };
  const stayWithBot = () => {
    telegramService.haptic('light');
    stopBg(false);
  };

  // Партия с ботом закончилась — в статистику автора
  const reportedBot = useRef('');
  useEffect(() => {
    if (game?.mode === 'bot' && game.status === 'finished' && reportedBot.current !== game.id) {
      reportedBot.current = game.id;
      api.gameBotPlayed(game.winner === game.me);
    }
  }, [game]);

  // Оба нажали «Ещё партию» — переходим в новую
  useEffect(() => {
    if (game?.nextId && game.mode !== 'bot') api.gameGet(game.nextId).then(receive).catch(() => {});
  }, [game?.nextId, game?.mode, receive]);

  // Ход бота
  useEffect(() => {
    if (!game || game.mode !== 'bot' || game.status !== 'active' || game.turn === game.me || rulesOpen) return;
    const t = window.setTimeout(() => {
      setGame((g) => {
        if (!g || g.mode !== 'bot' || g.status !== 'active' || g.turn === g.me) return g;
        const next = applyMove(g, botMove(g.board, g.turn === 0 ? 'x' : 'o', level));
        if (next.status === 'finished') telegramService.haptic(next.winner === next.me ? 'success' : next.winner === -1 ? 'medium' : 'warning');
        else telegramService.haptic('light');
        // Иногда бот сам что-то бросает — не чаще раза в 25 секунд
        if (next.status === 'active' && next.moves > 4 && Math.random() < 0.15 && Date.now() - botSayAt.current > 25000 && Date.now() - mySayAt.current > 5000) {
          window.setTimeout(() => botSay(BOT_IDLE[Math.floor(Math.random() * BOT_IDLE.length)], true), 600);
        }
        return next;
      });
    }, 450 + Math.random() * 500);
    return () => window.clearTimeout(t);
  }, [game, level, rulesOpen]);

  useEffect(() => {
    if (phase === 'game' && game && !rulesSeen.current) setRulesOpen(true);
  }, [phase, game]);

  useEffect(() => {
    if (!game || game.status !== 'finished' || celebrated.current === game.id) return;
    celebrated.current = game.id;
    shrinkGamesMascot(); // сыграл — до конца захода на карте только значок ✕○
    if (game.mode === 'bot' && game.reason !== 'resign') {
      const lines = game.winner === -1 ? BOT_DRAW : game.winner === game.me ? BOT_LOST : BOT_WON;
      window.setTimeout(() => botSay(lines[Math.floor(Math.random() * lines.length)], false), 900);
    }
    if (game.reason === 'resign' || game.reason === 'left') return; // кто-то вышел — без салюта
    setCelebrate({ kind: game.winner === -1 ? 'draw' : game.winner === game.me ? 'win' : 'lose', key: game.id });
    if (game.winner === game.me) window.setTimeout(() => telegramService.haptic('heavy'), 250); // второй толчок — «салют»
  }, [game]);
  useEffect(() => {
    if (!celebrate) return;
    const t = window.setTimeout(() => setCelebrate(null), 4800);
    return () => window.clearTimeout(t);
  }, [celebrate]);

  // Пузырь с эмодзи соперника гаснет сам
  useEffect(() => {
    if (!bubble) return;
    const t = window.setTimeout(() => setBubble(null), 3500);
    return () => window.clearTimeout(t);
  }, [bubble]);

  useEffect(() => {
    if (!reply) return;
    const t = window.setTimeout(() => setReply(null), 6000);
    return () => window.clearTimeout(t);
  }, [reply]);

  // Бот тоже «говорит»: так человек узнаёт про эмодзи ещё до игры с живым соперником
  const botSay = useCallback((text: string, first: boolean) => {
    const g = gameRef.current;
    if (!g || g.mode !== 'bot') return;
    botSayAt.current = Date.now();
    const key = `bot-${Date.now()}`;
    setBubble({ from: 1 - g.me, text, key });
    if (first && Date.now() - mySayAt.current > 8000) setReply({ text, key });
  }, []);

  // Часы поиска
  useEffect(() => {
    if (phase !== 'search' && !bgSearch) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [phase, bgSearch]);

  // ---------- Действия ----------

  const startBot = (prev: GameView | null = null) => {
    telegramService.haptic('medium');
    setRematchGone(false);
    setBlockedDone(false);
    setGame(newBotGame(prev?.mode === 'bot' ? prev : null, level));
    setPhase('game');
  };

  // Живой соперник: кто-то уже ждёт — сразу партия; никого — играем с ботом, а поиск идёт фоном
  const startSearch = async (overrideTarget?: GameTargetGender) => {
    telegramService.haptic('medium');
    setBusy(true);
    setSearchStarted(Date.now());
    setNow(Date.now());
    try {
      const chosenTarget = overrideTarget ?? targetGender;
      const useIncognito = chosenTarget !== 'any' ? false : incognito;
      const effectiveTarget: GameTargetGender = useIncognito ? 'any' : chosenTarget;
      const g = await api.gameSearch(useIncognito, effectiveTarget);
      if (g.status !== 'searching') {
        fiveSearch?.reportSearch(null);
        fiveSearch?.reportFound(null);
        receive(g);
        return;
      }
      setFound(null);
      setBgSearch(g);
      fiveSearch?.reportSearch(g);
      const cur = gameRef.current;
      if (!(cur?.mode === 'bot' && cur.status === 'active')) startBot(cur?.mode === 'bot' ? cur : null);
    } catch (e: any) {
      if (e?.data?.code === 'NEED_MY_GENDER') {
        telegramService.haptic('warning');
        if (!gameRef.current) setPhase('menu');
        setMyGenderOpen(true);
        return;
      }
      if (!gameRef.current) setPhase('menu');
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const chooseMyGenderAndSearch = async (g: 'female' | 'male') => {
    if (savingGender) return;
    telegramService.haptic('medium');
    setSavingGender(true);
    try {
      await api.updateProfile({ gender: g, genderConfirmed: true });
      setMyGenderOpen(false);
      await startSearch();
    } catch (e) {
      fail(e);
    } finally {
      setSavingGender(false);
    }
  };

  const effectiveTargetGender: GameTargetGender = incognito ? 'any' : targetGender;
  const sameActiveSearch = Boolean(bgSearch && (bgSearch.targetGender || 'any') === effectiveTargetGender);

  const playPicked = () => {
    if (busy) return;
    if (pick === 'bot') return startBot();
    if (pick === 'friend') return startInvite();
    if (bgSearch) {
      if (sameActiveSearch) return startBot(gameRef.current?.mode === 'bot' ? gameRef.current : null);
      stopBg(true);
    }
    return startSearch();
  };

  const startInvite = async () => {
    telegramService.haptic('medium');
    setBusy(true);
    try {
      const g = await api.gameInvite(incognito);
      receive(g);
      if (g.inviteCode) telegramService.shareGameInvite(g.inviteCode);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const cancelCurrent = async () => {
    const g = gameRef.current;
    if (g && g.mode !== 'bot' && (g.status === 'searching' || g.status === 'waiting')) {
      api.gameLeave(g.id).catch(() => {});
      fiveSearch?.cancelSearch(g.id);
    }
    setGame(null);
    setPhase('menu');
  };

  const searchToBot = () => {
    cancelCurrent();
    startBot();
  };

  const tapCell = async (cell: number) => {
    const g = gameRef.current;
    if (!g || g.status !== 'active' || g.turn !== g.me || g.board[cell] !== '.') return;
    telegramService.haptic('light');
    const optimistic = applyMove(g, cell);
    setGame(optimistic);
    if (g.mode === 'bot') {
      if (optimistic.status === 'finished') telegramService.haptic(optimistic.winner === optimistic.me ? 'success' : 'medium');
      return;
    }
    movePending.current = true;
    try {
      const done = await api.gameMove(g.id, cell);
      movePending.current = false;
      receive(done);
    } catch (e: any) {
      movePending.current = false;
      if (e?.data?.game) receive(e.data.game);
      else {
        setGame(g); // ход не дошёл — возвращаем доску
        telegramService.haptic('error');
      }
    }
  };

  const say = (key: string, text: string) => {
    const g = gameRef.current;
    if (!g) return;
    telegramService.haptic('light');
    mySayAt.current = Date.now();
    setReply(null);
    setBubble({ from: g.me, text, key: String(Date.now()) });
    if (g.mode === 'bot') {
      const id = g.id;
      const answers = BOT_ANSWERS[key] || BOT_ANY;
      window.setTimeout(() => {
        if (gameRef.current?.id === id) botSay(answers[Math.floor(Math.random() * answers.length)], false);
      }, 1500 + Math.random() * 700);
      return;
    }
    api.gameSay(g.id, key).then((next) => { if (next.say) lastSayAt.current = next.say.at; }).catch(() => {});
  };

  const resign = async () => {
    const g = gameRef.current;
    if (!g || g.status !== 'active') return;
    if (!(await telegramService.confirm(T.resignConfirm, { okText: T.resignYes, destructive: true }))) return;
    if (g.mode === 'bot') {
      setGame({ ...g, status: 'finished', winner: 1 - g.me, reason: 'resign' });
      return;
    }
    api.gameLeave(g.id).then(receive).catch(fail);
  };

  const again = async () => {
    const g = gameRef.current;
    if (!g) return;
    if (g.mode === 'bot') return startBot(g);
    if (rematchGone) return g.mode === 'invite' ? startInvite() : startSearch();
    telegramService.haptic('medium');
    try {
      receive(await api.gameRematch(g.id));
    } catch (e: any) {
      if (e?.status === 410) setRematchGone(true);
      else fail(e);
    }
  };

  const block = async () => {
    const g = gameRef.current;
    if (!g || g.mode === 'bot') return;
    if (!(await telegramService.confirm(T.blockConfirm, { okText: T.blockYes, destructive: true }))) return;
    try {
      await api.gameBlock(g.id);
      telegramService.haptic('success');
      setBlockedDone(true);
      setRematchGone(true);
      api.gameGet(g.id).then(receive).catch(() => {});
    } catch (e) {
      fail(e);
    }
  };

  // «Назад»: из живой партии — только сдавшись; из разминки с ботом фоновый поиск НЕ убиваем, чтобы столик продолжал искать!
  const back = async () => {
    const g = gameRef.current;
    if (phase === 'draw') return setPhase(home);
    if (phase === 'sea') return setPhase(home);
    if (phase === 'tractor') return setPhase('tractorHome');
    if (phase === 'tractorHome') return setPhase(home);
    if (phase === 'hub') return onBack();
    if (phase === 'menu') return setPhase(home);
    if (phase === 'search') return cancelCurrent();
    if (foundRef.current) stopBg(true);
    if (g && g.mode !== 'bot' && g.status === 'active') {
      if (!(await telegramService.confirm(T.leaveLive, { okText: T.leaveYes, destructive: true }))) return;
      api.gameLeave(g.id).catch(() => {});
    }
    setGame(null);
    setPhase('menu');
  };
  useBackButton(phase === home || phase === 'sea' || phase === 'draw' ? null : back); // у «Морского боя» и «Нарисуй!» своя кнопка «Назад»
  useEffect(() => {
    if (phase === 'sea' || phase === 'draw') return; // фазу сообщает сама игра
    onPhaseChange?.(phase === 'hub' ? 'menu' : phase === 'tractor' || phase === 'tractorHome' ? 'game' : phase);
  }, [phase, onPhaseChange]);
  useEffect(() => {
    if (phase === 'hub') {
      api.drawLobby().then(setDrawLobby).catch(() => {});
    }
  }, [phase]);
  // В «Морском бое» нижнее меню не показываем: там своя кнопка «Назад»
  const seaPhase = useCallback(() => onPhaseChange?.('game'), [onPhaseChange]);

  // Главная кнопка: «Ещё партию» после окончания (пока разыгрывается победный вопрос, главное действие в карточке приза)
  const finished = game?.status === 'finished';
  const prizeHoldsMain = Boolean(finished && game?.prize?.eligible && !game.prize.passed && !blockedDone);
  const iAskedRematch = Boolean(game && game.mode !== 'bot' && game.players[game.me]?.rematch && !game.nextId);
  const mainText = rematchGone ? (game?.mode === 'invite' ? T.inviteAgain : T.findNew) : iAskedRematch ? T.againWaiting : T.again;
  // В меню та же кнопка — понятное действие под выбранный режим
  const inMenu = phase === 'menu';
  const menuMainText =
    pick === 'bot'
      ? T.playBot
      : pick === 'friend'
        ? T.playFriend
        : bgSearch
          ? sameActiveSearch
            ? T.playResumeWarmup
            : T.playRestartFilter
          : T.playWithGender(effectiveTargetGender);
  const isNativeMain = useMainButton({
    text: inMenu ? menuMainText : mainText,
    onClick: inMenu ? playPicked : again,
    enabled: inMenu ? !busy : !iAskedRematch && !(blockedDone && game?.mode === 'invite'),
    loading: inMenu ? busy : iAskedRematch,
    active: inMenu || (phase === 'game' && finished && !prizeHoldsMain && !(blockedDone && game?.mode === 'invite'))
  });

  const turnOnStandby = async () => {
    if (!bgSearch?.id || !fiveSearch) return;
    const updated = await fiveSearch.enableStandby(bgSearch.id);
    if (updated) setBgSearch(updated);
  };

  return (
    <div className="flex flex-col h-full w-full bg-zine-paper overflow-hidden select-none">
      {phase !== 'tractor' && phase !== 'tractorHome' && phase !== 'sea' && phase !== 'draw' && (
      <header className="shrink-0 px-4 pt-3.5 pb-2">
        <div className="flex items-center gap-2">
          {phase === 'hub' && <NavDrawerSlot />}
          {phase !== home && ( // стрелка видна и в Telegram: его «Назад» в шапке легко не заметить
            <button onClick={back} aria-label="Назад" className="w-11 h-11 -ml-2 shrink-0 rounded-full flex items-center justify-center text-zine-ink cursor-pointer active:scale-95 transition-transform">
              <ArrowLeft size={24} />
            </button>
          )}
          <h1
            className={`flex-1 min-w-0 font-serif font-bold text-zine-ink truncate ${
              phase === 'hub' ? 'text-display' : phase === 'game' ? 'text-title' : 'text-[24px] leading-[30px]'
            }`}
          >
            {phase === 'hub' ? T.hubTitle : T.title}
          </h1>
          {phase === 'menu' && (
            <button onClick={openRules} aria-label={T.howToPlay} className="w-11 h-11 -mr-1 shrink-0 rounded-full flex items-center justify-center text-zine-terracotta cursor-pointer active:opacity-70">
              <HelpCircle size={24} />
            </button>
          )}
          {phase === 'hub' && <SerialTvSlot />}
        </div>
      </header>
      )}

      {phase === 'menu' && (
        <main className="flex-1 min-h-0 overflow-y-auto px-4 pb-5 space-y-3.5">
          {(bgSearch || found) && (
            <SearchBanner
              found={found}
              search={bgSearch}
              targetGender={effectiveTargetGender}
              elapsed={now - searchStarted}
              left={foundLeft}
              onCancel={stayWithBot}
              onGo={switchToFound}
              onEnableStandby={turnOnStandby}
            />
          )}

          {/* Завлекающая карточка-афиша вместо сухой статистики */}
          <section className="rounded-zine bg-zine-cardElevated border border-zine-border p-4 shadow-zine-sm space-y-3">
            {lobby && lobby.searching > 0 ? (
              <div className="px-3 py-1.5 rounded-full bg-zine-sage/15 border border-zine-sage/40 inline-flex items-center gap-2 text-cap font-bold text-zine-ink">
                <span className="relative w-2.5 h-2.5 shrink-0 rounded-full bg-zine-sage game-live-dot" aria-hidden />
                <span>{T.menuHeroWaiting(lobby.searching)}</span>
              </div>
            ) : (
              <p className="font-hand font-bold text-[21px] leading-6 text-zine-terracotta">{T.menuHeroKicker}</p>
            )}

            <div className="flex items-start gap-3">
              <MiniBoardArt className="w-16 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <h2 className="font-serif font-bold text-[19px] leading-[24px] text-zine-ink">{T.menuHeroTitle}</h2>
                <p className="mt-1 text-cap text-zine-inkMuted leading-[18px]">{T.menuHeroSub}</p>
              </div>
            </div>

            <div className="pt-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-cap font-bold text-zine-inkMuted">{T.menuSamplesLabel}</span>
                <button
                  type="button"
                  onClick={openRules}
                  className="text-cap font-bold text-zine-terracotta cursor-pointer active:opacity-70"
                >
                  {T.menuRulesLink}
                </button>
              </div>
              <div className="flex gap-1.5" role="tablist" aria-label={T.menuSamplesLabel}>
                {T.menuSamples.map(([key, chip]) => {
                  const active = sampleTopic === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        telegramService.haptic('selection');
                        setSampleTopic(key);
                      }}
                      className={`flex-1 min-h-[40px] px-2 rounded-full text-[13px] leading-4 font-bold border whitespace-nowrap inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${
                        active
                          ? 'bg-zine-terracotta text-white border-zine-terracotta'
                          : 'bg-zine-paper text-zine-ink border-zine-border'
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
              <div className="px-3.5 py-2.5 rounded-zine-sm bg-zine-paper border border-zine-border/80 text-sm2 text-zine-ink leading-snug">
                {T.menuSamples.find(([k]) => k === sampleTopic)?.[2]}
              </div>
            </div>
          </section>

          {/* С кем играем: выбрал — и одна понятная кнопка действия внизу */}
          <section>
            <h2 className="px-1 mb-2 text-cap font-bold uppercase tracking-wide text-zine-inkMuted">{T.whoPlays}</h2>
            <div className="space-y-2" role="radiogroup" aria-label={T.whoPlays}>
              <PickRow icon={<Shuffle size={22} />} title={T.pickRandom} hint={T.pickRandomHint} selected={pick === 'random'} onClick={() => setPick('random')}>
                {pick === 'random' && (
                  <div className="px-3 pb-3 -mt-0.5 space-y-1.5">
                    <span className="block px-0.5 text-cap font-semibold text-zine-inkMuted">{T.targetGenderLabel}</span>
                    <div className="flex gap-1.5" role="radiogroup" aria-label={T.targetGenderLabel}>
                      {(
                        [
                          ['any', T.targetAny],
                          ['female', T.targetFemale],
                          ['male', T.targetMale]
                        ] as [GameTargetGender, string][]
                      ).map(([val, label]) => {
                        const active = effectiveTargetGender === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setTargetGender(val)}
                            className={`flex-1 min-h-[44px] px-2.5 rounded-full text-[14px] leading-5 font-semibold border whitespace-nowrap inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${
                              active
                                ? 'bg-zine-ink text-zine-paper border-zine-ink'
                                : 'bg-transparent text-zine-ink border-zine-border'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </PickRow>
              <PickRow icon={<Bot size={22} />} title={T.pickBot} hint={T.pickBotHint} selected={pick === 'bot'} onClick={() => setPick('bot')}>
                {pick === 'bot' && (
                  <div className="px-3 pb-3 -mt-1 flex gap-2">
                    {(['easy', 'normal'] as BotLevel[]).map((l) => (
                      <button
                        key={l}
                        onClick={() => setLevel(l)}
                        className={`min-h-[40px] px-3.5 rounded-full text-sm2 font-semibold border cursor-pointer active:scale-95 transition-transform ${
                          level === l ? 'bg-zine-ink text-zine-paper border-zine-ink' : 'bg-transparent text-zine-ink border-zine-border'
                        }`}
                      >
                        {l === 'easy' ? T.levelEasy : T.levelNormal}
                      </button>
                    ))}
                  </div>
                )}
              </PickRow>
              <PickRow icon={<UserPlus size={22} />} title={T.pickFriend} hint={T.pickFriendHint} selected={pick === 'friend'} onClick={() => setPick('friend')} />
            </div>
          </section>

          {!isNativeMain && (
            <button onClick={playPicked} disabled={busy} className="w-full h-12 rounded-full bg-zine-terracotta text-white text-body font-bold shadow-zine-sm cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-transform">
              {menuMainText}
            </button>
          )}

          {/* Настройки игры с людьми: инкогнито и уведомление в боте */}
          {(pick !== 'bot' || lobby) && (
            <section className="rounded-zine bg-zine-cardElevated border border-zine-border overflow-hidden divide-y divide-zine-border/70">
              {pick !== 'bot' && (
                <button onClick={() => setIncognito(!incognito)} className="w-full min-h-[56px] px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer" role="switch" aria-checked={incognito}>
                  <span className="w-7 shrink-0 text-[20px] leading-7 text-center">🕶</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm2 font-bold text-zine-ink">{T.incognito}</span>
                    <span className="block text-cap text-zine-inkMuted">{incognito ? T.incognitoShortOn : T.incognitoShortOff}</span>
                  </span>
                  <Toggle on={incognito} />
                </button>
              )}
              {lobby && (
                <button onClick={toggleNotify} role="switch" aria-checked={lobby.notify} className="w-full min-h-[56px] px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer">
                  <span className="w-7 shrink-0 text-[19px] leading-7 text-center">🔔</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm2 font-bold text-zine-ink">{T.notifyMe.replace(/^🔔\s*/, '')}</span>
                    <span className="block text-cap text-zine-inkMuted">{T.notifyHint}</span>
                  </span>
                  <Toggle on={lobby.notify} />
                </button>
              )}
            </section>
          )}

          {/* Партии со знакомыми */}
          {mine.length > 0 && (
            <section>
              <h2 className="px-1 mb-2 text-cap font-bold uppercase tracking-wide text-zine-inkMuted">{T.myGames}</h2>
              <div className="rounded-zine bg-zine-cardElevated border border-zine-border shadow-zine-sm overflow-hidden">
                {mine.map((g, i) => {
                  const opp = g.players[1 - g.me];
                  const status = g.status === 'waiting' ? T.waitingFriend : g.turn === g.me ? T.yourTurn : T.theirTurn;
                  return (
                    <React.Fragment key={g.id}>
                      {i > 0 && <div className="ml-16 border-t border-zine-border" />}
                      <button
                        onClick={() => {
                          telegramService.haptic('light');
                          receive(g);
                        }}
                        className="w-full min-h-[56px] px-4 py-2.5 flex items-center gap-3 text-left cursor-pointer active:bg-zine-card"
                      >
                        <Avatar player={opp} size={40} />
                        <span className="flex-1 min-w-0">
                          <span className="block text-body font-semibold text-zine-ink truncate">{opp ? opp.name : '…'}</span>
                          <span className={`block text-cap ${g.status === 'active' && g.turn === g.me ? 'text-zine-terracotta font-bold' : 'text-zine-inkMuted'}`}>{status}</span>
                        </span>
                        <ChevronRight size={20} className="text-zine-inkMuted shrink-0" />
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            </section>
          )}
        </main>
      )}

      {phase === 'hub' && (
        <GamesHub
          topSlot={
            (bgSearch || found) ? (
              <SearchBanner
                found={found}
                search={bgSearch}
                targetGender={effectiveTargetGender}
                elapsed={now - searchStarted}
                left={foundLeft}
                onCancel={stayWithBot}
                onGo={switchToFound}
                onOpenWarmup={() => {
                  if (gameRef.current?.mode === 'bot' && gameRef.current.status === 'active') setPhase('game');
                  else setPhase('menu');
                }}
                onEnableStandby={turnOnStandby}
              />
            ) : undefined
          }
          summary={summary}
          lobby={lobby}
          mine={mine}
          boardArt={<MiniBoardArt className="w-[104px] shrink-0" />}
          onFive={() => setPhase('menu')}
          onTractor={() => setPhase('tractorHome')}
          seaLobby={seaLobby}
          seaArt={<SeaArt className="w-[132px]" />}
          onSea={() => {
            setSeaLaunch(undefined);
            setPhase('sea');
          }}
          drawLobby={drawLobby}
          drawArt={<DrawArt className="w-[152px]" />}
          onDraw={() => {
            setDrawLaunch(undefined);
            setPhase('draw');
          }}
        />
      )}
      {phase === 'tractorHome' && <TractorHome summary={summary} onPlay={() => setPhase('tractor')} onBack={back} />}
      {phase === 'sea' && <SeaGame key={seaLaunch?.code || seaLaunch?.id || 'menu'} launch={seaLaunch} onExit={() => setPhase(home)} onPhaseChange={seaPhase} />}
      {phase === 'draw' && <DrawGame key={drawLaunch?.id || 'menu'} initialComicId={drawLaunch?.id} onExit={() => setPhase(home)} onPhaseChange={seaPhase} />}
      {phase === 'tractor' && <TractorGame onExit={() => setPhase('tractorHome')} onQuit={() => setPhase(home)} onSaved={setSummary} />}

      {phase === 'search' && (
        <main className="flex-1 flex flex-col items-center justify-center px-8 text-center">
          <div className="relative w-28 h-28 mb-6">
            <span className="absolute inset-0 rounded-full bg-zine-terracotta/15 animate-ping" />
            <span className="absolute inset-0 rounded-full bg-zine-terracotta/10 flex items-center justify-center text-[52px]">🎲</span>
          </div>
          <h2 className="font-serif font-bold text-title text-zine-ink">
            {!incognito && targetGender === 'female'
              ? T.searchingFemale
              : !incognito && targetGender === 'male'
                ? T.searchingMale
                : T.searching}
          </h2>
          <p className="mt-2 text-sm2 text-zine-inkMuted">{T.searchingHint}</p>
          <p className="mt-3 text-body font-semibold tabular-nums text-zine-ink">{formatElapsed(now - searchStarted)}</p>
          {incognito && <p className="mt-2 text-cap text-zine-inkMuted">{T.incognitoBadge}</p>}
          {now - searchStarted > SEARCH_BOT_OFFER_MS && <p className="mt-5 text-body text-zine-ink">{T.searchNobody}</p>}
          <div className="mt-5 w-full flex flex-col gap-2">
            <button onClick={searchToBot} className="h-12 rounded-full bg-zine-ink text-zine-paper text-body font-bold cursor-pointer active:scale-[0.98] transition-transform">
              🤖 {T.playBotInstead}
            </button>
            <button onClick={cancelCurrent} className="h-12 rounded-full text-zine-inkMuted text-body font-semibold cursor-pointer">
              {T.cancelSearch}
            </button>
          </div>
        </main>
      )}

      {phase === 'game' && !game && (
        <main className="flex-1 flex items-center justify-center text-zine-inkMuted text-body">Загружаем партию…</main>
      )}

      {phase === 'game' && game && (
        <main className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 flex flex-col [&>*]:shrink-0">
          {game.mode === 'bot' && (bgSearch || found) && (
            <SearchBanner
              compact
              found={found}
              search={bgSearch}
              targetGender={incognito ? 'any' : targetGender}
              elapsed={now - searchStarted}
              left={foundLeft}
              onCancel={stayWithBot}
              onGo={switchToFound}
              onEnableStandby={turnOnStandby}
            />
          )}
          <PlayersBar game={game} bubble={bubble} onOpen={(id) => openUser(id)} />

          {game.status === 'active' && (
            <p className="shrink-0 mt-1.5 px-3 py-1 rounded-full bg-zine-mustard/15 text-[12px] leading-4 font-semibold text-zine-ink text-center">
              {T.stakeBadge}
            </p>
          )}

          <div className="mt-1 mb-1.5 h-6 text-center text-sm2 font-semibold">
            {game.status === 'active' && (
              <span className={game.turn === game.me ? 'text-zine-terracotta' : 'text-zine-inkMuted'}>
                {game.turn === game.me ? `${T.yourMove} ${game.me === 0 ? '✕' : '◯'}` : game.mode === 'bot' ? T.botThinking : T.theirMove}
              </span>
            )}
          </div>

          <Board game={game} onTap={tapCell} />

          {game.status === 'waiting' && (
            <div className="mt-4 p-4 rounded-zine bg-zine-card text-center">
              <p className="text-body text-zine-ink">{T.waitingInvite}</p>
              <p className="mt-1 text-cap text-zine-inkMuted">{T.waitingInviteAway}</p>
              <div className="mt-3 flex gap-2 justify-center">
                <button onClick={() => game.inviteCode && telegramService.shareGameInvite(game.inviteCode)} className="h-11 px-4 rounded-full bg-zine-ink text-zine-paper text-sm2 font-bold cursor-pointer">
                  {T.shareAgain}
                </button>
                <button onClick={cancelCurrent} className="h-11 px-4 rounded-full border border-zine-border text-zine-ink text-sm2 font-semibold cursor-pointer">
                  {T.cancelInvite}
                </button>
              </div>
            </div>
          )}

          {game.status === 'active' && (
            <>
              {game.mode !== 'bot' && game.players[1 - game.me] && !game.players[1 - game.me].online && (
                <p className="mt-3 px-3 py-2 rounded-zine-sm bg-zine-mustard/15 text-sm2 text-zine-ink text-center">
                  {game.players[1 - game.me].away ? T.oppAwayNote : T.oppNotHereNote}
                </p>
              )}
              <SayBar
                label={game.mode === 'bot' ? T.sayLabelBot : T.sayLabel(game.players[1 - game.me]?.name)}
                reply={reply}
                onSay={say}
              />
              <div className="mt-3 flex justify-center gap-1">
                <button onClick={openRules} className="h-11 px-4 rounded-full text-zine-inkMuted text-sm2 font-semibold cursor-pointer inline-flex items-center gap-1.5">
                  <HelpCircle size={17} /> {T.howToPlay}
                </button>
                <button onClick={resign} className="h-11 px-4 rounded-full text-zine-inkMuted text-sm2 font-semibold cursor-pointer">
                  🚪 {T.resign}
                </button>
              </div>
            </>
          )}

          {finished && (
            <ResultCard
              game={game}
              rematchGone={rematchGone}
              blockedDone={blockedDone}
              prizeHoldsMain={prizeHoldsMain}
              showMainFallback={(!isNativeMain || prizeHoldsMain) && !(blockedDone && game.mode === 'invite')}
              mainText={ui(mainText)}
              mainDisabled={iAskedRematch}
              onGameUpdate={(next) => (next.mode === 'bot' ? setGame(next) : receive(next))}
              onAgain={again}
              onOther={() => startSearch()}
              onMenu={() => {
                if (foundRef.current) stopBg(true);
                setGame(null);
                setPhase('menu');
              }}
              onOpenProfile={(id) => openUser(id)}
              onBlock={block}
            />
          )}
        </main>
      )}

      {rulesOpen && <RulesSheet onClose={closeRules} />}
      {myGenderOpen && (
        <BottomSheet title={T.myGenderTitle} onClose={() => !savingGender && setMyGenderOpen(false)}>
          <div className="pb-4 space-y-3">
            <p className="text-body text-zine-ink">{T.myGenderHint}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={savingGender}
                onClick={() => chooseMyGenderAndSearch('female')}
                className="h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-transform"
              >
                {T.myGenderFemale}
              </button>
              <button
                type="button"
                disabled={savingGender}
                onClick={() => chooseMyGenderAndSearch('male')}
                className="h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-transform"
              >
                {T.myGenderMale}
              </button>
            </div>
          </div>
        </BottomSheet>
      )}
      {celebrate && <Celebration key={celebrate.key} kind={celebrate.kind} />}
    </div>
  );
};

// ---------- Части экрана ----------

// Маленькое поле 5×5 с подсвеченной линией — картинка к правилу
const RuleArt: React.FC<{ line: number[]; extra?: [number, 'x' | 'o'][] }> = ({ line, extra = [] }) => (
  <div className="w-[76px] shrink-0 grid grid-cols-5 gap-px p-px rounded-md bg-zine-border overflow-hidden" aria-hidden>
    {Array.from({ length: 25 }, (_, i) => {
      const other = extra.find(([c]) => c === i);
      return (
        <span key={i} className={`aspect-square flex items-center justify-center ${line.includes(i) ? 'bg-zine-terracotta/20' : 'bg-zine-cardElevated'}`}>
          {line.includes(i) ? <Mark mark="x" /> : other ? <Mark mark={other[1]} /> : null}
        </span>
      );
    })}
  </div>
);

const RulesSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <BottomSheet
    title={T.rulesTitle}
    onClose={onClose}
    footer={
      <button onClick={onClose} className="w-full h-12 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer active:scale-[0.98] transition-transform">
        {T.rulesOk}
      </button>
    }
  >
    <div className="pb-4 space-y-4">
      <p className="text-body text-zine-ink">{T.rulesGoal}</p>
      <div className="p-3.5 rounded-zine-sm bg-zine-mustard/15 border border-zine-mustard/45 space-y-1">
        <p className="text-body font-bold text-zine-ink">{T.rulesPrizeTitle}</p>
        <p className="text-sm2 text-zine-ink leading-snug">{T.rulesPrizeText}</p>
      </div>
      <div className="flex gap-2 justify-between">
        <RuleArt line={[10, 11, 12, 13, 14]} />
        <RuleArt line={[2, 7, 12, 17, 22]} />
        <RuleArt line={[0, 6, 12, 18, 24]} />
      </div>
      <ul className="space-y-2.5">
        {T.rules.map(([emoji, text]) => (
          <li key={text} className="flex gap-3 text-body text-zine-ink">
            <span className="w-6 shrink-0 text-center">{emoji}</span>
            <span>{text}</span>
          </li>
        ))}
      </ul>
      <div className="p-3.5 rounded-zine-sm bg-zine-card flex gap-3 items-center">
        <RuleArt line={[]} extra={[[11, 'x'], [12, 'x'], [13, 'x'], [14, 'o']]} />
        <p className="text-sm2 text-zine-ink">
          <b>{T.rulesTipTitle}</b> {T.rulesTip}
        </p>
      </div>
    </div>
  </BottomSheet>
);

// Партия с ботом, меню игры или общий список «Игры», пока фоном ищем человека: заметная плашка с кнопкой отмены
export const SearchBanner: React.FC<{
  found: GameView | null;
  search?: GameView | null;
  targetGender: GameTargetGender;
  elapsed: number;
  left: number | null;
  compact?: boolean;
  onCancel: () => void;
  onGo: () => void;
  onOpenWarmup?: () => void;
  onEnableStandby?: () => void;
}> = ({ found, search, targetGender, elapsed, left, compact = false, onCancel, onGo, onOpenWarmup, onEnableStandby }) => {
  if (!found) {
    const effTarget = search?.targetGender || targetGender;
    const label =
      effTarget === 'female' ? T.bgSearchingFemale : effTarget === 'male' ? T.bgSearchingMale : T.bgSearching;
    const hasStandby = Boolean(search?.standbyUntil);
    return (
      <div className="shrink-0 mb-2 rounded-zine-sm bg-zine-sage/15 border border-zine-sage/45 text-sm2">
        <div className="min-h-[48px] px-3 py-1.5 flex items-center gap-2">
          <span className="relative w-2.5 h-2.5 shrink-0 rounded-full bg-zine-sage game-live-dot" aria-hidden />
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-zine-ink font-bold">{label}</span>
              <span className="shrink-0 text-cap tabular-nums text-zine-inkMuted">· {formatElapsed(elapsed)}</span>
            </span>
            {compact && hasStandby && (
              <span className="block text-[12px] leading-4 text-zine-inkMuted truncate">{T.standbyCompactSub}</span>
            )}
          </span>
          {onOpenWarmup && (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                onOpenWarmup();
              }}
              className="min-h-[38px] px-3 rounded-full bg-zine-terracotta text-white text-[13px] leading-4 font-bold shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              {T.bgOpenWarmup}
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            aria-label="Отменить поиск соперника"
            className="min-h-[38px] px-3 rounded-full bg-zine-cardElevated border border-zine-border text-zine-ink text-[13px] leading-4 font-bold shrink-0 inline-flex items-center gap-1 shadow-zine-sm cursor-pointer active:scale-95 transition-transform"
          >
            <X size={14} strokeWidth={2.4} />
            <span>{T.bgCancel}</span>
          </button>
        </div>
        {(!compact || !hasStandby) && (hasStandby || onEnableStandby) && (
          <div className="px-3 pb-2.5">
            {hasStandby ? (
              <p className="text-cap text-zine-inkMuted leading-snug">{T.standbyActiveNote}</p>
            ) : (
              onEnableStandby && (
                <button
                  type="button"
                  onClick={onEnableStandby}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-full bg-zine-cardElevated border border-zine-border text-cap font-bold text-zine-terracotta cursor-pointer active:scale-[0.98] transition-transform"
                >
                  {T.standbyEnableBtn}
                </button>
              )
            )}
          </div>
        )}
      </div>
    );
  }
  const opp = found.players[1 - found.me];
  return (
    <div className="shrink-0 mb-2 p-3 rounded-zine bg-zine-sage/15 border border-zine-sage/50 fade-swap">
      <div className="flex items-center gap-2.5">
        <Avatar player={opp} size={36} />
        <span className="flex-1 min-w-0">
          <span className="block text-body font-bold text-zine-ink">🎉 {T.bgFound}</span>
          <span className="block text-cap text-zine-inkMuted truncate">
            {opp?.name}
            {left !== null && left > 0 ? ` · ${T.bgFoundAuto(left)}` : ''}
          </span>
        </span>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <button onClick={onCancel} className="h-10 rounded-full border border-zine-border text-zine-ink text-sm2 font-semibold cursor-pointer">
          {T.bgFoundStay}
        </button>
        <button onClick={onGo} className="h-10 rounded-full bg-zine-terracotta text-white text-sm2 font-bold cursor-pointer active:scale-[0.98] transition-transform">
          {T.bgFoundGo}
        </button>
      </div>
    </div>
  );
};

// Картинка в меню: кусочек поля с пятью в ряд
const MiniBoardArt: React.FC<{ className?: string }> = ({ className = 'mx-auto w-40' }) => {
  const xs = [12, 23, 34, 45, 56];
  const os = [13, 24, 33, 44, 22];
  return (
    <div className={`${className} grid grid-cols-7 gap-px rounded-zine-sm overflow-hidden bg-zine-border border border-zine-border`} aria-hidden>
      {Array.from({ length: 49 }, (_, i) => {
        const r = Math.floor(i / 7), c = i % 7;
        const id = r * 10 + c + 1;
        return (
          <span key={i} className={`aspect-square flex items-center justify-center ${xs.includes(id) ? 'bg-zine-terracotta/15' : 'bg-zine-cardElevated'}`}>
            {xs.includes(id) ? <Mark mark="x" /> : os.includes(id) ? <Mark mark="o" /> : null}
          </span>
        );
      })}
    </div>
  );
};

const Mark: React.FC<{ mark: 'x' | 'o' }> = ({ mark }) =>
  mark === 'x' ? (
    <svg viewBox="0 0 24 24" className="w-[70%] h-[70%] text-zine-terracotta" aria-label="крестик">
      <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" fill="none" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="w-[70%] h-[70%] text-zine-plum" aria-label="нолик">
      <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="3" fill="none" />
    </svg>
  );

const PlayersBar: React.FC<{ game: GameView; bubble: { from: number; text: string; key: string } | null; onOpen: (telegramId: number) => void }> = ({ game, bubble, onOpen }) => {
  const order = [game.me, 1 - game.me];
  return (
    <div className="grid grid-cols-2 gap-2">
      {order.map((idx) => {
        const p = game.players[idx];
        const isMe = idx === game.me;
        const active = game.status === 'active' && game.turn === idx;
        const canOpen = !isMe && p && !p.incognito && !p.isBot && p.telegramId;
        return (
          <div key={idx} className="relative">
            <button
              onClick={() => canOpen && onOpen(p.telegramId!)}
              disabled={!canOpen}
              className={`w-full h-16 px-3 rounded-zine-sm flex items-center gap-2.5 text-left border transition-colors ${
                active ? 'bg-zine-cardElevated border-zine-terracotta/60 shadow-zine-sm' : 'bg-zine-card border-transparent'
              } ${canOpen ? 'cursor-pointer active:scale-[0.98]' : ''}`}
            >
              <span className="relative">
                <Avatar player={p || { incognito: false, name: '', avatar: '', emoji: '👋', rematch: false, online: false }} size={40} />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-zine-cardElevated border border-zine-border flex items-center justify-center">
                  <Mark mark={idx === 0 ? 'x' : 'o'} />
                </span>
              </span>
              <span className="min-w-0">
                <span className="block text-sm2 font-bold text-zine-ink truncate">{isMe ? T.you : p?.name || T.friend}</span>
                <span className="block text-cap text-zine-inkMuted truncate">
                  {isMe
                    ? p?.incognito ? `🕶 ${p.emoji} ${p.name}` : p?.name
                    : !p ? T.friendWaiting
                    : game.status === 'active' && p.away ? T.oppAway
                    : game.status === 'active' && !p.isBot && !p.online ? T.oppNotHere
                    : p.isBot ? p.level : p.incognito ? '🕶 инкогнито' : canOpen ? 'анкета ›' : ''}
                </span>
              </span>
            </button>
            {bubble && bubble.from === idx && (
              <span key={bubble.key} className="absolute left-1/2 -translate-x-1/2 top-full mt-1 z-10 px-3 py-1.5 rounded-full bg-zine-ink text-zine-paper text-sm2 font-semibold whitespace-nowrap shadow-zine-float">
                {bubble.text}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

const Board: React.FC<{ game: GameView; onTap: (cell: number) => void }> = ({ game, onTap }) => {
  const win = new Set(game.winLine || []);
  const myTurn = game.status === 'active' && game.turn === game.me;
  return (
    <div className={`w-full shrink-0 aspect-square grid gap-px p-px rounded-zine-sm bg-zine-border overflow-hidden ${myTurn ? '' : 'opacity-[0.97]'}`} style={{ gridTemplateColumns: `repeat(${game.size}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${game.size}, minmax(0, 1fr))` }}>
      {Array.from(game.board).map((ch, i) => (
        <button
          key={i}
          onClick={() => onTap(i)}
          disabled={!myTurn || ch !== '.'}
          aria-label={`Клетка ${Math.floor(i / game.size) + 1}-${(i % game.size) + 1}`}
          className={`min-w-0 min-h-0 flex items-center justify-center ${win.has(i) ? 'game-win-cell' : ''} ${
            win.has(i) ? (ch === 'x' ? 'bg-zine-terracotta/25' : 'bg-zine-plum/25') : i === game.lastMove ? 'bg-zine-mustard/25' : 'bg-zine-cardElevated'
          } ${myTurn && ch === '.' ? 'active:bg-zine-card cursor-pointer' : ''}`}
          style={{ WebkitTapHighlightColor: 'transparent', ...(win.has(i) ? ({ '--delay': `${(game.winLine || []).indexOf(i) * 0.08}s` } as React.CSSProperties) : {}) }}
        >
          {ch === 'x' && <Mark mark="x" />}
          {ch === 'o' && <Mark mark="o" />}
        </button>
      ))}
    </div>
  );
};

// Что бот отвечает на эмодзи и фразы; ключи — как в T.emojis и T.phrases
const BOT_ANSWERS: Record<string, string[]> = {
  skull: ['😭', '🗿', 'Это было больно 🥀'],
  sob: ['💀', '🤌', 'Без шансов'],
  moai: ['🗿', '💅'],
  pinch: ['🤌', '🔥'],
  nails: ['💅', 'Это база'],
  boom: ['🤯', '💀'],
  fire: ['🔥', '💅'],
  sixseven: ['67!', '🗿'],
  base: ['Это база', '🤌'],
  cringe: ['Пу-Пу-Пууу', '💀'],
  minusvibe: ['Кринж…', '😭'],
  nochance: ['🗿', 'Ещё одну и спать'],
  hurt: ['😭', '💅'],
  onemore: ['Ещё одну и спать', '🔥'],
  nice: ['🤌', 'Это база']
};
const BOT_ANY = ['🗿', '🤌', '💅'];
const BOT_IDLE = ['🤌', '🗿', '💅', '🤯'];
const BOT_WON = ['Это база', '💅', '🗿'];
const BOT_LOST = ['😭', 'Это было больно 🥀', '🤯'];
const BOT_DRAW = ['🤝', '🗿'];

export const ResultCard: React.FC<{
  game: GameView;
  rematchGone: boolean;
  blockedDone: boolean;
  prizeHoldsMain?: boolean;
  showMainFallback: boolean;
  mainText: string;
  mainDisabled: boolean;
  onGameUpdate?: (next: GameView) => void;
  onAgain: () => void;
  onOther: () => void;
  onMenu: () => void;
  onOpenProfile: (telegramId: number) => void;
  onBlock: () => void;
}> = ({
  game,
  rematchGone,
  blockedDone,
  prizeHoldsMain = false,
  showMainFallback,
  mainText,
  mainDisabled,
  onGameUpdate = () => {},
  onAgain,
  onOther,
  onMenu,
  onOpenProfile,
  onBlock
}) => {
  const opp = game.players[1 - game.me];
  const won = game.winner === game.me;
  // Кто-то вышел из игры: без салюта и шуток, просто итог
  const quit = game.reason === 'resign' || game.reason === 'left';
  const title = quit ? (won ? T.oppLeft : T.ended) : game.winner === -1 ? T.draw : won ? T.win : game.mode === 'bot' ? T.loseBot : T.lose;
  const note = quit
    ? won ? T.oppLeftNote : game.reason === 'left' ? T.reasonLeftMe : T.reasonResignMe
    : game.reason === 'expired' ? T.reasonExpired : '';
  const oppWantsAgain = game.mode !== 'bot' && opp?.rematch && !game.players[game.me]?.rematch && !rematchGone;
  const canOpen = opp && !opp.incognito && !opp.isBot && opp.telegramId && !blockedDone;
  const kind = quit ? 'quit' : game.winner === -1 ? 'draw' : won ? 'win' : 'lose';
  // Итог под полем: на телефоне он ниже края экрана — докручиваем, чтобы были видны все кнопки
  const cardRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => cardRef.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'end' }), 500);
    return () => window.clearTimeout(t);
  }, [game.id]);
  // Значок и шутка — случайные, но одни и те же для этой партии
  const { icon, joke } = React.useMemo(() => {
    const pick = <V,>(list: V[]) => list[Math.floor(Math.random() * list.length)];
    return {
      icon: kind === 'quit' ? '🚪' : kind === 'win' ? pick(['🏆', '🥇', '👑']) : kind === 'lose' ? pick(['😵‍💫', '🥀', '🫠', '💀']) : '🤝',
      joke: kind === 'quit' ? '' : pick(kind === 'win' ? T.winJokes : kind === 'lose' ? T.loseJokes : T.drawJokes)
    };
  }, [game.id, kind]);
  return (
    <div
      ref={cardRef}
      className={`mt-4 p-4 rounded-zine border shadow-zine text-center ${
        kind === 'win' ? 'bg-zine-mustard/15 border-zine-mustard/50 fade-swap' : kind === 'lose' ? 'bg-zine-cardElevated border-zine-border game-shake' : 'bg-zine-cardElevated border-zine-border fade-swap'
      }`}
    >
      <div className={`text-[64px] leading-none mb-2 inline-block ${kind === 'win' ? 'game-trophy' : kind === 'lose' ? 'game-wobble' : 'game-pop'}`} aria-hidden>
        {icon}
      </div>
      <h2 className={`font-serif font-bold text-display ${kind === 'win' ? 'text-zine-terracotta' : 'text-zine-ink'}`}>{ui(title)}</h2>
      {joke && <p className="mt-1 text-body font-semibold text-zine-ink">{ui(joke)}</p>}
      {note && <p className="mt-1 text-sm2 text-zine-inkMuted">{note}</p>}
      {oppWantsAgain && <p className="mt-2 text-sm2 font-semibold text-zine-terracotta">{T.rematchAsked}</p>}
      {blockedDone && <p className="mt-2 text-sm2 text-zine-inkMuted">{T.blocked}</p>}

      <FivePrizeCard game={game} blockedDone={blockedDone} onGameUpdate={onGameUpdate} onPlayLive={onOther} />

      {showMainFallback && (
        <button
          onClick={onAgain}
          disabled={mainDisabled}
          className={`mt-4 w-full h-12 rounded-full text-body font-bold cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-transform ${
            prizeHoldsMain
              ? 'bg-zine-card border border-zine-border text-zine-ink'
              : 'bg-zine-terracotta text-white'
          }`}
        >
          {ui(mainText)}
        </button>
      )}

      <div className="mt-3 flex flex-wrap gap-2 justify-center">
        {game.mode === 'random' && !rematchGone && (
          <button onClick={onOther} className="h-11 px-4 rounded-full border border-zine-border text-zine-ink text-sm2 font-semibold cursor-pointer">
            {T.otherOpponent}
          </button>
        )}
        <button onClick={onMenu} className="h-11 px-4 rounded-full border border-zine-border text-zine-ink text-sm2 font-semibold cursor-pointer">
          {T.exitGame}
        </button>
      </div>

      {!blockedDone && !game.prize?.eligible && <DuelAfter game={game} kind="five" />}

      {(canOpen || (game.mode !== 'bot' && !blockedDone)) && (
        <div className="mt-3 pt-3 border-t border-zine-border flex flex-wrap gap-2 justify-center">
          {canOpen && (
            <button onClick={() => onOpenProfile(opp.telegramId!)} className="h-11 px-4 rounded-full bg-zine-terracotta/10 text-zine-terracotta text-sm2 font-bold cursor-pointer">
              👋 {T.openProfile}
            </button>
          )}
          {game.mode !== 'bot' && !blockedDone && (
            <button onClick={onBlock} className="h-11 px-4 rounded-full text-zine-inkMuted text-sm2 font-semibold cursor-pointer">
              🚫 {T.block}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default GamesScreen;
