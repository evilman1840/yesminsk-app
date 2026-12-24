import React, { useEffect, useRef, useState } from 'react';
import { X, Send } from 'lucide-react';
import {
  type ActivityGoal,
  type AnyaPlasterPublic,
  type PlasterTabKey,
  type UserProfile,
  commonGoalIds,
  goalsOf
} from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { useOpenUser } from '../../context/openUser';
import { formatUserAreaLabel } from '../../config/belarusCities';
import { PhoenixWingIcon } from './AnyaPlasterOverlay';

function pairSeed(viewerId?: number, targetId?: number): number {
  const a = Number(viewerId || 101) >>> 0;
  const b = Number(targetId || 709) >>> 0;
  let h = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b ^ 0x7f4a7c15, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

function pickBySeed<T>(arr: T[], seed: number, offset = 0): T {
  return arr[(seed + offset) % arr.length];
}

export interface PairSynergyPreview {
  line: string;
  note: string;
  starter: string;
  sharedChips: string[];
}

const ACTIVITY_HUMAN_LINES: Record<string, { chip: string; lines: string[] }> = {
  'Кофе и разговоры': {
    chip: '☕ Кофе и разговоры',
    lines: [
      'Оба любите посидеть за кофе и поболтать',
      'У вас общее: оба любите кофе и живой разговор'
    ]
  },
  'Прогулки по городу': {
    chip: '🚶 Прогулки по городу',
    lines: [
      'Оба любите просто погулять пешком по городу',
      'Обоим нравятся неспешные прогулки по городу'
    ]
  },
  'Кафе и рестораны': {
    chip: '🍽️ Кафе и рестораны',
    lines: ['Оба любите сходить в уютное кафе или ресторан']
  },
  'Настольные игры': {
    chip: '🎲 Настолки',
    lines: [
      'Оба любите настолки - есть во что собраться',
      'У вас общее: оба любите поиграть в настолки'
    ]
  },
  'Кино': {
    chip: '🎬 Кино',
    lines: ['Оба любите ходить в кино и обсуждать фильмы']
  },
  'Выставки и музеи': {
    chip: '🖼️ Выставки и музеи',
    lines: ['У вас общее: обоим интересны выставки и музеи']
  },
  'Театр и выступления': {
    chip: '🎭 Театр',
    lines: ['У вас общее: оба любите театр и выступления']
  },
  'Концерты': {
    chip: '🎵 Концерты',
    lines: ['У вас общее: оба любите ходить на концерты']
  },
  'Бары': {
    chip: '🍹 Бары',
    lines: ['Оба не против заглянуть вечером в хороший бар']
  },
  'Вечеринки и танцы': {
    chip: '🪩 Вечеринки и танцы',
    lines: ['Оба любите выбраться потанцевать и повеселиться']
  },
  'Спорт и тренировки': {
    chip: '🏃 Спорт',
    lines: ['Оба за спорт и тренировки, а не сидеть дома']
  },
  'Горнолыжка': {
    chip: '⛷️ Горнолыжка',
    lines: ['Оба катаетесь - можно вместе съездить на склон']
  },
  'Велосипед': {
    chip: '🚲 Велосипед',
    lines: ['У вас общее: оба любите кататься на велике']
  },
  'Походы и прогулки на природе': {
    chip: '🌲 Прогулки на природе',
    lines: ['Оба любите выбираться погулять на природу']
  },
  'Поездки за город': {
    chip: '🚌 Поездки за город',
    lines: ['Обоим нравится выбираться в поездки за город']
  },
  'Прогулки с собаками': {
    chip: '🐾 Прогулки с собаками',
    lines: ['У вас общее: оба любите гулять с собаками']
  },
  'Творческие занятия и мастер-классы': {
    chip: '🎨 Мастер-классы',
    lines: ['Обоим интересны творчество и мастер-классы']
  },
  'Новые и необычные занятия': {
    chip: '✨ Попробовать новое',
    lines: ['Оба любите пробовать в городе что-то новое']
  }
};

const TOPIC_HUMAN_LINES: Record<string, { chip: string; line: string }> = {
  'Смешные истории и повседневная жизнь': {
    chip: '💬 Юмор и истории из жизни',
    line: 'Оба любите посмеяться и простые разговоры о жизни'
  },
  'Кино, сериалы, музыка и книги': {
    chip: '💬 Фильмы, музыка и книги',
    line: 'У обоих есть что обсудить из кино, музыки и книг'
  },
  'Путешествия и новые места': {
    chip: '💬 Поездки и новые места',
    line: 'Обоим нравится говорить про поездки и новые места'
  },
  'Увлечения и творчество': {
    chip: '💬 Хобби и творчество',
    line: 'Обоим интересно поболтать про хобби и увлечения'
  },
  'Работа, бизнес и проекты': {
    chip: '💬 Работа и свои проекты',
    line: 'Обоим интересно поболтать про работу и проекты'
  },
  'Технологии и наука': {
    chip: '💬 Технологии и наука',
    line: 'У вас общее: обоим интересны технологии и наука'
  },
  'Отношения, чувства и личный опыт': {
    chip: '💬 Разговоры по душам',
    line: 'Оба любите тёплые и честные разговоры по душам'
  },
  'Жизнь, ценности и философские вопросы': {
    chip: '💬 Разговоры о жизни и смысле',
    line: 'Обоим близки глубокие разговоры о жизни'
  },
  'Понемногу обо всём': {
    chip: '💬 Обо всём понемногу',
    line: 'Оба легко поддержите разговор на любую живую тему'
  }
};

/**
 * Честный и простой разговорный блок «Ты ✦ Фото»:
 * - Пишет СТРОГО про то, что реально совпало у ОБОИХ (никаких собак, настолок или термосов,
 *   если они отмечены только у одного человека!).
 * - Только простой человеческий язык, как говорят обычные люди в жизни, без копирайтерских штампов.
 */
export function buildQuickSynergyPreview(
  user: UserProfile,
  myGoals?: ActivityGoal[],
  viewer?: Partial<UserProfile>
): PairSynergyPreview {
  const name = user.firstName || 'собеседник';
  const seed = pairSeed(viewer?.telegramId, user.telegramId);
  const starterTip =
    (user.anyaPlaster?.key?.starterTip || '').trim() ||
    (user.questionnaire?.activities?.length
      ? `Предложи выбраться вместе: ${user.questionnaire.activities.slice(0, 2).join(' или ').toLowerCase()}.`
      : 'Напиши пару простых слов и предложи встретиться.');

  const sharedChips: string[] = [];
  const linePool: string[] = [];

  // 1. Один и тот же район города
  const myArea = viewer?.areaName && viewer.areaName !== viewer?.cityName ? viewer.areaName.trim() : '';
  const theirArea = user.areaName && user.areaName !== user.cityName ? user.areaName.trim() : '';
  if (myArea && theirArea && myArea === theirArea) {
    sharedChips.push(`📍 Один район: ${myArea}`);
    linePool.push(
      pickBySeed(
        [
          `Живёте в одном районе (${myArea}) - легко пересечься`,
          `Вы соседи по району (${myArea}) - далеко ехать не надо`
        ],
        seed
      )
    );
  }

  // 2. Редкие конкретные хобби в тексте ОБОИХ (строго когда упоминают ОБА!)
  const myFreeText = [viewer?.bio, ...(viewer?.questionnaire?.activities || [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const theirFreeText = [
    user.bio,
    user.anyaPlaster?.plasterPhrase,
    user.anyaPlaster?.vibe?.title,
    user.anyaPlaster?.key?.title,
    user.anyaPlaster?.key?.starterTip,
    ...(user.questionnaire?.activities || [])
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (/(каток|коньк|хокке)/i.test(myFreeText) && /(каток|коньк|хокке)/i.test(theirFreeText)) {
    sharedChips.push('⛸️ Каток');
    linePool.push('У вас общее: оба любите выбраться на каток');
  }
  if (/(баня|баню|саун)/i.test(myFreeText) && /(баня|баню|саун)/i.test(theirFreeText)) {
    sharedChips.push('🌿 Баня');
    linePool.push('У вас общее: оба любите хорошую баню');
  }
  if (/(бильярд|боулинг)/i.test(myFreeText) && /(бильярд|боулинг)/i.test(theirFreeText)) {
    sharedChips.push('🎱 Бильярд');
    linePool.push('У вас общее: оба любите поиграть в бильярд');
  }
  if (
    /(падел|пинг-понг|теннис)/i.test(myFreeText) &&
    /(падел|пинг-понг|теннис)/i.test(theirFreeText)
  ) {
    sharedChips.push('🎾 Теннис / падел');
    linePool.push('У вас общее: оба любите поиграть с ракеткой');
  }
  if (/(квиз|мозгобойн|чгк)/i.test(myFreeText) && /(квиз|мозгобойн|чгк)/i.test(theirFreeText)) {
    sharedChips.push('🧠 Квизы');
    linePool.push('Оба ходите на квизы - можно в одну команду');
  }

  // 3. Точные совпадения занятий из подробной анкеты (activities у ОБОИХ)
  const myActs = new Set<string>(viewer?.questionnaire?.activities || []);
  const sharedActs = (user.questionnaire?.activities || []).filter((a) => myActs.has(a));

  if (sharedActs.includes('Кофе и разговоры') && sharedActs.includes('Прогулки по городу')) {
    linePool.push(
      pickBySeed(
        [
          'Оба любите взять кофе и просто пойти погулять',
          'У вас общее: прогулки пешком и кофе за разговором'
        ],
        seed,
        1
      )
    );
  }

  for (const act of sharedActs) {
    const meta = ACTIVITY_HUMAN_LINES[act];
    if (meta) {
      if (!sharedChips.includes(meta.chip)) sharedChips.push(meta.chip);
      linePool.push(pickBySeed(meta.lines, seed, sharedChips.length));
    }
  }

  // 4. Совпавшие темы разговоров (sharedAnswers.topics или пересечение questionnaire.topics)
  const myTopics = new Set<string>(viewer?.questionnaire?.topics || []);
  const sharedTopics =
    user.sharedAnswers?.topics?.length
      ? user.sharedAnswers.topics
      : (user.questionnaire?.topics || []).filter((t) => myTopics.has(t));

  for (const t of sharedTopics) {
    const meta = TOPIC_HUMAN_LINES[t];
    if (meta) {
      if (!sharedChips.includes(meta.chip)) sharedChips.push(meta.chip);
      linePool.push(meta.line);
    }
  }

  // 5. Совпавший размер компании (Вдвоём / Втроём-вчетвером)
  const myComp = new Set<string>(viewer?.questionnaire?.companySizes || []);
  const sharedComp =
    user.sharedAnswers?.companySizes?.length
      ? user.sharedAnswers.companySizes
      : (user.questionnaire?.companySizes || []).filter((c) => myComp.has(c));

  if (sharedComp.includes('Вдвоём')) {
    sharedChips.push('👥 Комфортно вдвоём');
    linePool.push('Обоим комфортнее встретиться вдвоём, без толпы');
  } else if (sharedComp.includes('Втроём-вчетвером')) {
    sharedChips.push('👥 Маленькая компания 3-4 чел.');
    linePool.push('Обоим ближе небольшая компания на 3-4 человека');
  }

  if (viewer?.goesWith && user.goesWith && viewer.goesWith === user.goesWith) {
    if (user.goesWith === 'kids') {
      sharedChips.push('👨‍👩‍👧 С детьми');
      linePool.push('Оба ходите с детьми - легко погулять вместе');
    } else if (user.goesWith === 'couple') {
      sharedChips.push('💑 Парой');
      linePool.push('Оба ходите парой - можно собраться парами');
    } else if (user.goesWith === 'solo' && !sharedComp.includes('Вдвоём')) {
      sharedChips.push('🙂 Без своей компании');
      linePool.push('Оба обычно выбираетесь сами, без готовой компании');
    }
  }

  // 6. Совпавшие желания / ритм отдыха / цели в ГУЛЯЙ!
  const myWants = new Set<string>(viewer?.questionnaire?.wants || []);
  const sharedWants = (user.questionnaire?.wants || []).filter((w) => myWants.has(w));
  if (sharedWants.includes('Чаще выбираться из дома')) {
    sharedChips.push('🚪 Чаще выбираться из дома');
    linePool.push('Оба сейчас хотите почаще выбираться из дома');
  }
  if (sharedWants.includes('Открыть интересные места города')) {
    sharedChips.push('🗺️ Новые места города');
    linePool.push('Оба хотите открывать новые места в городе');
  }

  const myIntentions = new Set<string>(viewer?.questionnaire?.intentions || []);
  const sharedIntentions = (user.questionnaire?.intentions || []).filter((i) => myIntentions.has(i));
  if (
    sharedIntentions.includes('Друзей для регулярного общения') ||
    sharedWants.includes('Найти постоянную компанию')
  ) {
    sharedChips.push('🤝 Дружба надолго');
    linePool.push('Оба ищете постоянных друзей, а не встречу на раз');
  }

  const myRest = new Set<string>(viewer?.questionnaire?.restStyles || []);
  const sharedRest = (user.questionnaire?.restStyles || []).filter((r) => myRest.has(r));
  if (sharedRest.includes('Спокойно посидеть и поговорить') || sharedRest.includes('Прогуляться без спешки')) {
    sharedChips.push('🌿 Спокойный темп без суеты');
    linePool.push('Обоим ближе спокойный отдых без спешки и суеты');
  }

  // 7. Оба уже ходят на живые сходки ГУЛЯЙ!
  if ((viewer?.attendedCount || 0) > 0 && (user.attendedCount || 0) > 0) {
    sharedChips.push('✨ Оба бывали на сходках');
    linePool.push('Оба уже ходите на живые сходки ГУЛЯЙ!');
  }

  // 8. Взаимный интерес к серьёзным отношениям
  if (user.mutualSerious) {
    sharedChips.push('❤️ Взаимно: серьёзные отношения');
    linePool.push('Оба открыты и к дружбе, и к серьёзным отношениям');
  }

  // 9. Базовые общие цели (добавляем только если эта тема ещё не добавлена из подробной анкеты)
  const commonIds = new Set(commonGoalIds(user, myGoals));
  const sharedGoals = goalsOf(user).filter((g) => commonIds.has(g.id));
  const GOAL_EQUIV_SUBSTR: Record<string, string[]> = {
    walk: ['прогулки'],
    cafe_bar: ['кофе', 'бары', 'еда'],
    expo_cinema: ['кино', 'выставки', 'театр', 'концерты'],
    boardgames: ['настольные'],
    sport: ['спорт'],
    trip_outdoors: ['природа', 'поездки']
  };
  for (const g of sharedGoals) {
    const label = `${g.emoji} ${g.label}`;
    const equivs = GOAL_EQUIV_SUBSTR[g.id] || [g.label.slice(0, 5).toLowerCase()];
    const alreadyCovered = sharedChips.some((c) => {
      const low = c.toLowerCase();
      return equivs.some((eq) => low.includes(eq));
    });
    if (!alreadyCovered) {
      sharedChips.push(label);
    }
  }

  if (linePool.length === 0 && sharedGoals.length > 0) {
    const hasWalk = commonIds.has('walk');
    const hasCafe = commonIds.has('cafe_bar');
    const hasExpo = commonIds.has('expo_cinema');
    const hasBoard = commonIds.has('boardgames');
    const hasSport = commonIds.has('sport');
    const hasTrip = commonIds.has('trip_outdoors');

    if (hasWalk && hasCafe) {
      linePool.push(
        pickBySeed(
          [
            'У вас совпали прогулки по городу и кафе',
            'Оба любите погулять пешком и зайти на кофе'
          ],
          seed
        )
      );
    }
    if (hasCafe && hasExpo) linePool.push('У вас совпали кафе, выставки и кино');
    if (hasWalk && hasTrip) linePool.push('Оба любите прогулки и поездки на природу');
    if (hasWalk && hasSport) linePool.push('У вас совпали прогулки и активный отдых');
    if (hasBoard) linePool.push('У вас общее: оба любите настолки');
    if (hasSport) linePool.push('У вас общее: оба за спорт и велик');
    if (hasExpo) linePool.push('У вас общее: оба любите выставки и кино');
    if (hasTrip) linePool.push('У вас общее: оба любите природу и за город');
    if (hasWalk) linePool.push('У вас общее: оба любите погулять по городу');
    if (hasCafe) linePool.push('У вас общее: оба любите посидеть в кафе или баре');
  }

  const uniqueLines = [...new Set(linePool)];
  const chosenLine =
    uniqueLines.length > 0
      ? pickBySeed(uniqueLines, seed)
      : user.cityName
      ? `Вы из одного города (${user.cityName}) и ищете живую компанию`
      : 'Вы из одного города и ищете живую компанию';

  const countWord =
    sharedChips.length % 10 >= 2 &&
    sharedChips.length % 10 <= 4 &&
    (sharedChips.length % 100 < 10 || sharedChips.length % 100 >= 20)
      ? 'пункта'
      : 'пунктов';

  const note =
    sharedChips.length >= 2
      ? `У вас совпало ${sharedChips.length} ${countWord} в анкетах - проще всего написать и предложить то, что нравится обоим.`
      : sharedChips.length === 1
      ? 'У вас совпал понятный общий интерес - отличный повод просто написать и предложить встретиться.'
      : 'Вы из одного города и ищете живое общение - загляни в закладки анкеты, там есть подсказка, с чего начать.';

  return {
    line: chosenLine,
    note,
    starter: starterTip,
    sharedChips: sharedChips.slice(0, 8)
  };
}

interface AnyaPlasterSheetProps {
  user: UserProfile;
  plaster: AnyaPlasterPublic;
  initialTab: PlasterTabKey;
  isOwnPreview?: boolean;
  onClose: () => void;
  onWave?: () => void;
  onOpenWingInfo?: () => void;
  onOpenFullProfile?: () => void;
}

export const AnyaPlasterSheet: React.FC<AnyaPlasterSheetProps> = ({
  user,
  plaster,
  initialTab,
  isOwnPreview = false,
  onClose,
  onWave,
  onOpenWingInfo,
  onOpenFullProfile
}) => {
  const openUserById = useOpenUser();

  const availableTabs: {
    key: PlasterTabKey;
    label: string;
    dot: string;
    glyph: string;
    activeBg: string;
    activeText: string;
    activeBorder: string;
    activeShadow: string;
  }[] = [];

  if (plaster.vibe && plaster.vibe.visible !== false) {
    availableTabs.push({
      key: 'vibe',
      label: 'Мой вайб',
      dot: '#EF7E5A',
      glyph: '✦',
      activeBg: 'linear-gradient(160deg, #EC7754 0%, #CC4B2A 100%)',
      activeText: '#FFFDF9',
      activeBorder: 'rgba(255,240,226,0.35)',
      activeShadow: '0 3px 10px rgba(217,92,60,0.30)'
    });
  }
  if (plaster.unmasked?.include && plaster.unmasked.visible !== false) {
    availableTabs.push({
      key: 'unmasked',
      label: 'Я без маски',
      dot: '#8EB693',
      glyph: '🩹',
      activeBg: 'linear-gradient(160deg, #84AD89 0%, #58815E 100%)',
      activeText: '#FFFDF9',
      activeBorder: 'rgba(240,255,242,0.32)',
      activeShadow: '0 3px 10px rgba(91,123,104,0.30)'
    });
  }
  if (plaster.key && plaster.key.visible !== false) {
    availableTabs.push({
      key: 'key',
      label: 'Ключ ко мне',
      dot: '#F9CE69',
      glyph: '🗝',
      activeBg: 'linear-gradient(160deg, #F8CB64 0%, #DD9E27 100%)',
      activeText: '#24170B',
      activeBorder: 'rgba(255,251,228,0.55)',
      activeShadow: '0 3px 10px rgba(226,160,63,0.28)'
    });
  }

  const [tab, setTab] = useState<PlasterTabKey>(() =>
    availableTabs.some((t) => t.key === initialTab) ? initialTab : availableTabs[0]?.key || 'vibe'
  );
  const [dragY, setDragY] = useState(0);
  const [swipeX, setSwipeX] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [anyaAnswer, setAnyaAnswer] = useState('');
  const [askError, setAskError] = useState('');

  useEffect(() => {
    setTab(availableTabs.some((t) => t.key === initialTab) ? initialTab : availableTabs[0]?.key || 'vibe');
  }, [initialTab]);

  const handleJumpToFullProfile = () => {
    if (isOwnPreview) return;
    telegramService.haptic('selection');
    onClose();
    if (onOpenFullProfile) onOpenFullProfile();
    else openUserById(user.telegramId);
  };

  // Смахивание шторки вниз за шапку
  const onHeaderTouchStart = (clientY: number) => {
    dragStartYRef.current = clientY;
  };
  const onHeaderTouchMove = (clientY: number) => {
    if (dragStartYRef.current === null) return;
    const dy = Math.max(0, clientY - dragStartYRef.current);
    setDragY(dy);
  };
  const onHeaderTouchEnd = (clientY: number) => {
    if (dragStartYRef.current === null) return;
    const dy = clientY - dragStartYRef.current;
    dragStartYRef.current = null;
    if (dy > 62) {
      telegramService.haptic('light');
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  // Горизонтальный свайп влево/вправо между ярлычками
  const onCardSwipeStart = (clientX: number, clientY: number) => {
    swipeStartRef.current = { x: clientX, y: clientY };
  };
  const onCardSwipeMove = (clientX: number, clientY: number) => {
    if (!swipeStartRef.current || availableTabs.length < 2) return;
    const dx = clientX - swipeStartRef.current.x;
    const dy = clientY - swipeStartRef.current.y;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      setSwipeX(dx * 0.28);
    }
  };
  const onCardSwipeEnd = (clientX: number, clientY: number) => {
    if (!swipeStartRef.current) return;
    const dx = clientX - swipeStartRef.current.x;
    const dy = clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    setSwipeX(0);
    if (availableTabs.length > 1 && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      const idx = availableTabs.findIndex((t) => t.key === tab);
      const nextIdx = dx < 0 ? Math.min(availableTabs.length - 1, idx + 1) : Math.max(0, idx - 1);
      if (nextIdx !== idx && availableTabs[nextIdx]) {
        telegramService.haptic('selection');
        setTab(availableTabs[nextIdx].key);
      }
    }
  };

  const sendQuestion = async (qText?: string) => {
    const q = (qText ?? question).trim();
    if (!q || asking) return;
    telegramService.haptic('light');
    setAsking(true);
    setAskError('');
    try {
      const res = await api.askAnyaAboutUser(user.telegramId, q);
      setAnyaAnswer(res.answer);
      setQuestion('');
    } catch (e: any) {
      setAskError(e?.message || 'Аня сейчас занята, попробуй ещё раз');
    } finally {
      setAsking(false);
    }
  };

  const quickQuestions = [
    'С какого повода лучше начать общение?',
    'Комфортнее вдвоём или компанией?'
  ];

  return (
    <div
      className="fixed inset-0 z-[84] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Узнай мои ценности и границы"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[88vh] bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border flex flex-col overflow-hidden shadow-2xl"
        style={{
          paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragStartYRef.current !== null ? 'none' : 'transform 0.2s cubic-bezier(0.2, 1, 0.3, 1)'
        }}
      >
        {/* Зона смахивания вниз: только чистая полоска-ручка + шапка с кнопкой «Вся анкета ›» */}
        <div
          className="shrink-0 touch-none select-none"
          onTouchStart={(e) => onHeaderTouchStart(e.touches[0].clientY)}
          onTouchMove={(e) => onHeaderTouchMove(e.touches[0].clientY)}
          onTouchEnd={(e) => onHeaderTouchEnd(e.changedTouches[0].clientY)}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && !(e.target as HTMLElement).closest('button')) {
              e.currentTarget.setPointerCapture(e.pointerId);
              onHeaderTouchStart(e.clientY);
            }
          }}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse') onHeaderTouchMove(e.clientY);
          }}
          onPointerUp={(e) => {
            if (e.pointerType === 'mouse') onHeaderTouchEnd(e.clientY);
          }}
        >
          <div className="w-10 h-1 rounded-full bg-zine-border mx-auto mt-2.5" />

          <header className="px-4 pt-2 pb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {!isOwnPreview ? (
                <button
                  type="button"
                  onClick={handleJumpToFullProfile}
                  className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer active:opacity-80"
                >
                  <img
                    src={user.avatarUrl}
                    alt={user.firstName}
                    className="w-9 h-9 rounded-full object-cover border border-zine-border shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <h3 className="font-serif font-bold text-[18px] leading-tight truncate">
                        {user.firstName}
                        {user.age ? <span className="font-sans font-medium text-zine-inkMuted">, {user.age}</span> : null}
                      </h3>
                    </div>
                    <p className="text-[11.5px] font-semibold text-zine-inkMuted truncate">
                      📍 {formatUserAreaLabel(user)}
                    </p>
                  </div>
                </button>
              ) : (
                <div className="min-w-0">
                  <p className="text-cap font-bold text-zine-inkMuted uppercase tracking-wide">Как видят гости</p>
                  <h3 className="font-serif font-bold text-title truncate">
                    {user.firstName}
                    {user.age ? <span className="font-sans font-medium text-zine-inkMuted">, {user.age}</span> : null}
                  </h3>
                </div>
              )}

              {plaster.hasOpennessWing && (
                <button
                  type="button"
                  onClick={() => onOpenWingInfo?.()}
                  aria-label="Значок открытости с крылом"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-zine-terracotta/10 cursor-pointer shrink-0"
                >
                  <PhoenixWingIcon size={21} className="align-middle" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isOwnPreview && (
                <button
                  type="button"
                  onClick={handleJumpToFullProfile}
                  className="h-8 px-3 rounded-full bg-zine-card border border-zine-terracotta/40 text-zine-terracotta text-[12px] font-extrabold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
                >
                  <span>Вся анкета</span>
                  <span aria-hidden="true">›</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть"
                className="w-9 h-9 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X size={19} />
              </button>
            </div>
          </header>
        </div>

        {/* Единый переключатель глав строго в ОДНУ строку */}
        {availableTabs.length > 1 && (
          <div
            role="tablist"
            className="mx-4 mb-2.5 p-1 rounded-2xl bg-zine-card border border-zine-border flex items-center gap-1 shrink-0"
          >
            {availableTabs.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    telegramService.haptic('light');
                    setTab(t.key);
                  }}
                  className="flex-[1_1_auto] min-w-0 h-[38px] px-1.5 rounded-xl text-[12.2px] font-extrabold tracking-[-0.015em] whitespace-nowrap flex items-center justify-center gap-1 cursor-pointer active:scale-[0.98] transition-all"
                  style={
                    active
                      ? {
                          background: t.activeBg,
                          color: t.activeText,
                          border: `1px solid ${t.activeBorder}`,
                          boxShadow: t.activeShadow
                        }
                      : {
                          background: 'transparent',
                          border: '1px solid transparent'
                        }
                  }
                >
                  {active ? (
                    <span aria-hidden="true" className="text-[11.5px] leading-none shrink-0">
                      {t.glyph}
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-[6.5px] h-[6.5px] rounded-full shrink-0"
                      style={{ background: t.dot }}
                    />
                  )}
                  <span className={active ? '' : 'text-zine-inkMuted'}>{t.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Свайпаемое содержимое выбранной закладки */}
        <div
          className="flex-1 overflow-y-auto px-4 pb-3 space-y-2.5"
          onTouchStart={(e) => onCardSwipeStart(e.touches[0].clientX, e.touches[0].clientY)}
          onTouchMove={(e) => onCardSwipeMove(e.touches[0].clientX, e.touches[0].clientY)}
          onTouchEnd={(e) => onCardSwipeEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY)}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && !(e.target as HTMLElement).closest('button,input')) {
              e.currentTarget.setPointerCapture(e.pointerId);
              onCardSwipeStart(e.clientX, e.clientY);
            }
          }}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse') onCardSwipeMove(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (e.pointerType === 'mouse') onCardSwipeEnd(e.clientX, e.clientY);
          }}
        >
          <div
            style={{
              transform: swipeX !== 0 ? `translateX(${swipeX}px)` : undefined,
              transition: swipeStartRef.current ? 'none' : 'transform 0.18s ease'
            }}
          >
            {tab === 'vibe' && plaster.vibe && (
              <div className="rounded-zine bg-zine-cardElevated border border-zine-border p-4 space-y-3">
                {plaster.vibe.ticketStamp && (
                  <div className="rounded-xl px-3.5 py-2 border border-dashed border-zine-terracotta/65 bg-zine-terracotta/10 flex items-center justify-between gap-2">
                    <span className="text-cap font-extrabold uppercase tracking-wider text-zine-terracotta">
                      🎟 Мой вайб
                    </span>
                    <span className="font-hand text-[22px] leading-none text-zine-ink -rotate-1">
                      {plaster.vibe.ticketStamp}
                    </span>
                  </div>
                )}
                <h4 className="font-serif font-bold text-[18px] leading-snug">{plaster.vibe.title}</h4>
                <p className="text-body text-zine-ink/90">{plaster.vibe.body}</p>
                {plaster.vibe.traits.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {plaster.vibe.traits.map((tr) => (
                      <div key={tr} className="rounded-xl bg-zine-card px-3 py-2 text-sm2 font-medium text-zine-ink">
                        {tr}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'unmasked' && plaster.unmasked?.include && (
              <div className="rounded-zine bg-zine-cardElevated border border-zine-border p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src={user.avatarUrl}
                    alt={user.firstName}
                    className="w-12 h-12 rounded-full object-cover border-2 border-zine-sage shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-zine-sage/15 text-zine-sage text-cap font-bold">
                      🩹 Я без маски
                    </span>
                    <p className="text-cap text-zine-inkMuted mt-0.5">Честная грань без парадной витрины</p>
                  </div>
                </div>
                <h4 className="font-serif font-bold text-[18px] leading-snug">{plaster.unmasked.title}</h4>
                {plaster.unmasked.facet1Text && (
                  <div className="rounded-xl bg-zine-card border-l-[3px] border-zine-sage px-3 py-2.5 text-sm2">
                    {plaster.unmasked.facet1Label && <b className="block mb-0.5">{plaster.unmasked.facet1Label}</b>}
                    <span>{plaster.unmasked.facet1Text}</span>
                  </div>
                )}
                {plaster.unmasked.facet2Text && (
                  <div className="rounded-xl bg-zine-card border-l-[3px] border-zine-sage px-3 py-2.5 text-sm2">
                    {plaster.unmasked.facet2Label && <b className="block mb-0.5">{plaster.unmasked.facet2Label}</b>}
                    <span>{plaster.unmasked.facet2Text}</span>
                  </div>
                )}
                {plaster.unmasked.warmTruth && (
                  <p className="text-sm2 font-semibold text-zine-ink pt-0.5">🫶 {plaster.unmasked.warmTruth}</p>
                )}
              </div>
            )}

            {tab === 'key' && plaster.key && (
              <div className="rounded-zine bg-[#26201D] text-[#F5EDE4] border border-[#3D332E] overflow-hidden">
                <div className="w-full aspect-[16/9] bg-[#1A1512] overflow-hidden">
                  <img
                    src={`/anya-plaster/postcards/${plaster.key.illustrationTheme || 'coffee_window'}.webp`}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 space-y-2.5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F7D388]/15 text-[#F7D388] text-cap font-bold">
                    🗝 Ключ ко мне
                  </span>
                  <h4 className="font-serif font-bold text-[18px] leading-snug text-[#FFFDF9]">{plaster.key.title}</h4>
                  <p className="text-body text-[#F5EDE4]/90">{plaster.key.body}</p>
                  {plaster.key.starterTip && (
                    <div className="rounded-xl bg-white/10 px-3 py-2.5 text-sm2 text-[#FFFDF9]">
                      <b className="text-[#F7D388]">С чего начать: </b>
                      {plaster.key.starterTip}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ТОЛЬКО ОДНА аккуратная подсказка про свайпы строго в одну строку */}
          {availableTabs.length > 1 && (
            <p className="text-center text-[11px] font-semibold text-zine-inkMuted select-none whitespace-nowrap pt-0.5">
              ← листай ярлыки свайпом · смахни вниз →
            </p>
          )}

          {/* Живой блок «Спросить Аню анонимно» */}
          {askOpen && !isOwnPreview && (
            <div className="rounded-zine bg-zine-card border border-zine-border p-3.5 space-y-2.5">
              <div className="flex items-center gap-2">
                <img
                  src="/anya-plaster/anya-avatar.webp"
                  alt="Аня"
                  className="w-7 h-7 rounded-full object-cover border border-zine-terracotta shrink-0"
                />
                <span className="text-sm2 font-bold">Аня ответит анонимно по этой анкете</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={asking}
                    onClick={() => void sendQuestion(q)}
                    className="px-2.5 py-1.5 rounded-full bg-zine-cardElevated border border-zine-border text-cap font-semibold text-zine-ink cursor-pointer active:scale-[0.98]"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void sendQuestion();
                  }}
                  placeholder="Напиши короткий вопрос Ане..."
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-zine-cardElevated border border-zine-border text-sm2 text-zine-ink"
                />
                <button
                  type="button"
                  disabled={asking || !question.trim()}
                  onClick={() => void sendQuestion()}
                  aria-label="Отправить вопрос Ане"
                  className="w-11 min-h-[44px] rounded-xl bg-zine-terracotta text-white flex items-center justify-center disabled:opacity-45 cursor-pointer"
                >
                  <Send size={18} />
                </button>
              </div>
              {asking && <p className="text-cap text-zine-inkMuted animate-pulse">Аня смотрит анкету и формулирует ответ...</p>}
              {askError && <p className="text-cap text-zine-terracotta font-semibold">{askError}</p>}
              {anyaAnswer && (
                <div className="rounded-xl bg-zine-cardElevated border border-zine-terracotta/30 p-3 text-sm2 text-zine-ink">
                  {anyaAnswer}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Кнопки внизу */}
        {!isOwnPreview && (
          <footer className="px-4 pt-2 flex flex-col gap-2 shrink-0 border-t border-zine-border/70">
            {onWave && (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('medium');
                  onClose();
                  onWave();
                }}
                className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body active:scale-[0.98] transition-transform cursor-pointer"
              >
                👋 Пообщаться
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                setAskOpen((v) => !v);
              }}
              className="w-full min-h-[44px] px-3 rounded-zine-sm bg-zine-cardElevated border border-zine-border text-zine-ink font-bold text-sm2 flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
            >
              <img
                src="/anya-plaster/anya-avatar.webp"
                alt=""
                className="w-6 h-6 rounded-full object-cover border border-zine-terracotta/60 shrink-0"
              />
              <span>Спросить Аню анонимно</span>
            </button>
          </footer>
        )}
      </div>
    </div>
  );
};

/**
 * Шторка капсулы «Ты ✦ Фото»: живой разговорный прогноз с лёгким юмором без шаблонов,
 * смахивание вниз, кнопка «Вся анкета ›», «👋 Пообщаться» и «Спросить Аню анонимно».
 */
export const AnyaSynergySheet: React.FC<{
  user: UserProfile;
  viewer?: Partial<UserProfile>;
  viewerAvatarUrl?: string;
  myGoals?: ActivityGoal[];
  onClose: () => void;
  onWave?: () => void;
  onOpenFullProfile?: () => void;
}> = ({ user, viewer, viewerAvatarUrl, myGoals, onClose, onWave, onOpenFullProfile }) => {
  const openUserById = useOpenUser();
  const synergy = buildQuickSynergyPreview(user, myGoals, viewer);

  const [dragY, setDragY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [anyaAnswer, setAnyaAnswer] = useState('');
  const [askError, setAskError] = useState('');

  const handleJumpProfile = () => {
    telegramService.haptic('selection');
    onClose();
    if (onOpenFullProfile) onOpenFullProfile();
    else openUserById(user.telegramId);
  };

  const onHeaderTouchStart = (y: number) => {
    dragStartYRef.current = y;
  };
  const onHeaderTouchMove = (y: number) => {
    if (dragStartYRef.current === null) return;
    setDragY(Math.max(0, y - dragStartYRef.current));
  };
  const onHeaderTouchEnd = (y: number) => {
    if (dragStartYRef.current === null) return;
    const dy = y - dragStartYRef.current;
    dragStartYRef.current = null;
    if (dy > 60) {
      telegramService.haptic('light');
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  const sendQuestion = async (qText?: string) => {
    const q = (qText ?? question).trim();
    if (!q || asking) return;
    telegramService.haptic('light');
    setAsking(true);
    setAskError('');
    try {
      const res = await api.askAnyaAboutUser(user.telegramId, q);
      setAnyaAnswer(res.answer);
      setQuestion('');
    } catch (e: any) {
      setAskError(e?.message || 'Аня сейчас занята, попробуй чуть позже');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[84] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Ты и ${user.firstName}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[86vh] bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border flex flex-col overflow-hidden shadow-2xl"
        style={{
          paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragStartYRef.current !== null ? 'none' : 'transform 0.2s cubic-bezier(0.2, 1, 0.3, 1)'
        }}
      >
        <div
          className="shrink-0 touch-none select-none"
          onTouchStart={(e) => onHeaderTouchStart(e.touches[0].clientY)}
          onTouchMove={(e) => onHeaderTouchMove(e.touches[0].clientY)}
          onTouchEnd={(e) => onHeaderTouchEnd(e.changedTouches[0].clientY)}
        >
          <div className="w-10 h-1 rounded-full bg-zine-border mx-auto mt-2.5" />
          <header className="px-4 pt-2.5 pb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleJumpProfile}
              className="flex items-center gap-3 min-w-0 text-left cursor-pointer active:opacity-80"
            >
              <div className="relative w-12 h-8 shrink-0">
                {viewerAvatarUrl ? (
                  <img
                    src={viewerAvatarUrl}
                    alt="Ты"
                    className="absolute left-0 top-0 w-8 h-8 rounded-full object-cover border-2 border-zine-cardElevated"
                  />
                ) : (
                  <span className="absolute left-0 top-0 w-8 h-8 rounded-full bg-[#E8CFAF] text-[#3D2718] text-[10.5px] font-extrabold flex items-center justify-center border-2 border-zine-cardElevated">
                    Ты
                  </span>
                )}
                <img
                  src={user.avatarUrl}
                  alt={user.firstName}
                  className="absolute left-[18px] top-0 w-8 h-8 rounded-full object-cover border-2 border-zine-cardElevated"
                />
                <span className="absolute left-[14px] -bottom-0.5 w-4 h-4 rounded-full bg-zine-terracotta text-white text-[9px] flex items-center justify-center border border-zine-cardElevated">
                  ✦
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-cap font-extrabold uppercase tracking-wide text-zine-terracotta">
                  Ты и {user.firstName}
                </p>
                <h3 className="font-serif font-bold text-[17px] leading-snug truncate">
                  Что у вас общего
                </h3>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleJumpProfile}
                className="h-8 px-3 rounded-full bg-zine-card border border-zine-terracotta/40 text-zine-terracotta text-[12px] font-extrabold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
              >
                <span>Вся анкета</span>
                <span aria-hidden="true">›</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть"
                className="w-9 h-9 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X size={19} />
              </button>
            </div>
          </header>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-3 space-y-3">
          <div className="rounded-zine bg-zine-cardElevated border border-zine-terracotta/30 p-3.5 space-y-2.5">
            <p className="font-serif font-bold text-[17px] leading-snug text-zine-ink">
              {synergy.line}
            </p>
            {synergy.sharedChips.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {synergy.sharedChips.map((ch) => (
                  <span
                    key={ch}
                    className="px-2.5 py-1 rounded-full bg-zine-mustard/15 border border-zine-mustard/45 text-cap font-bold text-zine-ink"
                  >
                    {ch}
                  </span>
                ))}
              </div>
            )}
            <div className="rounded-xl bg-zine-card p-3 text-sm2 leading-relaxed text-zine-ink">
              {synergy.note}
            </div>
            {synergy.starter && (
              <p className="text-sm2 text-zine-inkMuted leading-snug">
                💡 <b className="text-zine-ink">На что можно позвать:</b> {synergy.starter}
              </p>
            )}
          </div>

          {askOpen && (
            <div className="rounded-zine bg-zine-card border border-zine-border p-3.5 space-y-2.5">
              <div className="flex items-center gap-2">
                <img
                  src="/anya-plaster/anya-avatar.webp"
                  alt="Аня"
                  className="w-7 h-7 rounded-full object-cover border border-zine-terracotta shrink-0"
                />
                <span className="text-sm2 font-bold">Аня ответит анонимно по этой анкете</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['С какого повода лучше начать?', 'Легко ли завязать разговор?'].map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={asking}
                    onClick={() => void sendQuestion(q)}
                    className="px-2.5 py-1.5 rounded-full bg-zine-cardElevated border border-zine-border text-cap font-semibold text-zine-ink cursor-pointer active:scale-[0.98]"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void sendQuestion();
                  }}
                  placeholder="Напиши короткий вопрос Ане..."
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-zine-cardElevated border border-zine-border text-sm2 text-zine-ink"
                />
                <button
                  type="button"
                  disabled={asking || !question.trim()}
                  onClick={() => void sendQuestion()}
                  aria-label="Отправить вопрос Ане"
                  className="w-11 min-h-[44px] rounded-xl bg-zine-terracotta text-white flex items-center justify-center disabled:opacity-45 cursor-pointer"
                >
                  <Send size={18} />
                </button>
              </div>
              {asking && <p className="text-cap text-zine-inkMuted animate-pulse">Аня смотрит анкету...</p>}
              {askError && <p className="text-cap text-zine-terracotta font-semibold">{askError}</p>}
              {anyaAnswer && (
                <div className="rounded-xl bg-zine-cardElevated border border-zine-terracotta/30 p-3 text-sm2 text-zine-ink">
                  {anyaAnswer}
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="px-4 pt-2 flex flex-col gap-2 shrink-0 border-t border-zine-border/70">
          {onWave && (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('medium');
                onClose();
                onWave();
              }}
              className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body active:scale-[0.98] transition-transform cursor-pointer"
            >
              👋 Пообщаться
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              setAskOpen((v) => !v);
            }}
            className="w-full min-h-[44px] px-3 rounded-zine-sm bg-zine-cardElevated border border-zine-border text-zine-ink font-bold text-sm2 flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <img
              src="/anya-plaster/anya-avatar.webp"
              alt=""
              className="w-6 h-6 rounded-full object-cover border border-zine-terracotta/60 shrink-0"
            />
            <span>Спросить Аню анонимно</span>
          </button>
        </footer>
      </div>
    </div>
  );
};

export const OpennessWingSheet: React.FC<{
  hasOwnWing?: boolean;
  onStartInterview: () => void;
  onClose: () => void;
}> = ({ hasOwnWing = false, onStartInterview, onClose }) => (
  <div
    className="fixed inset-0 z-[85] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
    onClick={onClose}
    role="dialog"
    aria-modal="true"
    aria-label="Значок открытости с крылом"
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-md bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border px-5 pt-2.5 pb-6 space-y-3.5 shadow-2xl"
      style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="w-10 h-1 rounded-full bg-zine-border mx-auto" />
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-zine-terracotta/12 flex items-center justify-center shrink-0">
          <PhoenixWingIcon size={34} className="align-middle" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-cap font-extrabold uppercase tracking-wide text-zine-terracotta">Знак доверия ГУЛЯЙ!</p>
          <h3 className="font-serif font-bold text-title leading-tight">Значок открытости с крылом</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="w-10 h-10 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center cursor-pointer"
        >
          <X size={20} />
        </button>
      </div>
      <p className="text-body text-zine-ink/90">
        Этот человек уделил 2 минуты разговору с помощницей Аней: честно приоткрыл свой характер в закладках под пластырем и подтвердил уважение к чужим границам.
      </p>
      <div className="rounded-xl bg-zine-card p-3 text-sm2 text-zine-inkMuted">
        💡 С такими людьми проще начать живой разговор без неловкости: в жёлтой закладке <b>«Ключ ко мне»</b> уже есть подсказка, куда их позвать.
      </div>
      {hasOwnWing ? (
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-zine-sm bg-zine-sage text-white font-bold text-body active:scale-[0.98] transition-transform cursor-pointer"
        >
          У тебя уже есть этот значок ✓
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('medium');
            onClose();
            onStartInterview();
          }}
          className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
        >
          Получить такой значок себе{'\u00A0'}→
        </button>
      )}
    </div>
  </div>
);
