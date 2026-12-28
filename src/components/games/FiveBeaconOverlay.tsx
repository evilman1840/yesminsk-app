import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { GameBeaconWaiting, GameView } from '../../games/types';
import { api } from '../../services/api';
import { askBotAccess } from '../../services/botAccess';
import { telegramService } from '../../services/telegram';
import { GAME_TEXTS as T } from '../../texts/games';
import { FiveSearchContextValue } from '../../context/fiveSearch';
import { Avatar, formatElapsed } from './GameBits';

const BEACON_COOLDOWN_KEY = 'yesminsk_five_beacon_dismissed_at';
const BEACON_SEEN_KEYS = 'yesminsk_five_beacon_seen';
const BEACON_COOLDOWN_MS = 15 * 60 * 1000;

function canShowBeaconToast(seekerKey: string): boolean {
  try {
    const dismissedAt = Number(sessionStorage.getItem(BEACON_COOLDOWN_KEY) || 0);
    if (dismissedAt && Date.now() - dismissedAt < BEACON_COOLDOWN_MS) return false;
    const seen: string[] = JSON.parse(sessionStorage.getItem(BEACON_SEEN_KEYS) || '[]');
    return !seen.includes(seekerKey);
  } catch {
    return true;
  }
}

function markBeaconSeen(seekerKey: string, dismissed = false) {
  try {
    const seen: string[] = JSON.parse(sessionStorage.getItem(BEACON_SEEN_KEYS) || '[]');
    if (!seen.includes(seekerKey)) {
      sessionStorage.setItem(BEACON_SEEN_KEYS, JSON.stringify([...seen.slice(-20), seekerKey]));
    }
    if (dismissed) sessionStorage.setItem(BEACON_COOLDOWN_KEY, String(Date.now()));
  } catch {
    /* приватный режим */
  }
}

/**
 * Глобальный контроллер поиска и онлайн-маячка «Крестиков-Ноликов»:
 * 1) не сбрасывает поиск, когда человек ушёл из «Игр» листать «Люди», «Карту» или «Сходки»;
 * 2) подхватывает 30-минутный открытый столик и сообщает, когда нашлась пара;
 * 3) показывает живой маячок подходящим людям, которые прямо сейчас в приложении.
 */
export function useFiveBeaconController(opts: {
  enabled: boolean;
  inGamesScreen: boolean;
}): {
  ctx: FiveSearchContextValue;
  beaconToast: GameBeaconWaiting | null;
  dismissBeaconToast: () => void;
  waitingBadgeCount: number;
} {
  const { enabled, inGamesScreen } = opts;
  const [activeSearch, setActiveSearch] = useState<GameView | null>(null);
  const [foundMatch, setFoundMatch] = useState<GameView | null>(null);
  const [waitingBeacon, setWaitingBeacon] = useState<GameBeaconWaiting | null>(null);
  const [beaconToast, setBeaconToast] = useState<GameBeaconWaiting | null>(null);
  const [searchStartedAt, setSearchStartedAt] = useState<number>(Date.now());

  const activeSearchRef = useRef<GameView | null>(null);
  activeSearchRef.current = activeSearch;
  const foundMatchRef = useRef<GameView | null>(null);
  foundMatchRef.current = foundMatch;
  const inGamesRef = useRef(inGamesScreen);
  inGamesRef.current = inGamesScreen;
  const cancelledIdsRef = useRef<Set<string>>(new Set());

  const reportSearch = useCallback((g: GameView | null) => {
    if (g && g.status === 'searching') {
      setActiveSearch((prev) => {
        if (!prev || prev.id !== g.id) setSearchStartedAt(Date.now());
        return g;
      });
      setFoundMatch(null);
      setWaitingBeacon(null);
      setBeaconToast(null);
    } else {
      setActiveSearch(null);
    }
  }, []);

  const reportFound = useCallback((g: GameView | null) => {
    setFoundMatch(g);
    if (g) {
      setActiveSearch(null);
      setWaitingBeacon(null);
      setBeaconToast(null);
    }
  }, []);

  const cancelSearch = useCallback((id?: string, silent = false) => {
    const targetId = id || activeSearchRef.current?.id;
    if (targetId) cancelledIdsRef.current.add(targetId);
    setActiveSearch(null);
    if (targetId) api.gameLeave(targetId).catch(() => {});
    if (!silent) toast(T.searchCancelledToast);
  }, []);

  const enableStandby = useCallback(async (id: string): Promise<GameView | null> => {
    const ok = await askBotAccess(true);
    if (!ok) {
      telegramService.alert(T.notifyNeedBot);
      return null;
    }
    try {
      const updated = await api.gameStandby(id, true);
      if (updated.status === 'searching') setActiveSearch(updated);
      telegramService.haptic('success');
      toast.success(T.standbyEnabledToast);
      return updated;
    } catch {
      return null;
    }
  }, []);

  // Фоновый опрос активной заявки поиска, когда человек гуляет по другим вкладкам приложения (Карта / Люди / Сходки)
  useEffect(() => {
    if (!enabled || inGamesScreen || !activeSearch?.id) return;
    const id = activeSearch.id;
    const ctrl = new AbortController();
    let stop = false;
    const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
    (async () => {
      let v = activeSearch.v ?? 0;
      while (!stop) {
        if (document.hidden) {
          await sleep(1500);
          continue;
        }
        try {
          const next = await api.gameGet(id, { since: v, wait: true, signal: ctrl.signal });
          if (stop) break;
          v = next.v ?? v;
          if (next.status === 'active') {
            telegramService.haptic('success');
            setActiveSearch(null);
            setFoundMatch(next);
            break;
          }
          if (next.status !== 'searching') {
            setActiveSearch(null);
            break;
          }
          setActiveSearch(next);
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
  }, [enabled, inGamesScreen, activeSearch?.id]);

  // Маячок онлайна и восстановление 30-минутного столика (раз в 10 секунд, пока открыто приложение)
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const check = async () => {
      if (document.hidden) return;
      const res = await api.gameBeacon().catch(() => null);
      if (cancelled || !res) return;

      if (res.myActive) {
        setWaitingBeacon(null);
        setBeaconToast(null);
        setActiveSearch(null);
        if (!inGamesRef.current && foundMatchRef.current?.id !== res.myActive.id) {
          telegramService.haptic('success');
          setFoundMatch(res.myActive);
        }
        return;
      }

      if (res.mySearch && !cancelledIdsRef.current.has(res.mySearch.id)) {
        setWaitingBeacon(null);
        setBeaconToast(null);
        if (!activeSearchRef.current || activeSearchRef.current.id !== res.mySearch.id) {
          if (res.mySearch.updatedAt) {
            setSearchStartedAt(new Date(res.mySearch.updatedAt).getTime() || Date.now());
          }
          setActiveSearch(res.mySearch);
        }
        return;
      }

      if (res.waiting) {
        setWaitingBeacon(res.waiting);
        if (!inGamesRef.current && canShowBeaconToast(res.waiting.seekerKey)) {
          markBeaconSeen(res.waiting.seekerKey, false);
          telegramService.haptic('light');
          setBeaconToast(res.waiting);
        }
      } else {
        setWaitingBeacon(null);
        setBeaconToast(null);
      }
    };

    void check();
    const timer = window.setInterval(check, 10000);
    document.addEventListener('visibilitychange', check);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [enabled]);

  useEffect(() => {
    if (!beaconToast) return;
    const t = window.setTimeout(() => setBeaconToast(null), 10000);
    return () => window.clearTimeout(t);
  }, [beaconToast]);

  const dismissBeaconToast = useCallback(() => {
    if (beaconToast) markBeaconSeen(beaconToast.seekerKey, true);
    setBeaconToast(null);
  }, [beaconToast]);

  return {
    ctx: {
      activeSearch,
      foundMatch,
      waitingBeacon,
      searchStartedAt,
      reportSearch,
      reportFound,
      cancelSearch,
      enableStandby
    },
    beaconToast,
    dismissBeaconToast,
    waitingBadgeCount: waitingBeacon?.count || 0
  };
}

/**
 * Компактная сквозная полоска над нижним меню, пока ищем соперника и гуляем по другим вкладкам
 */
export const GlobalFiveSearchStrip: React.FC<{
  search: GameView | null;
  startedAt: number;
  onOpenGames: () => void;
  onCancel: () => void;
}> = ({ search, startedAt, onOpenGames, onCancel }) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!search) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [search?.id]);

  if (!search) return null;
  const elapsed = Math.max(0, now - startedAt);
  const hasStandby = Boolean(search.standbyUntil);

  return (
    <div className="shrink-0 px-3 py-1.5 bg-zine-sage/15 border-t border-zine-sage/35 flex items-center gap-2 z-30">
      <button
        type="button"
        onClick={() => {
          telegramService.haptic('light');
          onOpenGames();
        }}
        className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2.5 text-left cursor-pointer"
      >
        <span className="relative w-2.5 h-2.5 shrink-0 rounded-full bg-zine-sage game-live-dot" aria-hidden />
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-1.5 text-[14px] leading-5 font-bold text-zine-ink">
            <span className="truncate">🎲 {T.globalStripTitle(search.targetGender)}</span>
            <span className="shrink-0 tabular-nums font-normal text-zine-inkMuted">· {formatElapsed(elapsed)}</span>
          </span>
          <span className="block text-[12px] leading-4 text-zine-inkMuted truncate">
            {hasStandby ? T.globalStripSub : T.globalStripSubNoPush}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => {
          telegramService.haptic('selection');
          onCancel();
        }}
        aria-label="Отменить поиск соперника"
        className="min-h-[40px] px-3 shrink-0 rounded-full bg-zine-cardElevated border border-zine-border flex items-center gap-1 text-[13px] leading-4 font-bold text-zine-ink shadow-zine-sm cursor-pointer active:scale-95 transition-transform"
      >
        <X size={15} strokeWidth={2.4} />
        <span>{T.globalStripCancel}</span>
      </button>
    </div>
  );
};

/**
 * Верхние всплывающие карточки:
 * 1) «🎉 Соперник нашёлся!» (высший приоритет, когда принят наш столик или фоновый поиск);
 * 2) «🎲 Кто-то ждёт игру на вопрос!» (маячок подходящему человеку в онлайне).
 */
export const FiveTopToasts: React.FC<{
  foundMatch: GameView | null;
  beacon: GameBeaconWaiting | null;
  suppressedByOtherToast: boolean;
  onJoinFound: (matchId: string) => void;
  onDismissFound: () => void;
  onPlayBeacon: () => void;
  onDismissBeacon: () => void;
}> = ({
  foundMatch,
  beacon,
  suppressedByOtherToast,
  onJoinFound,
  onDismissFound,
  onPlayBeacon,
  onDismissBeacon
}) => {
  const showFound = Boolean(foundMatch);
  const showBeacon = !showFound && !suppressedByOtherToast && Boolean(beacon);
  const opp = foundMatch ? foundMatch.players[1 - foundMatch.me] : undefined;

  return (
    <AnimatePresence>
      {showFound && foundMatch && (
        <motion.div
          key={`five-found-${foundMatch.id}`}
          initial={{ y: -96, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -96, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          className="fixed inset-x-3 top-[calc(env(safe-area-inset-top,0px)+12px)] z-[88] mx-auto max-w-[400px]"
        >
          <div className="flex items-center gap-2 rounded-zine border-2 border-zine-sage bg-zine-cardElevated p-2.5 shadow-zine-float">
            <Avatar player={opp} size={40} />
            <div className="min-w-0 flex-1 text-left">
              <p className="text-[14px] leading-tight font-bold text-zine-ink">{T.globalFoundTitle}</p>
              <p className="mt-0.5 text-[12px] leading-tight text-zine-inkMuted">{T.globalFoundSub(opp?.name)}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('medium');
                onJoinFound(foundMatch.id);
              }}
              className="min-h-[44px] px-3.5 rounded-full bg-zine-terracotta text-white text-[14px] font-bold shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              {T.globalFoundBtn}
            </button>
            <button
              type="button"
              aria-label="Скрыть уведомление"
              onClick={() => {
                telegramService.haptic('light');
                onDismissFound();
              }}
              className="w-11 h-11 -mr-1.5 shrink-0 rounded-full flex items-center justify-center text-zine-inkMuted cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>
        </motion.div>
      )}

      {showBeacon && beacon && (
        <motion.div
          key={`five-beacon-${beacon.seekerKey}`}
          initial={{ y: -96, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -96, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          drag="y"
          dragConstraints={{ top: -120, bottom: 0 }}
          dragElastic={0.15}
          onDragEnd={(_, info) => {
            if (info.offset.y < -36 || info.velocity.y < -250) {
              telegramService.haptic('light');
              onDismissBeacon();
            }
          }}
          className="fixed inset-x-3 top-[calc(env(safe-area-inset-top,0px)+12px)] z-[84] mx-auto max-w-[400px]"
        >
          <div className="flex items-center gap-2 rounded-zine border-2 border-zine-terracotta/50 bg-zine-cardElevated p-2.5 shadow-zine-float">
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('medium');
                onPlayBeacon();
              }}
              className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer active:opacity-80"
            >
              <span className="relative w-10 h-10 shrink-0 rounded-full bg-zine-sage/15 flex items-center justify-center text-[20px]">
                🎲
                <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-zine-sage game-live-dot" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] leading-tight font-bold text-zine-ink">{T.beaconTitle}</span>
                <span className="mt-0.5 block text-[12px] leading-tight text-zine-inkMuted">
                  {beacon.sameCity ? T.beaconSubCity : T.beaconSubAny}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('medium');
                onPlayBeacon();
              }}
              className="min-h-[44px] px-3 rounded-full bg-zine-terracotta text-white text-[14px] font-bold shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              {T.beaconPlayBtn}
            </button>
            <button
              type="button"
              aria-label="Закрыть подсказку"
              onClick={() => {
                telegramService.haptic('light');
                onDismissBeacon();
              }}
              className="w-11 h-11 -mr-1.5 shrink-0 rounded-full flex items-center justify-center text-zine-inkMuted cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
