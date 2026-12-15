import { inCityPhrase } from '../config/belarusCities';

/**
 * Тексты для городов и сёл Беларуси, значков за друзей, счётчика «Зажги свой город» и заготовок для Threads.
 * Правила проекта: на «ты», тепло, нейтрально по роду, без длинных тире.
 */
export const BELARUS_TEXTS = {
  // Значки за приглашённых друзей
  badgeFriendEmoji: '🤗',
  badgeFriend: '🤗 Сябр ГУЛЯЙ!',
  badgeFriendShort: 'Сябр ГУЛЯЙ!',
  badgeFriendText: 'По личной ссылке в ГУЛЯЙ! пришёл первый человек.',

  badgeAmbassador: '🏅 Амбассадор дружбы',
  badgeAmbassadorText: 'Помогает людям находить друзей. По личной ссылке в ГУЛЯЙ! пришли 10 человек или больше.',
  badgeSoulEmoji: '👑',
  badgeSoul: '👑 Зорка ГУЛЯЙ!',
  badgeSoulShort: 'Зорка ГУЛЯЙ!',
  badgeSoulText: 'По личной ссылке в ГУЛЯЙ! пришли трое или больше.',

  badgeBuddyEmoji: '🌟',
  badgeBuddy: '🌟 Бадди ГУЛЯЙ!',
  badgeBuddyShort: 'Бадди ГУЛЯЙ!',
  badgeBuddyText: 'Добровольный помощник проекта: помогает развивать ГУЛЯЙ! в Беларуси и в Threads, тепло встречает новичков.',

  badgeInviteBtn: 'Позвать друзей за значком',

  // Выбор города или села
  pickerTitle: 'Твой город или село',
  pickerSubtitle: 'ГУЛЯЙ! работает по всей Беларуси: от Минска и областных центров до малых городов и деревень.',
  searchPlaceholder: 'Найти город, посёлок или деревню...',
  quickTitle: 'Быстрый выбор',
  allListTitle: 'Города и сёла Беларуси',
  searchingVillages: 'Ищем населённые пункты...',
  nothingFound: 'Не нашли такое место в Беларуси. Проверь название или выбери ближайший райцентр.',
  searchError: 'Не получилось догрузить мелкие деревни. Показаны основные города и райцентры.',
  retryBtn: 'Попробовать ещё раз',

  // Уточнение части города для крупных городов вне Минска
  pinStepTitle: (city: string) => `Где ты ${inCityPhrase(undefined, city)}?`,
  pinStepHint: 'Точный адрес не нужен: для приватности метка смещается на 500-800 м. Можешь указать свою часть города на карте или оставить центр.',
  pinKeepCenter: 'Оставить в центре города',
  pinPickOnMap: 'Указать часть города на карте',

  // Заголовок первого экрана
  onboardingTitle: (cityId?: string, cityName?: string) => {
    const phrase = inCityPhrase(cityId, cityName);
    return phrase === 'рядом с тобой' ? 'Чтобы рядом не было одиноко' : `Чтобы ${phrase} не было одиноко`;
  },
  onboardingCityLabel: 'Где выходим гулять:',
  changeCityBtn: 'Сменить',

  // Карта: вся Беларусь / мой город
  belarusBtn: '🇧🇾 Вся Беларусь',
  myCityBtn: (cityName?: string) => `📍 ${cityName || 'Мой город'}`,

  // Карточка «Зажги свой город» (пока меньше 15 человек)
  igniteTitle: (cityName: string, count: number, goal: number) =>
    `🔥 Зажги ${cityName}: вас уже ${count} из ${goal}`,
  igniteText: (radiusKm: number) =>
    `Ты среди первых! Пока показываем людей и встречи в радиусе ${radiusKm} км (включая соседей рядом). Позови пару знакомых или кинь клич в Threads, чтобы оживить свой город.`,
  igniteBtn: 'Позвать земляков',

  // Готовые живые тексты для Threads (нейтрально по роду, без рекламы и без длинных тире)
  threadsTitle: 'Готовый пост для Threads',
  threadsHint: 'Выбери вариант по душе: кнопка сразу откроет Threads с текстом, который можно изменить.',
  threadsBtn: 'Открыть Threads с текстом',
  threadsVariants: (cityId?: string, cityName?: string) => {
    const city = (cityName || 'Минск').trim();
    const inCity = inCityPhrase(cityId, city);
    const placeWord = inCity === 'рядом с тобой' ? `в районе ${city}` : inCity;
    return [
      `Есть кто ${placeWord}? Ищу компанию иногда выбираться на кофе, прогулки или настолки. Моя точка уже на карте в ГУЛЯЙ!, присоединяйтесь 👋`,
      `${city}, давайте перекличку! В Telegram открылась карта нашего города в ГУЛЯЙ! (без дейтинга, только дружба и живые компании). Заходите зажечь наш город 🔥`,
      `Кому ${placeWord} тоже иногда не с кем выбраться из дома на выходных? В Телеграме есть тёплое белорусское приложение ГУЛЯЙ!, давайте собираться на кофе и прогулки ☕`
    ];
  },

  shareTextForCity: (cityId?: string, cityName?: string) => {
    const inCity = inCityPhrase(cityId, cityName);
    const where = inCity === 'рядом с тобой' ? `рядом (${cityName})` : inCity;
    return `Пошли со мной в «ГУЛЯЙ!»: там легко найти компанию для прогулок, кофе и встреч ${where} 👋`;
  }
};


export const AMBASSADOR_GOAL = 10;

export function invitationBadge(count = 0) {
  const t = BELARUS_TEXTS;
  if (count >= AMBASSADOR_GOAL) return { emoji: '🏅', label: t.badgeAmbassador, text: t.badgeAmbassadorText };
  if (count >= 3) return { emoji: t.badgeSoulEmoji, label: t.badgeSoul, text: t.badgeSoulText };
  if (count >= 1) return { emoji: t.badgeFriendEmoji, label: t.badgeFriend, text: t.badgeFriendText };
  return null;
}
