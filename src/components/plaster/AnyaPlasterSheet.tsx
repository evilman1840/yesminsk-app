import { ui } from '../../i18n/translate';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import { useBackButton } from '../../hooks/useTelegram';
import { useOpenUser } from '../../context/openUser';
import { formatUserAreaLabel } from '../../config/belarusCities';
import { PhoenixWingIcon } from './AnyaPlasterOverlay';

// Пока функция советов помощницы Ани по чужой анкете выключена (чтобы не путали имя Ани с именем владельца анкеты).
// Когда включим, текст уже явно поясняет, кто такая помощница Аня и чего ждать от ответа.
export const ANYA_PROFILE_ASK_ENABLED: boolean = false;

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

const ACTIVITY_HUMAN_LINES: Record<string, { chip: string; rarity: number; lines: string[] }> = {
  'Горнолыжка': {
    chip: '⛷️ Горнолыжка',
    rarity: 1,
    lines: [
      'Оба катаетесь зимой - можно вместе выбраться на склон',
      'У вас общее: оба любите горные лыжи или сноуборд'
    ]
  },
  'Прогулки с собаками': {
    chip: '🐾 Прогулки с собаками',
    rarity: 1,
    lines: [
      'У вас общее: оба любите гулять с собаками',
      'Обоим в радость выйти на прогулку с питомцами'
    ]
  },
  'Велосипед': {
    chip: '🚲 Велосипед',
    rarity: 1,
    lines: [
      'У вас общее: оба любите кататься на велике',
      'Оба за велопрогулки по городу и паркам',
      'Можно вместе прокатиться на великах в хорошую погоду'
    ]
  },
  'Творческие занятия и мастер-классы': {
    chip: '🎨 Мастер-классы',
    rarity: 1,
    lines: [
      'Обоим интересны творчество и мастер-классы',
      'Оба любите сходить на мастер-класс и сделать что-то руками'
    ]
  },
  'Театр и выступления': {
    chip: '🎭 Театр',
    rarity: 1,
    lines: [
      'У вас общее: оба любите театр и живые выступления',
      'Оба не прочь выбраться на спектакль или стендап'
    ]
  },
  'Концерты': {
    chip: '🎵 Концерты',
    rarity: 1,
    lines: [
      'У вас общее: оба любите ходить на концерты',
      'Обоим нравится выбираться на живую музыку и концерты'
    ]
  },
  'Настольные игры': {
    chip: '🎲 Настолки',
    rarity: 2,
    lines: [
      'Оба любите настолки - есть во что собраться',
      'У вас общее: оба с удовольствием поиграете в настолки',
      'Совпала любовь к настолкам - легко собрать компанию',
      'Оба за вечер с хорошими настольными играми'
    ]
  },
  'Выставки и музеи': {
    chip: '🖼️ Выставки и музеи',
    rarity: 2,
    lines: [
      'У вас общее: обоим интересны выставки и музеи',
      'Оба любите заглянуть на интересную выставку в городе',
      'Совпал интерес к музеям, выставкам и искусству'
    ]
  },
  'Вечеринки и танцы': {
    chip: '🪩 Вечеринки и танцы',
    rarity: 2,
    lines: [
      'Оба любите выбраться потанцевать и повеселиться',
      'У вас общее: оба за весёлые вечеринки и танцы'
    ]
  },
  'Спорт и тренировки': {
    chip: '🏃 Спорт',
    rarity: 2,
    lines: [
      'Оба за спорт и движение, а не сидеть весь вечер дома',
      'У вас общее: обоим близки спорт и тренировки',
      'Совпал интерес к спорту - вдвоём выбираться проще'
    ]
  },
  'Бары': {
    chip: '🍹 Бары',
    rarity: 2,
    lines: [
      'Оба не против заглянуть вечером в уютный бар',
      'У вас общее: оба любите посидеть в хорошем баре за разговором'
    ]
  },
  'Поездки за город': {
    chip: '🚌 Поездки за город',
    rarity: 2,
    lines: [
      'Обоим нравится выбираться в поездки за город',
      'У вас общее: оба любите небольшие вылазки за пределы города',
      'Совпала тяга сменить обстановку и съездить за город'
    ]
  },
  'Походы и прогулки на природе': {
    chip: '🌲 Прогулки на природе',
    rarity: 2,
    lines: [
      'Оба любите выбираться погулять в лес или к воде',
      'Обоим по душе природа, парки и свежий воздух',
      'У вас общее: оба любите прогулки на природе без суеты'
    ]
  },
  'Кино': {
    chip: '🎬 Кино',
    rarity: 2,
    lines: [
      'Оба любите ходить в кино и обсуждать фильмы после',
      'У вас общее: оба за хороший фильм на большом экране',
      'Совпала любовь к кино - готовый повод выбраться вечером'
    ]
  },
  'Новые и необычные занятия': {
    chip: '✨ Попробовать новое',
    rarity: 2,
    lines: [
      'Оба любите пробовать в городе что-то новое и необычное',
      'Обоим любопытно вписаться в новое занятие или место'
    ]
  },
  'Кафе и рестораны': {
    chip: '🍽️ Кафе и рестораны',
    rarity: 3,
    lines: [
      'Оба любите сходить во вкусное место и спокойно пообщаться',
      'У вас общее: уютные кафе, вкусная еда и живая беседа',
      'Обоим нравится открывать хорошие кафе и ресторанчики'
    ]
  },
  'Кофе и разговоры': {
    chip: '☕ Кофе и разговоры',
    rarity: 3,
    lines: [
      'Оба любите посидеть за кофе и спокойно поболтать',
      'У вас общее: хороший кофе и живой разговор без спешки',
      'Совпал самый тёплый формат - встретиться на чашку кофе',
      'Обоим близки простые посиделки за кофе или чаем'
    ]
  },
  'Прогулки по городу': {
    chip: '🚶 Прогулки по городу',
    rarity: 3,
    lines: [
      'Оба любите просто погулять пешком по городу',
      'Обоим нравятся неспешные пешие прогулки по улицам',
      'У вас общее: пройтись пешком по городу и поболтать',
      'Совпала любовь к долгим городским прогулкам'
    ]
  }
};

const TOPIC_HUMAN_LINES: Record<string, { chip: string; lines: string[] }> = {
  'Работа, бизнес и проекты': {
    chip: '💬 Работа и свои проекты',
    lines: [
      'Обоим интересно поболтать про работу, идеи и свои проекты',
      'У вас общая тема: своё дело, работа и рабочие истории'
    ]
  },
  'Технологии и наука': {
    chip: '💬 Технологии и наука',
    lines: [
      'У вас общее: обоим интересны технологии и как устроен мир',
      'Обоим любопытно обсудить технологии, новинки и науку'
    ]
  },
  'Увлечения и творчество': {
    chip: '💬 Хобби и творчество',
    lines: [
      'Обоим интересно поболтать про хобби и кто чем горит',
      'У вас общая тема: любимые увлечения и творчество'
    ]
  },
  'Кино, сериалы, музыка и книги': {
    chip: '💬 Фильмы, музыка и книги',
    lines: [
      'У обоих найдётся что обсудить из кино, музыки и книг',
      'Обоим нравится делиться находками в кино, сериалах и книгах'
    ]
  },
  'Путешествия и новые места': {
    chip: '💬 Поездки и новые места',
    lines: [
      'Обоим нравится говорить про поездки и классные места',
      'У вас общая тема: путешествия, маршруты и новые города',
      'Оба любите делиться местами, где уже побывали или хотите побывать'
    ]
  },
  'Отношения, чувства и личный опыт': {
    chip: '💬 Разговоры по душам',
    lines: [
      'Оба цените тёплые и честные разговоры по душам',
      'Обоим близко искреннее общение про жизнь и личный опыт'
    ]
  },
  'Жизнь, ценности и философские вопросы': {
    chip: '💬 Разговоры о жизни и смысле',
    lines: [
      'Обоим близки вдумчивые разговоры о жизни и ценностях',
      'У вас общее: любите поговорить о важном, а не только о погоде'
    ]
  },
  'Смешные истории и повседневная жизнь': {
    chip: '💬 Юмор и истории из жизни',
    lines: [
      'Оба любите посмеяться и потравить забавные истории из жизни',
      'У вас общее: лёгкий юмор и простые живые разговоры',
      'Обоим близки разговоры с юмором и смешными случаями из жизни'
    ]
  }
};

function collectUnifiedPersonText(p?: Partial<UserProfile>): string {
  if (!p) return '';
  return [
    p.bio,
    p.customGoal,
    p.guideAbout,
    p.anyaPlaster?.plasterPhrase,
    p.anyaPlaster?.vibe?.title,
    p.anyaPlaster?.vibe?.body,
    p.anyaPlaster?.key?.title,
    p.anyaPlaster?.key?.starterTip,
    p.questionnaire?.wantDetails,
    p.questionnaire?.offerDetails,
    ...(p.questionnaire?.activities || [])
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function inferUnifiedActivities(
  p?: Partial<UserProfile>,
  explicitGoals?: ActivityGoal[]
): Set<string> {
  const out = new Set<string>(p?.questionnaire?.activities || []);
  const rawGoals = explicitGoals?.length
    ? explicitGoals
    : p?.goals?.length
    ? p.goals
    : p?.goal
    ? [p.goal]
    : [];
  const goals = new Set<ActivityGoal>(rawGoals);
  const txt = collectUnifiedPersonText(p);

  if (goals.has('walk') || /(гулять|прогулк|пешком|шагать)/i.test(txt)) out.add('Прогулки по городу');
  if (goals.has('cafe_bar') || /(кофе|кофейн|(?:^|[^а-яёa-z])ча[йюем](?=$|[^а-яёa-z])|чаёк|травян)/i.test(txt)) {
    out.add('Кофе и разговоры');
  }
  if (/(ресторан|ужин|завтрак|бранч|гастро|драник)/i.test(txt)) out.add('Кафе и рестораны');
  if (goals.has('boardgames') || /(настолк|мафия|шахмат|монополи|манчкин)/i.test(txt)) out.add('Настольные игры');
  if (/(кино|фильм|премьер|сериал)/i.test(txt)) out.add('Кино');
  if (goals.has('expo_cinema') && !out.has('Кино')) out.add('Выставки и музеи');
  if (/(выставк|музе|галере|искусств)/i.test(txt)) out.add('Выставки и музеи');
  if (/(театр|спектакл|стендап|standup)/i.test(txt)) out.add('Театр и выступления');
  if (/(концерт|живая музыка|фестивал)/i.test(txt)) out.add('Концерты');
  if (/((?:^|[^а-яёa-z])бар[аеуы]?(?=$|[^а-яёa-z])|(?:^|[^а-яёa-z])паб[аеы]?(?=$|[^а-яёa-z])|коктейл|просекк|крафт|кальян)/i.test(txt)) {
    out.add('Бары');
  }
  if (/(танц|вечеринк|дискотек)/i.test(txt)) out.add('Вечеринки и танцы');
  if (
    goals.has('sport') ||
    /(спорт|тренировк|(?:^|[^а-яёa-z])зал[ае]?(?=$|[^а-яёa-z])|(?:^|[^а-яёa-z])бег(?:ать|ом|у)?(?=$|[^а-яёa-z])|пробежк|фитнес|плаван|бассейн|воркаут|зож)/i.test(txt)
  ) {
    out.add('Спорт и тренировки');
  }
  if (/(велик|велосипед|велопрогулк)/i.test(txt)) out.add('Велосипед');
  if (/(горнолыж|сноуборд|склон|силич|логойск)/i.test(txt)) out.add('Горнолыжка');
  if (
    goals.has('trip_outdoors') ||
    /(природ|(?:^|[^а-яёa-z])лес[ау]?(?=$|[^а-яёa-z])|поход|пикник|озер|костёр|закат)/i.test(txt)
  ) {
    out.add('Походы и прогулки на природе');
  }
  if (/(путешеств|поездк|за город|замк|европ|беларус|маршрут)/i.test(txt)) out.add('Поездки за город');
  if (
    /(собак|(?:^|[^а-яёa-z])п[ёе]с(?=$|[^а-яёa-z])|питомц|щенк)/i.test(txt) &&
    /(гулять|прогулк|моя|у меня|своя|люблю собак)/i.test(txt)
  ) {
    out.add('Прогулки с собаками');
  }
  if (/(мастер-класс|рисован|керамик|лепк|рукодел)/i.test(txt)) out.add('Творческие занятия и мастер-классы');
  return out;
}

function rotateArray<T>(arr: T[], seed: number): T[] {
  if (arr.length <= 1) return arr;
  const shift = seed % arr.length;
  return [...arr.slice(shift), ...arr.slice(0, shift)];
}

/**
 * Честный, разнообразный и живой разговорный блок «Ты ✦ Фото»:
 * - Пишет СТРОГО про то, что реально совпало у ОБОИХ (как в новых подробных анкетах, так и в старых анкетах с био и целями).
 * - Убраны пустые дефолты вроде «Оба обычно выбираетесь сами», которые совпадали у 80% ленты подряд.
 * - При передаче `avoidLines` (последние карточки ленты) выбирает из реальных совпадений этой пары ту фразу,
 *   которая ещё не мелькала на соседних карточках.
 */
export function buildQuickSynergyPreview(
  user: UserProfile,
  myGoals?: ActivityGoal[],
  viewer?: Partial<UserProfile>,
  avoidLines?: ReadonlySet<string> | string[]
): PairSynergyPreview {
  const seed = pairSeed(viewer?.telegramId, user.telegramId);
  const avoidSet: ReadonlySet<string> =
    avoidLines instanceof Set ? avoidLines : new Set(avoidLines || []);

  const starterTip =
    (user.anyaPlaster?.key?.starterTip || '').trim() ||
    (user.questionnaire?.activities?.length
      ? `Предложи выбраться вместе: ${user.questionnaire.activities.slice(0, 2).join(' или ').toLowerCase()}.`
      : 'Напиши пару простых слов и предложи встретиться.');

  const sharedChips: string[] = [];
  const addChip = (c: string) => {
    if (!sharedChips.includes(c)) sharedChips.push(c);
  };

  // Три уровня специфичности кандидатов:
  // tier1 - очень точные совпадения (одна сходка, общее желание сейчас, один район, редкие хобби в тексте обоих, любимое занятие №1);
  // tier2 - конкретные парные комбинации занятий + редкие занятия/темы/цели обоих;
  // tier3 - базовые общие занятия и форматы общения (с несколькими живыми разговорными формулировками).
  const tier1: string[] = [];
  const tier2: string[] = [];
  const tier3: string[] = [];

  // 0. Живые сигналы прямо сейчас с сервера (user.why: «Идёте на одну сходку», «Тоже хочет: ...»)
  for (const reason of user.why || []) {
    if (/одну сходку/i.test(reason)) {
      addChip('🎉 Идёте на одну сходку');
      tier1.push('Вы уже записаны на одну и ту же сходку!');
    } else {
      const m = reason.match(/Тоже хочет:\s*(.+)$/i);
      if (m?.[1]) {
        const wishLabel = m[1].trim();
        addChip(`⚡ Оба хотите: ${wishLabel}`);
        tier1.push(`Оба сейчас хотите выбраться: ${wishLabel.toLowerCase()}`);
      }
    }
  }

  // 1. Один и тот же район города или совсем близкое расстояние
  const myArea = viewer?.areaName && viewer.areaName !== viewer?.cityName ? viewer.areaName.trim() : '';
  const theirArea = user.areaName && user.areaName !== user.cityName ? user.areaName.trim() : '';
  if (myArea && theirArea && myArea === theirArea) {
    addChip(`📍 Один район: ${myArea}`);
    tier1.push(
      ...rotateArray(
        [
          `Живёте в одном районе (${myArea}) - легко пересечься`,
          `Вы соседи по району (${myArea}) - далеко ехать не надо`,
          `Один район (${myArea}) - можно выйти погулять рядом с домом`
        ],
        seed
      )
    );
  } else if (typeof user.distanceMeters === 'number' && user.distanceMeters > 0 && user.distanceMeters <= 1500) {
    addChip('📍 Совсем рядом');
    tier2.push('Живёте совсем недалеко друг от друга - легко пересечься');
  }

  // 2. Конкретные места и редкие хобби в тексте ОБОИХ (строго когда упоминают ОБА!)
  const myText = collectUnifiedPersonText(viewer);
  const theirText = collectUnifiedPersonText(user);

  const TEXT_OVERLAPS: Array<{ re: RegExp; chip: string; lines: string[] }> = [
    {
      re: /(немиг|раковск|троицк|осмоловк|верхний город|октябрьск)/i,
      chip: '🏛️ Прогулки по центру',
      lines: [
        'Оба любите гулять по старым улочкам центра и Немиги',
        'У вас общее: оба любите прогулки по уютным улочкам центра'
      ]
    },
    {
      re: /(каток|коньк|хокке)/i,
      chip: '⛸️ Лёд и коньки',
      lines: ['У вас общее: оба любите выбраться на лёд или хоккей']
    },
    {
      re: /((?:^|[^а-яёa-z])бан[яюеи](?=$|[^а-яёa-z])|саун|(?:^|[^а-яёa-z])спа(?=$|[^а-яёa-z]))/i,
      chip: '🌿 Баня и отдых',
      lines: ['У вас общее: оба цените хорошую баню и тёплый отдых']
    },
    {
      re: /(бильярд|боулинг|дартс)/i,
      chip: '🎱 Бильярд / боулинг',
      lines: ['Оба не прочь сыграть партию в бильярд или боулинг']
    },
    {
      re: /(падел|пинг-понг|настольный теннис|сквош|теннис|бадминтон)/i,
      chip: '🎾 Игры с ракеткой',
      lines: [
        'У вас общее: оба любите теннис, сквош или игры с ракеткой',
        'Оба за активную игру с ракеткой - легко устроить матч'
      ]
    },
    {
      re: /(квиз|мозгобойн|викторин|чгк)/i,
      chip: '🧠 Квизы',
      lines: ['Оба любите квизы - можно собраться в одну команду']
    },
    {
      re: /((?:^|[^а-яёa-z])авто(?=$|[^а-яёa-z])|на машине|за рул|покатушк|покататься)/i,
      chip: '🚗 Автовылазки',
      lines: [
        'Оба любите сесть в машину и прокатиться по интересным местам',
        'У вас общее: оба за автомобильные вылазки и смену картинки'
      ]
    },
    {
      re: /(минское море|водохранилищ|дрозды|пляж|цнянк)/i,
      chip: '🌊 Выбраться к воде',
      lines: ['Оба любите выбраться погулять к воде или на Минское море']
    },
    {
      re: /((?:^|[^а-яёa-z])парк[аеиову]?(?=$|[^а-яёa-z])|ботаническ|лошицк|челюскинц)/i,
      chip: '🌳 Прогулки по паркам',
      lines: [
        'Оба любите неспешно погулять по зелёным городским паркам',
        'У вас общее: оба любите прогулки по паркам на свежем воздухе'
      ]
    },
    {
      re: /(смеяться|посмеяться|поржать|юмор|шутк|самоирони)/i,
      chip: '😄 Посмеяться от души',
      lines: [
        'Оба любите от души посмеяться и лёгкое живое общение',
        'У вас общее: живой юмор и умение посмеяться вместе'
      ]
    },
    {
      re: /(маркетинг|seo|сайт|стартап|бизнес|предпринимат)/i,
      chip: '💼 Своё дело и проекты',
      lines: ['У обоих есть интерес к проектам, маркетингу или своему делу']
    },
    {
      re: /(английск|english)/i,
      chip: '🇬🇧 Английский язык',
      lines: ['Оба упоминаете английский - будет легко найти общий язык']
    }
  ];

  for (const item of TEXT_OVERLAPS) {
    if (item.re.test(myText) && item.re.test(theirText)) {
      addChip(item.chip);
      tier1.push(...rotateArray(item.lines, seed));
    }
  }

  // 3. Совпало любимое занятие №1 в анкете
  const myFav = viewer?.questionnaire?.favouriteActivity;
  const theirFav = user.questionnaire?.favouriteActivity;
  if (myFav && theirFav && myFav === theirFav) {
    tier1.push(`У обоих любимый формат встречи - ${myFav.toLowerCase()}`);
  }

  // 4. Взаимный интерес к серьёзным отношениям, дети или формат парой (без дефолтного solo!)
  if (user.mutualSerious) {
    addChip('❤️ Взаимно: серьёзные отношения');
    tier1.push('Оба открыты не только к дружбе, но и к серьёзным отношениям');
  }
  if (viewer?.goesWith && user.goesWith && viewer.goesWith === user.goesWith) {
    if (user.goesWith === 'kids') {
      addChip('👨‍👩‍👧 С детьми');
      tier1.push('Оба ходите с детьми - легко выбраться на прогулку вместе');
    } else if (user.goesWith === 'couple') {
      addChip('💑 Парой');
      tier1.push('Оба выбираетесь парой - можно познакомиться и собраться парами');
    }
  }

  // 5. Единый набор занятий ОБОИХ (работает одинаково хорошо для новых и для старых анкет!)
  const myUnifiedActs = inferUnifiedActivities(viewer, myGoals);
  const theirUnifiedActs = inferUnifiedActivities(user);
  const sharedActs = [...theirUnifiedActs].filter((a) => myUnifiedActs.has(a));
  const sharedActSet = new Set(sharedActs);

  // Живые парные комбинации занятий - звучат конкретно и по-разному для разных людей
  const PAIR_COMBOS: Array<{ a: string; b: string; lines: string[] }> = [
    {
      a: 'Настольные игры',
      b: 'Кофе и разговоры',
      lines: [
        'У вас совпали настолки и уютные посиделки за кофе',
        'Оба любите и в настолки сыграть, и просто поболтать за чашкой кофе'
      ]
    },
    {
      a: 'Настольные игры',
      b: 'Прогулки по городу',
      lines: [
        'Оба любите и пешком по городу пройтись, и собраться на настолки',
        'У вас общее: городские прогулки и вечер за настольными играми'
      ]
    },
    {
      a: 'Кино',
      b: 'Кофе и разговоры',
      lines: [
        'Оба любите сходить на хороший фильм и обсудить его за кофе',
        'У вас совпали походы в кино и тёплые разговоры за кофе'
      ]
    },
    {
      a: 'Кино',
      b: 'Настольные игры',
      lines: ['У вас совпали и кино, и настольные игры - скучно точно не будет']
    },
    {
      a: 'Выставки и музеи',
      b: 'Кофе и разговоры',
      lines: [
        'Оба любите заглянуть на выставку, а потом зайти на кофе',
        'У вас совпали выставки, музеи и спокойные разговоры за кофе'
      ]
    },
    {
      a: 'Выставки и музеи',
      b: 'Прогулки по городу',
      lines: ['Обоим близки городские прогулки с заходом на выставку или в музей']
    },
    {
      a: 'Театр и выступления',
      b: 'Кофе и разговоры',
      lines: ['Оба любите живые выступления или театр и обсуждение за кофе']
    },
    {
      a: 'Концерты',
      b: 'Бары',
      lines: ['У вас совпали живые концерты и вечерние посиделки в баре']
    },
    {
      a: 'Бары',
      b: 'Прогулки по городу',
      lines: ['Оба любите пройтись вечером по городу и заглянуть в хороший бар']
    },
    {
      a: 'Спорт и тренировки',
      b: 'Прогулки по городу',
      lines: [
        'У вас совпали активные прогулки и любовь к спорту',
        'Оба за движение: и по городу погулять, и на спорт выбраться'
      ]
    },
    {
      a: 'Спорт и тренировки',
      b: 'Кофе и разговоры',
      lines: ['Оба за баланс: любите и спорт, и спокойно посидеть за кофе']
    },
    {
      a: 'Велосипед',
      b: 'Походы и прогулки на природе',
      lines: ['Оба любите велик и вылазки на природу - отличный повод прокатиться']
    },
    {
      a: 'Поездки за город',
      b: 'Походы и прогулки на природе',
      lines: [
        'Оба любите выбираться за город, в лес и на природу',
        'У вас общее: тяга к природе и небольшим поездкам за город'
      ]
    },
    {
      a: 'Поездки за город',
      b: 'Кофе и разговоры',
      lines: ['Оба за душевный кофе в городе и небольшие поездки на выходных']
    },
    {
      a: 'Походы и прогулки на природе',
      b: 'Прогулки по городу',
      lines: [
        'Обоим нравятся и городские маршруты, и прогулки на природе',
        'Оба любите много ходить пешком - и по улицам города, и на природе'
      ]
    },
    {
      a: 'Кафе и рестораны',
      b: 'Прогулки по городу',
      lines: ['Оба любите нагулять аппетит по городу и зайти во вкусное место']
    },
    {
      a: 'Новые и необычные занятия',
      b: 'Кофе и разговоры',
      lines: ['Оба открыты к новым необычным занятиям и живым беседам за кофе']
    },
    {
      a: 'Кофе и разговоры',
      b: 'Прогулки по городу',
      lines: [
        'Оба любите взять кофе с собой и просто пойти погулять',
        'У вас общее: пешие прогулки по городу и кофе за разговором',
        'Обоим близок простой формат - пройтись по городу и зайти в кофейню'
      ]
    }
  ];

  const matchedCombos: string[] = [];
  for (const combo of PAIR_COMBOS) {
    if (sharedActSet.has(combo.a) && sharedActSet.has(combo.b)) {
      matchedCombos.push(...rotateArray(combo.lines, seed));
    }
  }
  tier2.push(...rotateArray(matchedCombos, seed));

  // Сортируем совпавшие занятия от более редких к более частым
  const sortedSharedActs = [...sharedActs].sort(
    (a, b) => (ACTIVITY_HUMAN_LINES[a]?.rarity ?? 3) - (ACTIVITY_HUMAN_LINES[b]?.rarity ?? 3)
  );
  for (const act of sortedSharedActs) {
    const meta = ACTIVITY_HUMAN_LINES[act];
    if (!meta) continue;
    addChip(meta.chip);
    const lines = rotateArray(meta.lines, seed + sharedChips.length);
    if (meta.rarity <= 2) tier2.push(...lines);
    else tier3.push(...lines);
  }

  // 6. Совпавшие темы разговоров (без общего «Понемногу обо всём», чтобы не забивать ленту)
  const myTopics = new Set<string>(viewer?.questionnaire?.topics || []);
  const sharedTopics = (
    user.sharedAnswers?.topics?.length
      ? user.sharedAnswers.topics
      : (user.questionnaire?.topics || []).filter((t) => myTopics.has(t))
  ).filter((t) => t !== 'Понемногу обо всём');

  for (const t of rotateArray(sharedTopics, seed)) {
    const meta = TOPIC_HUMAN_LINES[t];
    if (meta) {
      addChip(meta.chip);
      tier2.push(...rotateArray(meta.lines, seed));
    }
  }

  // 7. Совпавшие и взаимодополняющие желания / предложения из анкеты
  const myWants = new Set<string>(viewer?.questionnaire?.wants || []);
  const theirWants = new Set<string>(user.questionnaire?.wants || []);
  const myOffers = new Set<string>(viewer?.questionnaire?.offers || []);
  const theirOffers = new Set<string>(user.questionnaire?.offers || []);

  if (
    (myWants.has('Найти компанию для спорта') && (theirWants.has('Найти компанию для спорта') || theirOffers.has('Позаниматься спортом вместе'))) ||
    (theirWants.has('Найти компанию для спорта') && myOffers.has('Позаниматься спортом вместе'))
  ) {
    addChip('🏃 Компания для спорта');
    tier2.push('Оба ищете компанию, чтобы вместе выбираться на спорт');
  }
  if (myWants.has('Найти компанию для путешествий') && theirWants.has('Найти компанию для путешествий')) {
    addChip('🧳 Компания для поездок');
    tier2.push('Оба сейчас ищете попутчиков для поездок и путешествий');
  }
  if (myWants.has('Реализовать идею вместе с кем-то') && theirWants.has('Реализовать идею вместе с кем-то')) {
    addChip('💡 Совместные идеи');
    tier2.push('Оба хотите придумать и воплотить какую-нибудь живую идею вместе');
  }
  if (myWants.has('Открыть интересные места города') && (theirWants.has('Открыть интересные места города') || theirOffers.has('Показать любимые места города'))) {
    addChip('🗺️ Новые места города');
    tier2.push('Обоим интересно открывать новые небанальные места в городе');
  }
  if (theirOffers.has('Придумать маршрут прогулки') && sharedActSet.has('Прогулки по городу')) {
    tier2.push('Оба любите гулять пешком, а маршрут прогулки уже есть кому придумать');
  }
  if (theirOffers.has('Пофотографировать на прогулке') && sharedActSet.has('Прогулки по городу')) {
    tier2.push('Оба за городские прогулки, заодно можно сделать живые кадры');
  }
  if (myWants.has('Попробовать новое увлечение') && theirWants.has('Попробовать новое увлечение')) {
    addChip('✨ Новое увлечение');
    tier2.push('Оба хотите за компанию попробовать какое-нибудь новое хобби');
  }
  if (myWants.has('Чаще выбираться из дома') && theirWants.has('Чаще выбираться из дома')) {
    addChip('🚪 Чаще выбираться');
    tier3.push('Оба сейчас хотите почаще выбираться из дома в живую компанию');
  }

  // 8. Опыт сходок, гиды, формат компании и эмпатия
  if (viewer?.isGuide && user.isGuide) {
    addChip('🧭 Оба знаете город');
    tier2.push('Оба знаете любимые уголки города - легко обменяться маршрутами');
  }
  if ((viewer?.hostedCount || 0) > 0 && (user.hostedCount || 0) > 0) {
    addChip('🔥 Оба собирали сходки');
    tier1.push('Оба сами организовывали сходки - договориться о встрече будет легко');
  } else if ((viewer?.attendedCount || 0) >= 2 && (user.attendedCount || 0) >= 2) {
    addChip('✨ Оба ходите на сходки');
    tier2.push('Оба уже бывали на живых сходках ГУЛЯЙ! - легко найти общих знакомых');
  }

  const myComp = new Set<string>(viewer?.questionnaire?.companySizes || []);
  const sharedComp =
    user.sharedAnswers?.companySizes?.length
      ? user.sharedAnswers.companySizes
      : (user.questionnaire?.companySizes || []).filter((c) => myComp.has(c));

  if (sharedComp.includes('Вдвоём')) {
    addChip('👥 Комфортно вдвоём');
    tier3.push('Обоим комфортнее познакомиться и пообщаться вдвоём, без шумной толпы');
  }
  if (sharedComp.includes('Втроём-вчетвером')) {
    addChip('👥 Компания на 3-4 человека');
    tier3.push('Обоим нравится собираться небольшой тёплой компанией на 3-4 человека');
  }

  if (viewer?.isEmpath && user.isEmpath) {
    addChip('🫶 Оба эмпаты');
    tier3.push(
      ...rotateArray(
        [
          'Оба отметили эмпатию - умеете внимательно слушать и поддержать',
          'С обоими легко говорить открыто: оба умеете слушать без оценки'
        ],
        seed
      )
    );
  }

  // 9. Базовые общие цели (добираем плашки и фразы для совсем кратких старых анкет)
  const commonIds = new Set(commonGoalIds(user, myGoals));
  const sharedGoals = goalsOf(user).filter((g) => commonIds.has(g.id));
  const GOAL_EQUIV_SUBSTR: Record<string, string[]> = {
    walk: ['прогулки'],
    cafe_bar: ['кофе', 'бары', 'кафе'],
    expo_cinema: ['кино', 'выставки', 'театр', 'концерты'],
    boardgames: ['настолк'],
    sport: ['спорт', 'велосипед'],
    trip_outdoors: ['природ', 'поездки']
  };
  for (const g of sharedGoals) {
    const label = `${g.emoji} ${g.label}`;
    const equivs = GOAL_EQUIV_SUBSTR[g.id] || [g.label.slice(0, 5).toLowerCase()];
    const alreadyCovered = sharedChips.some((c) => {
      const low = c.toLowerCase();
      return equivs.some((eq) => low.includes(eq));
    });
    if (!alreadyCovered) addChip(label);
  }

  // Упорядочиваем все правдивые кандидаты для этой пары: сначала точные, затем парные и редкие, затем базовые
  const orderedCandidates = [
    ...new Set([
      ...rotateArray(tier1, seed),
      ...rotateArray(tier2, seed + 3),
      ...rotateArray(tier3, seed + 7)
    ])
  ];

  const fallbackPool = rotateArray(
    user.cityName
      ? [
          `Вы из одного города (${user.cityName}) и оба ищете живую компанию`,
          `Оба в ${user.cityName === 'Минск' ? 'Минске' : `городе ${user.cityName}`} и открыты к новым живым знакомствам`,
          'Оба здесь ради живых встреч и нормального человеческого общения'
        ]
      : [
          'Вы из одного города и оба ищете живую компанию',
          'Оба здесь ради живых встреч и нормального человеческого общения'
        ],
    seed
  );

  const allCandidates = orderedCandidates.length > 0 ? orderedCandidates : fallbackPool;
  const chosenLine = allCandidates.find((line) => !avoidSet.has(line)) || allCandidates[0];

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

/**
 * Строит карту прогнозов «Ты ✦ Фото» для списка карточек ленты с окном анти-повтора (до 18 соседних анкет),
 * чтобы у идущих подряд людей не повторялась одна и та же фраза.
 */
export function buildFeedSynergyMap(
  users: UserProfile[],
  myGoals?: ActivityGoal[],
  viewer?: Partial<UserProfile>,
  windowSize = 18
): Map<number, PairSynergyPreview> {
  const result = new Map<number, PairSynergyPreview>();
  const recentWindow: string[] = [];
  for (const u of users) {
    const preview = buildQuickSynergyPreview(u, myGoals, viewer, recentWindow);
    result.set(u.telegramId, preview);
    recentWindow.push(preview.line);
    if (recentWindow.length > windowSize) recentWindow.shift();
  }
  return result;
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

  useBackButton(onClose);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useBackButton(onClose);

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

  return createPortal(
    <div
      className="fixed inset-0 z-[84] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Узнай мои ценности и границы"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[calc(var(--tg-viewport-stable-height,100vh)*0.88)] bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border flex flex-col overflow-hidden shadow-2xl"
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
                  <span className={active ? '' : 'text-zine-inkMuted'}>{ui(t.label)}</span>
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

          {/* Блок совета от помощницы Ани по анкете (пока скрыт флагом ANYA_PROFILE_ASK_ENABLED) */}
          {ANYA_PROFILE_ASK_ENABLED && askOpen && !isOwnPreview && (
            <div className="rounded-zine bg-zine-card border border-zine-border p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <img
                  src="/anya-plaster/anya-avatar.webp"
                  alt="Помощница Аня"
                  className="w-8 h-8 rounded-full object-cover border border-zine-terracotta shrink-0 mt-0.5"
                />
                <div className="min-w-0">
                  <p className="text-sm2 font-bold text-zine-ink leading-snug">
                    Помощница Аня подскажет по этой анкете
                  </p>
                  <p className="text-cap text-zine-inkMuted leading-snug mt-0.5">
                    Вопрос и интересы могут получить Google Gemini или Anthropic. Не пиши контакты и личные подробности.
                  </p>
                </div>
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
                  placeholder="Спроси помощницу Аню об этой анкете..."
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-zine-cardElevated border border-zine-border text-sm2 text-zine-ink"
                />
                <button
                  type="button"
                  disabled={asking || !question.trim()}
                  onClick={() => void sendQuestion()}
                  aria-label="Отправить вопрос помощнице Ане"
                  className="w-11 min-h-[44px] rounded-xl bg-zine-terracotta text-white flex items-center justify-center disabled:opacity-45 cursor-pointer"
                >
                  <Send size={18} />
                </button>
              </div>
              {asking && <p className="text-cap text-zine-inkMuted animate-pulse">Помощница Аня смотрит анкету и готовит совет...</p>}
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
        {!isOwnPreview && (Boolean(onWave) || ANYA_PROFILE_ASK_ENABLED) && (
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
            {ANYA_PROFILE_ASK_ENABLED && (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  setAskOpen((v) => !v);
                }}
                className="w-full min-h-[48px] px-3 py-1.5 rounded-zine-sm bg-zine-cardElevated border border-zine-border text-zine-ink flex items-center justify-center gap-2.5 active:scale-[0.98] transition-transform cursor-pointer text-left"
              >
                <img
                  src="/anya-plaster/anya-avatar.webp"
                  alt=""
                  className="w-7 h-7 rounded-full object-cover border border-zine-terracotta/60 shrink-0"
                />
                <span className="min-w-0">
                  <span className="block font-bold text-sm2 leading-tight">
                    Совет от помощницы Ани по анкете
                  </span>
                  <span className="block text-[11px] font-medium text-zine-inkMuted leading-tight mt-0.5">
                    Подскажет, с чего начать · человек об этом не узнает
                  </span>
                </span>
              </button>
            )}
          </footer>
        )}
      </div>
    </div>,
    document.body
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
  preview?: PairSynergyPreview;
  onClose: () => void;
  onWave?: () => void;
  onOpenFullProfile?: () => void;
}> = ({ user, viewer, viewerAvatarUrl, myGoals, preview, onClose, onWave, onOpenFullProfile }) => {
  const openUserById = useOpenUser();
  const synergy = preview ?? buildQuickSynergyPreview(user, myGoals, viewer);

  const [dragY, setDragY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [anyaAnswer, setAnyaAnswer] = useState('');
  const [askError, setAskError] = useState('');

  useBackButton(onClose);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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

  return createPortal(
    <div
      className="fixed inset-0 z-[84] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Ты и ${user.firstName}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[calc(var(--tg-viewport-stable-height,100vh)*0.86)] bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border flex flex-col overflow-hidden shadow-2xl"
        style={{
          paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragStartYRef.current !== null ? 'none' : 'transform 0.2s cubic-bezier(0.2, 1, 0.3, 1)'
        }}
      >
        <div
          className="shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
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
          <header className="px-3.5 pt-2.5 pb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleJumpProfile}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer active:opacity-80"
            >
              <div className="relative w-11 h-8 shrink-0">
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
                  className="absolute left-[15px] top-0 w-8 h-8 rounded-full object-cover border-2 border-zine-cardElevated"
                />
                <span className="absolute left-[12px] -bottom-0.5 w-4 h-4 rounded-full bg-zine-terracotta text-white text-[9px] flex items-center justify-center border border-zine-cardElevated">
                  ✦
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-zine-terracotta truncate">
                  Ты и {user.firstName}
                </p>
                <h3 className="font-serif font-bold text-[15.5px] sm:text-[16.5px] leading-snug whitespace-nowrap">
                  Что у вас общего
                </h3>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleJumpProfile}
                className="h-8 px-2.5 rounded-full bg-zine-card border border-zine-terracotta/40 text-zine-terracotta text-[12px] font-extrabold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
              >
                <span>Анкета</span>
                <span aria-hidden="true">›</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть"
                className="relative w-9 h-9 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform before:absolute before:-inset-1 before:content-['']"
              >
                <X size={19} />
              </button>
            </div>
          </header>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-3 space-y-3">
          <div className="rounded-zine bg-zine-cardElevated border border-zine-terracotta/30 p-3.5 space-y-2.5">
            <p className="font-serif font-bold text-[17px] leading-snug text-zine-ink">
              {ui(synergy.line)}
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
              {ui(synergy.note)}
            </div>
            {synergy.starter && (
              <p className="text-sm2 text-zine-inkMuted leading-snug">
                💡 <b className="text-zine-ink">На что можно позвать:</b> {ui(synergy.starter)}
              </p>
            )}
          </div>

          {ANYA_PROFILE_ASK_ENABLED && askOpen && (
            <div className="rounded-zine bg-zine-card border border-zine-border p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <img
                  src="/anya-plaster/anya-avatar.webp"
                  alt="Помощница Аня"
                  className="w-8 h-8 rounded-full object-cover border border-zine-terracotta shrink-0 mt-0.5"
                />
                <div className="min-w-0">
                  <p className="text-sm2 font-bold text-zine-ink leading-snug">
                    Помощница Аня подскажет по этой анкете
                  </p>
                  <p className="text-cap text-zine-inkMuted leading-snug mt-0.5">
                    Вопрос и интересы могут получить Google Gemini или Anthropic. Не пиши контакты и личные подробности.
                  </p>
                </div>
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
                  placeholder="Спроси помощницу Аню об этой анкете..."
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-zine-cardElevated border border-zine-border text-sm2 text-zine-ink"
                />
                <button
                  type="button"
                  disabled={asking || !question.trim()}
                  onClick={() => void sendQuestion()}
                  aria-label="Отправить вопрос помощнице Ане"
                  className="w-11 min-h-[44px] rounded-xl bg-zine-terracotta text-white flex items-center justify-center disabled:opacity-45 cursor-pointer"
                >
                  <Send size={18} />
                </button>
              </div>
              {asking && <p className="text-cap text-zine-inkMuted animate-pulse">Помощница Аня смотрит анкету и готовит совет...</p>}
              {askError && <p className="text-cap text-zine-terracotta font-semibold">{askError}</p>}
              {anyaAnswer && (
                <div className="rounded-xl bg-zine-cardElevated border border-zine-terracotta/30 p-3 text-sm2 text-zine-ink">
                  {anyaAnswer}
                </div>
              )}
            </div>
          )}
        </div>

        {(Boolean(onWave) || ANYA_PROFILE_ASK_ENABLED) && (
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
            {ANYA_PROFILE_ASK_ENABLED && (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  setAskOpen((v) => !v);
                }}
                className="w-full min-h-[48px] px-3 py-1.5 rounded-zine-sm bg-zine-cardElevated border border-zine-border text-zine-ink flex items-center justify-center gap-2.5 active:scale-[0.98] transition-transform cursor-pointer text-left"
              >
                <img
                  src="/anya-plaster/anya-avatar.webp"
                  alt=""
                  className="w-7 h-7 rounded-full object-cover border border-zine-terracotta/60 shrink-0"
                />
                <span className="min-w-0">
                  <span className="block font-bold text-sm2 leading-tight">
                    Совет от помощницы Ани по анкете
                  </span>
                  <span className="block text-[11px] font-medium text-zine-inkMuted leading-tight mt-0.5">
                    Подскажет, с чего начать · человек об этом не узнает
                  </span>
                </span>
              </button>
            )}
          </footer>
        )}
      </div>
    </div>,
    document.body
  );
};

export const OpennessWingSheet: React.FC<{
  hasOwnWing?: boolean;
  onStartInterview: () => void;
  onClose: () => void;
}> = ({ hasOwnWing = false, onStartInterview, onClose }) => {
  useBackButton(onClose);
  return createPortal(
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
  </div>,
  document.body
  );
};
