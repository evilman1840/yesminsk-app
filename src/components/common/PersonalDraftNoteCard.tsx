import React, { useEffect, useMemo, useState } from 'react';
import { EventCategory, MeetupCreateRequest } from '../../types';
import type { Questionnaire } from '../../profile/questionnaire';
import { telegramService } from '../../services/telegram';
import './personalDraftCat.css';

export interface DraftCardUser {
  name?: string;
  firstName?: string;
  avatarUrl?: string;
  gender?: string;
  age?: number | string;
  goal?: string;
  goals?: string[];
  questionnaire?: Questionnaire;
  waves?: { limit: number; left: number };
}

const hasRealUserPhoto = (url?: string) =>
  Boolean(url && !url.includes('placeholder') && !url.includes('no-photo') && !url.startsWith('data:image/svg'));

const SNOOZE_KEY = 'yesminsk_draft_note_snoozed_until';
const TURN_KEY = 'yesminsk_draft_note_turn';
const SNOOZE_MS = 4 * 24 * 60 * 60 * 1000; // 4 дня паузы после «Не сегодня»

function nextDraftIdeaTurn(): number {
  try {
    const next = Number(localStorage.getItem(TURN_KEY) || 0) + 1;
    localStorage.setItem(TURN_KEY, String(next));
    return next - 1;
  } catch {
    return 0;
  }
}

export function isDraftNoteSnoozed(): boolean {
  try {
    const until = Number(localStorage.getItem(SNOOZE_KEY) || 0);
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

export function snoozeDraftNote(): void {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS));
  } catch {
    /* не критично */
  }
}

interface DraftIdea {
  id: string;
  emoji: string;
  category: EventCategory;
  title: string;
  description: string;
  demandHint: string;
  activityKeys?: string[];
  goalKeys?: string[];
  femalePreferred?: boolean;
}

const ALL_IDEAS: DraftIdea[] = [
  {
    id: 'cinema_tea',
    emoji: '🎬',
    category: 'cinema',
    title: 'В кино на вечерний сеанс, а потом 20 минут обсудить за чаем',
    description: 'В компании в кино ходить намного веселее, чем одному. После фильма зайдём в соседнюю кофейню на полчаса, без неловких пауз.',
    demandHint: 'В кино у нас уже отлично собираются компании',
    activityKeys: ['Кино', 'Театр и выступления'],
    goalKeys: ['expo_cinema']
  },
  {
    id: 'coffee_hour',
    emoji: '☕',
    category: 'cafe',
    title: 'Просто кофе на часик: поговорить без плана и обязательств',
    description: 'Соберём столик до 4 человек, попьём кофе или чай и спокойно поболтаем о чём угодно. Если не совпадём, просто разойдёмся без обид.',
    demandHint: 'Кофе на 3-4 человека, самый лёгкий первый шаг',
    activityKeys: ['Кофе и разговоры', 'Кафе и рестораны'],
    goalKeys: ['cafe_bar']
  },
  {
    id: 'boardgames_light',
    emoji: '🎲',
    category: 'boardgames',
    title: 'Лёгкая настолка на 4-х без сложных правил на три часа',
    description: 'Что-нибудь быстрое и смешное вроде Кодовых имён или Бункера, чтобы сразу разговориться. Опыт вообще не нужен.',
    demandHint: 'Настолки до 4 человек собираются быстрее всего',
    activityKeys: ['Настольные игры'],
    goalKeys: ['boardgames']
  },
  {
    id: 'walk_vent',
    emoji: '🚶',
    category: 'walk',
    title: 'На прогулку: можно смеяться, молчать и чуть-чуть поныть',
    description: 'Без оценок и непрошеных советов. Берём кофе с собой, гуляем час по центру и проветриваем голову.',
    demandHint: 'Формат на часик с кофе в руках, без долгой подготовки',
    activityKeys: ['Прогулки по городу', 'Прогулки с собаками', 'Походы и прогулки на природе'],
    goalKeys: ['walk', 'trip_outdoors']
  },
  {
    id: 'expo_company',
    emoji: '🖼',
    category: 'exhibition',
    title: 'Сходить на выставку компанией до 4 человек, а не одному',
    description: 'Не спеша посмотрим экспозицию, обменяемся впечатлениями и по желанию выпьем чаю рядом.',
    demandHint: 'Спокойный культурный повод без неловкого смол-тока',
    activityKeys: ['Выставки и музеи', 'Концерты', 'Творческие занятия и мастер-классы'],
    goalKeys: ['expo_cinema']
  },
  {
    id: 'sport_light',
    emoji: '🏓',
    category: 'sport',
    title: 'Размяться вечером вчетвером, любой уровень подготовки',
    description: 'Пинг-понг, бадминтон или лёгкая тренировка на часик. Главное движение и приятная компания, без гонки за рекордами.',
    demandHint: 'Спорт вчетвером сразу снимает напряжение',
    activityKeys: ['Спорт и тренировки', 'Велосипед', 'Горнолыжка'],
    goalKeys: ['sport']
  },
  {
    id: 'girls_coffee',
    emoji: '🌸',
    category: 'cafe',
    title: 'Девичник за кофе на часик: просто поболтать и выдохнуть',
    description: 'Тёплая камерная встреча до 4 девушек. Можно обсудить кино, жизнь, работу или просто переключиться после дня.',
    demandHint: 'Встречу можно сделать только для девушек и по записи',
    femalePreferred: true
  },
  {
    id: 'weekday_escape',
    emoji: '✨',
    category: 'cafe',
    title: 'Выбраться из дома на часик в будний вечер',
    description: 'Самый простой формат, когда хочется живого общения среди недели: встретимся в уютном месте, поболтаем и спокойно разойдёмся.',
    demandHint: 'До 4 человек · бесплатный Умный подбор подключится сам'
  }
];

function pickPersonalizedIdeas(user?: DraftCardUser): DraftIdea[] {
  const activities = user?.questionnaire?.activities || [];
  const fav = user?.questionnaire?.favouriteActivity;
  const goals = user?.goals || (user?.goal ? [user.goal] : []);
  const isFemale = user?.gender === 'female';

  const scored = ALL_IDEAS.filter((idea) => !idea.femalePreferred || isFemale).map((idea) => {
    let score = 0;
    if (fav && idea.activityKeys?.includes(fav)) score += 60;
    if (idea.activityKeys?.some((k) => activities.includes(k))) score += 35;
    if (idea.goalKeys?.some((g) => goals.includes(g as any))) score += 20;
    // Если анкета пустая, поднимаем кино и настолки (они лучше всего собираются в Минске)
    if (!activities.length && (idea.id === 'cinema_tea' || idea.id === 'boardgames_light' || idea.id === 'coffee_hour')) {
      score += 12;
    }
    if (idea.femalePreferred && isFemale) score += 15;
    return { idea, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 4).map((x) => x.idea);
}

function pickMishaMessage(user?: DraftCardUser): { note: string; badges: string[] } {
  const isLowWaves = Boolean(user?.waves && user.waves.limit <= 5);
  const isFemale = user?.gender === 'female';

  if (isLowWaves) {
    return {
      note: 'Маленький совет от меня: здесь лучше всего работает не спешка и не напор, а спокойное уважение. Собери простую компанию до 4 человек на настолку, кино или спорт. Когда рядом комфортно и никто не пристаёт, доверие и симпатия сами случаются естественно. Попробуй такой заход!',
      badges: ['👥 До 4 человек', '🎯 2 бесплатных подбора']
    };
  }

  if (isFemale) {
    return {
      note: 'Знаю, первый шаг делать страшновато: а вдруг придут странные люди? Можно включить «по записи» (сама посмотришь анкеты) или сделать встречу только для девушек. И честно: иногда на первую встречу никто не приходит, потому что все так же стесняются. Но попробовать стоит, а отменить можно в любой момент.',
      badges: ['🔒 По записи', '👩 Можно только девушки']
    };
  }

  return {
    note: 'Знаю эту мысль в голове: «а вдруг со мной будет скучно или неловко?». Поверь, почти все думают так же. Когда есть простой повод на часик, разговор сам клеится. И честно: если вдруг никто не запишется, это не про тебя, просто люди тоже боятся нажать «Пойду» первыми. Я сразу подключу сюда бесплатный Умный подбор.',
    badges: ['👥 До 4 человек', '🤝 Рады новичкам']
  };
}

type CatPhase = 'run-right' | 'pee' | 'dig' | 'wash' | 'run-left';

const LiveDraftCat: React.FC = () => {
  const [phase, setPhase] = useState<CatPhase>('run-right');
  const [xPct, setXPct] = useState(6);
  const [dir, setDir] = useState<1 | -1>(1);
  const [bubble, setBubble] = useState('тыгыдык! 🐾');
  const [jumped, setJumped] = useState(false);

  useEffect(() => {
    let tick = 0;
    let curPhase: CatPhase = 'run-right';
    let curX = 6;
    let curDir: 1 | -1 = 1;

    const timer = window.setInterval(() => {
      tick++;
      let nextBubble = '';

      if (curPhase === 'run-right') {
        curDir = 1;
        curX += 3.2;
        nextBubble = 'тыгыдык! 🐾';
        if (curX >= 70) {
          curX = 70;
          curPhase = 'pee';
          nextBubble = 'ой, не смотри 🫣';
          tick = 0;
        }
      } else if (curPhase === 'pee') {
        nextBubble = 'ой, не смотри 🫣';
        if (tick >= 24) {
          curPhase = 'dig';
          nextBubble = 'закопал 💨';
          tick = 0;
        }
      } else if (curPhase === 'dig') {
        nextBubble = 'закопал 💨';
        if (tick >= 18) {
          curPhase = 'wash';
          nextBubble = 'мур~ умываюсь 🧼';
          tick = 0;
        }
      } else if (curPhase === 'wash') {
        nextBubble = 'мур~ умываюсь 🧼';
        if (tick >= 26) {
          curPhase = 'run-left';
          curDir = -1;
          nextBubble = 'погнали! 🐾';
          tick = 0;
        }
      } else if (curPhase === 'run-left') {
        curDir = -1;
        curX -= 3.2;
        nextBubble = 'погнали! 🐾';
        if (curX <= 6) {
          curX = 6;
          curPhase = 'run-right';
          curDir = 1;
          nextBubble = 'тыгыдык! 🐾';
          tick = 0;
        }
      }

      setPhase(curPhase);
      setXPct(curX);
      setDir(curDir);
      setBubble((prev) => (prev === 'Мяу! Пошли гулять 🐾' ? prev : nextBubble));
    }, 130);

    return () => window.clearInterval(timer);
  }, []);

  const handlePoke = () => {
    telegramService.haptic('light');
    setJumped(false);
    window.requestAnimationFrame(() => setJumped(true));
    setBubble('Мяу! Пошли гулять 🐾');
    window.setTimeout(() => {
      setJumped(false);
      setBubble((prev) => (prev === 'Мяу! Пошли гулять 🐾' ? '' : prev));
    }, 1500);
  };

  const isSquat = phase === 'pee';
  const isWash = phase === 'wash';
  const isDig = phase === 'dig';
  const animClass =
    phase === 'run-right' || phase === 'run-left'
      ? 'draft-cat-running'
      : isWash
        ? 'draft-cat-washing'
        : isDig
          ? 'draft-cat-digging'
          : '';

  return (
    <div className="relative h-[54px] mx-2 -mb-2.5 z-20 pointer-events-none select-none">
      <button
        type="button"
        onClick={handlePoke}
        aria-label="Погладить котика"
        style={{ left: `${xPct}%` }}
        className={`pointer-events-auto absolute bottom-0 transition-[left] duration-150 ease-linear cursor-pointer ${
          jumped ? 'draft-cat-jumped' : ''
        }`}
      >
        <div className="relative flex flex-col items-center">
          {bubble && (
            <span className="mb-0.5 px-2 py-0.5 rounded-full bg-zine-ink text-zine-paper text-[10px] font-extrabold shadow whitespace-nowrap">
              {bubble}
            </span>
          )}
          <div className={animClass} style={{ transform: `scaleX(${dir})`, WebkitTransform: `scaleX(${dir})` }}>
            {isWash ? (
              <svg width="56" height="42" viewBox="0 0 64 48" fill="none" aria-hidden="true">
                <path className="draft-cat-tail" d="M16 38 C7 36, 7 24, 15 24" stroke="var(--cat-tail)" strokeWidth="5.5" strokeLinecap="round" />
                <ellipse cx="29" cy="33" rx="12" ry="11" fill="var(--cat-fur)" stroke="var(--cat-stroke)" strokeWidth="2" />
                <ellipse cx="32" cy="35" rx="6" ry="7" fill="var(--cat-belly)" />
                <path d="M21 28 Q24 27 25 30 M19 33 Q23 32 24 35" stroke="var(--cat-stripe)" strokeWidth="2" strokeLinecap="round" />
                <path d="M23 18 L24 7 L32 13 C34 12.5 36 12.5 38 13 L45 7 L46 18 Z" fill="var(--cat-fur)" stroke="var(--cat-stroke)" strokeWidth="2" strokeLinejoin="round" />
                <ellipse cx="34.5" cy="19.5" rx="11.5" ry="9.5" fill="var(--cat-fur)" stroke="var(--cat-stroke)" strokeWidth="2" />
                <path d="M25.5 14 L26 10 L29 12.5 Z" fill="var(--cat-ear-in)" />
                <path d="M43.5 14 L43 10 L40 12.5 Z" fill="var(--cat-ear-in)" />
                <path d="M28.5 19 Q30.5 16.5 32.5 19" stroke="var(--cat-eye-line)" strokeWidth="2" strokeLinecap="round" />
                <path d="M36.5 19 Q38.5 16.5 40.5 19" stroke="var(--cat-eye-line)" strokeWidth="2" strokeLinecap="round" />
                <path d="M33.5 22 L35.5 22 L34.5 23.5 Z" fill="#D95C3C" />
                <path d="M22 21 L27 21.5 M22 23.5 L27 23 M42 21.5 L47 21 M42 23 L47 23.5" stroke="var(--cat-whisker)" strokeWidth="1.4" strokeLinecap="round" />
                <g className="draft-cat-wash-paw">
                  <ellipse cx="41" cy="28" rx="4.2" ry="3.2" fill="#FFFDF9" stroke="var(--cat-stroke)" strokeWidth="1.8" />
                </g>
                <ellipse cx="29" cy="42.5" rx="4.5" ry="2.6" fill="#FFFDF9" stroke="var(--cat-stroke)" strokeWidth="1.8" />
              </svg>
            ) : (
              <svg width="62" height="42" viewBox="0 0 68 48" fill="none" aria-hidden="true">
                {isSquat && <ellipse className="draft-cat-puddle" cx="22" cy="43.5" rx="8" ry="2.6" fill="#7CC4E8" />}
                {isDig && (
                  <text x="12" y="42" fontSize="10">
                    💨
                  </text>
                )}
                <g className="draft-cat-body-bob">
                  <path className="draft-cat-tail" d="M16 28 C8 24, 6 12, 13 9" stroke="var(--cat-tail)" strokeWidth="5.2" strokeLinecap="round" />
                  <g className="draft-cat-leg-a">
                    <path d={`M21 33 L${isSquat ? '18 41' : '19 42'}`} stroke="var(--cat-fur)" strokeWidth="5" strokeLinecap="round" />
                    <ellipse cx={isSquat ? 18 : 19} cy="42.5" rx="3.5" ry="2.2" fill="#FFFDF9" stroke="var(--cat-stroke)" strokeWidth="1.6" />
                  </g>
                  <ellipse
                    cx="30"
                    cy={isSquat ? 32 : 29}
                    rx="15"
                    ry={isSquat ? 8.5 : 9.5}
                    transform={isSquat ? 'rotate(-10 30 32)' : undefined}
                    fill="var(--cat-fur)"
                    stroke="var(--cat-stroke)"
                    strokeWidth="2"
                  />
                  <path d="M24 22 L25 27 M29 21 L30 27 M34 22 L34.5 26.5" stroke="var(--cat-stripe)" strokeWidth="2.2" strokeLinecap="round" />
                  <g className={isDig ? 'draft-cat-dig-paw' : 'draft-cat-leg-b'}>
                    <path d="M40 33 L42 42" stroke="var(--cat-fur)" strokeWidth="5" strokeLinecap="round" />
                    <ellipse cx="42.5" cy="42.5" rx="3.5" ry="2.2" fill="#FFFDF9" stroke="var(--cat-stroke)" strokeWidth="1.6" />
                  </g>
                  <path d="M39 18 L41 6 L48 13 C50 12.5 52 12.5 54 13 L60 6 L61 18 Z" fill="var(--cat-fur)" stroke="var(--cat-stroke)" strokeWidth="2" strokeLinejoin="round" />
                  <ellipse cx="50" cy="20" rx="11" ry="9" fill="var(--cat-fur)" stroke="var(--cat-stroke)" strokeWidth="2" />
                  <path d="M42.5 14 L43 9.5 L46 12 Z" fill="var(--cat-ear-in)" />
                  <path d="M58.5 14 L58 9.5 L55 12 Z" fill="var(--cat-ear-in)" />
                  {isSquat ? (
                    <>
                      <path d="M45 18 L48 20 L45 22" stroke="var(--cat-eye-line)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M56 18 L53 20 L56 22" stroke="var(--cat-eye-line)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </>
                  ) : (
                    <>
                      <circle cx="46.5" cy="19" r="2.2" fill="var(--cat-eye)" />
                      <circle cx="54.5" cy="19" r="2.2" fill="var(--cat-eye)" />
                      <circle cx="47.2" cy="18.3" r="0.7" fill="#fff" />
                      <circle cx="55.2" cy="18.3" r="0.7" fill="#fff" />
                    </>
                  )}
                  <path d="M49.5 22 L51.5 22 L50.5 23.3 Z" fill="#D95C3C" />
                  <path d="M38 20.5 L43 21 M38 23 L43 22.5 M58 21 L64 20.5 M58 22.5 L64 23" stroke="var(--cat-whisker)" strokeWidth="1.4" strokeLinecap="round" />
                </g>
              </svg>
            )}
          </div>
        </div>
      </button>
    </div>
  );
};

export const PersonalDraftNoteCard: React.FC<{
  user?: DraftCardUser;
  onCreateFromDraft: (req: MeetupCreateRequest) => void;
  onDismiss: () => void;
  compact?: boolean;
}> = ({ user, onCreateFromDraft, onDismiss, compact = false }) => {
  const ideas = useMemo(() => pickPersonalizedIdeas(user), [user]);
  // При каждом новом заходе в раздел начинаем со следующей идеи из подборки
  const [ideaIdx, setIdeaIdx] = useState(() => nextDraftIdeaTurn());
  const idea = ideas[ideaIdx % ideas.length] || ALL_IDEAS[0];
  const { note, badges } = useMemo(() => pickMishaMessage(user), [user]);

  const userName = (user?.name || user?.firstName || 'Ты').trim();
  const initial = (userName[0] || 'Я').toUpperCase();
  const hasPhoto = hasRealUserPhoto(user?.avatarUrl);

  const handleCreate = () => {
    telegramService.haptic('medium');
    onCreateFromDraft({
      source: 'feed',
      presetTitle: idea.title,
      presetDescription: idea.description,
      presetCategory: idea.category,
      presetMaxParticipants: 4,
      presetWelcomesSolo: true,
      presetSmartGatherMode: 'smart'
    });
  };

  const handleDismiss = () => {
    telegramService.haptic('light');
    snoozeDraftNote();
    onDismiss();
  };

  return (
    <div className={compact ? 'my-2 px-1' : 'my-auto'}>
      <LiveDraftCat />

      {/* Наклонённая бумажная записка со скотчем сверху и пунктирной рамкой */}
      <div className="relative rounded-[22px] border-2 border-dashed border-zine-mustard bg-zine-mustard/15 p-3.5 shadow-zine transform -rotate-[1deg]">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 rotate-[1.5deg] w-20 h-4 rounded-sm bg-zine-mustard/45"
        />

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zine-ink text-zine-paper text-[10px] font-extrabold">
            🔒 Видишь только ты · это черновик
          </span>
          <span className="font-hand text-[17px] leading-none text-zine-terracotta shrink-0">От Миши 🤗</span>
        </div>

        {/* Предпросмотр будущей сходки с фоновым фото самого человека (если есть) */}
        <div className="mt-2.5 rounded-zine-sm border border-zine-border overflow-hidden relative bg-zine-cardElevated">
          {hasPhoto && (
            <>
              <img
                src={user!.avatarUrl}
                alt=""
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover object-top pointer-events-none"
              />
              <div
                aria-hidden
                className="absolute inset-0"
                style={{ background: 'linear-gradient(180deg, rgba(24,20,18,0.56) 0%, rgba(24,20,18,0.86) 100%)' }}
              />
            </>
          )}

          <div className={`relative p-3 space-y-2 ${hasPhoto ? 'text-[#FAF7F2]' : 'text-zine-ink'}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              {hasPhoto ? (
                <img
                  src={user!.avatarUrl}
                  alt={userName}
                  className="w-9 h-9 shrink-0 rounded-full object-cover ring-2 ring-white/40"
                />
              ) : (
                <div className="w-9 h-9 shrink-0 rounded-full bg-zine-terracotta text-white text-xs font-extrabold flex items-center justify-center">
                  {initial}
                </div>
              )}
              <div className="min-w-0 leading-snug">
                <p className="text-[13px] font-bold break-words">Собирает {userName}</p>
                <p className={`text-[11px] font-bold ${hasPhoto ? 'text-[#A5D6B7]' : 'text-zine-sage'}`}>
                  💚 Бесплатно
                </p>
              </div>
            </div>

            <h3 className="font-serif text-[16px] font-bold leading-snug">
              {idea.emoji} {idea.title}
            </h3>
            <p className={`text-[12px] leading-snug ${hasPhoto ? 'text-white/85' : 'text-zine-inkMuted'}`}>
              {idea.description}
            </p>

            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {badges.map((b) => (
                <span
                  key={b}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    hasPhoto ? 'bg-zine-mustard/30 text-[#FFE4B5]' : 'bg-zine-mustard/20 text-zine-mustardInk'
                  }`}
                >
                  {b}
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setIdeaIdx((i) => (i + 1) % ideas.length);
              }}
              className={`draft-idea-pulse mt-1 w-full min-h-[38px] px-3 rounded-full border text-[12px] font-extrabold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer ${
                hasPhoto
                  ? 'bg-[#FAF7F2] text-[#2B2623] border-[#FAF7F2] shadow'
                  : 'bg-zine-ink text-zine-paper border-zine-ink shadow-zine-sm'
              }`}
            >
              <span aria-hidden>↻</span>
              <span>Попробуй другую идею</span>
            </button>
          </div>
        </div>

        <p className="mt-2.5 text-[12px] leading-relaxed text-zine-ink">{note}</p>
        <p className="mt-1 text-[11px] font-bold text-zine-sage">✨ {idea.demandHint}</p>

        <div className="mt-3 space-y-1.5">
          <button
            type="button"
            onClick={handleCreate}
            className="w-full min-h-[46px] px-4 rounded-full bg-zine-terracotta active:bg-zine-terracottaHover text-white text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer shadow-zine-sm"
          >
            Создать эту сходку
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full min-h-[38px] rounded-full text-[12px] font-semibold text-zine-inkMuted cursor-pointer"
          >
            Не сегодня, убери на пару дней
          </button>
        </div>
      </div>
    </div>
  );
};

/** Полноэкранный слайд для одиночной ленты Сходок (snap-y) */
export const PersonalDraftNoteReel: React.FC<{
  user?: DraftCardUser;
  onCreateFromDraft: (req: MeetupCreateRequest) => void;
  onDismiss: () => void;
}> = ({ user, onCreateFromDraft, onDismiss }) => (
  <section className="h-full w-full snap-start snap-always p-3 overflow-y-auto no-scrollbar flex flex-col">
    <PersonalDraftNoteCard user={user} onCreateFromDraft={onCreateFromDraft} onDismiss={onDismiss} />
  </section>
);
