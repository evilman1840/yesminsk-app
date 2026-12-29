import { getLanguage } from '../i18n/language';
/**
 * Тексты для сборки сходок: выбор шаблона, быстрое время, доп. поля, пустая лента.
 * Правила: на «ты», нейтрально по роду, без длинных тире
 */
export const MEETUP_TEXTS = {
  // Организатор нажал корзину, а на сходку уже записались: передать или отменить для всех
  leaveAsk: (title: string, heir: string) =>
    `На «${title}» уже записались. Если не сможешь пойти, сходку можно не отменять: организатором станет ${heir}, остальные пойдут как договаривались.`,
  leaveHandover: (heir: string) => `Передать: ${heir}`,
  leaveDelete: 'Отменить для всех',
  handedOver: (name: string) => `🙌 Готово: теперь организатор ${name}. Бот написал об этом.`,
  handoverFailed: 'Не получилось передать сходку, попробуй ещё раз',

  createButton: 'Собрать сходку',
  createButtonShort: 'Собрать',

  // Выбор шаблона и новая форма
  pickTitle: 'Собрать компанию',
  pickHint: 'Выбери повод, остальное подскажем.',
  howItWorksTitle: 'Как всё устроено в ГУЛЯЙ:',
  howItWorksSteps: [
    'Выбираешь повод, время и место (можно просто район)',
    'Сходка появится в ленте и может попасть в рекомендации по интересам',
    'У записавшихся сразу открывается общий чат'
  ],
  pickForPlace: (place: string) => `Сходка: ${place}`,
  customBadge: 'Хит',
  customHint: 'Караоке, танцы, квиз, разговорный клуб, каток или любой твой повод',
  templatesSubtitle: 'Или готовый шаблон за 30 секунд',
  moreTemplates: (n: number) =>
    `Показать ещё ${n} ${n === 1 ? 'идею' : n >= 2 && n <= 4 ? 'идеи' : 'идей'}`,
  lessTemplates: 'Скрыть редкие идеи',
  changeTemplate: 'Сменить',
  backToTemplates: 'К шаблонам',
  editTemplateText: '✏️ Поправить текст',
  hideTemplateText: 'Свернуть поля',
  addCoverBtn: '📷 Добавить фото на обложку',
  addCoverBtnShort: '📷 Добавить фото',
  addCoverOptional: 'необязательно',
  customWhatTitle: 'О чём встреча?',
  customTitlePlaceholder: 'Например: Квартирник с гитарой',
  customTopicLabel: 'Метка на обложку и для поиска:',
  customOwnChip: 'Свой формат',
  customBadgePlaceholder: 'Метка: Караоке, Квиз, Танцы',
  customQuickIdeas: [
    { badge: 'Караоке', emoji: '🎤', label: 'Караоке', sampleTitle: 'Идём петь любимые песни в караоке' },
    { badge: 'Танцы', emoji: '💃', label: 'Танцы', sampleTitle: 'Танцуем в удовольствие, можно без опыта' },
    { badge: 'Квиз', emoji: '🧠', label: 'Квиз', sampleTitle: 'Собираем команду на вечерний квиз' },
    { badge: 'Разговорный клуб', emoji: '🗣', label: 'Языковой клуб', sampleTitle: 'Разговорный клуб за чашкой кофе' },
    { badge: 'Каток', emoji: '⛸', label: 'Каток', sampleTitle: 'Катаемся на коньках и пьём тёплый чай' }
  ],
  moreCategories: 'Ещё ▾',
  lessCategories: 'Свернуть ▴',
  shortDescPlaceholder: 'Коротко: как всё пройдёт и нужно ли что-то с собой',
  newMeetup: 'Новая сходка',
  templateMeetup: 'По шаблону',
  editMeetup: 'Изменить сходку',

  // «Повторить»: новая сходка с теми же данными, остаётся проверить дату
  repeat: 'Повторить',
  repeatMeetup: 'Повторить сходку',
  repeatHint: 'Всё как в прошлый раз, дата через неделю. Проверь время и публикуй.',

  // «Прошедшие» в «⭐ Мои»
  pastTitle: 'Прошедшие',
  pastText: 'Твои сходки за последние три месяца. Любую можно собрать ещё раз.',
  pastCame: (n: number) => `было ${n}`,

  // Организатор на карточке сходки
  hostLine: (name: string) => `Собирает ${name}`,
  hostMine: 'Собираешь ты',
  hostedCount: (n: number) => {
    const m10 = n % 10;
    const m100 = n % 100;
    return m10 === 1 && m100 !== 11 ? `проведена ${n} сходка` : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? `проведено ${n} сходки` : `проведено ${n} сходок`;
  },
  // Коротко, для списка «Организаторы месяца»
  hostedShort: (n: number) => {
    const m10 = n % 10;
    const m100 = n % 100;
    return `${n} ${m10 === 1 && m100 !== 11 ? 'сходка' : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? 'сходки' : 'сходок'}`;
  },
  // Значки организатора и подсказка по нажатию
  badgesTitle: 'Значки в ГУЛЯЙ!',
  badgeStarter: '🌱 Завадатар',
  badgeStarterText: 'Есть хотя бы одна состоявшаяся сходка: собрал(а) людей, и они пришли.',
  badgeActive: '🔥 Майстар Сходак',
  badgeActiveText: 'Три и больше сходок за последние два месяца. Считаем только те, что состоялись.',
  badgeSupporter: '🍩 Кормит ГУЛЯЙ-Печку',
  badgeSupporterText: 'Поддерживает ГУЛЯЙ! донатом и отметил(а) это в анкете.',
  badgeDonate: 'Покормить Печку',

  // «Организаторы месяца» в ленте сходок
  hostsTitle: 'Организаторы месяца',
  hostsText: 'Они собирают сходки чаще всех. Загляни в анкету или приходи на ближайшую.',
  hostsAllText: 'Все, кто провёл сходку за последние 30 дней. Спасибо им! Загляни в анкету или приходи на ближайшую.',
  hostsAll: (n: number) => `Все организаторы: ${n}`,
  hostsNext: 'Сходка',
  hostsCreate: 'Собрать свою сходку',

  // Время
  whenLabel: 'Когда?',
  quickTimes: {
    todayEvening: 'Сегодня вечером',
    tomorrowEvening: 'Завтра вечером',
    saturday: 'Суббота днём',
    sunday: 'Воскресенье днём'
  },

  // Поля шаблона
  customOptionPlaceholder: 'Напиши своё',
  fieldRequired: (label: string) => `Заполни поле «${label}»`,
  missingFields: (list: string) => `Осталось заполнить: ${list}`,
  fieldNames: { title: 'название', description: 'пару слов о встрече', place: 'где встречаемся', time: 'когда' } as Record<string, string>,
  placeNotFound: 'Не нашли этот адрес на карте. Выбери место из подсказок, нажми «Указать на карте» или «Я сейчас здесь».',
  customCategoryRequired: 'Напиши, что будете делать, например «Караоке»',
  saveFailed: 'Не получилось сохранить сходку, попробуй ещё раз',
  pickPlaceHint: 'Нажми на место или впиши адрес ниже',
  // Где выбранное место: район и расстояние, чтобы не перепутать часть города
  fromYou: (d: string) => `${d} от тебя`,
  placeChange: 'Сменить',
  areaMismatch: (mentioned: string, area: string | null, km: number) =>
    `В описании ${mentioned}, а точка ${area ? `в районе «${area}», ` : ''}в ${km} км оттуда. Всё верно?`,
  areaMismatchOk: 'Да, верно',
  legalVenueHint: '🌿 В заведениях или небольшой компанией в парке, без политики. После публикации откроется общий чат встречи.',
  addressPlaceholder: 'Заведение, адрес или ориентир',
  // Не знаешь точного места — только район, место решите с теми, кто запишется
  areaOnlyBtn: '💬 Решим в чате · выбрать район',
  areaChip: '🤔 Решим в чате (район)',
  areaOnlyHint: 'Выбери район, а точное место решите в чате встречи',
  areaOnly: (area: string) => `${area}, точное место решим вместе`,
  areaOnlyLabel: 'Место обсудим', // район карточка покажет строкой ниже; длиннее — обрежется на телефоне
  moneyFree: 'Бесплатно',
  moneySplit: 'Делим аренду',
  moneyAmountPlaceholder: 'Сколько BYN с человека',
  seatsLabel: 'Сколько мест (с тобой)?',
  seatsUnlimited: 'Без лимита',
  seatsCustom: 'Другое',
  seatsCustomPlaceholder: 'Сколько всего мест (от 2)',
  seatsMinTwo: 'Минимум 2 места: ты и ещё один человек',
  seatsHintPair: 'Для пары достаточно 2 мест, для пары на пару 4.',
  duration: (minutes: number) => {
    const be = getLanguage() === 'be';
    return '≈ ' + [minutes >= 60 ? Math.floor(minutes / 60) + (be ? ' гадз' : ' ч') : '', minutes % 60 ? minutes % 60 + (be ? ' хв' : ' мин') : ''].filter(Boolean).join(' ');
  },

  // Цена: по умолчанию бесплатно
  priceLabel: 'Участие',
  // «По записи»
  byRequestLabel: 'Как записываться?',
  byRequestOff: 'Свободно',
  byRequestOn: '📝 По записи',
  byRequestOffHint: 'Участник нажимает «Пойду!» в один тап.',
  byRequestHint: 'Ты сам подтверждаешь каждую заявку и видишь Telegram человека.',
  byRequestEditHint: 'Кто уже записался, считается подтверждённым. Новых подтверждаешь ты.',
  advancedTitle: '⚙️ Дополнительно',
  advancedDefaultSummary: 'Свободная запись · Для всех возрастов и полов',
  byRequestBadge: '📝 По записи',
  byRequestInfoTitle: '📝 По записи: участие только после подтверждения',
  byRequestInfoGuest:
    'Здесь важно точное число людей. Нажми «Записаться» и укажи, сколько вас, включая детей. Организатор увидит заявку и твой Telegram, свяжется с тобой и подтвердит запись. Можешь и сам написать ему. Без подтверждения участие не считается.',
  byRequestInfoPending: (host: string) =>
    `Заявка отправлена, но запись ещё НЕ подтверждена. Организатор свяжется с тобой в Telegram. Можешь написать ему и сам${host ? `: @${host}` : ''}.`,
  byRequestInfoApproved: 'Твоя запись подтверждена, тебя ждут! Если планы поменяются, обязательно предупреди организатора: отменить запись может только он.',
  byRequestInfoHost:
    'Каждую заявку подтверждаешь ты: «Подтвердить запись» в списке ниже. Там же видно Telegram человека, можно поменять, сколько с ним людей, или убрать запись. Подтверждённые участники отменяют запись только через тебя.',
  requestJoin: 'Записаться',
  requestPending: (note: string) => `⏳ Заявка${note ? ` (${note})` : ''} · изменить`,
  requestApproved: (note: string) => `Ты записан(а)${note ? ` (${note})` : ''}`,
  requestPendingHint: 'Организатор посмотрит заявку и подтвердит. Детали напишет тебе в Telegram.',
  requestApprovedHint: (host: string) => `Запись подтверждена. Чтобы отменить или изменить её, напиши организатору${host ? ` @${host}` : ''}.`,
  requestWriteHost: 'Написать',
  requestCancel: 'Отменить заявку',
  requestJoinNote: '📝 Сходка по записи: организатор подтвердит заявку и увидит твой Telegram, чтобы написать детали.',
  requestSheetTitle: 'Сколько вас придёт?',
  approveOne: 'Подтвердить запись',
  peopleOne: 'Сколько человек',
  peopleTitle: (name: string) => `Сколько человек с ${name}?`,
  peopleHint: 'Вместе с детьми. Человек получит сообщение, что ты поменял(а) число.',
  peopleSave: 'Сохранить',
  peopleCount: (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'человек' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'человека' : 'человек'}`,
  // «Не пришёл(ла)»: организатор отмечает после начала сходки, человеку не сообщаем
  // «Кто пришёл»: галочки у всех, организатор снимает с не пришедших. Человеку не сообщаем
  attendanceTitle: 'Кто пришёл',
  attendanceHint: 'Сними галочку с тех, кто записался, но не пришёл. Это видишь только ты, человеку не сообщаем. Так в будущем будет понятнее, на кого можно рассчитывать.',
  attendanceCame: (name: string) => `${name} пришёл(ла)`,
  attendanceDone: 'Готово',
  attendanceSaved: '✅ Спасибо, отметил(а)!',
  // «Помощь в наборе»: пока идут меньше трёх
  gathering: (n: number) => `Компания собирается · уже ${n}`,
  pendingCount: (n: number) => `Ждут подтверждения: ${n}`,
  priceFree: '💚 Бесплатно',
  priceVenue: '🧾 Каждый сам',
  priceHost: '🙋 Взнос мне',
  priceAmountPlaceholder: 'Примерно сколько BYN с человека (можно не писать)',
  priceVenueHint: 'Билет в кино, вход в музей, кофе. Каждый платит сам, тебе деньги не идут.',
  priceHostFixed: 'Фиксированно',
  priceHostDonation: 'Донат',
  priceHostAmountPlaceholder: 'Сколько BYN с человека',
  priceDonationAmountPlaceholder: 'Обычно сколько BYN (можно не писать)',
  priceForPlaceholder: 'За что: аренда игр, чай, материалы',
  priceHostHint: 'Ты берёшь деньги за настолку, танцы, мастер-класс, аренду зала. Напиши, за что, так людям спокойнее.',
  priceDonationHint: 'Каждый даёт сколько не жалко. Можно подсказать обычную сумму.',
  priceHostNeedAmount: 'Напиши, сколько BYN платят тебе, или выбери «Донат»',

  // После публикации сходки со взносом: напоминание поддержать приложение
  hostDonateTitle: '💛 Поддержи ГУЛЯЙ!',
  hostDonateText: 'Если ГУЛЯЙ! помогает тебе собирать встречи со взносами, поддержи проект небольшой частью сборов. Это добровольно и не влияет на показы сходок.',
  hostDonateSign: '🤗 Миша Спасатель',
  hostDonateBtn: (rub: number) => `💳 Донат для ГУЛЯЙ · ${rub} р.`,
  hostDonateBtnSub: 'онлайн на карту',
  hostDonateOwn: 'Другая сумма?',
  hostDonateOwnLink: 'Ввести свою',
  hostDonateErip: 'Через ЕРИП: скопируй счёт и пополни его в ЕРИП из приложения своего банка',
  hostDonateDone: 'Готово, Печка накормлена ✓',
  hostDonateLater: 'Позже',

  // «Поныть»
  supportRulesTitle: '🫂 Правила встречи подключатся сами',
  empathsDefaultHint: 'Метка «Только эмпаты» включена: придут те, кто умеет слушать. Можно выключить в «Для кого?».',

  // Модератор удаляет чужую сходку
  adminDelete: '🛡 Удалить сходку (модератор)',
  adminDeleteTitle: 'Удалить сходку',
  adminDeleteHint: (title: string) => `«${title}» удалится насовсем. Организатору придёт сообщение с твоим текстом, участникам, что сходка отменена.`,
  adminDeletePlaceholder: 'Почему удалена (увидит организатор)',
  adminDeleteSend: 'Удалить и отправить',
  adminDeleteFailed: 'Не получилось удалить сходку',

  // Участие: «Точно приду» из напоминаний и «Не пойду» на карточке
  notGoing: 'Не пойду',
  notGoingConfirm: (title: string) => `Не пойдёшь на «${title}»? Место освободится, организатор увидит, что ты не придёшь.`,
  notGoingOk: 'Не пойду',
  confirmedMine: '✅ Ты точно придёшь, организатор это видит',
  confirmGo: '✅ Точно приду',
  confirmFailed: 'Не получилось отметить, попробуй ещё раз',
  confirmedOne: 'точно придёт',
  confirmedBadge: 'Точно придёт',

  // Для кого: пол и возраст (по желанию)
  audienceGenderLabel: 'Пол',
  notForMe: 'Не для тебя', // сходка не подходит по полу, возрасту или «для эмпатов» (видит модератор)
  audienceAll: 'Неважно',
  audienceFemale: '👩 Только девушки',
  audienceMale: '👨 Только мужчины',
  audienceNoGender: 'Чтобы собрать только девушек или только мужчин, укажи свой пол в анкете.',
  audienceAgeLabel: 'Возраст (можно не указывать)',
  audienceAgeFrom: 'от 18',
  audienceAgeTo: 'до 99',
  audienceHint: 'Кому не подходит, тот не увидит сходку в ленте.',

  mineFilter: '⭐ Мои: собираю или иду',
  // Подсказка у звезды, когда появилась первая своя сходка: многие не догадываются, что звезда нажимается
  mineHint: 'Твои сходки здесь: куда идёшь и что собираешь',
  goingCount: (n: number, max?: number) => (max ? `${n} из ${max} идут` : `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'идёт' : 'идут'}`),
  mineEmptyTitle: 'Своих сходок пока нет',
  mineEmptyText: 'Здесь будут сходки, которые ты собираешь, и те, куда ты идёшь. Собери первую, это займёт минуту.',

  // Пустая лента
  emptyTitle: 'Тут пока пусто',
  emptyText: 'Собери первую сходку, это займёт минуту.',

  // Подписка на организатора («🔔 Звать меня на новые встречи автора»)
  hostFollowBtn: '🔔 Звать меня на новые встречи автора',
  hostFollowingBtn: '🔔 Зовём на новые встречи ✓',
  hostAuthorBadge: '🔔 Твой автор',
  hostFollowToastOn: (name: string) => `Будем звать на новые встречи ${name || 'автора'} 🔔`,
  hostFollowToastOff: 'Подписка на встречи автора отключена',

  // Находки из Threads (пока сам автор не забрал встречу в своё управление)
  externalRibbon: 'Находка в Threads',
  externalSource: (handle?: string, name?: string) => (handle ? `Автор в Threads · @${handle}` : `Автор в Threads · ${name || 'автор'}`),
  externalShortBadge: '@ Threads',
  externalOpenShort: 'В Threads ↗',
  externalOpenBtn: 'В Threads',
  externalOpenPost: 'Открыть пост в Threads',
  externalGoShort: '🙋 Пойти за компанию',
  externalGoBtn: '🙋 Пойти за компанию',
  externalFilterTitle: 'Откуда встреча',
  externalFilterAll: 'Все встречи',
  externalFilterChip: 'Из Threads',
  externalEmptyTitle: 'Находок из Threads пока нет',
  externalEmptyText: 'Мы каждый день ищем классные живые встречи в Threads. А пока посмотри все остальные сходки!',
  externalEmptyReset: 'Показать все сходки',
  externalBannerTitle: (handle?: string, name?: string) => (handle ? `Найдено в Threads у @${handle}` : `Найдено в Threads (${name || 'автор'})`),
  externalBannerText: 'Запись на саму встречу ведёт автор в Threads. А здесь можно сохранить идею, найти попутчиков из ГУЛЯЙ! и договориться в чате зайти вместе.',
  externalCompanionsTitle: 'Попутчики из ГУЛЯЙ!',
  externalCompanionsEmpty: 'Пока никто не отметился. Нажми «За компанию», чтобы другим было смелее присоединиться!',
  externalCompanionsCount: (n: number) => `Идут за компанию из ГУЛЯЙ: ${n}`,
  externalChatBtn: 'Чат тех, кто идёт',
  externalClaimTitle: 'Ты проводишь эту встречу?',
  externalClaimText: 'Забери карточку в своё управление бесплатно: сможешь менять описание, видеть участников и общаться с ними во встроенном чате.',
  externalClaimBtn: '🙋 Это моя встреча - забрать себе',
  externalClaimPending: '⏳ Запрос отправлен Мише - скоро передадим встречу в твоё управление',
  externalClaimSheetTitle: 'Забрать встречу себе',
  externalClaimSheetHint: 'Если это твой анонс из Threads, укажи свой @ник (по желанию) и отправь запрос. Миша подтвердит передачу в один клик, и бот сразу напишет тебе.',
  externalClaimHandlePlaceholder: 'Твой @ник в Threads (необязательно)',
  externalClaimSubmit: 'Отправить запрос',
  externalClaimDone: 'Запрос отправлен! Как только Миша подтвердит, бот пришлёт уведомление.'
};

// Пометка цены сходки: «💚 Бесплатно», «☕️ Каждый платит за себя», «🎟 Билет каждый берёт сам», «🙋 Организатору 10 BYN», «🙋 Донат организатору»
type PriceEv = { category?: string; isPaid?: boolean; price?: number; payTo?: string; donation?: boolean; payFor?: string; external?: { priceNote?: string; claimed?: boolean } };
const byn = (n: number) => `${String(n).replace('.', ',')} BYN`;
const venuePriceLabel = (category?: string, price?: number) => {
  if (category === 'cafe' || category === 'cafe_bar' || category === 'bar' || category === 'restaurant') {
    const icon = category === 'bar' ? '🍹' : category === 'restaurant' ? '🍽' : '☕️';
    return price ? `${icon} Каждый за себя, ~${byn(price)}` : `${icon} Каждый платит за себя`;
  }
  if (category === 'cinema' || category === 'museum' || category === 'exhibition' || category === 'expo_cinema') {
    return price ? `🎟 Билет ~${byn(price)}` : '🎟 Билет каждый берёт сам';
  }
  return price ? `🧾 На месте, ~${byn(price)}` : '🧾 Каждый платит сам на месте';
};
// withFor — с «за что» в скобках (в подробной карточке; в ленте строка короткая)
export const priceLabel = (ev: PriceEv, withFor = false) => {
  if (!ev.isPaid && ev.external?.priceNote && !ev.external.claimed) return `💬 ${ev.external.priceNote}`;
  if (!ev.isPaid) return MEETUP_TEXTS.priceFree;
  const base =
    ev.payTo !== 'host'
      ? venuePriceLabel(ev.category, ev.price)
      : ev.donation
        ? ev.price ? `🙋 Донат организатору, обычно ${byn(ev.price)}` : '🙋 Донат организатору'
        : ev.price ? `🙋 Организатору ${byn(ev.price)}` : ev.external?.priceNote ? `🎟 ${ev.external.priceNote}` : '🙋 Платят организатору';
  return withFor && ev.payTo === 'host' && ev.payFor ? `${base} (${ev.payFor})` : base;
};
const venueShortKind = (category?: string) => {
  if (category === 'cafe' || category === 'cafe_bar' || category === 'bar' || category === 'restaurant') return 'каждый за себя';
  if (category === 'cinema' || category === 'museum' || category === 'exhibition' || category === 'expo_cinema') return 'билет';
  return 'на месте';
};
export const priceShort = (ev: PriceEv) => {
  if (!ev.isPaid && ev.external?.priceNote && !ev.external.claimed) return 'условия в посте';
  if (!ev.isPaid) return 'бесплатно';
  const kind = ev.payTo !== 'host' ? venueShortKind(ev.category) : ev.donation ? 'донат' : 'организатору';
  return ev.price ? `${kind}${kind === 'каждый за себя' ? ',' : ''} ~${byn(ev.price)}` : kind;
};

// Призыв к сходкам в строке подсказок
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// Длинное название сходки обрезаем: в строке подсказок две строки
const short = (title: string) => (title.length > 24 ? `${title.slice(0, 23).trimEnd()}…` : title);
export const MAP_CALLOUT_TEXTS = {
  today: 'сегодня в',
  tomorrow: 'завтра в',
  weekday: ['в воскресенье в', 'в понедельник в', 'во вторник в', 'в среду в', 'в четверг в', 'в пятницу в', 'в субботу в'],
  // Время — в начале: если строка не влезет, обрежется название, а не когда
  friend: (name: string, title: string, when: string) => `🤝 ${cap(when)} ${name} идёт на «${short(title)}»`,
  event: (emoji: string, title: string, when: string) => `${emoji} ${cap(when)}: «${short(title)}»`,
  empty: '🌙 В ближайшие дни тихо. Собери сходку, и люди подтянутся',
  createOwn: '✨ Не нашлось подходящей? Собери свою, это минута',
  go: 'Пойдёшь? →',
  create: 'Собрать →',
  close: 'Скрыть до завтра'
};

// Сходки на карте: «На карте» / «Списком»
export const MAP_EVENTS_TEXTS = {
  onMap: 'На карте',
  asList: 'Списком',
  going: (n: number, max?: number) => `Идут: ${n}${max ? ` из ${max}` : ''}`,
  joined: 'Я иду'
};
