import { ui } from '../../i18n/translate';
import { invitationSettings } from '../../utils/cityCampaign';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { api, type IskraAction, type IskraPose, type IskraTipResponse } from '../../services/api';
import { track } from '../../analytics/runtime';
import { telegramService } from '../../services/telegram';

const INTRO_SEEN_KEY = 'yesminsk_iskra_intro_v1';
const RENAME_SEEN_KEY = 'yesminsk_anya_rename_v1';
const SESSION_AUTO_KEY = 'yesminsk_iskra_auto_shown';
const LAST_AUTO_CHECK_KEY = 'yesminsk_iskra_last_auto_v1';
const AUTO_CHECK_COOLDOWN_MS = 12 * 60 * 60 * 1000; // не дёргаем сервер автоматом чаще раза в 12 часов (по нажатию на Аню - всегда сразу!)
const SEEN_TIP_KEY = 'yesminsk_iskra_seen_tip_v1';
const ACTED_TIP_KEY = 'yesminsk_iskra_acted_tip_v1';

function hasIncomingDeepLink(): boolean {
  try {
    const startParam = (window as any)?.Telegram?.WebApp?.initDataUnsafe?.start_param;
    if (typeof startParam === 'string' && startParam.trim().length > 0) return true;
    const qs = window.location.search || '';
    if (qs.length > 1 && /[?&](event|user|chat|news|poll|wishGroup|waves|people|games|places)=/i.test(qs)) {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

function isAutoCheckCoolingDown(): boolean {
  try {
    const raw = Number(localStorage.getItem(LAST_AUTO_CHECK_KEY) || '0');
    return raw > 0 && Date.now() - raw < AUTO_CHECK_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function markAutoCheckedNow() {
  try {
    localStorage.setItem(LAST_AUTO_CHECK_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

const RENAME_MESSAGE =
  'Слушай, я передумала и буду называться своим настоящим именем - Аня. А то что за Искра?)) Лови крепкие обнимашки 🤗';

const tipKeyOf = (t: Pick<IskraTipResponse, 'action' | 'text'>) => `${t.action}:${t.text}`;

function readStoredKey(key: string): string {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeStoredKey(key: string, val: string) {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore storage errors
  }
}

const POSE_SRC: Record<IskraPose, string> = {
  wave: '/iskra/wave.png',
  explain: '/iskra/explain.png',
  wink: '/iskra/wink.png',
  idle: '/iskra/idle.png'
};

interface IntroStep {
  talkFrames: IskraPose[];
  restPose: IskraPose;
  text: string;
  cta?: string;
}

const INTRO_STEPS: IntroStep[] = [
  {
    talkFrames: ['wave', 'explain', 'wave', 'idle'],
    restPose: 'wave',
    text: 'Привет! Я Аня, твоя подруга-проводник в ГУЛЯЙ! Подскажу шаги, куда сходить и с кем пообщаться в комфортном темпе 🤗',
    cta: 'Что подскажешь?'
  }
];

const LOCAL_FALLBACK_TIPS: IskraTipResponse[] = [
  {
    pose: 'wink',
    text: 'Подстрой фильтры под свой возраст, интересы и цель: вжух - и готово, сразу найдутся люди, с кем приятно пообщаться!',
    ctaLabel: 'Открыть фильтры',
    action: 'open_filters',
    source: 'fallback',
    canRefresh: false
  },
  {
    pose: 'explain',
    text: 'На ближайшие дни собираются живые сходки - туда спокойно приходят и без компании, все собираются просто пообщаться!',
    ctaLabel: 'Посмотреть сходки',
    action: 'open_events',
    source: 'fallback',
    canRefresh: false
  }
];

const TIRED_JOKES: { text: string; frames: IskraPose[]; rest: IskraPose }[] = [
  {
    text: 'Фух, пока я могу давать по 3 совета в день - немного устала думать! Надо донат съесть, чтобы завтра снова зажечь 🍩',
    frames: ['idle', 'wink', 'idle', 'explain'],
    rest: 'wink'
  },
  {
    text: 'Ой, закликаешь меня сейчас! 🤭 Мои 3 совета на сегодня всё - шлю обнимашки 🤗 и отдыхаю до завтра',
    frames: ['wave', 'wink', 'wave', 'idle'],
    rest: 'wink'
  },
  {
    text: 'Я на сегодня всё, ушла пить чай ☕ А ты загляни пока в «Люди» или «Сходки» - самое интересное там!',
    frames: ['explain', 'idle', 'explain', 'wink'],
    rest: 'idle'
  },
  {
    text: 'Серьёзно, всё ещё жмёшь? 😄 Ладно, лови крепкие обнимашки 🤗 и не откладывай прогулку на потом. Завтра снова поболтаем!',
    frames: ['wink', 'wave', 'wink', 'idle'],
    rest: 'wink'
  }
];

const TALK_FRAMES_BY_POSE: Record<IskraPose, IskraPose[]> = {
  wave: ['wave', 'explain', 'wave', 'idle'],
  explain: ['explain', 'idle', 'explain', 'wave'],
  wink: ['wink', 'explain', 'wink', 'idle'],
  idle: ['idle', 'explain', 'wave', 'idle']
};

export interface IskraCompanionProps {
  /** Скрываем целиком, когда открыта шторка, список сходок или выбор точки на карте */
  hidden?: boolean;
  /** Если сверху карты висит плашка ошибки/подсказки — не распахиваем бабл сами, а тихо ждём за кнопкой Доната */
  quietStart?: boolean;
  /** Превью-режим: не ходит в API, сразу показывает знакомство */
  previewMode?: boolean;
  onAction: (action: IskraAction, targetId?: string) => void;
  onOpenDonate?: () => void;
}

type ActorStage = 'hidden' | 'peek' | 'out' | 'tucked';
type AnimMode = 'idle' | 'talk' | 'pop';

function readIntroSeen(): boolean {
  try {
    return localStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markIntroSeen() {
  try {
    localStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

function readSessionShown(): boolean {
  try {
    return sessionStorage.getItem(SESSION_AUTO_KEY) === '1';
  } catch {
    return false;
  }
}

function markSessionShown() {
  try {
    sessionStorage.setItem(SESSION_AUTO_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export const IskraCompanion: React.FC<IskraCompanionProps> = ({
  hidden = false,
  quietStart = false,
  previewMode = false,
  onAction,
  onOpenDonate
}) => {
  const [stage, setStage] = useState<ActorStage>('hidden');
  const [bubbleOpen, setBubbleOpen] = useState(false);
  const [pose, setPose] = useState<IskraPose>('idle');
  const [animMode, setAnimMode] = useState<AnimMode>('idle');

  const [isIntro, setIsIntro] = useState(() => (previewMode ? true : !readIntroSeen()));
  const [isRenameNotice, setIsRenameNotice] = useState(
    () => !previewMode && readIntroSeen() && readStoredKey(RENAME_SEEN_KEY) !== '1'
  );
  const [introStep, setIntroStep] = useState(0);

  const [tip, setTip] = useState<IskraTipResponse | null>(null);
  const [loadingTip, setLoadingTip] = useState(false);
  const [isTired, setIsTired] = useState(false);
  const [actedOnTip, setActedOnTip] = useState(false);
  const tiredIdxRef = useRef(0);

  const [shownText, setShownText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [launcherPose, setLauncherPose] = useState<'wave' | 'wink'>('wave');
  const fullTextRef = useRef({ text: '', restPose: 'idle' as IskraPose });

  // Когда Искра свёрнута в медальон — периодически подмигивает и машет рукой, приглашая нажать
  useEffect(() => {
    if (stage !== 'tucked' || reducedMotion.current) return;
    const id = window.setInterval(() => {
      setLauncherPose((prev) => (prev === 'wave' ? 'wink' : 'wave'));
    }, 4600);
    return () => window.clearInterval(id);
  }, [stage]);

  const timersRef = useRef<number[]>([]);
  const typeIntervalRef = useRef<number | null>(null);
  const lipIntervalRef = useRef<number | null>(null);
  const reducedMotion = useRef(
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    Object.values(POSE_SRC).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const clearAnimTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (typeIntervalRef.current !== null) {
      window.clearInterval(typeIntervalRef.current);
      typeIntervalRef.current = null;
    }
    if (lipIntervalRef.current !== null) {
      window.clearInterval(lipIntervalRef.current);
      lipIntervalRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAnimTimers(), [clearAnimTimers]);

  // Мгновенная допечатка текста по тапу на бабл (чтобы быстрые читатели не ждали)
  const finishTypingNow = useCallback(() => {
    if (!isTyping) return;
    clearAnimTimers();
    setShownText(fullTextRef.current.text);
    setPose(fullTextRef.current.restPose);
    setAnimMode('idle');
    setIsTyping(false);
  }, [clearAnimTimers, isTyping]);

  const speak = useCallback(
    (fullText: string, frames: IskraPose[], restPose: IskraPose) => {
      clearAnimTimers();
      fullText = ui(fullText);
      fullTextRef.current = { text: fullText, restPose };
      if (reducedMotion.current) {
        setPose(restPose);
        setAnimMode('idle');
        setShownText(fullText);
        setIsTyping(false);
        return;
      }

      setPose(frames[0]);
      setAnimMode('pop');
      setShownText('');
      setIsTyping(true);

      let frameCursor = 0;
      const startLip = window.setTimeout(() => {
        setAnimMode('talk');
        lipIntervalRef.current = window.setInterval(() => {
          frameCursor = (frameCursor + 1) % frames.length;
          setPose(frames[frameCursor]);
        }, 250);
      }, 160);
      timersRef.current.push(startLip);

      let charIdx = 0;
      typeIntervalRef.current = window.setInterval(() => {
        charIdx += 1;
        if (charIdx >= fullText.length) {
          if (typeIntervalRef.current !== null) {
            window.clearInterval(typeIntervalRef.current);
            typeIntervalRef.current = null;
          }
          if (lipIntervalRef.current !== null) {
            window.clearInterval(lipIntervalRef.current);
            lipIntervalRef.current = null;
          }
          setShownText(fullText);
          setIsTyping(false);
          setPose(restPose);
          setAnimMode('idle');
        } else {
          setShownText(fullText.slice(0, charIdx));
        }
      }, 24);
    },
    [clearAnimTimers]
  );

  const climbOutAndSpeak = useCallback(
    (text: string, frames: IskraPose[], restPose: IskraPose) => {
      clearAnimTimers();
      setBubbleOpen(false);
      setPose('idle');
      setAnimMode('idle');

      if (reducedMotion.current) {
        setStage('out');
        setBubbleOpen(true);
        speak(text, frames, restPose);
        return;
      }

      setStage('peek');
      timersRef.current.push(
        window.setTimeout(() => {
          setPose('wave');
          setStage('out');
          setAnimMode('pop');
        }, 480)
      );
      timersRef.current.push(
        window.setTimeout(() => {
          setBubbleOpen(true);
          speak(text, frames, restPose);
        }, 780)
      );
    },
    [clearAnimTimers, speak]
  );

  const loadLiveTip = useCallback(
    async (via: 'open' | 'auto' | 'more' | 'reopen', openAfter = true) => {
      const autoLaunch = via === 'auto';
      const refresh = via === 'more' || via === 'reopen';
      if (previewMode) {
        const demo = LOCAL_FALLBACK_TIPS[refresh ? 1 : 0];
        setTip(demo);
        if (openAfter) {
          climbOutAndSpeak(demo.text, TALK_FRAMES_BY_POSE[demo.pose], demo.pose);
        }
        return;
      }

      setLoadingTip(true);
      try {
        const result = await api.getIskraTip(via);
        const hints = invitationSettings(telegramService.getUser()?.id || 0);
        const res = result.action === 'open_share' && !hints.due ? LOCAL_FALLBACK_TIPS[0] : result;
        const key = tipKeyOf(res);
        const alreadyActed = readStoredKey(ACTED_TIP_KEY) === key;
        const alreadySeen = readStoredKey(SEEN_TIP_KEY) === key;
        setTip(res);
        setActedOnTip(alreadyActed);
        // При автозапуске после перезахода в приложение не вылезаем повторно с тем же советом, который человек уже видел или открыл
        if (autoLaunch && (alreadySeen || alreadyActed)) {
          setStage('tucked');
          setPose('idle');
          return;
        }
        if (openAfter) {
          if (res.action === 'open_share') hints.seen();
          writeStoredKey(SEEN_TIP_KEY, key);
          if (stage === 'out' && bubbleOpen) {
            speak(res.text, TALK_FRAMES_BY_POSE[res.pose], res.pose);
          } else {
            climbOutAndSpeak(res.text, TALK_FRAMES_BY_POSE[res.pose], res.pose);
          }
        }
      } catch {
        const fallback = LOCAL_FALLBACK_TIPS[0];
        setTip(fallback);
        if (openAfter && !autoLaunch) {
          if (stage === 'out' && bubbleOpen) {
            speak(fallback.text, TALK_FRAMES_BY_POSE[fallback.pose], fallback.pose);
          } else {
            climbOutAndSpeak(fallback.text, TALK_FRAMES_BY_POSE[fallback.pose], fallback.pose);
          }
        } else if (autoLaunch) {
          setStage('tucked');
          setPose('idle');
        }
      } finally {
        setLoadingTip(false);
      }
    },
    [bubbleOpen, climbOutAndSpeak, previewMode, speak, stage]
  );

  // Начальный запуск при открытии Карты
  useEffect(() => {
    if (hidden) return;
    // Если сверху висит ошибка сети или другая важная карточка — не создаём шум из двух плашек, тихо ждём за Донатом
    if (quietStart) {
      setStage('tucked');
      setPose('idle');
      return;
    }

    if (isIntro) {
      const t = window.setTimeout(() => {
        const st = INTRO_STEPS[0];
        climbOutAndSpeak(st.text, st.talkFrames, st.restPose);
      }, 450);
      return () => window.clearTimeout(t);
    }

    if (isRenameNotice) {
      const t = window.setTimeout(() => {
        climbOutAndSpeak(RENAME_MESSAGE, ['wave', 'wink', 'wave', 'idle'], 'wink');
      }, 500);
      return () => window.clearTimeout(t);
    }

    if (readSessionShown() || hasIncomingDeepLink() || isAutoCheckCoolingDown()) {
      markSessionShown();
      setStage('tucked');
      setPose('idle');
      return;
    }

    // Сначала тихо показываем живой медальон Ани, а авто-совет запрашиваем только если человек реально остался на Карте (3.5с)
    setStage('tucked');
    setPose('idle');

    const t = window.setTimeout(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      markSessionShown();
      markAutoCheckedNow();
      loadLiveTip('auto');
    }, 3500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden, quietStart]);

  // Отправляем показ бабла в PostHog при каждом реально открытом шаге знакомства или совете
  const lastTrackedShowRef = useRef('');
  useEffect(() => {
    if (previewMode || !bubbleOpen || loadingTip) return;
    const key = isIntro ? `intro:${introStep}` : tip ? `tip:${tip.action}:${tip.source}:${tip.text}` : '';
    if (!key || lastTrackedShowRef.current === key) return;
    lastTrackedShowRef.current = key;
    if (isIntro) {
      track('gulyai_iskra_shown', { screen: 'map', iskra_mode: 'intro', iskra_source: 'intro', iskra_step: introStep });
    } else if (tip) {
      track('gulyai_iskra_shown', {
        screen: 'map',
        iskra_mode: 'tip',
        iskra_action: tip.action,
        iskra_source: tip.source
      });
    }
  }, [bubbleOpen, introStep, isIntro, loadingTip, previewMode, tip]);

  const tuckAway = useCallback(() => {
    telegramService.haptic('light');
    if (!previewMode && bubbleOpen) {
      if (isIntro) {
        track('gulyai_iskra_dismissed', { screen: 'map', iskra_mode: 'intro', iskra_source: 'intro', iskra_step: introStep });
      } else if (tip) {
        writeStoredKey(SEEN_TIP_KEY, tipKeyOf(tip));
        writeStoredKey(ACTED_TIP_KEY, tipKeyOf(tip));
        setActedOnTip(true);
        track('gulyai_iskra_dismissed', {
          screen: 'map',
          iskra_mode: 'tip',
          iskra_action: tip.action,
          iskra_source: tip.source
        });
      }
    }
    clearAnimTimers();
    setBubbleOpen(false);
    setIsTyping(false);
    if (isIntro) {
      markIntroSeen();
      writeStoredKey(RENAME_SEEN_KEY, '1');
      markSessionShown();
      setIsIntro(false);
    }
    if (isRenameNotice) {
      writeStoredKey(RENAME_SEEN_KEY, '1');
      markSessionShown();
      setIsRenameNotice(false);
    }
    setPose('wave');
    setAnimMode('pop');
    timersRef.current.push(
      window.setTimeout(() => {
        setPose('idle');
        setAnimMode('idle');
        setStage('tucked');
      }, 220)
    );
  }, [clearAnimTimers, isIntro]);

  const handleNextIntro = () => {
    telegramService.haptic('selection');
    if (!previewMode) {
      track('gulyai_iskra_step_next', { screen: 'map', iskra_mode: 'intro', iskra_source: 'intro', iskra_step: introStep });
    }
    const next = introStep + 1;
    if (next < INTRO_STEPS.length) {
      setIntroStep(next);
      const st = INTRO_STEPS[next];
      speak(st.text, st.talkFrames, st.restPose);
      return;
    }
    // После 2-го шага знакомства сразу переходим к первому живому персональному совету под стадию пользователя
    markIntroSeen();
    writeStoredKey(RENAME_SEEN_KEY, '1');
    markSessionShown();
    setIsIntro(false);
    if (previewMode) {
      const sample = LOCAL_FALLBACK_TIPS[0];
      setTip(sample);
      speak(sample.text, TALK_FRAMES_BY_POSE[sample.pose], sample.pose);
      return;
    }
    loadLiveTip('open');
  };

  const handleConfirmRename = () => {
    telegramService.haptic('selection');
    writeStoredKey(RENAME_SEEN_KEY, '1');
    markSessionShown();
    setIsRenameNotice(false);
    loadLiveTip('open');
  };

  const handleTipAction = () => {
    if (!tip) return;
    telegramService.haptic('selection');
    if (!previewMode) {
      const validMeetupId =
        tip.action === 'open_events' && tip.targetId && /^[a-f0-9]{24}$/i.test(tip.targetId)
          ? tip.targetId.toLowerCase()
          : undefined;
      track('gulyai_iskra_action_clicked', {
        screen: 'map',
        iskra_mode: 'tip',
        iskra_action: tip.action,
        iskra_source: tip.source,
        ...(validMeetupId ? { meetup_id: validMeetupId } : {})
      });
    }
    writeStoredKey(ACTED_TIP_KEY, tipKeyOf(tip));
    writeStoredKey(SEEN_TIP_KEY, tipKeyOf(tip));
    setActedOnTip(true);
    setBubbleOpen(false);
    setStage('tucked');
    onAction(tip.action, tip.targetId);
  };

  const showTiredHumor = useCallback(() => {
    setIsTired(true);
    const joke = TIRED_JOKES[tiredIdxRef.current % TIRED_JOKES.length];
    tiredIdxRef.current += 1;
    if (stage === 'out' && bubbleOpen) {
      speak(joke.text, joke.frames, joke.rest);
    } else {
      climbOutAndSpeak(joke.text, joke.frames, joke.rest);
    }
  }, [bubbleOpen, climbOutAndSpeak, speak, stage]);

  const handleSummon = () => {
    telegramService.haptic('light');
    if (stage === 'tucked' || stage === 'hidden') {
      setIsTired(false);
      if (!previewMode) {
        track('gulyai_iskra_summoned', {
          screen: 'map',
          iskra_mode: isIntro ? 'intro' : 'tip',
          ...(tip && !isIntro ? { iskra_action: tip.action, iskra_source: tip.source } : {})
        });
      }
      lastTrackedShowRef.current = '';
      if (isIntro) {
        const st = INTRO_STEPS[introStep] || INTRO_STEPS[0];
        climbOutAndSpeak(st.text, st.talkFrames, st.restPose);
      } else if (isRenameNotice) {
        climbOutAndSpeak(RENAME_MESSAGE, ['wave', 'wink', 'wave', 'idle'], 'wink');
      } else if (tip) {
        // Если человек уже видел, закрыл или перешёл по этому совету — не повторяем старое, а даём следующий совет (или шутим про лимит)
        const key = tipKeyOf(tip);
        const doneWithTip = actedOnTip || readStoredKey(ACTED_TIP_KEY) === key || readStoredKey(SEEN_TIP_KEY) === key;
        if (doneWithTip) {
          if (tip.canRefresh) {
            loadLiveTip('reopen');
          } else {
            showTiredHumor();
          }
        } else {
          climbOutAndSpeak(tip.text, TALK_FRAMES_BY_POSE[tip.pose], tip.pose);
        }
      } else {
        loadLiveTip('open');
      }
      return;
    }
    if (isTyping) {
      finishTypingNow();
      return;
    }
    if (isIntro && introStep < INTRO_STEPS.length - 1) {
      handleNextIntro();
    }
  };

  if (hidden) return null;

  const actorTransformClass =
    stage === 'hidden'
      ? 'translate-y-[112px] scale-90 opacity-0'
      : stage === 'peek'
      ? 'translate-y-[42px] rotate-6 scale-95 opacity-100'
      : stage === 'tucked'
      ? 'translate-y-[112px] scale-90 opacity-0 pointer-events-none'
      : 'translate-y-0 rotate-0 scale-100 opacity-100';

  const animClass =
    animMode === 'talk'
      ? 'iskra-anim-talk'
      : animMode === 'pop'
      ? 'iskra-anim-pop'
      : 'iskra-anim-idle';

  return (
    <>
      {/* Свёрнутая Аня: отдельный живой медальон справа над кнопкой GPS (никакой путаницы с «❤ Донат»!) */}
      {stage === 'tucked' && (
        <button
          type="button"
          onClick={handleSummon}
          aria-label="Позвать Аню (НЕ)Сводника"
          className="group absolute bottom-[84px] right-3 z-[25] flex flex-col items-center bg-transparent p-0 cursor-pointer active:scale-95 transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D63B78]"
        >
          <span className="relative flex h-[54px] w-[54px] items-center justify-center">
            <span
              aria-hidden="true"
              className="iskra-ring-ping pointer-events-none absolute inset-0 rounded-full border-2 border-[#D63B78]/70 dark:border-[#E84B8A]/75"
            />
            <span className="iskra-wave-nudge relative flex h-[54px] w-[54px] items-end justify-center overflow-hidden rounded-full border-2 border-[#D63B78] bg-gradient-to-b from-[#FFF3F7] to-[#FFE2EC] shadow-[0_6px_18px_rgba(214,59,120,0.34)] dark:border-[#E84B8A] dark:from-[#3D2631] dark:to-[#2B1D24] dark:shadow-[0_8px_22px_rgba(0,0,0,0.55)]">
              <img
                src={POSE_SRC[launcherPose]}
                alt=""
                draggable={false}
                className="h-[78px] w-auto max-w-none translate-y-[26px] select-none object-contain"
              />
            </span>
          </span>
          <span className="-mt-2 relative inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border border-zine-cardElevated bg-[#D63B78] px-2 py-0.5 text-[10.5px] font-extrabold leading-none text-white shadow-sm dark:bg-[#E84B8A]">
            <svg width="8.5" height="8.5" viewBox="0 0 24 24" fill="#FFFFFF" className="shrink-0" aria-hidden="true">
              <path d="M12 1.5L14.7 9.3L22.5 12L14.7 14.7L12 22.5L9.3 14.7L1.5 12L9.3 9.3L12 1.5Z" />
            </svg>
            <span>Аня</span>
          </span>
        </button>
      )}

      {/* Развёрнутая Аня в полный рост: выпрыгивает прямо на том же правом месте над кнопкой GPS */}
      <div
        className="pointer-events-none absolute bottom-[78px] right-2 z-[25] flex h-[108px] w-[86px] items-end justify-center overflow-hidden"
        aria-hidden={stage === 'hidden' || stage === 'tucked'}
      >
        <button
          type="button"
          onClick={handleSummon}
          aria-label="Аня (НЕ)Сводник"
          className={`pointer-events-auto relative flex h-[96px] w-[78px] origin-bottom items-end justify-center bg-transparent p-0 cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${actorTransformClass}`}
        >
          <span className={`flex h-full w-full origin-bottom items-end justify-center ${animClass}`}>
            <img
              src={POSE_SRC[pose]}
              alt="Аня (НЕ)Сводник"
              draggable={false}
              className="iskra-sprite-img block h-[88px] w-auto select-none object-contain"
            />
          </span>
        </button>
      </div>

      {/* Компактный воздушный бабл слева от Ани (хвостик указывает направо к ней) */}
      <div
        role="dialog"
        aria-label="Подсказка от Ани (НЕ)Сводника"
        onClick={isTyping ? finishTypingNow : undefined}
        className={`iskra-bubble absolute bottom-[82px] left-3 right-[92px] z-[25] ml-auto max-w-[286px] rounded-[18px] rounded-br-[6px] border border-zine-border bg-zine-cardElevated/[0.97] px-3 py-2.5 shadow-zine-float backdrop-blur-md transition-all duration-300 dark:border-zine-blush/35 dark:bg-[#2E2A26]/[0.97] dark:shadow-[0_12px_28px_rgba(0,0,0,0.62)] ${
          bubbleOpen
            ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none translate-y-2.5 scale-95 opacity-0'
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between gap-1.5">
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#D63B78] py-0.5 pl-2 pr-2.5 text-[11px] font-extrabold leading-none h-[22px] text-white shadow-sm dark:bg-[#E84B8A]">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="#FFFFFF" className="shrink-0" aria-hidden="true">
              <path d="M12 1.5L14.7 9.3L22.5 12L14.7 14.7L12 22.5L9.3 14.7L1.5 12L9.3 9.3L12 1.5Z" />
            </svg>
            <span className="whitespace-nowrap">Аня (НЕ)Сводник</span>
          </span>

          <div className="flex shrink-0 items-center gap-1">
            {isIntro && (
              <div className="mr-0.5 flex items-center gap-1" aria-hidden="true">
                {INTRO_STEPS.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === introStep
                        ? 'w-2.5 bg-[#D63B78] dark:bg-[#E84B8A]'
                        : 'w-1 bg-zine-ink/20'
                    }`}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                tuckAway();
              }}
              aria-label="Свернуть подсказку"
              className="-mr-1 -mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-zine-ink/[0.07] text-zine-inkMuted cursor-pointer active:scale-90 transition-transform"
            >
              <X size={14} strokeWidth={2.4} />
            </button>
          </div>
        </div>

        <p className="text-[13.5px] font-medium leading-[1.36] text-zine-ink">
          {loadingTip ? 'Смотрю, что интересного есть для тебя...' : shownText}
          {isTyping && !loadingTip && (
            <span className="ml-0.5 inline-block h-3.5 w-0.5 animate-pulse bg-[#D63B78] align-[-2px] dark:bg-[#E84B8A]" />
          )}
        </p>

        {/* Компактный ряд действий в одну строку (без визуального перегруза) */}
        {!loadingTip && (
          <div className="mt-2.5 flex items-center gap-2">
            {isIntro ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextIntro();
                  }}
                  className="h-9 rounded-full bg-[#D63B78] px-3.5 text-[12.5px] font-bold text-white shadow-sm cursor-pointer active:scale-95 transition-transform dark:bg-[#E84B8A]"
                >
                  {ui(INTRO_STEPS[introStep].cta)} ›
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    tuckAway();
                  }}
                  className="h-9 px-2 text-[12px] font-semibold text-zine-inkMuted cursor-pointer"
                >
                  Позже
                </button>
              </>
            ) : isRenameNotice ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleConfirmRename();
                  }}
                  className="h-9 rounded-full bg-[#D63B78] px-3.5 text-[12.5px] font-bold text-white shadow-sm cursor-pointer active:scale-95 transition-transform dark:bg-[#E84B8A]"
                >
                  Приятно, Аня! 🤗 ›
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    tuckAway();
                  }}
                  className="h-9 px-2 text-[12px] font-semibold text-zine-inkMuted cursor-pointer"
                >
                  Позже
                </button>
              </>
            ) : isTired ? (
              <>
                {onOpenDonate && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      telegramService.haptic('selection');
                      setBubbleOpen(false);
                      setStage('tucked');
                      setIsTired(false);
                      onOpenDonate();
                    }}
                    className="h-9 rounded-full bg-[#D63B78] px-3.5 text-[12.5px] font-bold text-white shadow-sm cursor-pointer active:scale-95 transition-transform dark:bg-[#E84B8A]"
                  >
                    Угостить донатом ›
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    tuckAway();
                  }}
                  className="h-9 px-2 text-[12px] font-semibold text-zine-inkMuted cursor-pointer"
                >
                  До завтра
                </button>
              </>
            ) : (
              tip && (
                <>
                  {tip.ctaLabel.trim() && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTipAction();
                      }}
                      className="h-9 rounded-full bg-[#D63B78] px-3.5 text-[12.5px] font-bold text-white shadow-sm cursor-pointer active:scale-95 transition-transform dark:bg-[#E84B8A]"
                    >
                      {ui(tip.ctaLabel)} ›
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      telegramService.haptic('light');
                      if (!previewMode) {
                        track('gulyai_iskra_refreshed', {
                          screen: 'map',
                          iskra_mode: 'tip',
                          iskra_action: tip.action,
                          iskra_source: tip.source
                        });
                      }
                      if (tip.canRefresh) {
                        loadLiveTip('more');
                      } else {
                        showTiredHumor();
                      }
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-zine-card px-2.5 text-[12px] font-semibold text-zine-inkMuted cursor-pointer active:scale-95 transition-transform"
                  >
                    <RefreshCw size={12} />
                    <span>Ещё</span>
                  </button>
                </>
              )
            )}
          </div>
        )}
      </div>
    </>
  );
};
