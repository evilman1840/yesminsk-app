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
}

/**
 * Разнообразный разговорный генератор «Ты ✦ Фото» с лёгким дружеским юмором:
 * - Берёт конкретные живые крючки обоих (падел, каток, бильярд, собаки, квизы, вело, баня,
 *   районы Минска, кино, выставки, штамп вайба, сходки) вместо однообразного «кофе по пути».
 * - Детерминированно чередует десятки разных простых формулировок по паре (viewerId + targetId),
 *   без пафосных «мудростей» и без ИИ-канцелярита.
 */
export function buildQuickSynergyPreview(
  user: UserProfile,
  myGoals?: ActivityGoal[],
  viewer?: Partial<UserProfile>
): PairSynergyPreview {
  const name = user.firstName || 'собеседник';
  const seed = pairSeed(viewer?.telegramId, user.telegramId);
  const commonIds = new Set(commonGoalIds(user, myGoals));
  const sharedGoals = goalsOf(user).filter((g) => commonIds.has(g.id));

  const theme = user.anyaPlaster?.key?.illustrationTheme || '';
  const starterTip = (user.anyaPlaster?.key?.starterTip || '').trim();
  const stamp = (user.anyaPlaster?.vibe?.ticketStamp || '').trim();
  const area =
    user.areaName && user.areaName !== user.cityName
      ? user.areaName
      : user.cityName || 'центру';
  const viewerArea =
    viewer?.areaName && viewer.areaName !== viewer?.cityName ? viewer.areaName : '';

  const theirText = [
    user.anyaPlaster?.plasterPhrase,
    user.anyaPlaster?.vibe?.title,
    user.anyaPlaster?.vibe?.ticketStamp,
    user.anyaPlaster?.key?.title,
    user.anyaPlaster?.key?.starterTip,
    user.bio,
    user.questionnaire?.favouriteActivity,
    ...(user.questionnaire?.activities || []),
    ...(user.questionnaire?.topics || []),
    user.areaName
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const myText = [
    viewer?.bio,
    viewer?.questionnaire?.favouriteActivity,
    ...(viewer?.questionnaire?.activities || []),
    ...(viewer?.questionnaire?.topics || []),
    viewer?.areaName
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const myLikesActive =
    myText.includes('каток') ||
    myText.includes('бильярд') ||
    myText.includes('спорт') ||
    myText.includes('вело') ||
    (myGoals || []).includes('sport');

  const candidates: PairSynergyPreview[] = [];

  // 1. Падел, пинг-понг, теннис
  if (/(падел|пинг-понг|настольный теннис|теннис|корт|ракетк)/i.test(theirText) || theme === 'tennis_pingpong') {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'Выясните у стола, кто угощает кофе',
            note: myLikesActive
              ? `Оба за живое движение вместо трёх часов за меню: тебе близки активные вылазки, а ${name} всегда за ракетку и прогулку после партии.`
              : `${name} легко разрядит обстановку за партией в пинг-понг или падел - даже если давно не держал ракетку в руках.`,
            starter: starterTip || 'Предложи дружескую партию в пинг-понг или падел на вечер.'
          },
          {
            line: 'Партия с ракеткой заменит час переписки',
            note: `За игрой неловкость исчезает на второй подаче, а после корта с ${name} легко пройтись пешком и поболтать.`,
            starter: starterTip || 'Спроси, где удобнее сыграть партию на этой неделе.'
          }
        ],
        seed
      )
    );
  }

  // 2. Каток, коньки, лыжи, сноуборд
  if (/(каток|коньк|хокке|лыж|сноуборд|склон)/i.test(theirText) || theme === 'ice_rink_lights' || theme === 'ski_snowboard') {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'На льду разговоритесь быстрее, чем в чате',
            note: myText.includes('каток')
              ? `У вас прямое попадание по катку: оба лучше отдыхаете в движении, а горячий чай после льда сам соберёт разговор.`
              : `${name} любит зимний движ - отличный повод выбраться на каток вместо очередного стандартного вечера.`,
            starter: starterTip || 'Позови на вечерний сеанс на катке и чай после льда.'
          },
          {
            line: 'С тебя горячий чай, лёд уже ждёт',
            note: `С активными людьми проще всего: договорились на сеанс, посмеялись на бортике и уже свои люди.`,
            starter: starterTip || 'Предложи выбраться покататься в ближайший вечер.'
          }
        ],
        seed,
        1
      )
    );
  }

  // 3. Бильярд, боулинг
  if (/(бильярд|боулинг|пул|кий)/i.test(theirText) || theme === 'billiards_bowling') {
    candidates.push({
      line: 'Партия в бильярд снимет любую неловкость',
      note: `Пока целишься по шарам, разговор идёт сам собой без ощущения «собеседования» за столиком.`,
      starter: starterTip || 'Предложи закатить пару партий в бильярд или боулинг вечером.'
    });
  }

  // 4. Квизы, шахматы, интеллектуальный азарт
  if (/(квиз|мозгобойн|чгк|шахмат)/i.test(theirText) || theme === 'quiz_pub' || theme === 'chess_park') {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'Соберёте команду, где не страшно тупить',
            note: `${name} любит живой командный азарт и юмор, так что даже неправильные версии на квизе станут поводом посмеяться.`,
            starter: starterTip || 'Позови за один столик на ближайший вечерний квиз.'
          },
          {
            line: 'Две головы на квизе - уже почти победа',
            note: `Отличный формат, когда не нужно придумывать темы: вопросы на экране сами разгоняют весёлый спор.`,
            starter: starterTip || 'Спроси, на какой квиз в городе больше нравится ходить.'
          }
        ],
        seed,
        2
      )
    );
  }

  // 5. Баня, спа, бассейн
  if (/(баня|баню|саун|парн|бассейн|терм)/i.test(theirText) || theme === 'banya_spa' || theme === 'pool_swim') {
    candidates.push({
      line: 'Оба знаете толк в нормальной перезагрузке',
      note: myText.includes('бан')
        ? `Редкое и тёплое совпадение: оба цените хороший пар, чай и спокойный разговор после рабочей недели.`
        : `${name} за честный отдых телом и головой без городской суеты.`,
      starter: starterTip || 'Предложи собраться небольшой компанией в хорошую баню или спа.'
    });
  }

  // 6. Собаки и прогулки с хвостатыми
  if (/(собак|пёс|пес |корги|шпиц|хаски|джек-рассел|лабрадор|питомц|хвостат)/i.test(theirText) || theme === 'dogs_park_walk') {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'Пёс одобрит компанию за первые две минуты',
            note: `Прогулка в парке с собакой - самый естественный повод познакомиться без официоза и лишней скованности.`,
            starter: starterTip || 'Предложи составить компанию на вечерней прогулке в парке.'
          },
          {
            line: 'Лучший маршрут - тот, куда тянет поводок',
            note: `С любителями собак разговор завязывается мгновенно, а шаги по парку наматываются незаметно.`,
            starter: starterTip || 'Спроси, в каком парке обычно гуляют вечером.'
          }
        ],
        seed,
        3
      )
    );
  }

  // 7. Велосипед, авто-вылазки, ночной маршрут
  if (/(вело|велик|за рул|трасс|за город|поездк|мото)/i.test(theirText) || theme === 'cycling_embankment' || theme === 'road_trip_car' || theme === 'moto_night_ride') {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'С тебя точка на карте, колёса найдутся',
            note: `Когда оба лёгкие на подъём, обычный вечер легко превращается в классную вылазку вдоль велодорожки или за город.`,
            starter: starterTip || 'Предложи прокатиться по вечернему маршруту или рвануть за город.'
          },
          {
            line: 'Оба не любите сидеть в четырёх стенах',
            note: `${name} ценит дорогу, смену картинки и живые разговоры в пути - как раз твой формат.`,
            starter: starterTip || 'Закинь идею короткой вылазки в выходной день.'
          }
        ],
        seed,
        4
      )
    );
  }

  // 8. Узнаваемые места Минска (Осмоловка, Немига, Раковское, Октябрьская, Свислочь)
  if (/(осмоловк|раковск|октябрьск|вывеск|дворик|свислоч|золотая горка)/i.test(theirText)) {
    candidates.push(
      pickBySeed(
        [
          {
            line: `Проверите, кто знает больше секретных двориков`,
            note: `${name} любит живую фактуру старых улочек, а вдвоём сворачивать в незнакомые переулки куда интереснее.`,
            starter: starterTip || `Позови на неспешный круг по ${area} после работы.`
          },
          {
            line: `С тебя компания, с ${name} - любимый угол центра`,
            note: `Никаких сложных сборов: встретились у метро, взяли что-нибудь тёплое в руки и пошли разглядывать город.`,
            starter: starterTip || 'Спроси, какой маршрут по центру сейчас самый любимый.'
          }
        ],
        seed,
        5
      )
    );
  }

  // 9. Соседи по району
  if (viewerArea && user.areaName && viewerArea === user.areaName) {
    candidates.push({
      line: `Соседи по району - ехать через весь город не надо`,
      note: `Оба рядом (${viewerArea}), так что выбраться на полчаса вечером можно вообще без долгих сборов и такси.`,
      starter: starterTip || `Предложи пересечься прямо у вас в районе (${viewerArea}) на короткую прогулку.`
    });
  }

  // 10. Инди-кино, театр, выставки, стендап
  if (
    /(кино|фильм|режисс|выставк|музе|галере|театр|спектакл|стендап)/i.test(theirText) ||
    theme === 'cinema_indie' ||
    theme === 'cinema_popcorn' ||
    theme === 'expo_gallery' ||
    theme === 'theatre_stage' ||
    sharedGoals.some((g) => g.id === 'expo_cinema')
  ) {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'Поспорите о фильме по дороге из зала',
            note: `Самое кайфовое в кино или выставке - с кем обсудить увиденное сразу после выхода на улицу.`,
            starter: starterTip || 'Спроси, на какой фильм или выставку давно хотелось выбраться.'
          },
          {
            line: 'Культурный повод, чтобы не начинать со смол-тока',
            note: `Впечатления от зала или экспозиции сразу дают десять живых тем для разговора и шуток.`,
            starter: starterTip || 'Предложи сходить вместе на вечерний сеанс или камерную выставку.'
          },
          {
            line: 'Сначала выставка, потом честный разбор за чаем',
            note: `${name} любит живые впечатления, так что вечер точно не сведётся к банальным вопросам про работу.`,
            starter: starterTip || 'Закинь пару вариантов афиши на ближайшие выходные.'
          }
        ],
        seed,
        6
      )
    );
  }

  // 11. Концерты, музыка, винил, танцы, бар
  if (
    /(концерт|гитар|винил|джаз|бар|крафт|танц|вечерин)/i.test(theirText) ||
    theme === 'concert_live' ||
    theme === 'music_guitar_vinyl' ||
    theme === 'bar_craft_evening' ||
    theme === 'dancing_party' ||
    theme === 'wine_cheese_talk'
  ) {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'Хороший звук и живой стёб вместо скучных посиделок',
            note: `${name} ценит атмосферу вечернего города, музыку и лёгкий разговор без лишнего официоза.`,
            starter: starterTip || 'Предложи заглянуть вечером в уютный бар или на живой звук.'
          },
          {
            line: 'С тебя свободный вечер, место с атмосферой найдётся',
            note: `В камерном баре или на концерте гораздо проще поймать общую волну с первых минут.`,
            starter: starterTip || 'Спроси, где в городе сейчас самая приятная музыка и атмосфера.'
          }
        ],
        seed,
        7
      )
    );
  }

  // 12. Лес, вода, костёр, природа
  if (
    /(лес|озер|костёр|костер|палатк|поход|природ|сосн|закат|вод)/i.test(theirText) ||
    theme.startsWith('nature_') ||
    sharedGoals.some((g) => g.id === 'trip_outdoors')
  ) {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'Сбежите к воде или соснам от городского шума',
            note: `Обоим близко просто идти вдоль воды или леса с термосом и болтать без спешки.`,
            starter: starterTip || 'Предложи выбраться в выходной на прогулку у воды или в сосновый парк.'
          },
          {
            line: 'Термос с собой - и уже готовое приключение',
            note: `${name} любит живые маршруты на воздухе, где голова отдыхает за первые полчаса.`,
            starter: starterTip || 'Позови пройтись по зелёному маршруту в ближайший солнечный день.'
          }
        ],
        seed,
        8
      )
    );
  }

  // 13. Настолки (но с 4 разными шутливыми вариантами и только если реально есть у человека!)
  if (
    /(настол|мафи|бункер|манчкин|каркассон|уно)/i.test(theirText) ||
    theme.startsWith('boardgames_') ||
    sharedGoals.some((g) => g.id === 'boardgames')
  ) {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'Проверите дружбу первой же карточкой в настолке',
            note: `За игровым столом характер и чувство юмора раскрываются быстрее, чем за неделю переписки.`,
            starter: starterTip || 'Позови собраться на настолки втроём-вчетвером или на игротеку.'
          },
          {
            line: 'Кубики решат, кто сегодня главный стратег',
            note: `${name} с удовольствием впишется в настольную партию, где можно и подумать, и от души посмеяться.`,
            starter: starterTip || 'Спроси, какие настолки сейчас в списке любимых.'
          },
          {
            line: 'За игровым столом неловких пауз не бывает',
            note: `Даже с незнакомыми людьми настолка за пять минут делает атмосферу своей и домашней.`,
            starter: starterTip || 'Предложи заглянуть на ближайшую сходку по настолкам.'
          }
        ],
        seed,
        9
      )
    );
  }

  // 14. Юмор, шутки, новые маршруты
  if (/(юмор|шутк|смех|смеят|поржат|ирони|маршрут)/i.test(theirText)) {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'С тебя маршрут на вечер, за шутки не переживай',
            note: `Ты умеешь быстро предложить конкретный план, а ${name} легко подхватит живую волну и самоиронию.`,
            starter: starterTip || `Предложи вечерний круг по ${area} без долгих переписок.`
          },
          {
            line: 'Посмеётесь раньше, чем дойдёте до первой кофейни',
            note: `Когда оба ценят простой живой юмор без пафоса, первый разговор складывается легко и на равных.`,
            starter: starterTip || 'Напиши с лёгкой шуткой и предложи короткую прогулку.'
          }
        ],
        seed,
        10
      )
    );
  }

  // 15. Опытный участник живых сходок ГУЛЯЙ!
  if ((user.attendedCount || 0) >= 3 || (user.hostedCount || 0) >= 1) {
    candidates.push(
      pickBySeed(
        [
          {
            line: 'Оба свои по живым сходкам - общий язык уже есть',
            note: `${name} не раз бывает на живых встречах ГУЛЯЙ!, так что звать куда-то в офлайн здесь проще простого.`,
            starter: starterTip || 'Спроси, какая сходка в ГУЛЯЙ! запомнилась больше всего, или позови на следующую.'
          },
          {
            line: 'Долго уговаривать выйти в офлайн точно не придётся',
            note: `Люди, которые реально ходят на сходки, ценят конкретику: предложи день и место - и дело в шляпе.`,
            starter: starterTip || 'Предложи пересечься на ближайшей сходке или до неё.'
          }
        ],
        seed,
        11
      )
    );
  }

  if (candidates.length > 0) {
    return pickBySeed(candidates, seed);
  }

  // 16. Разнообразный пул живых разговорных фраз для прогулок/кофе/знакомства (12 разных вариантов без штампов!)
  const variedPool: PairSynergyPreview[] = [
    {
      line: `Сверите, чей пеший маршрут по ${area} круче`,
      note: `Ты легко берёшь инициативу с маршрутом, а ${name} любит живые прогулки без спешки и дежурных анкетных вопросов.`,
      starter: starterTip || `Предложи пройтись вечером по ${area} на полчаса-час.`
    },
    {
      line: 'Короткая вылазка вечером спасёт от недели переписок',
      note: `Оба здесь ради живых людей, а не бесконечного чата: проще один раз пересечься на полчаса и сразу понять вайб.`,
      starter: starterTip || 'Предложи короткую встречу после работы в удобном обоим районе.'
    },
    {
      line: 'С тебя точка сбора, живой разговор приложится',
      note: `Тебе иногда проще, когда человек рад готовой идее, а с ${name} легко начать с самого простого повода.`,
      starter: starterTip || `Закинь конкретный вариант прогулки или места рядом с ${area}.`
    },
    {
      line: 'Проверите новое место в городе без повода',
      note: `Никаких сложных планов: выбрать точку, где ещё не были, и спокойно поболтать по дороге.`,
      starter: starterTip || 'Спроси, какое место в городе давно лежит в закладках.'
    },
    {
      line: 'Намотаете десять тысяч шагов и не заметите',
      note: `На ходу разговаривать всегда проще, чем сидеть друг напротив друга как на интервью.`,
      starter: starterTip || 'Позови пройтись пешком в комфортном темпе вечером.'
    },
    {
      line: stamp ? `С тебя идея на вечер, дальше - ${stamp.toLowerCase()}` : 'Один конкретный план лучше десяти «привет, как дела»',
      note: `В закладках у ${name} уже есть подсказка по ритму отдыха - остаётся просто предложить день.`,
      starter: starterTip || 'Напиши пару живых слов и предложи выбраться на этой неделе.'
    },
    {
      line: 'Спор о лучшей булке в городе сам начнёт беседу',
      note: `Лёгкий гастро-повод работает безотказно: зайти за фильтром или выпечкой и прогуляться по соседним улицам.`,
      starter: starterTip || 'Спроси, где в городе делают самый вкусный кофе или выпечку.'
    },
    {
      line: 'Ты за руль идеи, а компания поддержит',
      note: `Когда один предлагает простой план на вечер, второй с радостью выдыхает и соглашается.`,
      starter: starterTip || 'Предложи два понятных варианта на вечер на выбор.'
    }
  ];

  return pickBySeed(variedPool, seed);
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
                  Чем совпадёте в жизни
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
            <div className="rounded-xl bg-zine-card p-3 text-sm2 leading-relaxed text-zine-ink">
              {synergy.note}
            </div>
            {synergy.starter && (
              <p className="text-sm2 text-zine-inkMuted leading-snug">
                💡 <b className="text-zine-ink">С чего начать:</b> {synergy.starter}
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
